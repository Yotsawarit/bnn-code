import { createServer as createHttpServer } from "node:http";
import { getChain, getConfiguredChains, validateWalletAddress } from "./chain-registry.mjs";

const DEFAULT_ORIGIN = "http://localhost:3000";
const MAX_REQUESTS_PER_MINUTE = 60;
const RPC_TIMEOUT_MS = 8_000;

function json(response, status, payload, origin) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    ...(origin ? { "access-control-allow-origin": origin, vary: "Origin" } : {})
  });
  response.end(JSON.stringify(payload));
}

function allowedOrigins(env) {
  return new Set((env.APP_ORIGINS || DEFAULT_ORIGIN).split(",").map((item) => item.trim()).filter(Boolean));
}

function rpcEndpoint(chain, env) {
  const value = env[chain.rpcEnv];
  if (!value) return null;
  let parsed;
  try { parsed = new URL(value); } catch { throw new Error("Invalid RPC endpoint configuration"); }
  const local = ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname);
  if (parsed.protocol !== "https:" && !(local && parsed.protocol === "http:")) {
    throw new Error("RPC endpoints must use HTTPS (HTTP is allowed only for loopback development)");
  }
  return parsed.toString();
}

function parseQuantity(value) {
  if (typeof value !== "string" || !/^0x[0-9a-f]+$/i.test(value)) {
    throw new Error("Provider returned an invalid hexadecimal quantity");
  }
  return BigInt(value).toString(10);
}

export function createApiServer({ env = process.env, fetchImpl = fetch } = {}) {
  const requests = new Map();
  const origins = allowedOrigins(env);

  async function handle(request, response) {
    const origin = request.headers.origin;
    if (origin && !origins.has(origin)) return json(response, 403, { error: "origin_not_allowed" });
    const corsOrigin = origin && origins.has(origin) ? origin : undefined;

    if (request.method === "OPTIONS") {
      response.writeHead(204, {
        ...(corsOrigin ? { "access-control-allow-origin": corsOrigin, vary: "Origin" } : {}),
        "access-control-allow-methods": "GET, OPTIONS",
        "access-control-allow-headers": "content-type",
        "access-control-max-age": "600"
      });
      return response.end();
    }
    if (request.method !== "GET") return json(response, 405, { error: "method_not_allowed" }, corsOrigin);

    const client = request.socket.remoteAddress || "unknown";
    const now = Date.now();
    const recent = (requests.get(client) || []).filter((time) => now - time < 60_000);
    if (recent.length >= MAX_REQUESTS_PER_MINUTE) return json(response, 429, { error: "rate_limit_exceeded" }, corsOrigin);
    recent.push(now);
    requests.set(client, recent);

    const url = new URL(request.url || "/", "http://localhost");
    if (url.pathname === "/api/health") {
      return json(response, 200, { status: "ok", service: "bitnet-readonly-api", mode: "read-only" }, corsOrigin);
    }
    if (url.pathname === "/api/chains") {
      return json(response, 200, { chains: getConfiguredChains(env) }, corsOrigin);
    }

    const statusMatch = url.pathname.match(/^\/api\/chains\/([a-z0-9-]+)\/status$/);
    const walletMatch = url.pathname.match(/^\/api\/wallet\/([a-z0-9-]+)\/([^/]+)$/);
    const chainId = statusMatch?.[1] || walletMatch?.[1];
    if (!chainId) return json(response, 404, { error: "not_found" }, corsOrigin);

    const chain = getChain(chainId);
    if (!chain) return json(response, 404, { error: "unsupported_chain" }, corsOrigin);

    let endpoint;
    try { endpoint = rpcEndpoint(chain, env); }
    catch (error) { return json(response, 503, { error: "invalid_provider_configuration", message: error.message }, corsOrigin); }
    if (!endpoint) return json(response, 503, { error: "provider_not_configured", chain: chain.id }, corsOrigin);

    try {
      const call = (method, params) => fetchImpl(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: AbortSignal.timeout(RPC_TIMEOUT_MS)
      }).then(async (response) => {
        if (!response.ok) throw new Error(`RPC provider returned HTTP ${response.status}`);
        const body = await response.json();
        if (body.error) throw new Error(body.error.message || "RPC provider returned an error");
        if (!Object.hasOwn(body, "result")) throw new Error("Malformed JSON-RPC response");
        return body.result;
      });

      if (statusMatch) {
        if (chain.family === "evm") {
          const [actualChainIdHex, blockHex] = await Promise.all([call("eth_chainId", []), call("eth_blockNumber", [])]);
          const actualChainId = Number(parseQuantity(actualChainIdHex));
          if (actualChainId !== chain.chainId) return json(response, 502, { error: "chain_id_mismatch", expected: chain.chainId, received: actualChainId }, corsOrigin);
          return json(response, 200, { chain: chain.id, connected: true, blockNumber: parseQuantity(blockHex), observedAt: new Date().toISOString(), source: "rpc" }, corsOrigin);
        }
        const [version, slot] = await Promise.all([call("getVersion", []), call("getSlot", [{ commitment: "confirmed" }])]);
        return json(response, 200, { chain: chain.id, connected: true, slot, version, observedAt: new Date().toISOString(), source: "rpc" }, corsOrigin);
      }

      const address = decodeURIComponent(walletMatch[2]);
      if (!validateWalletAddress(chain, address)) return json(response, 400, { error: "invalid_wallet_address", chain: chain.id }, corsOrigin);
      if (chain.family === "evm") {
        const [balanceHex, nonceHex, blockHex] = await Promise.all([
          call("eth_getBalance", [address, "latest"]),
          call("eth_getTransactionCount", [address, "latest"]),
          call("eth_blockNumber", [])
        ]);
        return json(response, 200, {
          chain: chain.id, address, nativeBalanceWei: parseQuantity(balanceHex),
          transactionCount: Number(parseQuantity(nonceHex)), blockNumber: parseQuantity(blockHex),
          nativeSymbol: chain.nativeSymbol, observedAt: new Date().toISOString(), source: "rpc"
        }, corsOrigin);
      }
      const [balance, slot] = await Promise.all([
        call("getBalance", [address, { commitment: "confirmed" }]),
        call("getSlot", [{ commitment: "confirmed" }])
      ]);
      return json(response, 200, {
        chain: chain.id, address, lamports: balance.value, nativeSymbol: chain.nativeSymbol,
        slot, observedAt: new Date().toISOString(), source: "rpc"
      }, corsOrigin);
    } catch (error) {
      return json(response, 502, { error: "rpc_request_failed", message: error instanceof Error ? error.message : "Unknown provider error" }, corsOrigin);
    }
  }

  return createHttpServer((request, response) => {
    void handle(request, response).catch(() => json(response, 500, { error: "internal_error" }));
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.API_PORT || 8787);
  const host = process.env.API_HOST || "127.0.0.1";
  createApiServer().listen(port, host, () => {
    process.stdout.write(`BitNet read-only API listening on http://${host}:${port}\n`);
  });
}
