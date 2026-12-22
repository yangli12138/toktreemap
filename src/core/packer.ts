import fs from 'node:fs';
import path from 'node:path';
import { compressCode } from './compressor.js';
import { getGitDiff } from './git.js';
import { toPosixPath } from './ignore.js';
import { detectLanguage } from './languages.js';
import { getPromptRecipeText } from './presets.js';
import { RedactionSession, scanSecretsInText } from './redactor.js';
import { renderAsciiTree, scanRepository } from './scanner.js';
import { estimateTokens } from './tokenizer.js';
import type {
  CompressionMode,
  OutputFormat,
  PackOptions,
  PackResult,
  RedactionRecord,
} from './types.js';

interface PackedFilePayload {
  path: string;
  language: string;
  fence: string;
  lines: number;
  tokens: number;
  content: string;
}

export function packRepository(options: PackOptions): PackResult {
  const rootDir = path.resolve(options.rootDir);
  const format: OutputFormat = options.format ?? 'xml';
  const redact = options.redact ?? true;
  const compression: CompressionMode = options.compression ?? 'none';
  const includeTree = options.includeTree ?? true;
  const includeLineNumbers = options.includeLineNumbers ?? false;
  const includeGitDiff = options.includeGitDiff ?? false;

  const scan =
    options.scanResult ??
    scanRepository({
      rootDir,
      include: options.include,
      exclude: options.exclude,
      maxFileSizeBytes: options.maxFileSizeBytes,
      customRedactPatterns: options.customRedactPatterns,
    });

  const fileLookup = new Map(scan.files.map((f) => [f.path, f]));
  const requestedPaths = options.files
    ? options.files.map(toPosixPath).filter((p) => fileLookup.has(p))
    : scan.files.map((f) => f.path);

  const disabledRules = new Set(options.disabledRuleIds ?? []);
  const disabledFindings = new Set(options.disabledFindingIds ?? []);
  const redactionSession = new RedactionSession();

  const packedFiles: PackedFilePayload[] = [];
  const allRedactions: RedactionRecord[] = [];
  const truncatedFiles: string[] = [];

  let rawTokensTotal = 0;
  let packedTokensRunning = 0;
  const maxTokensBudget = options.maxTokens && options.maxTokens > 0 ? options.maxTokens : null;

  for (const relPath of requestedPaths) {
    const absPath = path.resolve(rootDir, relPath);
    // Prevent path traversal outside rootDir
    const relCheck = path.relative(rootDir, absPath);
    if (relCheck.startsWith('..') || path.isAbsolute(relCheck)) continue;

    let rawContent: string;
    try {
      rawContent = fs.readFileSync(absPath, 'utf8');
    } catch {
      continue;
    }

    rawTokensTotal += estimateTokens(rawContent);

    let processed = rawContent;

    // 1. Secret Redaction BEFORE compression so secrets inside comments are also caught
    if (redact) {
      const entry = fileLookup.get(relPath);
      const findings =
        options.customRedactPatterns && options.customRedactPatterns.length > 0
          ? scanSecretsInText(relPath, rawContent, options.customRedactPatterns)
          : (entry?.secrets ?? scanSecretsInText(relPath, rawContent));

      const redacted = redactionSession.redactFile(relPath, processed, findings, {
        disabledRuleIds: disabledRules,
        disabledFindingIds: disabledFindings,
      });
      processed = redacted.content;
      allRedactions.push(...redacted.records);
    }

    // 2. Optional code compression / outline extraction
    if (compression !== 'none') {
      processed = compressCode(relPath, processed, compression);
    }

    // 3. Optional line numbers
    if (includeLineNumbers) {
      const lines = processed.split(/\r?\n/);
      const pad = String(lines.length).length;
      processed = lines
        .map((line, i) => `${String(i + 1).padStart(pad, ' ')} | ${line}`)
        .join('\n');
    }

    const fileTokens = estimateTokens(processed);
    if (maxTokensBudget && packedTokensRunning + fileTokens > maxTokensBudget && packedFiles.length > 0) {
      truncatedFiles.push(relPath);
      continue;
    }

    packedTokensRunning += fileTokens;
    const lang = detectLanguage(relPath);
    packedFiles.push({
      path: relPath,
      language: lang.language,
      fence: lang.fence,
      lines: processed.length === 0 ? 0 : processed.split(/\r?\n/).length,
      tokens: fileTokens,
      content: processed,
    });
  }

  // Build prompt instructions
  const recipeText = getPromptRecipeText(options.promptRecipe);
  const customPrompt = options.customPrompt?.trim() ?? '';
  const combinedPrompt = [recipeText, customPrompt].filter(Boolean).join('\n\n');

  // Optional git diff (also redacted if redact is enabled!)
  let gitDiffText = '';
  if (includeGitDiff && scan.git.isGitRepo) {
    let rawDiff = getGitDiff(
      rootDir,
      options.gitDiffBase,
      packedFiles.map((f) => f.path),
    );
    if (rawDiff && redact) {
      const diffFindings = scanSecretsInText('git.diff', rawDiff, options.customRedactPatterns);
      const diffRedacted = redactionSession.redactFile('git.diff', rawDiff, diffFindings, {
        disabledRuleIds: disabledRules,
        disabledFindingIds: disabledFindings,
      });
      rawDiff = diffRedacted.content;
      allRedactions.push(...diffRedacted.records);
    }
    gitDiffText = rawDiff;
  }

  const asciiTree = includeTree
    ? renderAsciiTree(
        packedFiles.map((f) => f.path),
        scan.repoName,
      )
    : '';

  const output = formatOutput({
    format,
    repoName: scan.repoName,
    branch: scan.git.branch,
    prompt: combinedPrompt,
    tree: asciiTree,
    files: packedFiles,
    gitDiff: gitDiffText,
    redactionsCount: allRedactions.length,
    compression,
  });

  const totalTokens = estimateTokens(output);
  const totalLines = output.length === 0 ? 0 : output.split(/\r?\n/).length;
  const savedTokensByCompression = Math.max(0, rawTokensTotal - packedTokensRunning);

  return {
    output,
    format,
    stats: {
      selectedFiles: requestedPaths.length,
      packedFiles: packedFiles.length,
      totalTokens,
      rawTokens: rawTokensTotal,
      savedTokensByCompression,
      totalLines,
      totalChars: output.length,
      redactedSecretsCount: allRedactions.length,
    },
    redactions: allRedactions,
    truncatedFiles,
  };
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeCdata(content: string): string {
  return content.replace(/\]\]>/g, ']]]]><![CDATA[>');
}

