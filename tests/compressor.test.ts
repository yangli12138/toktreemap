import { describe, expect, it } from 'vitest';
import { compressCode } from '../src/core/compressor.js';
import { estimateTokens } from '../src/core/tokenizer.js';

describe('code compressor', () => {
  it('strips comments in compact mode without corrupting URLs in strings', () => {
    const code = `
// Leading comment that should vanish
const endpoint = "https://api.example.com/v1"; // trailing comment

/* Multi-line
   block comment */
export function ping() {
  return endpoint;
}
`;
    const compact = compressCode('src/api.ts', code, 'compact');
    expect(compact).toContain('https://api.example.com/v1');
    expect(compact).not.toContain('Leading comment');
    expect(compact).not.toContain('trailing comment');
    expect(compact).not.toContain('block comment');
    expect(estimateTokens(compact)).toBeLessThan(estimateTokens(code));
  });

  it('extracts architectural outline in outline mode for larger files', () => {
    const bodyLines = Array.from({ length: 30 }, (_, i) => `  const step${i} = x + ${i};`).join('\n');
    const code = `
import { foo } from './foo.js';

export interface User {
  id: string;
}

export function processUser(x: number): number {
${bodyLines}
  return x;
}
`;
    const outline = compressCode('src/user.ts', code, 'outline');
    expect(outline).toContain("import { foo } from './foo.js';");
    expect(outline).toContain('export interface User');
    expect(outline).toContain('export function processUser');
    expect(outline).toContain('lines omitted');
    expect(estimateTokens(outline)).toBeLessThan(estimateTokens(code) * 0.5);
  });
});
