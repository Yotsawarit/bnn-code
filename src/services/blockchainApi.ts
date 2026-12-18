export interface ChainInfo {
  id: string;
  name: string;
  family: 'evm' | 'solana';
  chainId?: number;
  nativeSymbol: string;
  configured: boolean;
}

export interface ChainStatus {
  chain: string;
  connected: boolean;
  blockNumber?: string;
  slot?: number;
  version?: Record<string, string>;
  observedAt: string;
  source: 'rpc';
}

export interface WalletSnapshot {
  chain: string;
  address: string;
  nativeBalanceWei?: string;
  transactionCount?: number;
  blockNumber?: string;
  lamports?: number;
  slot?: number;
  nativeSymbol: string;
  observedAt: string;
  source: 'rpc';
}

async function request<T>(path: string): Promise<T> {
  const response = await fetch(path, { headers: { accept: 'application/json' } });
  const payload = await response.json() as T & { error?: string; message?: string };
  if (!response.ok) throw new Error(payload.message || payload.error || `API request failed (${response.status})`);
  return payload;
}

export async function getChains(): Promise<ChainInfo[]> {
  const result = await request<{ chains: ChainInfo[] }>('/api/chains');
  return result.chains;
}

export function getChainStatus(chainId: string): Promise<ChainStatus> {
  return request<ChainStatus>(`/api/chains/${encodeURIComponent(chainId)}/status`);
}

export function getWalletSnapshot(chainId: string, address: string): Promise<WalletSnapshot> {
  return request<WalletSnapshot>(`/api/wallet/${encodeURIComponent(chainId)}/${encodeURIComponent(address)}`);
}
