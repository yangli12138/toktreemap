import fs from 'node:fs';
import path from 'node:path';
import { extractImportSpecifiers, resolveSpecifier } from './deps.js';
import { getGitInfo } from './git.js';
import { IgnoreMatcher, isLikelyBinaryBuffer, toPosixPath } from './ignore.js';
import { detectLanguage } from './languages.js';
import { loadConfigFile } from './presets.js';
import { scanSecretsInText } from './redactor.js';
import { estimateTokens } from './tokenizer.js';
import type {
  FileEntry,
  LanguageStat,
  RepoScanResult,
  ScanOptions,
  SecretFinding,
  SecretSeverity,
  TreeNode,
} from './types.js';

const DEFAULT_MAX_FILE_BYTES = 1_500_000; // 1.5 MB per text file

export function scanRepository(options: ScanOptions): RepoScanResult {
  const startMs = Date.now();
  const rootDir = path.resolve(options.rootDir);
  const repoName = path.basename(rootDir) || rootDir;
  const useGitignore = options.useGitignore ?? true;
  const maxFileBytes = options.maxFileSizeBytes ?? DEFAULT_MAX_FILE_BYTES;
  const config = loadConfigFile(rootDir);

  const combinedExclude = [...(config.exclude ?? []), ...(options.exclude ?? [])];
  const combinedCustomPatterns = [
    ...(config.customRedactPatterns ?? []),
    ...(options.customRedactPatterns ?? []),
  ];

  const matcher = new IgnoreMatcher({
    includeHidden: options.includeHidden ?? false,
    exclude: combinedExclude,
    include: options.include,
  });

  if (useGitignore) {
    matcher.addIgnoreFile(path.join(rootDir, '.gitignore'), '');
  }
  matcher.addIgnoreFile(path.join(rootDir, '.toktreemapignore'), '');

  const git = getGitInfo(rootDir);
  const files: FileEntry[] = [];
  const rawSpecifiers = new Map<string, string[]>();
  let skippedFiles = 0;

  const walk = (absDir: string, relDir: string): void => {
    if (relDir && useGitignore) {
      matcher.addIgnoreFile(path.join(absDir, '.gitignore'), relDir);
    }

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(absDir, { withFileTypes: true });
    } catch {
      return;
    }

    // Sort deterministically
    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const dirent of entries) {
      if (dirent.isSymbolicLink()) continue;

      const relPath = relDir ? `${relDir}/${dirent.name}` : dirent.name;
      const absPath = path.join(absDir, dirent.name);

      if (dirent.isDirectory()) {
        if (matcher.shouldIgnore(relPath, true)) continue;
        walk(absPath, relPath);
        continue;
      }

      if (!dirent.isFile()) continue;

      if (matcher.shouldIgnore(relPath, false)) {
        skippedFiles += 1;
        continue;
      }
      if (!matcher.matchesIncludeFilter(relPath)) {
        skippedFiles += 1;
        continue;
      }

      let stat: fs.Stats;
      try {
        stat = fs.statSync(absPath);
      } catch {
        skippedFiles += 1;
        continue;
      }

      if (stat.size > maxFileBytes) {
        skippedFiles += 1;
        continue;
      }

      let buf: Buffer;
      try {
        buf = fs.readFileSync(absPath);
      } catch {
        skippedFiles += 1;
        continue;
      }

      if (isLikelyBinaryBuffer(buf)) {
        skippedFiles += 1;
        continue;
      }

      const content = buf.toString('utf8');
      const normPath = toPosixPath(relPath);
      const lang = detectLanguage(normPath);
      const lines = content.length === 0 ? 0 : content.split(/\r?\n/).length;
      const tokens = estimateTokens(content);
      const secrets = scanSecretsInText(normPath, content, combinedCustomPatterns);
      const specs = extractImportSpecifiers(normPath, content);
      if (specs.length > 0) {
        rawSpecifiers.set(normPath, specs);
      }

      const dir = path.posix.dirname(normPath);
      files.push({
        path: normPath,
        name: dirent.name,
        dir: dir === '.' ? '' : dir,
        ext: path.posix.extname(dirent.name).toLowerCase(),
        language: lang.language,
        color: lang.color,
        sizeBytes: stat.size,
        lines,
        tokens,
        isGitChanged: Boolean(git.statusMap[normPath]),
        gitStatus: git.statusMap[normPath],
        secretsCount: secrets.length,
        secrets,
        imports: [],
        importedBy: [],
      });
    }
  };

  walk(rootDir, '');

  // Resolve dependency graph across scanned files
  const allFileSet = new Set(files.map((f) => f.path));
  const fileMap = new Map(files.map((f) => [f.path, f]));

  for (const file of files) {
    const specs = rawSpecifiers.get(file.path);
    if (!specs) continue;
    const resolvedSet = new Set<string>();
    for (const spec of specs) {
      const target = resolveSpecifier(file.path, spec, allFileSet);
      if (target && target !== file.path) {
        resolvedSet.add(target);
      }
    }
    file.imports = Array.from(resolvedSet).sort();
    for (const target of file.imports) {
      const targetEntry = fileMap.get(target);
      if (targetEntry) {
        targetEntry.importedBy.push(file.path);
      }
    }
  }
  for (const file of files) {
    if (file.importedBy.length > 1) {
      file.importedBy.sort();
    }
  }

  // Build totals, languages, secrets, and directory tree
  let totalTokens = 0;
  let totalLines = 0;
  let totalBytes = 0;
  const secretsBySeverity: Record<SecretSeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
  };
  const allSecrets: SecretFinding[] = [];
  const langAgg = new Map<string, { language: string; color: string; files: number; tokens: number; bytes: number }>();

  for (const f of files) {
    totalTokens += f.tokens;
    totalLines += f.lines;
    totalBytes += f.sizeBytes;

    for (const s of f.secrets) {
      allSecrets.push(s);
      secretsBySeverity[s.severity] += 1;
    }

    const existing = langAgg.get(f.language);
    if (existing) {
      existing.files += 1;
      existing.tokens += f.tokens;
      existing.bytes += f.sizeBytes;
    } else {
      langAgg.set(f.language, {
        language: f.language,
        color: f.color,
        files: 1,
        tokens: f.tokens,
        bytes: f.sizeBytes,
      });
    }
  }

  const languages: LanguageStat[] = Array.from(langAgg.values())
    .sort((a, b) => b.tokens - a.tokens)
    .map((l) => ({
      ...l,
      percentage: totalTokens > 0 ? Number(((l.tokens / totalTokens) * 100).toFixed(1)) : 0,
    }));

  const tree = buildFileTree(repoName, files);

  return {
    rootDir,
    repoName,
    scannedAt: new Date().toISOString(),
    durationMs: Date.now() - startMs,
    git,
    totals: {
      files: files.length,
      skippedFiles,
      totalTokens,
      totalLines,
      totalBytes,
      totalSecrets: allSecrets.length,
      secretsBySeverity,
    },
    languages,
    files,
    tree,
    secrets: allSecrets,
    presets: config.presets,
  };
}

