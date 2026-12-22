import { spawnSync } from 'node:child_process';

/**
 * Cross-platform UTF-8 safe clipboard writer with zero runtime dependencies.
 */
export function copyToClipboard(text: string): boolean {
  const platform = process.platform;

  try {
    if (platform === 'darwin') {
      const res = spawnSync('pbcopy', [], { input: text, encoding: 'utf8', timeout: 5000 });
      return res.status === 0;
    }

    if (platform === 'win32') {
      // PowerShell Set-Clipboard reads UTF-8 cleanly via [Console]::InputEncoding
      const psScript =
        '[Console]::InputEncoding = [System.Text.Encoding]::UTF8; ' +
        '$raw = [Console]::In.ReadToEnd(); ' +
        'Set-Clipboard -Value $raw';
      const res = spawnSync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', psScript],
        { input: text, encoding: 'utf8', timeout: 8000 },
      );
      if (res.status === 0) return true;

      // Fallback to clip.exe
      const fallback = spawnSync('clip', [], { input: text, encoding: 'utf8', timeout: 5000 });
      return fallback.status === 0;
    }

    // Linux / BSD: try wl-copy (Wayland), then xclip, then xsel
    const linuxTools: Array<[string, string[]]> = [
      ['wl-copy', []],
      ['xclip', ['-selection', 'clipboard']],
      ['xsel', ['--clipboard', '--input']],
    ];
    for (const [cmd, args] of linuxTools) {
      const res = spawnSync(cmd, args, { input: text, encoding: 'utf8', timeout: 5000 });
      if (res.status === 0) return true;
    }
  } catch {
    return false;
  }

  return false;
}
