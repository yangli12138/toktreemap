# Changelog

All notable changes to **TokTreemap** will be documented in this file.

## [1.0.0] - 2026-12-22

### Added
- **Interactive Squarified Token Treemap**: Visual drill-down explorer colored by Language, Selection State, or Secret Risk with breadcrumb navigation and hover HUD.
- **Automatic Secret & PII Shield (ON by default)**: 24 built-in detection rules (AWS, GCP, OpenAI, Anthropic, GitHub, GitLab, Stripe, Slack, Private Keys, DB URLs, JWTs, `.env` secrets, and high-entropy assignments) plus custom regex rules and deterministic `[REDACTED:RULE#N]` placeholders.
- **Multi-Language Dependency Expansion (`+Deps`)**: Static import resolution for JS/TS (including NodeNext & `@/` aliases), Python, Go, Rust, C/C++, and CSS/SCSS.
- **Smart Token Compression**: `compact` mode (safe comment & blank-line stripping) and `outline` mode (architectural signature skeleton).
- **4 Output Formats & 6 Prompt Recipes**: Claude XML, Markdown, JSON, Plain Text, plus Git Diff embedding and `.toktreemap.json` saved presets.
- **Full CLI Suite**: `toktreemap`, `toktreemap pack`, `toktreemap scan`, and `toktreemap audit --fail-on-secrets`.
- **Zero Runtime Dependencies**: Lightweight, cross-platform (Windows/macOS/Linux), bilingual (English & 中文) UI with Dark/Light modes.
