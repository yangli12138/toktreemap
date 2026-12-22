import { describe, expect, it } from 'vitest';
import { estimateCostUsd, estimateTokens, formatTokenCount } from '../src/core/tokenizer.js';

describe('tokenizer', () => {
  it('returns 0 for empty text and reasonable counts for code & prose', () => {
    expect(estimateTokens('')).toBe(0);
    const tsCode = `
export function calculateTokenBudget(files: string[], maxTokens = 128000): number {
  return files.reduce((sum, f) => sum + f.length, 0);
}
`;
    const count = estimateTokens(tsCode);
    expect(count).toBeGreaterThan(20);
    expect(count).toBeLessThan(70);
  });

  it('accounts for CJK characters appropriately', () => {
    const zh = '人工智能代码上下文可视化打包与自动脱敏工具';
    const tokens = estimateTokens(zh);
    expect(tokens).toBeGreaterThanOrEqual(20);
    expect(tokens).toBeLessThanOrEqual(45);
  });

  it('formats token counts and estimates cost accurately', () => {
    expect(formatTokenCount(540)).toBe('540');
    expect(formatTokenCount(1450)).toBe('1.45k');
    expect(formatTokenCount(42300)).toBe('42.3k');
    expect(formatTokenCount(1_250_000)).toBe('1.25M');
    expect(estimateCostUsd(100_000, 3.0)).toBeCloseTo(0.3, 6);
  });
});
