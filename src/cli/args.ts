import type { CompressionMode, OutputFormat, PromptRecipeId } from '../core/types.js';

export type CliCommand = 'ui' | 'pack' | 'scan' | 'audit' | 'help' | 'version';

export interface ParsedCliArgs {
  command: CliCommand;
  targetDir: string;
  port: number;
  host: string;
  openBrowser: boolean;
  format: OutputFormat;
  outputFile?: string;
  copy: boolean;
  stdout: boolean;
  redact: boolean;
  compression: CompressionMode;
  includeTree: boolean;
  includeLineNumbers: boolean;
  includeGitDiff: boolean;
  gitDiffBase?: string;
  onlyChanged: boolean;
  include: string[];
  exclude: string[];
  maxTokens?: number;
  preset?: string;
  recipe: PromptRecipeId;
  customPrompt?: string;
  failOnSecrets: boolean;
  json: boolean;
  top: number;
}

const SUBCOMMANDS = new Set<CliCommand>(['ui', 'pack', 'scan', 'audit', 'help', 'version']);

export function parseCliArgs(argv: string[]): ParsedCliArgs {
  const args: ParsedCliArgs = {
    command: 'ui',
    targetDir: process.cwd(),
    port: 4321,
    host: '127.0.0.1',
    openBrowser: true,
    format: 'xml',
    copy: false,
    stdout: false,
    redact: true,
    compression: 'none',
    includeTree: true,
    includeLineNumbers: false,
    includeGitDiff: false,
    onlyChanged: false,
    include: [],
    exclude: [],
    recipe: 'none',
    failOnSecrets: false,
    json: false,
    top: 12,
  };

  let explicitCommand = false;
  const positional: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];

    if (token === '-h' || token === '--help') {
      args.command = 'help';
      return args;
    }
    if (token === '-v' || token === '--version') {
      args.command = 'version';
      return args;
    }

    if (!explicitCommand && positional.length === 0 && SUBCOMMANDS.has(token as CliCommand)) {
      args.command = token as CliCommand;
      explicitCommand = true;
      continue;
    }

    const nextValue = (): string => {
      const val = argv[i + 1];
      if (!val || val.startsWith('-')) {
        throw new Error(`Missing value for option ${token}`);
      }
      i += 1;
      return val;
    };

    switch (token) {
      case '-p':
      case '--port':
        args.port = Number.parseInt(nextValue(), 10) || 4321;
        break;
      case '--host':
        args.host = nextValue();
        break;
      case '--no-open':
        args.openBrowser = false;
        break;
      case '-f':
      case '--format': {
        const val = nextValue().toLowerCase();
        if (val === 'xml' || val === 'markdown' || val === 'md' || val === 'json' || val === 'plain') {
          args.format = val === 'md' ? 'markdown' : val;
        } else {
          throw new Error(`Unsupported format "${val}". Use: xml, markdown, json, plain.`);
        }
        break;
      }
      case '-o':
      case '--output':
        args.outputFile = nextValue();
        if (!explicitCommand) args.command = 'pack';
        break;
      case '-c':
      case '--copy':
        args.copy = true;
        if (!explicitCommand) args.command = 'pack';
        break;
      case '--stdout':
        args.stdout = true;
        if (!explicitCommand) args.command = 'pack';
        break;
      case '--no-redact':
        args.redact = false;
        break;
      case '--redact':
        args.redact = true;
        break;
      case '--compress': {
        const next = argv[i + 1];
        if (next === 'compact' || next === 'outline' || next === 'none') {
          args.compression = next;
          i += 1;
        } else {
          args.compression = 'compact';
        }
        break;
      }
      case '--outline':
        args.compression = 'outline';
        break;
      case '--no-tree':
        args.includeTree = false;
        break;
      case '--line-numbers':
      case '-n':
        args.includeLineNumbers = true;
        break;
      case '--diff': {
        args.includeGitDiff = true;
        const maybeRef = argv[i + 1];
        if (maybeRef && !maybeRef.startsWith('-')) {
          args.gitDiffBase = maybeRef;
          i += 1;
        }
        break;
      }
      case '--changed':
        args.onlyChanged = true;
        break;
      case '-i':
      case '--include':
        args.include.push(...nextValue().split(',').map((s) => s.trim()).filter(Boolean));
        break;
      case '-e':
      case '--exclude':
        args.exclude.push(...nextValue().split(',').map((s) => s.trim()).filter(Boolean));
        break;
      case '--max-tokens':
        args.maxTokens = Number.parseInt(nextValue(), 10) || undefined;
        break;
      case '--preset':
        args.preset = nextValue();
        break;
      case '--recipe': {
        const val = nextValue() as PromptRecipeId;
        args.recipe = val;
        break;
      }
      case '--prompt':
        args.customPrompt = nextValue();
        break;
      case '--fail-on-secrets':
        args.failOnSecrets = true;
        break;
      case '--json':
        args.json = true;
        break;
      case '--top':
        args.top = Math.max(3, Number.parseInt(nextValue(), 10) || 12);
        break;
      default:
        if (token.startsWith('-')) {
          throw new Error(`Unknown option: ${token}`);
        }
        positional.push(token);
        break;
    }
  }

  if (positional.length > 0) {
    args.targetDir = positional[0];
  }

  return args;
}

