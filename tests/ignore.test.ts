import { describe, expect, it } from 'vitest';
import { IgnoreMatcher, isLikelyBinaryBuffer, matchesGlobList } from '../src/core/ignore.js';

describe('IgnoreMatcher & globs', () => {
  it('ignores default build directories and lockfiles', () => {
    const matcher = new IgnoreMatcher();
    expect(matcher.shouldIgnore('node_modules', true)).toBe(true);
    expect(matcher.shouldIgnore('dist', true)).toBe(true);
    expect(matcher.shouldIgnore('package-lock.json', false)).toBe(true);
    expect(matcher.shouldIgnore('src/app.ts', false)).toBe(false);
    // .env should NOT be hidden by default so secret shield can inspect it
    expect(matcher.shouldIgnore('.env', false)).toBe(false);
  });

  it('supports .gitignore rules with negation, anchored paths, and directory rules', () => {
    const matcher = new IgnoreMatcher();
    matcher.addRules(`
# Comments are ignored
*.log
!important.log
/root-only.txt
logs/
sub/*.tmp
`);

    expect(matcher.shouldIgnore('debug.log', false)).toBe(true);
    expect(matcher.shouldIgnore('nested/debug.log', false)).toBe(true);
    expect(matcher.shouldIgnore('important.log', false)).toBe(false);

    expect(matcher.shouldIgnore('root-only.txt', false)).toBe(true);
    expect(matcher.shouldIgnore('nested/root-only.txt', false)).toBe(false);

    expect(matcher.shouldIgnore('logs', true)).toBe(true);
    expect(matcher.shouldIgnore('logs/access.txt', false)).toBe(true);

    expect(matcher.shouldIgnore('sub/cache.tmp', false)).toBe(true);
    expect(matcher.shouldIgnore('other/cache.tmp', false)).toBe(false);
  });

  it('supports include and exclude glob filters', () => {
    const matcher = new IgnoreMatcher({
      include: ['src/**/*.ts'],
      exclude: ['**/*.test.ts'],
    });
    expect(matcher.matchesIncludeFilter('src/core/index.ts')).toBe(true);
    expect(matcher.matchesIncludeFilter('docs/readme.md')).toBe(false);
    expect(matcher.shouldIgnore('src/core/index.test.ts', false)).toBe(true);
    expect(matcher.shouldIgnore('src/core/index.ts', false)).toBe(false);
  });

  it('detects binary buffers via null bytes and non-printable ratio', () => {
    expect(isLikelyBinaryBuffer(Buffer.from('const x = 42;\nconsole.log("你好");', 'utf8'))).toBe(
      false,
    );
    expect(isLikelyBinaryBuffer(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x0a]))).toBe(true);
  });

  it('matchesGlobList handles basename and path patterns', () => {
    expect(matchesGlobList('src/utils/helper.ts', ['*.ts'])).toBe(true);
    expect(matchesGlobList('src/utils/helper.ts', ['src/**/*.ts'])).toBe(true);
    expect(matchesGlobList('src/utils/helper.ts', ['web/**'])).toBe(false);
  });
});
