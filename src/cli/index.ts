#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  formatTokenCount,
  loadConfigFile,
  packRepository,
  scanRepository,
} from '../core/index.js';
import { startLocalServer } from '../server/api.js';
import { copyToClipboard } from '../server/clipboard.js';
import { getHelpText, parseCliArgs } from './args.js';
import { c, renderAuditReport, renderPackSummary, renderScanReport } from './terminal.js';

function readPackageVersion(): string {
  try {
    const currentFile = fileURLToPath(import.meta.url);
    const pkgPath = path.resolve(path.dirname(currentFile), '..', '..', 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { version?: string };
    return pkg.version ?? '1.0.0';
  } catch {
    return '1.0.0';
  }
}

function openUrlInBrowser(url: string): void {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    // Non-fatal if running in a headless terminal
  }
}

async function main(): Promise<void> {
  const version = readPackageVersion();
  const parsed = parseCliArgs(process.argv.slice(2));

  if (parsed.command === 'help') {
    console.log(getHelpText(version));
    return;
  }

  if (parsed.command === 'version') {
    console.log(`toktreemap v${version}`);
    return;
  }

  const rootDir = path.resolve(parsed.targetDir);
  if (!fs.existsSync(rootDir) || !fs.statSync(rootDir).isDirectory()) {
    console.error(c.red(`Error: Directory does not exist: ${rootDir}`));
    process.exit(1);
  }

  if (parsed.command === 'scan') {
    const scan = scanRepository({
      rootDir,
      include: parsed.include,
      exclude: parsed.exclude,
    });
    if (parsed.json) {
      console.log(JSON.stringify(scan, null, 2));
    } else {
      console.log(renderScanReport(scan, parsed.top));
    }
    return;
  }

  if (parsed.command === 'audit') {
    const scan = scanRepository({
      rootDir,
      include: parsed.include,
      exclude: parsed.exclude,
    });
    if (parsed.json) {
      console.log(
        JSON.stringify(
          {
            repoName: scan.repoName,
            filesScanned: scan.totals.files,
            totalSecrets: scan.totals.totalSecrets,
            secretsBySeverity: scan.totals.secretsBySeverity,
            findings: scan.secrets,
          },
          null,
          2,
        ),
      );
    } else {
      console.log(renderAuditReport(scan));
    }
    if (parsed.failOnSecrets && scan.totals.totalSecrets > 0) {
      process.exit(1);
    }
    return;
  }

  if (parsed.command === 'pack') {
    const startMs = Date.now();
    const config = loadConfigFile(rootDir);
    const matchedPreset = parsed.preset
      ? config.presets.find((p) => p.name === parsed.preset)
      : undefined;

    if (parsed.preset && !matchedPreset) {
      console.error(c.red(`Error: Preset "${parsed.preset}" not found in .toktreemap.json`));
      process.exit(1);
    }

    const scan = scanRepository({
      rootDir,
      include: parsed.include.length > 0 ? parsed.include : matchedPreset?.include,
      exclude: parsed.exclude.length > 0 ? parsed.exclude : matchedPreset?.exclude,
    });

    let selectedFiles = matchedPreset?.files;
    if (parsed.onlyChanged) {
      const changedSet = new Set(scan.git.changedFiles);
      selectedFiles = scan.files.filter((f) => changedSet.has(f.path)).map((f) => f.path);
    }

    const result = packRepository({
      rootDir,
      scanResult: scan,
      files: selectedFiles,
      format: parsed.format ?? matchedPreset?.format ?? 'xml',
      redact: parsed.redact,
      compression:
        parsed.compression !== 'none' ? parsed.compression : (matchedPreset?.compression ?? 'none'),
      includeTree: parsed.includeTree,
      includeLineNumbers: parsed.includeLineNumbers,
      includeGitDiff: parsed.includeGitDiff || Boolean(matchedPreset?.includeGitDiff),
      gitDiffBase: parsed.gitDiffBase,
      promptRecipe: parsed.recipe !== 'none' ? parsed.recipe : matchedPreset?.promptRecipe,
      customPrompt: parsed.customPrompt ?? matchedPreset?.customPrompt,
      maxTokens: parsed.maxTokens,
    });

    if (parsed.stdout) {
      process.stdout.write(result.output);
      return;
    }

    const destinations: string[] = [];
    if (parsed.copy) {
      const ok = copyToClipboard(result.output);
      destinations.push(ok ? 'System Clipboard' : 'Clipboard (failed — use -o <file>)');
    }

    if (parsed.outputFile) {
      const outPath = path.resolve(parsed.outputFile);
      fs.writeFileSync(outPath, result.output, 'utf8');
      destinations.push(outPath);
    } else if (!parsed.copy) {
      // Default output file if neither --copy nor --stdout nor -o was passed
      const ext =
        result.format === 'xml'
          ? 'xml'
          : result.format === 'markdown'
            ? 'md'
            : result.format === 'json'
              ? 'json'
              : 'txt';
      const defaultPath = path.resolve(rootDir, `toktreemap-context.${ext}`);
      fs.writeFileSync(defaultPath, result.output, 'utf8');
      destinations.push(defaultPath);
    }

    console.log(renderPackSummary(result, destinations.join(' + '), Date.now() - startMs));
    return;
  }

  // Default: Launch interactive Local Web UI
  const running = await startLocalServer({
    rootDir,
    port: parsed.port,
    host: parsed.host,
    include: parsed.include,
    exclude: parsed.exclude,
  });

  const scan = scanRepository({
    rootDir,
    include: parsed.include,
    exclude: parsed.exclude,
  });

  console.log('');
  console.log(`${c.bold(c.cyan('◈ TokTreemap'))} ${c.dim(`v${version}`)} — Local AI Context Studio`);
  console.log(c.gray('─'.repeat(56)));
  console.log(`  Repository : ${c.bold(scan.repoName)}${scan.git.branch ? c.dim(` (${scan.git.branch})`) : ''}`);
  console.log(
    `  Footprint  : ${c.bold(String(scan.totals.files))} files · ` +
      `${c.bold(c.emerald(formatTokenCount(scan.totals.totalTokens)))} tokens · ` +
      `${
        scan.totals.totalSecrets > 0
          ? c.amber(`🛡 ${scan.totals.totalSecrets} secret(s) detected`)
          : c.emerald('🛡 0 secrets')
      }`,
  );
  console.log(`  Local UI   : ${c.bold(c.cyan(running.url))} ${c.dim('(127.0.0.1 only)')}`);
  console.log(`  ${c.dim('Press Ctrl+C to stop.')}`);
  console.log('');

  if (parsed.openBrowser) {
    openUrlInBrowser(running.url);
  }

  const shutdown = async () => {
    await running.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(c.red(`Error: ${err instanceof Error ? err.message : String(err)}`));
  process.exit(1);
});
