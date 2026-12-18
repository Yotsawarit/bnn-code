import React, { useEffect, useState } from 'react';
import { Activity, Blocks, RefreshCw, Search, ShieldCheck, Wallet } from 'lucide-react';
import { ChainInfo, ChainStatus, WalletSnapshot, getChains, getChainStatus, getWalletSnapshot } from '../services/blockchainApi';

export const BlockchainView: React.FC = () => {
  const [chains, setChains] = useState<ChainInfo[]>([]);
  const [selectedChain, setSelectedChain] = useState('ethereum');
  const [address, setAddress] = useState('');
  const [status, setStatus] = useState<ChainStatus | null>(null);
  const [wallet, setWallet] = useState<WalletSnapshot | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    getChains().then((items) => {
      if (!active) return;
      setChains(items);
      if (items.length && !items.some((item) => item.id === selectedChain)) setSelectedChain(items[0].id);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : 'Unable to load chain registry');
    });
    return () => { active = false; };
  }, []);

  const currentChain = chains.find((chain) => chain.id === selectedChain);

  const refreshStatus = async () => {
    setLoading(true);
    setError('');
    setWallet(null);
    try {
      const result = await getChainStatus(selectedChain);
      setStatus(result);
    } catch (reason) {
      setStatus(null);
      setError(reason instanceof Error ? reason.message : 'Chain status request failed');
    } finally {
      setLoading(false);
    }
  };

  const inspectWallet = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    setWallet(null);
    try {
      const [chainStatus, snapshot] = await Promise.all([
        getChainStatus(selectedChain),
        getWalletSnapshot(selectedChain, address.trim())
      ]);
      setStatus(chainStatus);
      setWallet(snapshot);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Wallet inspection failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-6 max-w-7xl mx-auto w-full space-y-5 font-mono">
      <section className="rounded-xl border border-emerald-900/60 bg-gradient-to-r from-emerald-950/40 to-slate-900 p-5">
        <div className="flex items-center gap-2 text-emerald-300"><ShieldCheck className="w-5 h-5" /><span className="text-xs uppercase tracking-widest">Read-only intelligence</span></div>
        <h1 className="text-xl md:text-2xl font-bold text-white mt-2">Multi-chain forensics</h1>
        <p className="text-sm text-slate-400 mt-2 max-w-3xl">Inspect live public chain state through configured RPC providers. This module never requests seed phrases, private keys, wallet signatures, or transaction permissions.</p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {chains.map((chain) => (
          <button key={chain.id} onClick={() => { setSelectedChain(chain.id); setStatus(null); setWallet(null); setError(''); }} className={`text-left rounded-xl border p-4 transition-colors ${selectedChain === chain.id ? 'border-emerald-500/70 bg-emerald-950/20' : 'border-slate-800 bg-[#0d1117] hover:border-slate-600'}`}>
            <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold text-slate-100">{chain.name}</span><span className={`text-[10px] px-2 py-1 rounded-full ${chain.configured ? 'bg-emerald-950 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>{chain.configured ? 'RPC configured' : 'RPC not configured'}</span></div>
            <div className="text-[11px] text-slate-500 mt-2">{chain.family.toUpperCase()} · {chain.nativeSymbol}{chain.chainId ? ` · Chain ID ${chain.chainId}` : ''}</div>
          </button>
        ))}
      </section>

      <section className="rounded-xl border border-slate-800 bg-[#0d1117] p-4 md:p-5 space-y-4">
        <div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-white flex items-center gap-2"><Activity className="w-4 h-4 text-cyan-400" />Provider status</h2><button onClick={refreshStatus} disabled={loading || !currentChain?.configured} className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-xs text-slate-200 disabled:opacity-40"><RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh</button></div>
        <div className="text-xs text-slate-400">{currentChain?.name || 'Loading chain registry'} — {currentChain?.configured ? 'Provider endpoint configured on the server.' : 'Set the corresponding server-side RPC environment variable to enable live queries.'}</div>
        {status && <div className="grid grid-cols-1 sm:grid-cols-3 gap-3"><div className="rounded-lg bg-slate-950 p-3"><div className="text-[10px] text-slate-500">Connection</div><div className="text-sm text-emerald-300 mt-1">Connected · RPC</div></div><div className="rounded-lg bg-slate-950 p-3"><div className="text-[10px] text-slate-500">{status.blockNumber ? 'Latest block' : 'Confirmed slot'}</div><div className="text-sm text-white mt-1 break-all">{status.blockNumber || status.slot}</div></div><div className="rounded-lg bg-slate-950 p-3"><div className="text-[10px] text-slate-500">Observed</div><div className="text-xs text-slate-300 mt-1">{new Date(status.observedAt).toLocaleString()}</div></div></div>}
      </section>

      <section className="rounded-xl border border-slate-800 bg-[#0d1117] p-4 md:p-5 space-y-4">
        <h2 className="text-sm font-semibold text-white flex items-center gap-2"><Wallet className="w-4 h-4 text-cyan-400" />Wallet inspection</h2>
        <form onSubmit={inspectWallet} className="flex flex-col sm:flex-row gap-2">
          <input value={address} onChange={(event) => setAddress(event.target.value)} placeholder={currentChain?.family === 'solana' ? 'Solana public address' : '0x wallet address'} className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white outline-none focus:border-cyan-500" spellCheck={false} autoComplete="off" />
          <button type="submit" disabled={loading || !currentChain?.configured || !address.trim()} className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-700 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-40"><Search className="w-3.5 h-3.5" />Inspect address</button>
        </form>
        {wallet && <div className="rounded-lg border border-emerald-900/60 bg-emerald-950/10 p-4 space-y-2"><div className="flex items-center gap-2 text-emerald-300 text-xs"><Blocks className="w-4 h-4" />Verified provider response</div><div className="text-[11px] text-slate-400 break-all">{wallet.address}</div><div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2"><div><div className="text-[10px] text-slate-500">Native balance</div><div className="text-sm text-white">{wallet.nativeBalanceWei ? `${(Number(wallet.nativeBalanceWei) / 1e18).toFixed(8)} ${wallet.nativeSymbol}` : `${((wallet.lamports || 0) / 1e9).toFixed(8)} ${wallet.nativeSymbol}`}</div></div>{wallet.transactionCount !== undefined && <div><div className="text-[10px] text-slate-500">Transaction count</div><div className="text-sm text-white">{wallet.transactionCount}</div></div>}<div><div className="text-[10px] text-slate-500">{wallet.blockNumber ? 'Block number' : 'Confirmed slot'}</div><div className="text-sm text-white">{wallet.blockNumber || wallet.slot}</div></div></div><div className="text-[10px] text-slate-500">Source: {wallet.source} · {new Date(wallet.observedAt).toLocaleString()}</div></div>}
        {error && <div role="alert" className="rounded-lg border border-rose-900/60 bg-rose-950/20 p-3 text-xs text-rose-300">{error}</div>}
      </section>
      <p className="text-[10px] text-slate-600">All queries are read-only. Data is returned only when a real RPC provider responds; no placeholder balances or simulated transaction history are displayed.</p>
    </div>
  );
};
