import test from "node:test";
import assert from "node:assert/strict";
import { createApiServer } from "../server/index.mjs";
import { CHAINS, getConfiguredChains, validateWalletAddress } from "../server/chain-registry.mjs";

test("chain registry identifies supported EVM and Solana networks", () => {
  assert.equal(CHAINS.length, 7);
  assert.equal(CHAINS.find((chain) => chain.id === "base").chainId, 8453);
  assert.equal(CHAINS.find((chain) => chain.id === "solana").family, "solana");
});

test("provider configuration is reported without exposing endpoint values", () => {
  const chains = getConfiguredChains({ BASE_RPC_URL: "https://rpc.example" });
  assert.equal(chains.find((chain) => chain.id === "base").configured, true);
  assert.equal(chains.find((chain) => chain.id === "ethereum").configured, false);
  assert.equal("rpcEnv" in chains[0], false);
});

test("wallet validation is family-specific", () => {
  assert.equal(validateWalletAddress(CHAINS[0], "0x0000000000000000000000000000000000000001"), true);
  assert.equal(validateWalletAddress(CHAINS[0], "not-an-address"), false);
  assert.equal(validateWalletAddress(CHAINS[6], "11111111111111111111111111111111"), true);
  assert.equal(validateWalletAddress(CHAINS[6], "0x0000000000000000000000000000000000000001"), false);
});

test("health and chain endpoints are available without configured RPC credentials", async (t) => {
  const server = createApiServer({ env: { APP_ORIGINS: "http://localhost:3000" } });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;

  const health = await fetch(`${base}/api/health`);
  assert.equal(health.status, 200);
  assert.equal((await health.json()).mode, "read-only");

  const chains = await fetch(`${base}/api/chains`);
  assert.equal(chains.status, 200);
  assert.equal((await chains.json()).chains.length, 7);

  const unconfigured = await fetch(`${base}/api/chains/ethereum/status`);
  assert.equal(unconfigured.status, 503);
  assert.equal((await unconfigured.json()).error, "provider_not_configured");
});

test("API rejects untrusted browser origins and write methods", async (t) => {
  const server = createApiServer({ env: { APP_ORIGINS: "http://localhost:3000" } });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;

  const denied = await fetch(`${base}/api/health`, { headers: { origin: "https://attacker.invalid" } });
  assert.equal(denied.status, 403);
  const method = await fetch(`${base}/api/health`, { method: "POST" });
  assert.equal(method.status, 405);
});

test("EVM status calls are restricted to chain ID and block number and reject a mismatched provider", async (t) => {
  const calls = [];
  const fakeFetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    calls.push(body.method);
    const result = body.method === "eth_chainId" ? "0x2105" : "0x1234";
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), { status: 200, headers: { "content-type": "application/json" } });
  };
  const server = createApiServer({
    env: { APP_ORIGINS: "http://localhost:3000", BASE_RPC_URL: "https://rpc.example" },
    fetchImpl: fakeFetch
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/chains/base/status`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.blockNumber, "4660");
  assert.deepEqual([...calls].sort(), ["eth_blockNumber", "eth_chainId"]);
});

test("wallet API validates addresses before invoking the RPC provider", async (t) => {
  let calls = 0;
  const server = createApiServer({
    env: { APP_ORIGINS: "http://localhost:3000", ETHEREUM_RPC_URL: "https://rpc.example" },
    fetchImpl: async () => { calls++; throw new Error("should not be called"); }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/wallet/ethereum/not-a-wallet`);
  assert.equal(response.status, 400);
  assert.equal(calls, 0);
});
