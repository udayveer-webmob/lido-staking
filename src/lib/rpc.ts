// Read-only JSON-RPC layer.
//
// We deliberately read receipts and balances from a *direct node* rather than the
// wallet provider: on local chains (Anvil), MetaMask's block tracker frequently
// returns `null` for `eth_getTransactionReceipt` long after the tx is mined, which
// leaves the UI stuck "processing". A direct node returns the receipt immediately.
//
// - Dev default: `/rpc` (proxied to the Anvil node in vite.config.ts).
// - Override with VITE_RPC_URL (absolute URL).
// - Prod with no override: falls back to the wallet provider (fine for real chains).

import { getActiveProvider } from './walletDiscovery'

const RPC_URL = import.meta.env.VITE_RPC_URL?.trim() || (import.meta.env.DEV ? '/rpc' : '')

/** A genuine JSON-RPC error (not a transport failure) — never falls back. */
class RpcResultError extends Error {}

let rpcId = 0

async function viaHttp<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(RPC_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method, params }),
  })
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`)
  const json = (await res.json()) as { result?: T; error?: { message?: string } }
  if (json.error) throw new RpcResultError(json.error.message || 'RPC error')
  return json.result as T
}

async function viaWallet<T>(method: string, params: unknown[]): Promise<T> {
  const provider = getActiveProvider() ?? (typeof window !== 'undefined' ? window.ethereum : undefined)
  if (!provider) throw new Error('No wallet or RPC endpoint available.')
  return provider.request<T>({ method, params })
}

/** Read-only call. Uses the direct node when configured, with wallet fallback on transport failure. */
export async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  if (RPC_URL) {
    try {
      return await viaHttp<T>(method, params)
    } catch (err) {
      // Genuine RPC errors propagate; transport failures fall back to the wallet.
      if (err instanceof RpcResultError) throw err
    }
  }
  return viaWallet<T>(method, params)
}

export interface RpcReceipt {
  status?: string // '0x1' success, '0x0' revert
  transactionHash?: string
  [key: string]: unknown
}

export function getTransactionReceipt(hash: string): Promise<RpcReceipt | null> {
  return rpc<RpcReceipt | null>('eth_getTransactionReceipt', [hash])
}

export async function getEthBalance(address: string): Promise<bigint> {
  const hex = await rpc<string>('eth_getBalance', [address, 'latest'])
  return hex ? BigInt(hex) : 0n
}

// ERC-20 balanceOf(address) selector.
const BALANCE_OF_SELECTOR = '0x70a08231'

export async function getErc20Balance(token: string, address: string): Promise<bigint> {
  const data = BALANCE_OF_SELECTOR + address.toLowerCase().replace(/^0x/, '').padStart(64, '0')
  const hex = await rpc<string>('eth_call', [{ to: token, data }, 'latest'])
  return hex && hex !== '0x' ? BigInt(hex) : 0n
}
