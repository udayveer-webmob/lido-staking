import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { clearSession, getSession, setSession, subscribe, tryRefresh } from '../lib/authStore'
import * as authApi from '../lib/authApi'
import { personalSign } from '../lib/wallet'
import { useWallet } from '../wallet/useWallet'
import { AuthContext, type AuthState } from './context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const { account } = useWallet()
  const session = useSyncExternalStore(subscribe, getSession)
  const [isAuthenticating, setIsAuthenticating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isAuthenticated =
    !!session && !!account && session.address === account.toLowerCase()

  // On load, if a persisted session exists, validate/rotate it. A 401 from
  // refresh self-clears the session inside the store.
  useEffect(() => {
    if (getSession()) void tryRefresh()
  }, [])

  // If the wallet switches to a different account, the existing token no longer
  // applies — drop it so the user re-authenticates as the new wallet.
  useEffect(() => {
    const current = getSession()
    if (current && account && current.address !== account.toLowerCase()) {
      clearSession()
    }
  }, [account])

  const signIn = useCallback(async () => {
    if (!account) throw new Error('Connect your wallet first.')
    setError(null)
    setIsAuthenticating(true)
    try {
      // 1) nonce -> ready-to-sign message
      const { message } = await authApi.getNonce(account)
      // 2) personal_sign the message verbatim
      const signature = await personalSign(account, message)
      // 3) exchange signature for a JWT
      const { token } = await authApi.verify({ address: account, signature, message })
      setSession({ token, address: account })
    } catch (err) {
      setError(humanizeError(err))
      throw err
    } finally {
      setIsAuthenticating(false)
    }
  }, [account])

  const signOut = useCallback(async () => {
    const current = getSession()
    if (current) {
      try {
        await authApi.logout(current.token)
      } catch {
        /* best-effort: revoke locally even if the server call fails */
      }
    }
    clearSession()
    setError(null)
  }, [])

  const value = useMemo<AuthState>(
    () => ({
      isAuthenticated,
      isAuthenticating,
      address: session?.address ?? null,
      error,
      signIn,
      signOut,
    }),
    [isAuthenticated, isAuthenticating, session, error, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

function humanizeError(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && (err as { code: unknown }).code === 4001) {
    return 'You rejected the signature request in your wallet.'
  }
  if (err instanceof Error) {
    if (/\b429\b/.test(err.message) || /rate limit/i.test(err.message)) {
      return 'Too many sign-in attempts. Please wait a minute and try again.'
    }
    return err.message
  }
  return 'Sign-in failed. Please try again.'
}
