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
import { formatDecimal, formatUnits, formatUsd } from '../lib/format'

export function WrapTab() {
  const { account } = useWallet()
  const flow = useTxFlow()
  const [amount, setAmount] = useState('')
  const page = usePageData(api.getWrapPage)
  const balance = useBalance('steth')

  useEffect(() => {
    if (flow.phase === 'success') void balance.refetch()
  }, [flow.phase, balance])

  const canSubmit = Boolean(account) && Number(amount) > 0 && !flow.isBusy
  const rate = page.data?.exchangeRate
  const estOut = rate?.wstEthPerStEth && Number(amount) > 0 ? Number(amount) * Number(rate.wstEthPerStEth) : null

  return (
    <Card title="Wrap" subtitle="Convert rebasing stETH into wstETH, whose balance is fixed but grows in value.">
      <StatGrid>
        <Stat label="1 wstETH =" value={`${formatDecimal(rate?.stEthPerWstEth ?? null)} stETH`} />
        <Stat label="1 stETH =" value={`${formatDecimal(rate?.wstEthPerStEth ?? null)} wstETH`} />
        <Stat label="Approve (unlock) cost" value={formatUsd(page.data?.maxUnlockCost?.usd ?? null)} />
        <Stat label="Wrap cost" value={formatUsd(page.data?.maxTransactionCost?.usd ?? null)} />
      </StatGrid>

      <AmountInput
        value={amount}
        onChange={setAmount}
        token="stETH"
        disabled={flow.isBusy}
        label="Amount to wrap"
        balance={formatUnits(balance.wei, 18, 6)}
        balanceLoading={balance.loading}
        onMax={balance.wei != null ? () => setAmount(formatUnits(balance.wei, 18, 18)) : undefined}
      />

      <p className="receive-hint">
        You will receive ≈ <strong>{estOut != null ? formatDecimal(estOut, 6) : '—'} wstETH</strong>.
      </p>
      <p className="info-note">
        If stETH isn’t yet approved for the wstETH contract, this runs an approval first, then the wrap — two
        signatures, in order.
      </p>

      {account ? (
        <button
          type="button"
          className="btn btn-primary btn-block"
          disabled={!canSubmit}
          onClick={() =>
            void flow.run(() => api.wrap({ amount, userAddress: account! }), `Wrapped ${amount} stETH into wstETH.`)
          }
        >
          {flow.isBusy ? 'Processing…' : 'Wrap'}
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
