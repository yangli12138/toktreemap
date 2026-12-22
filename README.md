<div align="center">

<img src="web/public/favicon.svg" alt="TokTreemap Logo" width="72" height="72" />

# TokTreemap

**Visual AI Context Packer, Interactive Token Treemap & Automatic Secret Shield**

*See your codebase's exact token footprint, strip leaked credentials automatically, and pack surgical context for Claude, ChatGPT, Gemini, DeepSeek, or any LLM — in one command.*

[English](README.md) · [简体中文](README_zh.md)

[![npm version](https://img.shields.io/npm/v/toktreemap?color=10b981)](https://www.npmjs.com/package/toktreemap)
[![npm downloads](https://img.shields.io/npm/dm/toktreemap?color=6366f1)](https://www.npmjs.com/package/toktreemap)
[![CI](https://github.com/yangli12138/toktreemap/actions/workflows/ci.yml/badge.svg)](https://github.com/yangli12138/toktreemap/actions/workflows/ci.yml)
[![Zero Dependencies](https://img.shields.io/badge/runtime%20deps-0-06b6d4.svg)](#why-toktreemap)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)](package.json)

<br />

<img src="docs/screenshot.png" alt="TokTreemap Interactive Token Treemap & Secret Shield UI" width="100%" />

</div>

---

## Why TokTreemap?

Every developer pasting code into ChatGPT, Claude, DeepSeek, or Gemini runs into the same three headaches:

1. **Blind token explosions** — You pack a repo and blow past 128K tokens because one forgotten fixture JSON or legacy directory ate 60% of your budget.
2. **Accidental secret leaks** — Hardcoded API keys, `.env` passwords, database URLs, or private keys slip into your clipboard and straight into an external LLM prompt.
3. **Tedious cherry-picking** — Manually hunting down every imported file and its callers for a bug fix wastes minutes every time.

**TokTreemap** solves all three locally in **zero config** and **zero runtime dependencies**:

- **Interactive Squarified Token Treemap**: Think *WizTree / SpaceSniffer for LLM tokens*. Spot token hogs in 1 second, double-click folders to drill down, click tiles to toggle inclusion, color-code by **Language**, **Selection**, or **Secret Risk**.
- **Built-in Secret & PII Shield (ON by default)**: 24 high-precision detection rules (AWS, GCP, OpenAI, Anthropic, GitHub, GitLab, Stripe, Slack, PEM private keys, DB URLs, JWTs, `.env` secrets, high-entropy assignments) + custom regexes + deterministic `[REDACTED:RULE#N]` placeholders.
- **One-Click Dependency Expansion (`+Deps`)**: Automatically pulls in 1-hop / 2-hop imports and importers across TypeScript/JavaScript, Python, Go, Rust, C/C++, and CSS/SCSS.
- **Smart Token Compression**: Switch between **Full Code**, **Compact** (comment & blank-line stripping, saves ~20–35%), and **Outline** (architectural signatures skeleton, saves ~60–85%).
- **CLI + Local Web UI + Programmatic API**: Run interactively in the browser (`npx toktreemap`), script in CI/terminal (`npx toktreemap pack -c`), or guard PRs (`npx toktreemap audit --fail-on-secrets`).
- **100% Local & Privacy-Hardened**: Zero cloud calls, zero telemetry, zero runtime dependencies. Local HTTP API binds strictly to `127.0.0.1` with DNS-rebinding, cross-origin, and path-traversal guards.

---

## Quick Start

```bash
# 1. Launch interactive Token Treemap & Secret Shield Web UI
npx toktreemap

# 2. Pack entire repo, auto-redact secrets & copy directly to clipboard
npx toktreemap pack --copy

# 3. Pack only git-changed files + git diff for instant AI code review
npx toktreemap pack --changed --diff --recipe code-review --copy

# 4. Inspect token footprint & LLM context window fit right in your terminal
npx toktreemap scan

# 5. Audit repository for hardcoded credentials (exits 1 if found — CI ready)
npx toktreemap audit --fail-on-secrets
```

Or install globally:

```bash
npm install -g toktreemap
```

---

## Feature Comparison

| Feature | **TokTreemap** | Traditional CLI Packers | Manual Copy-Paste |
| --- | :---: | :---: | :---: |
| Interactive Squarified Token Treemap UI | ✅ | ❌ | ❌ |
| Built-in Secret Redaction (24 rules + custom regex) | ✅ (ON by default) | ⚠️ Limited / External | ❌ |
| Multi-language `+Deps` Import Expansion | ✅ | ❌ | ❌ |
| Compression Modes (`compact` + `outline` skeleton) | ✅ | ⚠️ Partial | ❌ |
| Live LLM Context Budget & Cost Estimator | ✅ | ⚠️ Basic | ❌ |
| Git Changed Filter + Redacted Git Diff Embedding | ✅ | ⚠️ Partial | ❌ |
| Named Reusable Presets (`.toktreemap.json`) | ✅ | ⚠️ Config only | ❌ |
| Bilingual Web UI (English / 中文) + Dark/Light | ✅ | ❌ | ❌ |
| Zero Runtime Dependencies (`npm` install instant) | ✅ (`0` deps) | ❌ | N/A |

---

## Terminal Preview

```text
◈ TokTreemap Scan  my-saas-app (main)  18ms
────────────────────────────────────────────────────────────────────
  Files: 48 (214 ignored)   Tokens: 34.8k   Lines: 4,210   Secrets: 2 found

  LLM Context Window Fit
  Claude Sonnet (200K)       ████░░░░░░░░░░░░░░░░░░   17%  ~$0.1044/req
  GPT-4o / o3 (128K)         ██████░░░░░░░░░░░░░░░░   27%  ~$0.0870/req
  DeepSeek V3 / R1 (128K)    ██████░░░░░░░░░░░░░░░░   27%  ~$0.0094/req
  Gemini 2.5 Pro (1M)        █░░░░░░░░░░░░░░░░░░░░░    3%  ~$0.0435/req

  Top 5 Files by Token Footprint
  ████████████    6.21k  17.8%  src/core/engine.ts
  █████████░░░    4.85k  13.9%  src/server/api.ts
  ██████░░░░░░    3.12k   9.0%  src/auth/oauth.ts ⚠ 1
  █████░░░░░░░    2.44k   7.0%  .env ⚠ 1
  ████░░░░░░░░    2.10k   6.0%  README.md
```

---

## CLI Reference

### Commands

| Command | Description |
| --- | --- |
| `toktreemap [dir]` | Launch the local Web UI studio (auto-opens browser) |
| `toktreemap pack [dir]` | Pack files into XML / Markdown / JSON / Plain text |
| `toktreemap scan [dir]` | Show token breakdown, LLM fit meter, and top files |
| `toktreemap audit [dir]` | Scan repository for hardcoded secrets & credentials |

### Options

| Flag | Description |
| --- | --- |
| `-f, --format <type>` | Output format: `xml` (default), `markdown` (`md`), `json`, `plain` |
| `-o, --output <file>` | Write packed context to a file |
| `-c, --copy` | Copy output directly to system clipboard (Win/macOS/Linux UTF-8 safe) |
| `--stdout` | Write packed context to stdout for shell piping |
| `-i, --include <glob>` | Include only matching globs (repeatable or comma-separated) |
| `-e, --exclude <glob>` | Exclude matching globs (repeatable or comma-separated) |
| `--changed` | Include only git-modified / untracked files |
| `--diff [ref]` | Embed redacted `git diff` (optionally against `<ref>`, e.g. `main`) |
| `--compress [mode]` | `compact` (strip comments & blank lines) or `outline` (signatures only) |
| `--outline` | Shorthand for `--compress outline` |
| `--no-redact` | Disable automatic secret redaction (not recommended) |
| `--no-tree` | Omit ASCII directory tree header |
| `-n, --line-numbers` | Prefix code lines with line numbers |
| `--max-tokens <n>` | Stop adding files once token budget is reached |
| `--preset <name>` | Load a saved preset from `.toktreemap.json` |
| `--recipe <id>` | Prepend prompt template (`bug-hunt`, `code-review`, `architecture`, `refactor`, `unit-tests`) |
| `--prompt <text>` | Prepend custom instructions |
| `-p, --port <port>` | Local Web UI port (default `4321`, auto-increments if busy) |
| `--no-open` | Start Web UI without auto-opening a browser tab |
| `--fail-on-secrets` | For `audit`: exit with code `1` if any secret is detected |
| `--json` | For `scan` / `audit`: print machine-readable JSON |

---

## Reusable Presets (`.toktreemap.json`)

Save named context slices right from the Web UI (**Presets** button) or commit a `.toktreemap.json` file for your team:

```json
{
  "version": 1,
  "exclude": ["fixtures/**", "**/*.snap"],
  "customRedactPatterns": ["INTERNAL_CORP_[A-Z0-9]{10}"],
  "presets": [
    {
      "name": "auth-flow",
      "description": "Core authentication & session modules",
      "files": ["src/auth/login.ts", "src/auth/jwt.ts", "src/middleware/guard.ts"],
      "format": "xml",
      "compression": "compact",
      "redact": true,
      "promptRecipe": "code-review"
    }
  ]
}
```

Then pack that exact slice anytime from your terminal:

```bash
npx toktreemap pack --preset auth-flow --copy
```

---

## Programmatic API

TokTreemap can also be imported directly as a zero-dependency Node.js / TypeScript library:

```ts
import { scanRepository, packRepository, scanSecretsInText } from 'toktreemap';

const scan = scanRepository({ rootDir: process.cwd() });
console.log(`Total tokens: ${scan.totals.totalTokens}, secrets: ${scan.totals.totalSecrets}`);

const packed = packRepository({
  rootDir: process.cwd(),
  format: 'xml',
  redact: true,
  compression: 'compact',
  promptRecipe: 'architecture',
});

console.log(packed.output);
```

---

## Secret Shield Rules

TokTreemap automatically detects and deterministically replaces secrets with `[REDACTED:<RULE>#<N>]` (so identical credentials keep consistent references for LLM reasoning without leaking real values):

- **Cloud & Infra**: AWS Access Key ID & Secret Access Key, Google Cloud / Firebase API Keys, DigitalOcean Tokens
- **AI Providers**: OpenAI (`sk-...`, `sk-proj-...`), Anthropic (`sk-ant-...`), Hugging Face (`hf_...`), Groq (`gsk_...`), Replicate (`r8_...`), xAI (`xai-...`)
- **Code & Registries**: GitHub PAT/OAuth (`ghp_`, `github_pat_`), GitLab (`glpat-`), npm (`npm_`), PyPI (`pypi-`)
- **Payments & Comms**: Stripe Live/Test & Webhook Keys, Slack Tokens & Webhooks, SendGrid, Twilio
- **Auth & Databases**: Multi-line PEM Private Keys (RSA/EC/OpenSSH/PGP), Database URLs with passwords (`postgres://`, `mysql://`, `mongodb+srv://`, `redis://`), JWTs, Hardcoded Bearer Tokens
- **Config & Generic**: `.env` sensitive variables (automatically ignores `.env.example` / `.env.sample`), high-entropy secret assignments (Shannon entropy filter + placeholder suppression), plus user-defined custom regexes.

---

## Security & Privacy

- **100% Local**: Everything runs on your machine — zero external network requests, zero analytics.
- **Loopback-Only Server**: Local Web UI binds exclusively to `127.0.0.1`.
- **Hardened Local API**: Enforces `Host` header validation (DNS-rebinding defense), `Origin` checks on mutating endpoints, and strict repository-root containment on file reads.

---

## Contributing

Contributions, new secret detection rules, language import parsers, and UI ideas are warmly welcome! See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
