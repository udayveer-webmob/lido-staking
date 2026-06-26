/// <reference types="vite/client" />

// Minimal EIP-1193 provider typing for injected wallets (window.ethereum).
interface Eip1193Provider {
  request<T = unknown>(args: { method: string; params?: unknown[] | object }): Promise<T>
  on?(event: string, handler: (...args: unknown[]) => void): void
  removeListener?(event: string, handler: (...args: unknown[]) => void): void
  isMetaMask?: boolean
  isCoinbaseWallet?: boolean
  /** Legacy multi-wallet array some extensions expose on window.ethereum. */
  providers?: Eip1193Provider[]
}

// EIP-6963: Multi Injected Provider Discovery.
interface EIP6963ProviderInfo {
  uuid: string
  name: string
  icon: string
  rdns: string
}
interface EIP6963ProviderDetail {
  info: EIP6963ProviderInfo
  provider: Eip1193Provider
}
interface EIP6963AnnounceProviderEvent extends CustomEvent {
  type: 'eip6963:announceProvider'
  detail: EIP6963ProviderDetail
}
interface WindowEventMap {
  'eip6963:announceProvider': EIP6963AnnounceProviderEvent
}

interface Window {
  ethereum?: Eip1193Provider
}

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  /** Direct read-only JSON-RPC endpoint for receipts/balances (bypasses wallet polling). */
  readonly VITE_RPC_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
