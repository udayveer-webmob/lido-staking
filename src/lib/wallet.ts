// Thin EIP-1193 wallet layer over the active (user-selected) injected provider.
// No web3 library: the backend returns ready-to-send unsigned txs, so all we
// need is eth_sendTransaction + receipt polling + chain switching.

import { MAINNET_CHAIN_ID, type UnsignedTx } from '../types'
import { getActiveProvider } from './walletDiscovery'
import { getTransactionReceipt } from './rpc'

/** The provider for the user-selected wallet (falls back to window.ethereum). */
export function getProvider(): Eip1193Provider | undefined {
  return getActiveProvider() ?? (typeof window !== 'undefined' ? window.ethereum : undefined)
}

/** Prompt the user to connect; returns the selected account address. */
export async function connectWallet(): Promise<string> {
  const provider = getProvider()
  if (!provider) {
    throw new Error('No wallet selected. Please choose a wallet to connect.')
  }
  const accounts = await provider.request<string[]>({ method: 'eth_requestAccounts' })
  if (!accounts || accounts.length === 0) {
    throw new Error('No accounts returned by the wallet.')
  }
  return accounts[0]
}

/** Already-authorized accounts (does not prompt). */
export async function getAccounts(): Promise<string[]> {
  const provider = getProvider()
  if (!provider) return []
  return (await provider.request<string[]>({ method: 'eth_accounts' })) ?? []
}

/** Personal-sign (EIP-191) a message with the given account. Returns the signature. */
export async function personalSign(address: string, message: string): Promise<string> {
  const provider = getProvider()
  if (!provider) throw new Error('No wallet connected.')
  return provider.request<string>({ method: 'personal_sign', params: [message, address] })
}

export async function getChainId(): Promise<number> {
  const provider = getProvider()
  if (!provider) return 0
  const hex = await provider.request<string>({ method: 'eth_chainId' })
  return Number.parseInt(hex, 16)
}

/** Ensure the wallet is on Ethereum mainnet (chainId 1 / Anvil fork). */
export async function ensureMainnet(): Promise<void> {
  const provider = getProvider()
  if (!provider) throw new Error('No wallet connected.')
  const current = await getChainId()
  if (current === MAINNET_CHAIN_ID) return
  try {
    await provider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: '0x1' }],
    })
  } catch (err) {
    throw new Error('Please switch your wallet to Ethereum mainnet (chainId 1) to continue.', {
      cause: err,
    })
  }
}

function toHexValue(value: string | undefined): string {
  if (!value || value === '0') return '0x0'
  // `value` is a decimal wei string from the backend.
  return '0x' + BigInt(value).toString(16)
}

function toHexGas(gas: string | number | undefined): string | undefined {
  if (gas === undefined || gas === null) return undefined
  try {
    return '0x' + BigInt(gas).toString(16)
  } catch {
    return undefined
  }
}

/** Sign + submit a single unsigned tx. Returns the tx hash. */
export async function sendTransaction(from: string, tx: UnsignedTx): Promise<string> {
  const provider = getProvider()
  if (!provider) throw new Error('No wallet connected.')

  const params: Record<string, string> = {
    from,
    to: tx.to,
    data: tx.data,
    value: toHexValue(tx.value),
  }
  const gas = toHexGas(tx.gasLimit)
  if (gas) params.gas = gas

  return provider.request<string>({
    method: 'eth_sendTransaction',
    params: [params],
  })
}

export interface TxReceipt {
  status: string // '0x1' success, '0x0' revert
  transactionHash: string
  [key: string]: unknown
}

/**
 * Poll for a receipt until the tx is mined. Throws if it reverts.
 * Reads from the direct node (see rpc.ts) — polling MetaMask on local chains
 * (Anvil) often returns null indefinitely, leaving the UI stuck "processing".
 */
export async function waitForReceipt(
  hash: string,
  { intervalMs = 1000, timeoutMs = 180_000 }: { intervalMs?: number; timeoutMs?: number } = {},
): Promise<TxReceipt> {
  const start = Date.now()

  for (;;) {
    const receipt = (await getTransactionReceipt(hash)) as TxReceipt | null
    if (receipt) {
      if (receipt.status === '0x0') {
        throw new Error(`Transaction ${hash} reverted on-chain.`)
      }
      return receipt
    }
    if (Date.now() - start > timeoutMs) {
      throw new Error(`Timed out waiting for transaction ${hash} to be mined.`)
    }
    await new Promise((r) => setTimeout(r, intervalMs))
  }
}

/**
 * Send a list of unsigned txs in order, waiting for each to confirm before the
 * next (required for approve -> action sequences like wrap). Reports progress.
 */
export async function sendSequence(
  from: string,
  txs: UnsignedTx[],
  onStep?: (info: { index: number; total: number; hash?: string; phase: 'signing' | 'mining' | 'confirmed' }) => void,
): Promise<string[]> {
  const hashes: string[] = []
  for (let i = 0; i < txs.length; i++) {
    onStep?.({ index: i, total: txs.length, phase: 'signing' })
    const hash = await sendTransaction(from, txs[i])
    hashes.push(hash)
    onStep?.({ index: i, total: txs.length, hash, phase: 'mining' })
    await waitForReceipt(hash)
    onStep?.({ index: i, total: txs.length, hash, phase: 'confirmed' })
  }
  return hashes
}
