# Contributing to TokTreemap

Thank you for your interest in contributing to **TokTreemap**!

## Design Principles

1. **Zero Runtime Dependencies**: Keep `package.json` free of `dependencies` so `npx toktreemap` installs fast and stays portable across Windows, macOS, and Linux.
2. **Local-First & Privacy-First**: Never send source code to external servers. Local HTTP endpoints must stay bound to `127.0.0.1` by default and guard against path traversal and cross-origin requests.
3. **Low False-Positive Secret Detection**: Every new rule in `src/core/redactor.ts` should come with both positive and false-positive (placeholder) unit tests in `tests/redactor.test.ts`.

## Local Development

```bash
git clone https://github.com/yangli12138/toktreemap.git
cd toktreemap
npm install

# Run tests
npm test

# Typecheck core + web UI
npm run typecheck

# Build CLI + Web UI bundle
npm run build

# Run against this repo
node dist/cli/index.js
```

For live frontend hot-reloading while developing the Web UI:

```bash
# Terminal 1: Start local API server
node dist/cli/index.js --no-open

# Terminal 2: Start Vite dev server (proxies /api to 127.0.0.1:4321)
npm run dev:web
```

## Areas Welcome for PRs

- Additional secret detection rules (with high precision & entropy checks)
- Additional language import resolvers in `src/core/deps.ts`
- Additional compression/outline language heuristics in `src/core/compressor.ts`
- UI localization & accessibility enhancements
