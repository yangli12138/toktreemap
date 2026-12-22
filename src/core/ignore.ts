import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_IGNORE_DIRS = new Set([
  '.git',
  '.hg',
  '.svn',
  'node_modules',
  '.pnpm-store',
  '.yarn',
  'dist',
  'build',
  'out',
  '.next',
  '.nuxt',
  '.svelte-kit',
  '.astro',
  '.turbo',
  '.cache',
  '.parcel-cache',
  '.vite',
  'coverage',
  '.nyc_output',
  '__pycache__',
  '.pytest_cache',
  '.mypy_cache',
  '.ruff_cache',
  '.tox',
  '.venv',
  'venv',
  'env',
  'target',
  'vendor',
  '.gradle',
  '.mvn',
  'Pods',
  '.dart_tool',
  '.idea',
  '.vs',
  'tmp',
  '.tmp',
]);

export const DEFAULT_IGNORE_FILES = new Set([
  '.DS_Store',
  'Thumbs.db',
  'desktop.ini',
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'bun.lockb',
  'bun.lock',
  'Cargo.lock',
  'poetry.lock',
  'uv.lock',
  'Pipfile.lock',
  'composer.lock',
  'Gemfile.lock',
  'go.sum',
  'flake.lock',
]);

export const BINARY_EXTENSIONS = new Set([
  // Images
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.bmp', '.tiff', '.tif', '.avif', '.heic', '.psd', '.ai',
  // Video & Audio
  '.mp4', '.mov', '.avi', '.mkv', '.webm', '.mp3', '.wav', '.flac', '.ogg', '.m4a', '.aac',
  // Archives & Packages
  '.zip', '.tar', '.gz', '.tgz', '.bz2', '.xz', '.7z', '.rar', '.jar', '.war', '.ear', '.whl', '.dmg', '.iso',
  // Executables & Libraries
  '.exe', '.dll', '.so', '.dylib', '.bin', '.o', '.obj', '.a', '.lib', '.wasm', '.pyc', '.pyo', '.class',
  // Fonts
  '.woff', '.woff2', '.ttf', '.otf', '.eot',
  // Documents & Databases
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.sqlite', '.sqlite3', '.db', '.mdb', '.parquet', '.arrow',
  // Maps & Minified
  '.map',
]);

export const MINIFIED_PATTERN = /\.min\.(js|mjs|cjs|css)$/i;

export interface IgnoreRule {
  raw: string;
  negated: boolean;
  dirOnly: boolean;
  baseDir: string; // POSIX relative directory of the .gitignore file ('' for root)
  regex: RegExp;
}

/**
 * Convert a single glob pattern (gitignore-style) to a RegExp matching POSIX relative paths.
 */
export function globToRegExp(pattern: string): RegExp {
  let i = 0;
  let out = '';
  const len = pattern.length;

  while (i < len) {
    const ch = pattern[i];
    if (ch === '*') {
      if (pattern[i + 1] === '*') {
        // Handle **/ or /** or **
        if (pattern[i + 2] === '/') {
          out += '(?:.*/)?';
          i += 3;
          continue;
        }
        out += '.*';
        i += 2;
        continue;
      }
      out += '[^/]*';
      i += 1;
      continue;
    }
    if (ch === '?') {
      out += '[^/]';
      i += 1;
      continue;
    }
    if (ch === '[') {
      let j = i + 1;
      if (j < len && (pattern[j] === '!' || pattern[j] === '^')) {
        j += 1;
      }
      if (j < len && pattern[j] === ']') {
        j += 1;
      }
      while (j < len && pattern[j] !== ']') {
        j += 1;
      }
      if (j < len) {
        let cls = pattern.slice(i + 1, j);
        if (cls.startsWith('!')) {
          cls = '^' + cls.slice(1);
        }
        out += `[${cls}]`;
        i = j + 1;
        continue;
      }
      out += '\\[';
      i += 1;
      continue;
    }
    if ('\\^$.|+(){}'.includes(ch)) {
      out += '\\' + ch;
    } else {
      out += ch;
    }
    i += 1;
  }

  return new RegExp(`^${out}$`);
}

export function parseIgnoreLines(content: string, baseDir = ''): IgnoreRule[] {
  const rules: IgnoreRule[] = [];
  const lines = content.split(/\r?\n/);

  for (const originalLine of lines) {
    // Strip unescaped trailing spaces
    const line = originalLine.replace(/(?<!\\)\s+$/, '');
    if (!line || line.startsWith('#')) {
      continue;
    }

    let raw = line;
    let negated = false;
    if (raw.startsWith('!')) {
      negated = true;
      raw = raw.slice(1);
    } else if (raw.startsWith('\\#') || raw.startsWith('\\!')) {
      raw = raw.slice(1);
    }

    let dirOnly = false;
    if (raw.endsWith('/')) {
      dirOnly = true;
      raw = raw.slice(0, -1);
    }

    if (!raw) continue;

    let anchored = false;
    if (raw.startsWith('/')) {
      anchored = true;
      raw = raw.slice(1);
    } else if (raw.includes('/')) {
      anchored = true;
    }

    const patternBody = anchored ? raw : `**/${raw}`;
    const regex = globToRegExp(patternBody);
    rules.push({
      raw: originalLine,
      negated,
      dirOnly,
      baseDir,
      regex,
    });
  }

  return rules;
}

