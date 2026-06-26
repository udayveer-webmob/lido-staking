import { createContext } from 'react'
import type { sendSequence } from '../lib/wallet'
import type { DiscoveredWallet } from '../lib/walletDiscovery'
import type { UnsignedTx } from '../types'

export interface WalletState {
  account: string | null
  chainId: number | null
  /** Injected wallets discovered via EIP-6963 (+ legacy fallback). */
  availableWallets: DiscoveredWallet[]
  /** The wallet the user chose to connect with, if any. */
  selectedWallet: DiscoveredWallet | null
  /** True if at least one injected wallet is available. */
  hasWallet: boolean
  isConnecting: boolean
  error: string | null
  onMainnet: boolean
  /** Select a wallet by its key and prompt to connect. */
  connect: (walletKey: string) => Promise<void>
  /** Forget the selected wallet + account (does not revoke the auth session). */
  disconnect: () => void
  switchToMainnet: () => Promise<void>
  /** Sign + submit txs in order (waits for each to confirm). */
  send: (txs: UnsignedTx[], onStep?: Parameters<typeof sendSequence>[2]) => Promise<string[]>
}

export const WalletContext = createContext<WalletState | null>(null)
