import { useState } from 'react'
import { Card } from '../components/Card'
import { AmountInput } from '../components/AmountInput'
import { TxStatus } from '../components/TxStatus'
import { ConnectButton } from '../components/ConnectButton'
import { usePageData } from '../lib/usePageData'
import { useBalance } from '../lib/useBalance'
import { useTxFlow } from '../wallet/useTxFlow'
import { useWallet } from '../wallet/useWallet'
import { formatDecimal, formatEta, formatUnits } from '../lib/format'
import * as api from '../lib/api'
import type { WithdrawAsset, WithdrawalRequest } from '../types'

// Lido unstaking is async: request -> protocol finalizes (~1-5 days) -> claim ETH.
// Each request mints an "unstETH" NFT; the backend reads request IDs on-chain.

export function UnstakeTab() {
  const { account } = useWallet()
  const requestFlow = useTxFlow()
  const claimFlow = useTxFlow()
  const [amount, setAmount] = useState('')
  const [asset, setAsset] = useState<WithdrawAsset>('steth')
  const [refreshKey, setRefreshKey] = useState(0)

  const balance = useBalance(asset === 'wsteth' ? 'wsteth' : 'steth')
  const list = usePageData<WithdrawalRequest[]>(
    () => (account ? api.getWithdrawals(account) : Promise.resolve([])),
    [account, refreshKey],
  )

  const token = asset === 'wsteth' ? 'wstETH' : 'stETH'
  const canRequest = Boolean(account) && Number(amount) > 0 && !requestFlow.isBusy
  const requests = list.data ?? []
  const claimableIds = requests.filter((r) => r.claimable).map((r) => r.requestId)

  const submitRequest = () => {
    if (!account) return
    void (async () => {
      const ok = await requestFlow.run(
        () => api.requestWithdrawal({ amount, asset, userAddress: account }),
        `Requested withdrawal of ${amount} ${token}. Track it below and claim once finalized.`,
      )
      if (ok) {
        void balance.refetch()
        setRefreshKey((k) => k + 1)
        setAmount('')
      }
    })()
  }

  const claim = (requestIds: string[]) => {
    if (!account || requestIds.length === 0) return
    void (async () => {
      const ok = await claimFlow.run(
        () => api.claimWithdrawals({ userAddress: account, requestIds }),
        `Claimed ${requestIds.length} withdrawal${requestIds.length > 1 ? 's' : ''} — ETH sent to your wallet.`,
      )
      if (ok) setRefreshKey((k) => k + 1)
    })()
  }

  return (
    <Card title="Unstake" subtitle="Withdraw stETH or wstETH for ETH. Async: request now, claim after the protocol finalizes (~1–5 days).">
      {/* ---- Request ---- */}
      <div className="seg">
        <span className="field-label">Withdraw</span>
        <div className="segmented">
          {(['steth', 'wsteth'] as const).map((a) => (
            <button
              key={a}
              type="button"
              className={`seg-btn ${asset === a ? 'seg-btn-active' : ''}`}
              onClick={() => setAsset(a)}
              disabled={requestFlow.isBusy}
            >
              {a === 'steth' ? 'stETH' : 'wstETH'}
            </button>
          ))}
        </div>
      </div>

      <AmountInput
        value={amount}
        onChange={setAmount}
        token={token}
        disabled={requestFlow.isBusy}
        label="Amount to unstake"
        balance={formatUnits(balance.wei, 18, 6)}
        balanceLoading={balance.loading}
        onMax={balance.wei != null ? () => setAmount(formatUnits(balance.wei, 18, 18)) : undefined}
      />

      <p className="info-note">
        Large amounts are split into multiple requests (max 1000 stETH each). If the queue isn’t yet approved for your{' '}
        {token}, an approval runs first — two signatures, in order.
      </p>

      {account ? (
        <button type="button" className="btn btn-primary btn-block" disabled={!canRequest} onClick={submitRequest}>
          {requestFlow.isBusy ? 'Processing…' : 'Request withdrawal'}
        </button>
      ) : (
        <div className="btn-block-center">
          <ConnectButton />
        </div>
      )}

      <TxStatus flow={requestFlow} />

      {/* ---- Requests list ---- */}
      <div className="section-divider" />
      <div className="list-header">
        <h3>Your withdrawal requests</h3>
        <div className="list-header-actions">
          {claimableIds.length > 1 && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={claimFlow.isBusy}
              onClick={() => claim(claimableIds)}
            >
              Claim all ({claimableIds.length})
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setRefreshKey((k) => k + 1)}
            disabled={list.loading}
          >
            Refresh
          </button>
        </div>
      </div>

      {list.loading && requests.length === 0 ? (
        <p className="info-note">Loading withdrawal requests…</p>
      ) : list.error ? (
        <p className="muted-error">Couldn’t load withdrawals: {list.error}</p>
      ) : requests.length === 0 ? (
        <p className="info-note">No withdrawal requests yet. Request one above to start the queue.</p>
      ) : (
        <div className="table-wrap">
          <table className="rewards-table">
            <thead>
              <tr>
                <th>Request</th>
                <th className="num">Amount (stETH)</th>
                <th>Status</th>
                <th className="num">ETA / Action</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.requestId}>
                  <td>#{r.requestId}</td>
                  <td className="num">{formatDecimal(r.amountStETH, 6)}</td>
                  <td>
                    <StatusBadge request={r} />
                  </td>
                  <td className="num">
                    {r.claimable ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={claimFlow.isBusy}
                        onClick={() => claim([r.requestId])}
                      >
                        Claim
                      </button>
                    ) : r.isClaimed ? (
                      '—'
                    ) : (
                      formatEta(r.etaSeconds)
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <TxStatus flow={claimFlow} />
    </Card>
  )
}

function StatusBadge({ request }: { request: WithdrawalRequest }) {
  const tone = request.isClaimed ? 'claimed' : request.claimable ? 'ready' : 'pending'
  const label = request.isClaimed ? 'Claimed' : request.claimable ? 'Claimable' : request.status || 'Pending'
  return <span className={`badge badge-${tone}`}>{label}</span>
}