export function matchesGlobList(relPath: string, patterns?: string[]): boolean {
  if (!patterns || patterns.length === 0) return false;
  const normalized = toPosixPath(relPath);

  for (const raw of patterns) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const cleaned = trimmed.startsWith('./') ? trimmed.slice(2) : trimmed;
    const anchored = cleaned.includes('/');
    const rx = globToRegExp(anchored ? cleaned : `**/${cleaned}`);
    if (rx.test(normalized) || rx.test(path.posix.basename(normalized))) {
      return true;
    }
  }
  return false;
}

export class IgnoreMatcher {
  private rules: IgnoreRule[] = [];
  private readonly includeHidden: boolean;
  private readonly extraExclude: string[];
  private readonly extraInclude: string[];

  constructor(options?: {
    includeHidden?: boolean;
    exclude?: string[];
    include?: string[];
  }) {
    this.includeHidden = options?.includeHidden ?? false;
    this.extraExclude = options?.exclude ?? [];
    this.extraInclude = options?.include ?? [];
  }

  addIgnoreFile(filePath: string, baseDir = ''): void {
    try {
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf8');
        this.rules.push(...parseIgnoreLines(content, baseDir));
      }
    } catch {
      // Ignore unreadable ignore files
    }
  }

  addRules(content: string, baseDir = ''): void {
    this.rules.push(...parseIgnoreLines(content, baseDir));
  }

  isDefaultIgnored(relPath: string, isDir: boolean): boolean {
    const normalized = toPosixPath(relPath);
    const segments = normalized.split('/');
    const baseName = segments[segments.length - 1] ?? '';

    if (isDir) {
      if (DEFAULT_IGNORE_DIRS.has(baseName)) return true;
      if (!this.includeHidden && baseName.startsWith('.') && baseName !== '.github' && baseName !== '.gitlab') {
        return true;
      }
      return false;
    }

    if (DEFAULT_IGNORE_FILES.has(baseName)) return true;
    if (MINIFIED_PATTERN.test(baseName)) return true;
    const ext = path.posix.extname(baseName).toLowerCase();
    if (BINARY_EXTENSIONS.has(ext)) return true;

    // Allow .env* files (important so secret audit can catch them!), .gitignore, .eslintrc, etc.
    // Only hide dotfiles that are known noise unless explicitly included
    if (!this.includeHidden && baseName.startsWith('.')) {
      const allowedDotfiles =
        /^\.(env(\..+)?|gitignore|dockerignore|editorconfig|prettierrc(\..+)?|eslintrc(\..+)?|npmrc|nvmrc|toktreemap\.json|toktreemapignore|github)$/i;
      if (!allowedDotfiles.test(baseName)) {
        return true;
      }
    }

    return false;
  }

  isIgnoredByRules(relPath: string, isDir: boolean): boolean {
    const normalized = toPosixPath(relPath);
    let ignored = false;

    for (const rule of this.rules) {
      if (rule.dirOnly && !isDir) {
        // Also ignore files inside ignored directories
        let candidate = normalized;
        if (rule.baseDir) {
          if (!normalized.startsWith(rule.baseDir + '/')) continue;
          candidate = normalized.slice(rule.baseDir.length + 1);
        }
        // Check each ancestor directory segment
        const parts = candidate.split('/');
        let matchedAncestor = false;
        for (let idx = 1; idx < parts.length; idx++) {
          const ancestor = parts.slice(0, idx).join('/');
          if (rule.regex.test(ancestor)) {
            matchedAncestor = true;
            break;
          }
        }
        if (matchedAncestor) {
          ignored = !rule.negated;
        }
        continue;
      }

      let candidate = normalized;
      if (rule.baseDir) {
        if (normalized === rule.baseDir) continue;
        if (!normalized.startsWith(rule.baseDir + '/')) continue;
        candidate = normalized.slice(rule.baseDir.length + 1);
      }

      if (rule.regex.test(candidate)) {
        ignored = !rule.negated;
      }
    }

    return ignored;
  }

  shouldIgnore(relPath: string, isDir: boolean): boolean {
    if (this.isDefaultIgnored(relPath, isDir)) return true;
    if (this.isIgnoredByRules(relPath, isDir)) return true;
    if (this.extraExclude.length > 0 && matchesGlobList(relPath, this.extraExclude)) {
      return true;
    }
    return false;
  }

  matchesIncludeFilter(relPath: string): boolean {
    if (this.extraInclude.length === 0) return true;
    return matchesGlobList(relPath, this.extraInclude);
  }
}

export function isLikelyBinaryBuffer(buf: Buffer): boolean {
  const sampleLen = Math.min(buf.length, 8192);
  if (sampleLen === 0) return false;

  let nonPrintable = 0;
  for (let i = 0; i < sampleLen; i++) {
    const byte = buf[i];
    if (byte === 0) return true; // Null byte is a strong binary indicator
    if (byte < 7 || (byte > 14 && byte < 32 && byte !== 27)) {
      nonPrintable += 1;
    }
  }
  return nonPrintable / sampleLen > 0.25;
}

export function toPosixPath(p: string): string {
  return p.replace(/\\/g, '/').replace(/^\.\//, '');
}
