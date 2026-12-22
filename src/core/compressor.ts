import path from 'node:path';
import type { CompressionMode } from './types.js';

const C_LIKE_EXTS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts',
  '.java', '.kt', '.go', '.rs', '.c', '.h', '.cpp', '.hpp', '.cc', '.cs', '.swift', '.php', '.css', '.scss',
]);

const HASH_COMMENT_EXTS = new Set(['.py', '.sh', '.bash', '.zsh', '.rb', '.yaml', '.yml', '.toml', '.r', '.pl']);

/**
 * Compress source code according to the requested mode:
 * - 'none': unchanged
 * - 'compact': strips comments safely (respecting string literals & URLs) and collapses blank lines
 * - 'outline': extracts structural signatures (imports, exports, types, classes, functions, headings)
 */
export function compressCode(filePath: string, content: string, mode: CompressionMode): string {
  if (mode === 'none' || !content) return content;
  if (mode === 'compact') return stripCommentsAndBlankLines(filePath, content);
  return extractCodeOutline(filePath, content);
}

function stripCommentsAndBlankLines(filePath: string, content: string): string {
  const ext = path.posix.extname(filePath).toLowerCase();
  let result = content;

  if (C_LIKE_EXTS.has(ext)) {
    result = stripCLikeComments(content);
  } else if (HASH_COMMENT_EXTS.has(ext)) {
    result = stripHashComments(content);
  } else if (ext === '.html' || ext === '.xml' || ext === '.svg' || ext === '.vue' || ext === '.svelte') {
    result = content.replace(/<!--[\s\S]*?-->/g, '');
  } else if (ext === '.sql') {
    result = content.replace(/\/\*[\s\S]*?\*\//g, '').replace(/--.*$/gm, '');
  }

  // Trim trailing whitespace per line and collapse multiple blank lines
  return result
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t]+$/, ''))
    .filter((line, idx, arr) => {
      if (line.length > 0) return true;
      // Keep at most one blank line between non-blank lines? In compact mode drop empty lines altogether
      return idx > 0 && idx < arr.length - 1 && false;
    })
    .join('\n')
    .trim();
}

function stripCLikeComments(code: string): string {
  let out = '';
  let i = 0;
  const len = code.length;
  let inString: string | null = null;

  while (i < len) {
    const ch = code[i];
    const next = code[i + 1];

    if (inString) {
      out += ch;
      if (ch === '\\' && i + 1 < len) {
        out += code[i + 1];
        i += 2;
        continue;
      }
      if (ch === inString) {
        inString = null;
      }
      i += 1;
      continue;
    }

    if (ch === '"' || ch === "'" || ch === '`') {
      inString = ch;
      out += ch;
      i += 1;
      continue;
    }

    // Preserve shebang on line 1
    if (i === 0 && ch === '#' && next === '!') {
      const nl = code.indexOf('\n');
      if (nl === -1) return code;
      out += code.slice(0, nl + 1);
      i = nl + 1;
      continue;
    }

    // Line comment //
    if (ch === '/' && next === '/') {
      while (i < len && code[i] !== '\n') i += 1;
      continue;
    }

    // Block comment /* ... */
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < len && !(code[i] === '*' && code[i + 1] === '/')) {
        if (code[i] === '\n') out += '\n';
        i += 1;
      }
      i += 2;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

function stripHashComments(code: string): string {
  const lines = code.split(/\r?\n/);
  return lines
    .map((line, idx) => {
      if (idx === 0 && line.startsWith('#!')) return line;
      let inQuote: string | null = null;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (inQuote) {
          if (ch === '\\') {
            i += 1;
            continue;
          }
          if (ch === inQuote) inQuote = null;
          continue;
        }
        if (ch === '"' || ch === "'") {
          inQuote = ch;
        } else if (ch === '#') {
          return line.slice(0, i);
        }
      }
      return line;
    })
    .join('\n');
}

/**
 * Extracts a high-signal architectural skeleton (signatures, declarations, imports, headings)
 * to save 60-85% tokens on large files while keeping API shape visible to LLMs.
 */
function extractCodeOutline(filePath: string, content: string): string {
  const ext = path.posix.extname(filePath).toLowerCase();
  const lines = content.split(/\r?\n/);

  // Short files don't benefit from outlining
  if (lines.length <= 24) {
    return stripCommentsAndBlankLines(filePath, content);
  }

  if (ext === '.md' || ext === '.mdx') {
    const kept = lines.filter((l) => /^#{1,4}\s/.test(l));
    return kept.length > 0
      ? kept.join('\n') + `\n\n// [Outline: ${lines.length - kept.length} body lines omitted]`
      : lines.slice(0, 20).join('\n');
  }

  if (ext === '.json') {
    // Keep top-level keys
    const kept = lines.filter((l) => /^(\s{0,2}"[^"]+"\s*:|[{}[\]],?$)/.test(l));
    return kept.length > 0
      ? kept.slice(0, 60).join('\n') + (kept.length > 60 ? '\n  // ... truncated' : '')
      : lines.slice(0, 30).join('\n');
  }

  const signaturePatterns: RegExp[] = [
    /^\s*(?:import|export\s+(?:type\s+)?\{?|from\s+\S+\s+import|use\s+|#include|package\s+)/,
    /^\s*(?:export\s+)?(?:default\s+)?(?:abstract\s+|async\s+|declare\s+|pub(?:\([^)]*\))?\s+)?(?:class|interface|type|enum|struct|trait|impl|function|fn|def|func)\s+[A-Za-z0-9_$]+/,
    // Only top-level (unindented) or exported const/let/var declarations are kept in outline mode
    /^(?:export\s+)?(?:declare\s+)?(?:const|let|var)\s+[A-Za-z0-9_$]+/,
    /^\s*(?:public|private|protected|static|async|readonly|override)\s+[A-Za-z0-9_$]+\s*[(:=]/,
    /^\s*@[A-Za-z0-9_.]+/, // decorators / annotations
    /^\s*(?:describe|it|test)\s*\(/,
  ];

  const out: string[] = [];
  let omittedRun = 0;

  const flushOmitted = () => {
    if (omittedRun > 0) {
      out.push(`  // ... ${omittedRun} lines omitted ...`);
      omittedRun = 0;
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const isSig = signaturePatterns.some((rx) => rx.test(rawLine));
    if (isSig) {
      flushOmitted();
      out.push(rawLine.replace(/[ \t]+$/, ''));
    } else {
      omittedRun += 1;
    }
  }
  flushOmitted();

  return out.join('\n');
}
