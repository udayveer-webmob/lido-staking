import { useState } from 'react'
import { useWallet } from '../wallet/useWallet'
import { WalletPicker } from './WalletPicker'

interface ConnectButtonProps {
  block?: boolean
  label?: string
}

/** Opens a wallet picker (EIP-6963) and connects the chosen wallet. */
export function ConnectButton({ block, label = 'Connect Wallet' }: ConnectButtonProps) {
  const { availableWallets, connect, isConnecting } = useWallet()
  const [open, setOpen] = useState(false)

  const handleSelect = async (key: string) => {
    try {
      await connect(key)
      setOpen(false)
    } catch {
      /* error surfaced via wallet context; keep picker open to retry */
    }
  }

  return (
    <>
      <button
        type="button"
        className={`btn btn-primary ${block ? 'btn-block' : ''}`}
        onClick={() => setOpen(true)}
        disabled={isConnecting}
      >
        {isConnecting ? 'Connecting…' : label}
      </button>
      {open && (
        <WalletPicker
          wallets={availableWallets}
          isConnecting={isConnecting}
          onSelect={(key) => void handleSelect(key)}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}
