import { useEffect, useState } from 'react'
import { Card } from '../components/Card'
import { AmountInput } from '../components/AmountInput'
import { TxStatus } from '../components/TxStatus'
import { Stat, StatGrid } from '../components/Stat'
import { ConnectButton } from '../components/ConnectButton'
import { usePageData } from '../lib/usePageData'
import { useBalance } from '../lib/useBalance'
import { useTxFlow } from '../wallet/useTxFlow'
import { useWallet } from '../wallet/useWallet'
import * as api from '../lib/api'
import { formatDecimal, formatPercent, formatUnits, formatUsd } from '../lib/format'

export function StakeTab() {
  const { account } = useWallet()
  const flow = useTxFlow()
  const [amount, setAmount] = useState('')
  const [toWrapped, setToWrapped] = useState(false)
  const page = usePageData(api.getStakePage)
  const balance = useBalance('eth')

  // Refresh balance once a stake confirms.
  useEffect(() => {
    if (flow.phase === 'success') void balance.refetch()
  }, [flow.phase, balance])

  const canSubmit = Boolean(account) && Number(amount) > 0 && !flow.isBusy

  return (
    <Card title="Stake" subtitle="Deposit ETH and receive liquid staked ETH that earns rewards via daily rebase.">
      <StatGrid>
        <Stat label="APR (latest)" value={formatPercent(page.data?.stats.aprLast ?? null)} />
        <Stat label="APR (7-day avg)" value={formatPercent(page.data?.stats.aprAverage ?? null)} />
        <Stat label="Total ETH staked" value={formatDecimal(page.data?.stats.totalEthStaked ?? null, 0)} />
        <Stat label="Protocol fee" value={formatPercent(page.data?.rewardFee ?? null)} />
      </StatGrid>

      <AmountInput
        value={amount}
        onChange={setAmount}
        token="ETH"
        disabled={flow.isBusy}
        label="Amount to stake"
        balance={formatUnits(balance.wei, 18, 6)}
        balanceLoading={balance.loading}
        onMax={balance.wei != null ? () => setAmount(formatUnits(balance.wei, 18, 18)) : undefined}
      />

      <label className="toggle">
        <input type="checkbox" checked={toWrapped} disabled={flow.isBusy} onChange={(e) => setToWrapped(e.target.checked)} />
        <span>
          Receive <strong>wstETH</strong> instead of stETH (stake &amp; wrap in one transaction)
        </span>
      </label>

      <p className="receive-hint">
        You will receive <strong>{toWrapped ? 'wstETH' : 'stETH'}</strong>.
        {page.data?.maxTransactionCost?.usd != null && (
          <> Est. max network cost: {formatUsd(page.data.maxTransactionCost.usd)}.</>
        )}
      </p>

      {account ? (
        <button
          type="button"
          className="btn btn-primary btn-block"
          disabled={!canSubmit}
          onClick={() =>
            void flow.run(
              () => api.stake({ amount, toWrapped }),
              `Staked ${amount} ETH. You now hold ${toWrapped ? 'wstETH' : 'stETH'}.`,
            )
          }
        >
          {flow.isBusy ? 'Processing…' : 'Stake'}
        </button>
      ) : (
        <div className="btn-block-center">
          <ConnectButton />
        </div>
      )}

      <TxStatus flow={flow} />
      {page.error && <p className="muted-error">Couldn’t load page stats: {page.error}</p>}
    </Card>
  )
}
