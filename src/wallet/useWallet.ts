import { useContext } from 'react'
import { WalletContext, type WalletState } from './context'

export function useWallet(): WalletState {
  const ctx = useContext(WalletContext)
  if (!ctx) throw new Error('useWallet must be used within a <WalletProvider>.')
  return ctx
}
