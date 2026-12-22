import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseCliArgs } from '../src/cli/args.js';
import { startLocalServer, type RunningServer } from '../src/server/api.js';

const FAKE_OPENAI = 'sk-proj-' + 'ZxCvBn0987654321MnBvCx1234567890AsDf';

describe('local API server & CLI args', () => {
  let tmpDir: string;
  let running: RunningServer;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'toktreemap-srv-'));
    fs.mkdirSync(path.join(tmpDir, 'src'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, 'src', 'app.ts'),
      `export const apiKey = "${FAKE_OPENAI}";\nexport const run = () => 1;\n`,
    );
    fs.writeFileSync(
      path.join(tmpDir, 'src', 'main.ts'),
      `import { run } from './app.js';\nrun();\n`,
    );

    running = await startLocalServer({ rootDir: tmpDir, port: 0, host: '127.0.0.1' });
  });

  afterAll(async () => {
    await running.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('serves /api/scan, /api/file (with redaction & traversal guard), /api/pack, /api/deps, /api/presets', async () => {
    const scanRes = await fetch(`${running.url}/api/scan`);
    expect(scanRes.status).toBe(200);
    const scanData = (await scanRes.json()) as {
      scan: { files: Array<{ path: string }>; totals: { totalSecrets: number } };
    };
    expect(scanData.scan.files.length).toBe(2);
    expect(scanData.scan.totals.totalSecrets).toBe(1);

    // File preview redacts secrets by default
    const fileRes = await fetch(`${running.url}/api/file?path=src/app.ts&redact=1`);
    expect(fileRes.status).toBe(200);
    const fileData = (await fileRes.json()) as { content: string };
    expect(fileData.content).not.toContain(FAKE_OPENAI);
    expect(fileData.content).toContain('[REDACTED:OPENAI_KEY#1]');

    // Path traversal attempt is blocked with 403
    const traversal = await fetch(`${running.url}/api/file?path=../../etc/passwd`);
    expect(traversal.status).toBe(403);

    // Cross-origin POST is blocked with 403
    const evilPost = await fetch(`${running.url}/api/pack`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example.com',
      },
      body: JSON.stringify({ files: ['src/app.ts'] }),
    });
    expect(evilPost.status).toBe(403);

    // Pack endpoint
    const packRes = await fetch(`${running.url}/api/pack`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ files: ['src/app.ts'], format: 'markdown', redact: true }),
    });
    expect(packRes.status).toBe(200);
    const packData = (await packRes.json()) as { output: string };
    expect(packData.output).toContain('[REDACTED:OPENAI_KEY#1]');

    // Dependency expansion endpoint
    const depsRes = await fetch(`${running.url}/api/deps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ files: ['src/main.ts'], depth: 1, direction: 'imports' }),
    });
    const depsData = (await depsRes.json()) as { files: string[] };
    expect(new Set(depsData.files)).toEqual(new Set(['src/main.ts', 'src/app.ts']));

    // Save & delete preset
    const saveRes = await fetch(`${running.url}/api/presets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'core', files: ['src/app.ts'], format: 'xml' }),
    });
    expect(saveRes.status).toBe(200);
    const saved = (await saveRes.json()) as { presets: Array<{ name: string }> };
    expect(saved.presets.some((p) => p.name === 'core')).toBe(true);

    const delRes = await fetch(`${running.url}/api/presets?name=core`, { method: 'DELETE' });
    expect(delRes.status).toBe(200);
    const deleted = (await delRes.json()) as { presets: Array<{ name: string }> };
    expect(deleted.presets.some((p) => p.name === 'core')).toBe(false);
  });

  it('parses CLI arguments cleanly', () => {
    const a = parseCliArgs(['pack', './repo', '-f', 'md', '-c', '--compress', 'outline', '--diff', 'main']);
    expect(a.command).toBe('pack');
    expect(a.targetDir).toBe('./repo');
    expect(a.format).toBe('markdown');
    expect(a.copy).toBe(true);
    expect(a.compression).toBe('outline');
    expect(a.includeGitDiff).toBe(true);
    expect(a.gitDiffBase).toBe('main');

    const b = parseCliArgs(['audit', '--fail-on-secrets', '--json']);
    expect(b.command).toBe('audit');
    expect(b.failOnSecrets).toBe(true);
    expect(b.json).toBe(true);
  });
});
