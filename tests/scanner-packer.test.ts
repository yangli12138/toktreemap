import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { packRepository, scanRepository } from '../src/core/index.js';

const SYNTHETIC_TOKEN = 'ghp_' + 'Z9y8X7w6V5u4T3s2R1q0P9o8N7m6L5k4J3i2';

describe('scanner & packer integration', () => {
  let tmpDir: string;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'toktreemap-test-'));
    fs.mkdirSync(path.join(tmpDir, 'src'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'ignored_dir'), { recursive: true });

    fs.writeFileSync(path.join(tmpDir, '.gitignore'), 'ignored_dir/\n*.log\n');
    fs.writeFileSync(path.join(tmpDir, 'ignored_dir', 'secret.ts'), 'export const nope = 1;\n');
    fs.writeFileSync(path.join(tmpDir, 'debug.log'), 'ignored log line\n');

    fs.writeFileSync(
      path.join(tmpDir, 'src', 'auth.ts'),
      `// Auth module\nexport const GH_TOKEN = "${SYNTHETIC_TOKEN}";\nexport function verify() { return true; }\n`,
    );
    fs.writeFileSync(
      path.join(tmpDir, 'src', 'index.ts'),
      `import { verify } from './auth.js';\nconsole.log(verify());\n`,
    );
    fs.writeFileSync(path.join(tmpDir, 'README.md'), '# Demo Project\n\nHello world.\n');
  });

  afterAll(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('scans repository respecting .gitignore, resolving deps, and detecting secrets', () => {
    const scan = scanRepository({ rootDir: tmpDir });
    const paths = scan.files.map((f) => f.path);

    expect(paths).toContain('src/auth.ts');
    expect(paths).toContain('src/index.ts');
    expect(paths).toContain('README.md');
    expect(paths).not.toContain('ignored_dir/secret.ts');
    expect(paths).not.toContain('debug.log');

    const indexEntry = scan.files.find((f) => f.path === 'src/index.ts')!;
    expect(indexEntry.imports).toEqual(['src/auth.ts']);

    const authEntry = scan.files.find((f) => f.path === 'src/auth.ts')!;
    expect(authEntry.importedBy).toEqual(['src/index.ts']);
    expect(authEntry.secretsCount).toBe(1);
    expect(scan.totals.totalSecrets).toBe(1);
  });

  it('packs repository in all 4 formats while redacting secrets automatically', () => {
    for (const format of ['xml', 'markdown', 'json', 'plain'] as const) {
      const res = packRepository({
        rootDir: tmpDir,
        format,
        redact: true,
        compression: 'compact',
        promptRecipe: 'code-review',
      });

      expect(res.output).not.toContain(SYNTHETIC_TOKEN);
      expect(res.output).toContain('[REDACTED:GITHUB_TOKEN#1]');
      expect(res.stats.redactedSecretsCount).toBe(1);
      expect(res.stats.packedFiles).toBe(4);

      if (format === 'json') {
        const parsed = JSON.parse(res.output) as { files: unknown[] };
        expect(parsed.files).toHaveLength(4);
      }
    }
  });
});
