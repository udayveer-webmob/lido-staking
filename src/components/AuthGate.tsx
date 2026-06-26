import type { ReactNode } from 'react'
import { useWallet } from '../wallet/useWallet'
import { useAuth } from '../auth/useAuth'
import { ConnectButton } from './ConnectButton'

/**
 * Gates the app behind connect + sign-in. Every Lido endpoint requires a JWT,
 * so nothing useful renders until the user has authenticated their wallet.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { account, error: walletError } = useWallet()
  const { isAuthenticated, isAuthenticating, signIn, error: authError } = useAuth()

  if (isAuthenticated) return <>{children}</>

  return (
    <div className="gate-screen">
      <div className="gate-card">
        <div className="gate-icon" aria-hidden>
          ◆
        </div>
        {!account ? (
          <>
            <h2>Connect your wallet</h2>
            <p>Connect MetaMask, Coinbase Wallet, or another browser wallet to get started. Ethereum mainnet only.</p>
            <ConnectButton block />
            {walletError && <p className="muted-error">{walletError}</p>}
          </>
        ) : (
          <>
            <h2>Sign in to continue</h2>
            <p>
              Prove ownership of your wallet by signing a one-time message. No transaction, no gas — it just issues a
              session token valid for 4 hours.
            </p>
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => void signIn().catch(() => {})}
              disabled={isAuthenticating}
            >
              {isAuthenticating ? 'Awaiting signature…' : 'Sign In with Ethereum'}
            </button>
            {authError && <p className="muted-error">{authError}</p>}
          </>
        )}
      </div>
    </div>
  )
}