export function getHelpText(version: string): string {
  return `
TokTreemap v${version} — Visual AI Context Packer, Token Treemap & Secret Shield

USAGE
  toktreemap [dir] [options]          Launch interactive local Web UI (default)
  toktreemap pack [dir] [options]     Pack repository context via CLI
  toktreemap scan [dir] [options]     Inspect token footprint & LLM window fit in terminal
  toktreemap audit [dir] [options]    Scan for hardcoded API keys, tokens & secrets

PACK OPTIONS
  -f, --format <type>     Output format: xml | markdown | json | plain (default: xml)
  -o, --output <file>     Write packed context to a file
  -c, --copy              Copy packed context directly to system clipboard
  --stdout                Print packed context to stdout (pipe-friendly)
  -i, --include <glob>    Include only matching globs (repeatable / comma-separated)
  -e, --exclude <glob>    Exclude matching globs (repeatable / comma-separated)
  --changed               Include only git-modified / untracked files
  --diff [ref]            Embed redacted git diff (optionally against <ref>)
  --compress [mode]       Token compression: compact (strip comments) | outline (signatures)
  --outline               Shorthand for --compress outline
  --no-redact             Disable automatic secret redaction (NOT recommended)
  --no-tree               Omit directory tree header
  -n, --line-numbers      Prefix code lines with line numbers
  --max-tokens <n>        Stop adding files once token budget is reached
  --preset <name>         Load a named preset from .toktreemap.json
  --recipe <id>           Prepend prompt recipe (bug-hunt|code-review|architecture|refactor|unit-tests)
  --prompt <text>         Prepend custom instructions

UI & AUDIT OPTIONS
  -p, --port <port>       Local Web UI port (default: 4321)
  --no-open               Start Web UI without auto-opening the browser
  --fail-on-secrets       Exit with code 1 if any secret is detected (CI / pre-commit)
  --json                  Output scan/audit results as JSON
  --top <n>               Number of top token-consuming files to list (default: 12)
  -h, --help              Show this help message
  -v, --version           Show version

EXAMPLES
  toktreemap                                    Open interactive Token Treemap UI
  toktreemap pack --copy --compress compact     Pack, redact secrets & copy to clipboard
  toktreemap pack --changed --diff -c           Pack only git changes + diff for quick PR review
  toktreemap scan                               Show terminal token treemap & LLM budget fit
  toktreemap audit --fail-on-secrets            Run secret audit in CI pipelines
`.trim();
}
