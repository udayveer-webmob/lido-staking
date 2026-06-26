import { useEffect } from 'react'
import type { DiscoveredWallet } from '../lib/walletDiscovery'

const INSTALL_LINKS = [
  { name: 'MetaMask', url: 'https://metamask.io/download/' },
  { name: 'Coinbase Wallet', url: 'https://www.coinbase.com/wallet/downloads' },
]

interface WalletPickerProps {
  wallets: DiscoveredWallet[]
  isConnecting: boolean
  onSelect: (key: string) => void
  onClose: () => void
}

export function WalletPicker({ wallets, isConnecting, onSelect, onClose }: WalletPickerProps) {
  // Close on Escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="Select a wallet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>Connect a wallet</h3>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        {wallets.length > 0 ? (
          <ul className="wallet-list">
            {wallets.map((w) => (
              <li key={w.key}>
                <button type="button" className="wallet-option" disabled={isConnecting} onClick={() => onSelect(w.key)}>
                  {w.icon ? (
                    <img src={w.icon} alt="" className="wallet-option-icon" />
                  ) : (
                    <span className="wallet-option-icon placeholder" aria-hidden>
                      {w.name.charAt(0)}
                    </span>
                  )}
                  <span className="wallet-option-name">{w.name}</span>
                  <span className="wallet-option-arrow" aria-hidden>
                    ›
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="wallet-empty">
            <p>No injected wallet detected. Install one, then reload this page:</p>
            <ul className="wallet-install">
              {INSTALL_LINKS.map((i) => (
                <li key={i.name}>
                  <a href={i.url} target="_blank" rel="noreferrer">
                    {i.name} ↗
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