export function buildFileTree(rootName: string, files: FileEntry[]): TreeNode {
  const root: TreeNode = {
    type: 'dir',
    name: rootName,
    path: '',
    tokens: 0,
    sizeBytes: 0,
    lines: 0,
    fileCount: 0,
    secretsCount: 0,
    children: [],
  };

  const dirIndex = new Map<string, TreeNode>();
  dirIndex.set('', root);

  const ensureDir = (dirPath: string): TreeNode => {
    const existing = dirIndex.get(dirPath);
    if (existing) return existing;

    const parentPath = path.posix.dirname(dirPath);
    const parent = ensureDir(parentPath === '.' ? '' : parentPath);
    const node: TreeNode = {
      type: 'dir',
      name: path.posix.basename(dirPath),
      path: dirPath,
      tokens: 0,
      sizeBytes: 0,
      lines: 0,
      fileCount: 0,
      secretsCount: 0,
      children: [],
    };
    parent.children!.push(node);
    dirIndex.set(dirPath, node);
    return node;
  };

  for (const f of files) {
    const parent = ensureDir(f.dir);
    parent.children!.push({
      type: 'file',
      name: f.name,
      path: f.path,
      tokens: f.tokens,
      sizeBytes: f.sizeBytes,
      lines: f.lines,
      fileCount: 1,
      secretsCount: f.secretsCount,
      language: f.language,
      color: f.color,
      isGitChanged: f.isGitChanged,
    });
  }

  const rollup = (node: TreeNode): void => {
    if (node.type === 'file' || !node.children) return;
    let tokens = 0;
    let sizeBytes = 0;
    let lines = 0;
    let fileCount = 0;
    let secretsCount = 0;

    for (const child of node.children) {
      rollup(child);
      tokens += child.tokens;
      sizeBytes += child.sizeBytes;
      lines += child.lines;
      fileCount += child.fileCount;
      secretsCount += child.secretsCount;
    }

    node.tokens = tokens;
    node.sizeBytes = sizeBytes;
    node.lines = lines;
    node.fileCount = fileCount;
    node.secretsCount = secretsCount;

    // Sort directories first by tokens desc, then files by tokens desc
    node.children.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      return b.tokens - a.tokens;
    });
  };

  rollup(root);
  return root;
}

export function renderAsciiTree(filePaths: string[], rootName: string): string {
  interface Branch {
    children: Map<string, Branch>;
  }
  const root: Branch = { children: new Map() };

  for (const rel of [...filePaths].sort()) {
    const parts = rel.split('/');
    let cur = root;
    for (const part of parts) {
      let next = cur.children.get(part);
      if (!next) {
        next = { children: new Map() };
        cur.children.set(part, next);
      }
      cur = next;
    }
  }

  const lines: string[] = [`${rootName}/`];
  const draw = (branch: Branch, prefix: string): void => {
    const entries = Array.from(branch.children.entries()).sort(([aName, aNode], [bName, bNode]) => {
      const aDir = aNode.children.size > 0;
      const bDir = bNode.children.size > 0;
      if (aDir !== bDir) return aDir ? -1 : 1;
      return aName.localeCompare(bName);
    });

    entries.forEach(([name, child], idx) => {
      const isLast = idx === entries.length - 1;
      const connector = isLast ? '└── ' : '├── ';
      const isDir = child.children.size > 0;
      lines.push(`${prefix}${connector}${name}${isDir ? '/' : ''}`);
      if (isDir) {
        draw(child, prefix + (isLast ? '    ' : '│   '));
      }
    });
  };

  draw(root, '');
  return lines.join('\n');
}
