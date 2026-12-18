# BNN-CODE / BitNet AI Security Bot — Architecture

## Current delivery boundary

The existing repository is a React 19 + TypeScript + Vite client. Its current inference and rogue-detection services contain deterministic demonstration output and sample code fixtures; they are not a live ONNX inference service, production security scanner, or blockchain data source.

This implementation adds a separate Node.js read-only API and a live-RPC client surface. RPC-backed values are shown only when a configured provider returns them. Unconfigured networks are explicitly reported as unavailable; no fabricated balances, blocks, or transaction records are used.

## Architecture

- **Web client:** existing React/Vite application; blockchain intelligence view uses typed same-origin API calls.
- **Read-only API:** Node.js built-in HTTP server in `server/`; no wallet signing, private-key handling, arbitrary RPC method forwarding, or transaction broadcast route.
- **Chain adapters:** Ethereum, Base, Arbitrum One, Optimism, Polygon PoS, BNB Smart Chain (EVM JSON-RPC); Solana (Solana JSON-RPC).
- **Security boundary:** server-side RPC endpoint configuration, HTTPS required except loopback development, browser-origin allowlist, GET-only API, per-IP request throttling, bounded RPC timeout, no-store responses, input validation.
- **Testing:** Node built-in test runner; CI runs API tests and the Vite production build.

## Configuration

Copy `.env.example` to a local, untracked `.env` and set only read-only RPC endpoints. Provider credentials must be stored in the deployment platform's secret manager, not committed. Configure `APP_ORIGINS` with the exact browser origins serving the frontend.

Start the API with `npm run api`; start Vite separately with `npm run dev`. Vite proxies `/api` to the local API server.

## Planned production phases

1. Read-only multi-chain RPC connectivity and wallet snapshots.
2. Evidence model: normalized observations, provenance, block/slot references, timestamps, and cryptographic evidence digests.
3. Security intelligence: deterministic detectors with test fixtures clearly separated from production telemetry.
4. Agent orchestration: scoped capabilities, policy evaluation, approval gates, and immutable action logs.
5. Backend persistence, authentication/RBAC, observability, retention controls, and deployment hardening.
6. Integration tests against controlled local/testnet fixtures, dependency review, SAST, secret scanning, and release validation.

## Explicit non-goals

No private-key ingestion, seed phrase collection, wallet connection requesting signatures, transaction signing, transaction broadcasting, contract deployment, or mainnet state changes. Any future write-capable workflow requires separate design, explicit authorization, and human approval.
