// Injected-wallet discovery via EIP-6963 (Multi Injected Provider Discovery),
// with a legacy `window.ethereum` fallback. Lets the user pick between MetaMask,
// Coinbase Wallet, and any other injected wallet instead of whoever grabbed
// `window.ethereum`. No dependencies.

export interface DiscoveredWallet {
  /** Stable identifier: EIP-6963 rdns when available, else a synthesized key. */
  key: string
  name: string
  icon?: string
  rdns?: string
  provider: Eip1193Provider
}

const STORAGE_KEY = 'lido.wallet.selected'

let wallets: DiscoveredWallet[] = []
let selectedKey: string | null = readStoredKey()
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Stable snapshot for useSyncExternalStore (ref changes only on update). */
export function getWallets(): DiscoveredWallet[] {
  return wallets
}

export function getSelectedKey(): string | null {
  return selectedKey
}

export function getSelectedWallet(): DiscoveredWallet | null {
  return wallets.find((w) => w.key === selectedKey) ?? null
}

/** The EIP-1193 provider for the selected wallet, or undefined if none chosen/available. */
export function getActiveProvider(): Eip1193Provider | undefined {
  return getSelectedWallet()?.provider
}

export function selectWallet(key: string): void {
  selectedKey = key
  persistKey(key)
  emit()
}

export function clearSelection(): void {
  selectedKey = null
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
  emit()
}

// ----- discovery internals -----

function upsert(w: DiscoveredWallet): void {
  // Same provider object already known — upgrade to richer (EIP-6963) info if we
  // only had a legacy entry before.
  const byRef = wallets.findIndex((x) => x.provider === w.provider)
  if (byRef >= 0) {
    if (w.rdns && !wallets[byRef].rdns) {
      const next = wallets.slice()
      next[byRef] = w
      wallets = next
      emit()
    }
    return
  }
  // Same wallet announced twice with a different object — dedupe by rdns.
  if (w.rdns && wallets.some((x) => x.rdns === w.rdns)) return
  wallets = [...wallets, w]
  emit()
}

function legacyName(p: Eip1193Provider): string {
  if (p.isCoinbaseWallet) return 'Coinbase Wallet'
  if (p.isMetaMask) return 'MetaMask'
  return 'Browser Wallet'
}

function init(): void {
  if (typeof window === 'undefined') return

  window.addEventListener('eip6963:announceProvider', (ev: EIP6963AnnounceProviderEvent) => {
    const { info, provider } = ev.detail
    upsert({ key: info.rdns || info.uuid, name: info.name, icon: info.icon, rdns: info.rdns, provider })
  })
  // Ask any EIP-6963 wallets to announce themselves (they respond synchronously).
  window.dispatchEvent(new Event('eip6963:requestProvider'))

  // Legacy fallback for wallets that only set window.ethereum (no EIP-6963).
  const eth = window.ethereum
  if (eth) {
    const list = Array.isArray(eth.providers) && eth.providers.length ? eth.providers : [eth]
    list.forEach((p, i) => {
      upsert({ key: `injected:${legacyName(p)}:${i}`, name: legacyName(p), provider: p })
    })
  }
}

function readStoredKey(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function persistKey(key: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, key)
  } catch {
    /* ignore */
  }
}

init()
