import { useWallet } from '../wallet/useWallet'
import { useAuth } from '../auth/useAuth'
import { shortAddress } from '../lib/format'
import { ConnectButton } from './ConnectButton'

/** Top-bar control: connect (wallet picker) -> sign in -> signed-in. */
export function AccountControl() {
  const { account, selectedWallet, onMainnet, switchToMainnet, disconnect } = useWallet()
  const { isAuthenticated, isAuthenticating, signIn, signOut } = useAuth()

  if (!account) return <ConnectButton />

  return (
    <div className="account-control">
      {!onMainnet && (
        <button type="button" className="btn btn-warn" onClick={() => void switchToMainnet()}>
          Switch to Mainnet
        </button>
      )}
      <span className="wallet-pill" title={selectedWallet?.name ?? account}>
        {selectedWallet?.icon && <img src={selectedWallet.icon} alt="" className="wallet-pill-icon" />}
        <span className={`wallet-dot ${isAuthenticated ? '' : 'wallet-dot-idle'}`} aria-hidden />
        <span className="wallet-address">{shortAddress(account)}</span>
      </span>
      {isAuthenticated ? (
        <button type="button" className="btn btn-ghost" onClick={() => void signOut()}>
          Sign Out
        </button>
      ) : (
        <>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void signIn().catch(() => {})}
            disabled={isAuthenticating}
          >
            {isAuthenticating ? 'Signing in…' : 'Sign In'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => disconnect()}>
            Disconnect
          </button>
        </>
      )}
    </div>
  )
}
