import { execFileSync } from 'node:child_process';
import type { GitInfo } from './types.js';
import { toPosixPath } from './ignore.js';

function runGit(rootDir: string, args: string[], timeoutMs = 4000): string | null {
  try {
    return execFileSync('git', args, {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: timeoutMs,
      maxBuffer: 8 * 1024 * 1024,
    });
  } catch {
    return null;
  }
}

export function getGitInfo(rootDir: string): GitInfo {
  const inside = runGit(rootDir, ['rev-parse', '--is-inside-work-tree']);
  if (!inside || inside.trim() !== 'true') {
    return {
      isGitRepo: false,
      branch: null,
      commitShort: null,
      changedFiles: [],
      statusMap: {},
    };
  }

  const branchRaw = runGit(rootDir, ['rev-parse', '--abbrev-ref', 'HEAD']);
  const commitRaw = runGit(rootDir, ['rev-parse', '--short', 'HEAD']);
  const statusRaw = runGit(rootDir, ['status', '--porcelain', '-uall']);

  const statusMap: Record<string, string> = {};
  const changedFiles: string[] = [];

  if (statusRaw) {
    for (const line of statusRaw.split(/\r?\n/)) {
      if (line.length < 4) continue;
      const code = line.slice(0, 2).trim() || 'M';
      let filePart = line.slice(3).trim();
      // Handle renames: "old -> new"
      const arrowIdx = filePart.indexOf(' -> ');
      if (arrowIdx >= 0) {
        filePart = filePart.slice(arrowIdx + 4);
      }
      // Strip surrounding quotes if git escaped path
      if (filePart.startsWith('"') && filePart.endsWith('"')) {
        filePart = filePart.slice(1, -1);
      }
      const norm = toPosixPath(filePart);
      if (norm) {
        statusMap[norm] = code;
        changedFiles.push(norm);
      }
    }
  }

  return {
    isGitRepo: true,
    branch: branchRaw ? branchRaw.trim() : null,
    commitShort: commitRaw ? commitRaw.trim() : null,
    changedFiles,
    statusMap,
  };
}

export function getGitDiff(rootDir: string, baseRef?: string, files?: string[]): string {
  const args = ['diff', '--no-color'];
  if (baseRef && /^[A-Za-z0-9._\-/~^]+$/.test(baseRef)) {
    args.push(baseRef);
  }
  if (files && files.length > 0 && files.length <= 200) {
    args.push('--', ...files);
  }

  const unstaged = runGit(rootDir, args) ?? '';
  const stagedArgs = ['diff', '--cached', '--no-color'];
  if (files && files.length > 0 && files.length <= 200) {
    stagedArgs.push('--', ...files);
  }
  const staged = baseRef ? '' : (runGit(rootDir, stagedArgs) ?? '');

  return [staged.trim(), unstaged.trim()].filter(Boolean).join('\n\n');
}
