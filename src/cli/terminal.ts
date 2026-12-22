import {
  LLM_MODELS,
  estimateCostUsd,
  formatTokenCount,
  type PackResult,
  type RepoScanResult,
} from '../core/index.js';

const supportsColor = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;

const paint = (code: string, text: string): string =>
  supportsColor ? `\x1b[${code}m${text}\x1b[0m` : text;

export const c = {
  bold: (s: string) => paint('1', s),
  dim: (s: string) => paint('2', s),
  cyan: (s: string) => paint('36', s),
  emerald: (s: string) => paint('32', s),
  amber: (s: string) => paint('33', s),
  red: (s: string) => paint('31', s),
  magenta: (s: string) => paint('35', s),
  gray: (s: string) => paint('90', s),
};

function bar(ratio: number, width = 20): string {
  const clamped = Math.max(0, Math.min(1, ratio));
  const filled = Math.round(clamped * width);
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

export function renderScanReport(scan: RepoScanResult, topN = 12): string {
  const lines: string[] = [];
  const branchTag = scan.git.branch ? c.dim(` (${scan.git.branch})`) : '';

  lines.push('');
  lines.push(
    `${c.bold(c.cyan('◈ TokTreemap Scan'))}  ${c.bold(scan.repoName)}${branchTag}  ${c.dim(`${scan.durationMs}ms`)}`,
  );
  lines.push(c.gray('─'.repeat(68)));

  lines.push(
    `  Files: ${c.bold(String(scan.totals.files))} ${c.dim(`(${scan.totals.skippedFiles} ignored)`)}   ` +
      `Tokens: ${c.bold(c.emerald(formatTokenCount(scan.totals.totalTokens)))}   ` +
      `Lines: ${c.bold(scan.totals.totalLines.toLocaleString())}   ` +
      `Secrets: ${
        scan.totals.totalSecrets > 0
          ? c.bold(c.red(`${scan.totals.totalSecrets} found`))
          : c.emerald('0 (clean)')
      }`,
  );
  lines.push('');

  // LLM Context Window Fit
  lines.push(c.bold('  LLM Context Window Fit'));
  for (const model of LLM_MODELS.slice(0, 4)) {
    const ratio = scan.totals.totalTokens / model.contextWindow;
    const pct = Math.min(999, Math.round(ratio * 100));
    const meter = bar(ratio, 22);
    const coloredMeter =
      ratio > 1 ? c.red(meter) : ratio > 0.75 ? c.amber(meter) : c.emerald(meter);
    const cost = estimateCostUsd(scan.totals.totalTokens, model.inputCostPerMillion);
    const label = model.name.padEnd(26);
    lines.push(
      `  ${label} ${coloredMeter}  ${String(pct).padStart(3)}%  ${c.dim(`~$${cost.toFixed(4)}/req`)}`,
    );
  }
  lines.push('');

  // Top token-heavy files
  const sorted = [...scan.files].sort((a, b) => b.tokens - a.tokens).slice(0, topN);
  const maxFileTokens = sorted[0]?.tokens ?? 1;

  lines.push(c.bold(`  Top ${sorted.length} Files by Token Footprint`));
  for (const file of sorted) {
    const share = scan.totals.totalTokens > 0 ? (file.tokens / scan.totals.totalTokens) * 100 : 0;
    const miniBar = c.cyan(bar(file.tokens / maxFileTokens, 12));
    const tokStr = formatTokenCount(file.tokens).padStart(7);
    const pctStr = `${share.toFixed(1)}%`.padStart(5);
    const shield = file.secretsCount > 0 ? c.red(` ⚠ ${file.secretsCount}`) : '';
    lines.push(`  ${miniBar} ${c.bold(tokStr)} ${c.dim(pctStr)}  ${file.path}${shield}`);
  }

  if (scan.totals.totalSecrets > 0) {
    lines.push('');
    lines.push(
      `  ${c.amber('🛡 Secret Shield:')} ${scan.totals.totalSecrets} potential secret(s) detected ` +
        `(${c.red(`${scan.totals.secretsBySeverity.critical} critical`)}, ` +
        `${c.amber(`${scan.totals.secretsBySeverity.high} high`)}, ` +
        `${c.dim(`${scan.totals.secretsBySeverity.medium} medium`)}). ` +
        `Run ${c.cyan('toktreemap audit')} for details.`,
    );
  }

  lines.push('');
  return lines.join('\n');
}

export function renderAuditReport(scan: RepoScanResult): string {
  const lines: string[] = [];
  lines.push('');
  lines.push(`${c.bold(c.cyan('🛡 TokTreemap Secret Audit'))}  ${c.bold(scan.repoName)}`);
  lines.push(c.gray('─'.repeat(68)));

  if (scan.secrets.length === 0) {
    lines.push(`  ${c.emerald('✓ No hardcoded secrets or credentials detected')} across ${scan.totals.files} files.`);
    lines.push('');
    return lines.join('\n');
  }

  lines.push(
    `  Found ${c.bold(c.red(String(scan.secrets.length)))} potential secret(s): ` +
      `${c.red(`${scan.totals.secretsBySeverity.critical} critical`)} · ` +
      `${c.amber(`${scan.totals.secretsBySeverity.high} high`)} · ` +
      `${c.dim(`${scan.totals.secretsBySeverity.medium} medium`)}`,
  );
  lines.push('');

  for (const finding of scan.secrets) {
    const sevBadge =
      finding.severity === 'critical'
        ? c.red('CRIT')
        : finding.severity === 'high'
          ? c.amber('HIGH')
          : c.magenta('MED ');
    lines.push(
      `  [${sevBadge}] ${c.bold(finding.ruleName)}  ${c.cyan(`${finding.filePath}:${finding.line}`)}`,
    );
    lines.push(`         ${c.dim(finding.linePreview)}`);
  }

  lines.push('');
  lines.push(
    `  ${c.dim('Tip: All findings above are automatically replaced with [REDACTED:...] when packing with toktreemap.')}`,
  );
  lines.push('');
  return lines.join('\n');
}

export function renderPackSummary(
  result: PackResult,
  destination: string,
  durationMs: number,
): string {
  const lines: string[] = [];
  lines.push('');
  lines.push(`${c.bold(c.emerald('✓ Context Packed'))}  ${c.dim(`(${durationMs}ms)`)}`);
  lines.push(
    `  Destination : ${c.cyan(destination)}\n` +
      `  Format      : ${c.bold(result.format.toUpperCase())}\n` +
      `  Files       : ${c.bold(String(result.stats.packedFiles))}` +
      (result.truncatedFiles.length > 0
        ? c.amber(` (${result.truncatedFiles.length} skipped by --max-tokens)`)
        : '') +
      `\n` +
      `  Tokens      : ${c.bold(c.emerald(formatTokenCount(result.stats.totalTokens)))}` +
      (result.stats.savedTokensByCompression > 0
        ? c.dim(` (saved ${formatTokenCount(result.stats.savedTokensByCompression)} via compression)`)
        : '') +
      `\n` +
      `  Secret Shield: ${
        result.stats.redactedSecretsCount > 0
          ? c.amber(`${result.stats.redactedSecretsCount} secret(s) redacted automatically`)
          : c.emerald('Clean (0 secrets exposed)')
      }`,
  );
  lines.push('');
  return lines.join('\n');
}
