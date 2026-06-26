import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { connectWallet, ensureMainnet, getChainId, sendSequence } from '../lib/wallet'
import {
  clearSelection,
  getActiveProvider,
  getSelectedWallet,
  getWallets,
  selectWallet,
  subscribe,
} from '../lib/walletDiscovery'
import { MAINNET_CHAIN_ID } from '../types'
import { WalletContext, type WalletState } from './context'

export function WalletProvider({ children }: { children: ReactNode }) {
  const availableWallets = useSyncExternalStore(subscribe, getWallets)
  const selectedWallet = useSyncExternalStore(subscribe, getSelectedWallet)
  const [account, setAccount] = useState<string | null>(null)
  const [chainId, setChainId] = useState<number | null>(null)
  const [isConnecting, setIsConnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Bind to the selected provider: restore an authorized account (no prompt) and
  // subscribe to account/chain changes. Re-runs when the selection changes or the
  // discovery list settles (so a persisted wallet reconnects once it's announced).
  useEffect(() => {
    // `disconnect()` clears the account when the selection is dropped; here we
    // only (re)bind once a selected provider is actually available.
    const provider = getActiveProvider()
    if (!provider) return

    let active = true
    void (async () => {
      try {
        const [accounts, id] = await Promise.all([
          provider.request<string[]>({ method: 'eth_accounts' }),
          provider.request<string>({ method: 'eth_chainId' }),
        ])
        if (!active) return
        setAccount(accounts?.[0] ?? null)
        setChainId(Number.parseInt(id, 16))
      } catch {
        /* provider not ready */
      }
    })()

    const onAccounts = (...args: unknown[]) => setAccount((args[0] as string[])?.[0] ?? null)
    const onChain = (...args: unknown[]) => setChainId(Number.parseInt(args[0] as string, 16))
    provider.on?.('accountsChanged', onAccounts)
    provider.on?.('chainChanged', onChain)

    return () => {
      active = false
      provider.removeListener?.('accountsChanged', onAccounts)
      provider.removeListener?.('chainChanged', onChain)
    }
  }, [selectedWallet?.key, availableWallets])

  const connect = useCallback(async (walletKey: string) => {
    setError(null)
    setIsConnecting(true)
    try {
      selectWallet(walletKey)
      const acc = await connectWallet()
      setAccount(acc)
      setChainId(await getChainId())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect wallet.')
      throw err
    } finally {
      setIsConnecting(false)
    }
  }, [])

  const disconnect = useCallback(() => {
    clearSelection()
    setAccount(null)
    setError(null)
  }, [])

  const switchToMainnet = useCallback(async () => {
    setError(null)
    try {
      await ensureMainnet()
      setChainId(await getChainId())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to switch network.')
      throw err
    }
  }, [])

  const send = useCallback<WalletState['send']>(
    async (txs, onStep) => {
      if (!account) throw new Error('Connect your wallet first.')
      await ensureMainnet()
      return sendSequence(account, txs, onStep)
    },
    [account],
  )

  const value = useMemo<WalletState>(
    () => ({
      account,
      chainId,
      availableWallets,
      selectedWallet,
      hasWallet: availableWallets.length > 0,
      isConnecting,
      error,
      onMainnet: chainId === MAINNET_CHAIN_ID,
      connect,
      disconnect,
      switchToMainnet,
      send,
    }),
    [account, chainId, availableWallets, selectedWallet, isConnecting, error, connect, disconnect, switchToMainnet, send],
  )

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
}
