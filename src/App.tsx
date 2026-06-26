import { useState } from 'react'
import './App.css'
import { AccountControl } from './components/AccountControl'
import { AuthGate } from './components/AuthGate'
import { useWallet } from './wallet/useWallet'
import { StakeTab } from './tabs/StakeTab'
import { UnstakeTab } from './tabs/UnstakeTab'
import { WrapTab } from './tabs/WrapTab'
import { UnwrapTab } from './tabs/UnwrapTab'
import { RewardsTab } from './tabs/RewardsTab'

const TABS = [
  { id: 'stake', label: 'Stake', render: () => <StakeTab /> },
  { id: 'unstake', label: 'Unstake', render: () => <UnstakeTab /> },
  { id: 'wrap', label: 'Wrap', render: () => <WrapTab /> },
  { id: 'unwrap', label: 'Unwrap', render: () => <UnwrapTab /> },
  { id: 'rewards', label: 'Rewards', render: () => <RewardsTab /> },
] as const

type TabId = (typeof TABS)[number]['id']

function App() {
  const [active, setActive] = useState<TabId>('stake')
  const { error, chainId, account, onMainnet } = useWallet()
  const current = TABS.find((t) => t.id === active)!

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden>
            ◆
          </span>
          <span className="brand-name">Lido Staking</span>
        </div>
        <AccountControl />
      </header>

      {account && !onMainnet && (
        <div className="global-banner">
          Wrong network (chainId {chainId ?? '?'}). Switch to Ethereum mainnet to transact.
        </div>
      )}
      {error && <div className="global-banner global-banner-error">{error}</div>}

      <main className="content">
        <AuthGate>
          <nav className="tabs" role="tablist" aria-label="Lido actions">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={tab.id === active}
                className={`tab ${tab.id === active ? 'tab-active' : ''}`}
                onClick={() => setActive(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          <div className="tab-panel" role="tabpanel">
            {current.render()}
          </div>
        </AuthGate>
      </main>

      <footer className="footer">
        <span>Ethereum mainnet only · the backend never signs — your wallet does.</span>
      </footer>
    </div>
  )
}

export default App
