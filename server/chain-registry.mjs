export const CHAINS = Object.freeze([
  { id: "ethereum", name: "Ethereum", family: "evm", chainId: 1, rpcEnv: "ETHEREUM_RPC_URL", nativeSymbol: "ETH" },
  { id: "base", name: "Base", family: "evm", chainId: 8453, rpcEnv: "BASE_RPC_URL", nativeSymbol: "ETH" },
  { id: "arbitrum", name: "Arbitrum One", family: "evm", chainId: 42161, rpcEnv: "ARBITRUM_RPC_URL", nativeSymbol: "ETH" },
  { id: "optimism", name: "Optimism", family: "evm", chainId: 10, rpcEnv: "OPTIMISM_RPC_URL", nativeSymbol: "ETH" },
  { id: "polygon", name: "Polygon PoS", family: "evm", chainId: 137, rpcEnv: "POLYGON_RPC_URL", nativeSymbol: "POL" },
  { id: "bsc", name: "BNB Smart Chain", family: "evm", chainId: 56, rpcEnv: "BSC_RPC_URL", nativeSymbol: "BNB" },
  { id: "solana", name: "Solana", family: "solana", rpcEnv: "SOLANA_RPC_URL", nativeSymbol: "SOL" }
]);

export function getChain(chainId) {
  return CHAINS.find((chain) => chain.id === chainId);
}

export function getConfiguredChains(env = process.env) {
  return CHAINS.map(({ rpcEnv, ...chain }) => ({
    ...chain,
    configured: Boolean(env[rpcEnv])
  }));
}

export function validateWalletAddress(chain, address) {
  if (!chain || typeof address !== "string") return false;
  if (chain.family === "evm") return /^0x[a-fA-F0-9]{40}$/.test(address);
  if (chain.family === "solana") return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address);
  return false;
}
