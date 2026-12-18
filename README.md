# BNN Code — React Web Application

**Terminal-native AI coding agent powered by Binarized Neural Networks**

BNN Code is an interactive, browser-based coding agent and developer workstation rewritten in React and TypeScript. It ports the full capabilities of BNN Code into a modern web application:

- 📟 **Interactive Terminal REPL** — Ratatui & Crossterm-inspired command line console supporting all BNN commands (`explain`, `refactor`, `test`, `fix`, `commit`, `review`, `document`, `pi`, `rogue`, `init`, `stats`).
- 🔍 **Rogue Anomaly Detection Suite** — Full-spectrum security and quality scanner inspecting rogue processes, hardcoded credentials, AST code smells, unsafe AI output (SQL injection, jailbreaks, PII), and anomalous user behavior.
- 🗂️ **AST-aware Indexer & Search** — Semantic code chunking with tree-sitter symbol detection (functions, structs, classes) and fast BM25/FTS keyword retrieval.
- 🥧 **Arbitrary-Precision π Lab** — High-precision computation of π using Chudnovsky and Ramanujan binary splitting formulas with BigInt arithmetic and microsecond benchmarking.
- ⚙️ **Model & Config Hub** — Hyperparameter tuning (temperature, top_k, max_tokens) and live `.bnn/config.json` synchronization.
- 📦 **Editor & Ecosystem Integrations** — Guides and specifications for VS Code extension, Neovim Lua plugin, and Debian packages.

## Running Locally

```bash
npm install
npm run dev
```

App listens on port 3000 (`http://localhost:3000`).

## Build

```bash
npm run build
```

## License

MIT License — Copyright (c) 2026 Mr. Yotsawarit Pudpong


## BitNet AI Security Bot — multi-chain read-only mode

The platform now includes an initial read-only blockchain intelligence module for Ethereum, Base, Arbitrum One, Optimism, Polygon PoS, BNB Smart Chain, and Solana.

### Start the services

Terminal 1 — API:
```bash
cp .env.example .env
# Add read-only HTTPS RPC endpoints to .env
npm run api
```

Terminal 2 — web application:
```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Use the **Blockchain** tab to check configured RPC providers and inspect public wallet addresses.

### Validation

```bash
npm run check:server
npm test
npm run build
```

RPC endpoints and provider credentials are server-side only. The API exposes a fixed allowlist of read-only methods; it does not accept arbitrary RPC method names or transaction payloads.