function formatOutput(params: {
  format: OutputFormat;
  repoName: string;
  branch: string | null;
  prompt: string;
  tree: string;
  files: PackedFilePayload[];
  gitDiff: string;
  redactionsCount: number;
  compression: CompressionMode;
}): string {
  const { format, repoName, branch, prompt, tree, files, gitDiff, redactionsCount, compression } = params;

  if (format === 'json') {
    return JSON.stringify(
      {
        repository: repoName,
        branch: branch ?? undefined,
        generatedBy: 'toktreemap',
        compression,
        redactedSecrets: redactionsCount,
        instructions: prompt || undefined,
        directoryTree: tree || undefined,
        gitDiff: gitDiff || undefined,
        files: files.map((f) => ({
          path: f.path,
          language: f.language,
          lines: f.lines,
          tokens: f.tokens,
          content: f.content,
        })),
      },
      null,
      2,
    );
  }

  if (format === 'xml') {
    const parts: string[] = [];
    if (prompt) {
      parts.push(`<instructions>\n${prompt}\n</instructions>\n`);
    }
    const attrs = [
      `name="${escapeXmlAttr(repoName)}"`,
      branch ? `branch="${escapeXmlAttr(branch)}"` : '',
      `files="${files.length}"`,
      compression !== 'none' ? `compression="${compression}"` : '',
      redactionsCount > 0 ? `redacted_secrets="${redactionsCount}"` : '',
    ]
      .filter(Boolean)
      .join(' ');

    parts.push(`<repository ${attrs}>`);
    if (tree) {
      parts.push(`<directory_structure>\n${tree}\n</directory_structure>`);
    }
    if (gitDiff) {
      parts.push(`<git_diff><![CDATA[\n${escapeCdata(gitDiff)}\n]]></git_diff>`);
    }
    parts.push('<files>');
    for (const f of files) {
      parts.push(
        `<file path="${escapeXmlAttr(f.path)}" language="${escapeXmlAttr(f.language)}" tokens="${f.tokens}">\n${f.content}\n</file>`,
      );
    }
    parts.push('</files>');
    parts.push('</repository>');
    return parts.join('\n');
  }

  if (format === 'markdown') {
    const parts: string[] = [];
    if (prompt) {
      parts.push(`## Instructions\n\n${prompt}`);
    }
    parts.push(
      `# Repository Context: ${repoName}${branch ? ` (${branch})` : ''}\n\n` +
        `> Packed by **TokTreemap** · ${files.length} files` +
        (compression !== 'none' ? ` · mode: \`${compression}\`` : '') +
        (redactionsCount > 0 ? ` · ${redactionsCount} secret(s) redacted` : ''),
    );
    if (tree) {
      parts.push(`## Directory Structure\n\n\`\`\`text\n${tree}\n\`\`\``);
    }
    if (gitDiff) {
      parts.push(`## Git Diff\n\n\`\`\`diff\n${gitDiff}\n\`\`\``);
    }
    parts.push('## Files');
    for (const f of files) {
      const fence = f.content.includes('```') ? '````' : '```';
      parts.push(`### \`${f.path}\`\n\n${fence}${f.fence}\n${f.content}\n${fence}`);
    }
    return parts.join('\n\n');
  }

  // Plain format
  const parts: string[] = [];
  if (prompt) {
    parts.push(`=== INSTRUCTIONS ===\n${prompt}`);
  }
  parts.push(
    `=== REPOSITORY: ${repoName}${branch ? ` (${branch})` : ''} (${files.length} files${redactionsCount > 0 ? `, ${redactionsCount} secrets redacted` : ''}) ===`,
  );
  if (tree) {
    parts.push(`=== DIRECTORY STRUCTURE ===\n${tree}`);
  }
  if (gitDiff) {
    parts.push(`=== GIT DIFF ===\n${gitDiff}`);
  }
  for (const f of files) {
    parts.push(`================================================================\nFILE: ${f.path}\n================================================================\n${f.content}`);
  }
  return parts.join('\n\n');
}
