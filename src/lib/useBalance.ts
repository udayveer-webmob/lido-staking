import { useCallback, useEffect, useState } from 'react'
import { useWallet } from '../wallet/useWallet'
import { getEthBalance, getErc20Balance } from './rpc'
import { STETH_ADDRESS, WSTETH_ADDRESS } from '../types'

export type BalanceKind = 'eth' | 'steth' | 'wsteth'

const TOKEN: Record<Exclude<BalanceKind, 'eth'>, string> = {
  steth: STETH_ADDRESS,
  wsteth: WSTETH_ADDRESS,
}

export interface BalanceState {
  /** Raw balance in wei (18 decimals), or null if unknown. */
  wei: bigint | null
  loading: boolean
  refetch: () => Promise<void>
}

/** Reads the connected account's balance for a token. Refetch after a tx confirms. */
export function useBalance(kind: BalanceKind): BalanceState {
  const { account } = useWallet()
  const [wei, setWei] = useState<bigint | null>(null)
  const [loading, setLoading] = useState(false)

  const refetch = useCallback(async () => {
    if (!account) {
      setWei(null)
      return
    }
    setLoading(true)
    try {
      const value = kind === 'eth' ? await getEthBalance(account) : await getErc20Balance(TOKEN[kind], account)
      setWei(value)
    } catch {
      setWei(null)
    } finally {
      setLoading(false)
    }
  }, [account, kind])

  useEffect(() => {
    // Fetch on mount / account change. The hook's purpose is to sync state to an
    // external read (the chain), which is the recommended use of an effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refetch()
  }, [refetch])

  return { wei, loading, refetch }
}
