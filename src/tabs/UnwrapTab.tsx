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

export function UnwrapTab() {
  const { account } = useWallet()
  const flow = useTxFlow()
  const [amount, setAmount] = useState('')
  const page = usePageData(api.getUnwrapPage)
  const balance = useBalance('wsteth')

  useEffect(() => {
    if (flow.phase === 'success') void balance.refetch()
  }, [flow.phase, balance])

  const canSubmit = Boolean(account) && Number(amount) > 0 && !flow.isBusy
  const rate = page.data?.exchangeRate
  const estOut = rate?.stEthPerWstEth && Number(amount) > 0 ? Number(amount) * Number(rate.stEthPerWstEth) : null

  return (
    <Card title="Unwrap" subtitle="Convert wstETH back into rebasing stETH. No approval needed — it burns your own wstETH.">
      <StatGrid>
        <Stat label="1 wstETH =" value={`${formatDecimal(rate?.stEthPerWstEth ?? null)} stETH`} />
        <Stat label="1 stETH =" value={`${formatDecimal(rate?.wstEthPerStEth ?? null)} wstETH`} />
        <Stat label="Unwrap cost" value={formatUsd(page.data?.maxTransactionCost?.usd ?? null)} />
      </StatGrid>

      <AmountInput
        value={amount}
        onChange={setAmount}
        token="wstETH"
        disabled={flow.isBusy}
        label="Amount to unwrap"
        balance={formatUnits(balance.wei, 18, 6)}
        balanceLoading={balance.loading}
        onMax={balance.wei != null ? () => setAmount(formatUnits(balance.wei, 18, 18)) : undefined}
      />

      <p className="receive-hint">
        You will receive ≈ <strong>{estOut != null ? formatDecimal(estOut, 6) : '—'} stETH</strong>.
      </p>

      {account ? (
        <button
          type="button"
          className="btn btn-primary btn-block"
          disabled={!canSubmit}
          onClick={() => void flow.run(() => api.unwrap({ amount }), `Unwrapped ${amount} wstETH into stETH.`)}
        >
          {flow.isBusy ? 'Processing…' : 'Unwrap'}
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
