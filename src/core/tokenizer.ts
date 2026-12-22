import type { LlmModelSpec } from './types.js';

/**
 * Curated popular LLM context windows & input pricing (USD per 1M tokens).
 */
export const LLM_MODELS: LlmModelSpec[] = [
  {
    id: 'claude-sonnet',
    name: 'Claude Sonnet (200K)',
    provider: 'Anthropic',
    contextWindow: 200_000,
    inputCostPerMillion: 3.0,
  },
  {
    id: 'gpt-4o',
    name: 'GPT-4o / o3 (128K)',
    provider: 'OpenAI',
    contextWindow: 128_000,
    inputCostPerMillion: 2.5,
  },
  {
    id: 'deepseek',
    name: 'DeepSeek V3 / R1 (128K)',
    provider: 'DeepSeek',
    contextWindow: 128_000,
    inputCostPerMillion: 0.27,
  },
  {
    id: 'gemini-pro',
    name: 'Gemini 2.5 Pro (1M)',
    provider: 'Google',
    contextWindow: 1_000_000,
    inputCostPerMillion: 1.25,
  },
  {
    id: 'small-64k',
    name: 'Compact Window (64K)',
    provider: 'Local / Budget',
    contextWindow: 64_000,
    inputCostPerMillion: 0.15,
  },
];

/**
 * Fast, zero-dependency BPE-calibrated token estimator.
 * Calibrated against cl100k_base / o200k_base across source code, JSON, Markdown, and CJK text.
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;

  let tokens = 0;
  let i = 0;
  const len = text.length;

  while (i < len) {
    const code = text.charCodeAt(i);

    // Newlines + leading indentation (modern BPE merges "\n    " and ";\n" into single tokens)
    if (code === 10 || code === 13) {
      if (code === 13 && text.charCodeAt(i + 1) === 10) i += 2;
      else i += 1;

      let indent = 0;
      while (i < len && (text.charCodeAt(i) === 32 || text.charCodeAt(i) === 9)) {
        indent += text.charCodeAt(i) === 9 ? 2 : 1;
        i += 1;
      }
      tokens += indent <= 8 ? 0.65 : 0.65 + Math.ceil((indent - 8) / 8);
      continue;
    }

    // Inline horizontal whitespace runs
    if (code === 32 || code === 9) {
      let run = 0;
      while (i < len && (text.charCodeAt(i) === 32 || text.charCodeAt(i) === 9)) {
        run += text.charCodeAt(i) === 9 ? 2 : 1;
        i += 1;
      }
      if (run > 2) {
        tokens += Math.ceil(run / 6);
      }
      continue;
    }

    // ASCII letters / identifiers (handles camelCase and snake_case smoothly)
    if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95) {
      const start = i;
      let subChunks = 1;
      let prevLower = code >= 97 && code <= 122;
      i += 1;
      while (i < len) {
        const c = text.charCodeAt(i);
        const isUpper = c >= 65 && c <= 90;
        const isLower = c >= 97 && c <= 122;
        const isDigit = c >= 48 && c <= 57;
        const isUnder = c === 95;
        if (!isUpper && !isLower && !isDigit && !isUnder) break;
        if ((isUpper && prevLower) || isUnder) {
          subChunks += 1;
        }
        prevLower = isLower;
        i += 1;
      }
      const wordLen = i - start;
      tokens += Math.max(1, wordLen / 5.2 + (subChunks - 1) * 0.42);
      continue;
    }

    // Numbers (BPE groups up to 3 digits per token)
    if (code >= 48 && code <= 57) {
      const start = i;
      while (i < len && text.charCodeAt(i) >= 48 && text.charCodeAt(i) <= 57) {
        i += 1;
      }
      tokens += Math.ceil((i - start) / 3);
      continue;
    }

    // CJK Unified Ideographs, Hiragana, Katakana, Hangul
    if (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0x3040 && code <= 0x30ff) ||
      (code >= 0xac00 && code <= 0xd7af)
    ) {
      let cjkCount = 0;
      while (i < len) {
        const c = text.charCodeAt(i);
        if (
          (c >= 0x4e00 && c <= 0x9fff) ||
          (c >= 0x3400 && c <= 0x4dbf) ||
          (c >= 0x3040 && c <= 0x30ff) ||
          (c >= 0xac00 && c <= 0xd7af)
        ) {
          cjkCount += 1;
          i += 1;
        } else {
          break;
        }
      }
      tokens += cjkCount * 1.25;
      continue;
    }

    // ASCII punctuation / operator cluster (pairs like "=>", "()", '": ' merge in BPE)
    if (code >= 33 && code <= 126) {
      const start = i;
      while (i < len) {
        const c = text.charCodeAt(i);
        const isPunct =
          (c >= 33 && c <= 47) ||
          (c >= 58 && c <= 64) ||
          (c >= 91 && c <= 94) ||
          c === 96 ||
          (c >= 123 && c <= 126);
        if (!isPunct) break;
        i += 1;
      }
      const pLen = i - start;
      tokens += Math.max(0.55, pLen * 0.52);
      continue;
    }

    // Emoji / surrogate pairs / other UTF-8 multibyte chars
    if (code >= 0xd800 && code <= 0xdbff) {
      i += 2;
      tokens += 2;
    } else {
      i += 1;
      tokens += 1;
    }
  }

  return Math.max(1, Math.round(tokens));
}

export function formatTokenCount(tokens: number): string {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(2)}M`;
  if (tokens >= 10_000) return `${(tokens / 1_000).toFixed(1)}k`;
  if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(2)}k`;
  return String(tokens);
}

export function estimateCostUsd(tokens: number, costPerMillion: number): number {
  return (tokens / 1_000_000) * costPerMillion;
}
