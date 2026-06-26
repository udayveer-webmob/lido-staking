import { useState } from 'react'
import { Card } from '../components/Card'
import { ConnectButton } from '../components/ConnectButton'
import { Stat, StatGrid } from '../components/Stat'
import { usePageData } from '../lib/usePageData'
import { useBalance } from '../lib/useBalance'
import { useWallet } from '../wallet/useWallet'
import * as api from '../lib/api'
import { formatTimestamp, formatUnits } from '../lib/format'
import type { RewardEvent, RewardsCurrency } from '../types'

export function RewardsTab() {
  const { account } = useWallet()
  const [currency, setCurrency] = useState<RewardsCurrency>('USD')
  const [sort, setSort] = useState<'desc' | 'asc'>('desc')
  const balance = useBalance('steth')

  if (!account) {
    return (
      <Card title="Rewards" subtitle="Your stETH staking reward history.">
        <div className="empty-state">
          <p>Connect your wallet to view your reward history.</p>
          <ConnectButton />
        </div>
      </Card>
    )
  }

  return (
    <Card title="Rewards" subtitle="Per-address stETH reward history, proxied from Lido.">
      <StatGrid>
        <Stat
          label="Your stETH balance"
          value={`${balance.loading ? '…' : formatUnits(balance.wei, 18, 6)} stETH`}
        />
      </StatGrid>

      <div className="rewards-controls">
        <label className="field inline">
          <span className="field-label">Currency</span>
          <select value={currency} onChange={(e) => setCurrency(e.target.value as RewardsCurrency)}>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
          </select>
        </label>
        <label className="field inline">
          <span className="field-label">Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as 'desc' | 'asc')}>
            <option value="desc">Newest first</option>
            <option value="asc">Oldest first</option>
          </select>
        </label>
      </div>

      <RewardsTable account={account} currency={currency} sort={sort} />
    </Card>
  )
}

function RewardsTable({ account, currency, sort }: { account: string; currency: RewardsCurrency; sort: 'desc' | 'asc' }) {
  const { data, loading, error } = usePageData(
    () => api.getRewards({ userAddress: account, currency, sort, limit: 50 }),
    [account, currency, sort],
  )

  if (loading) return <p className="info-note">Loading reward history…</p>
  if (error) return <p className="muted-error">Couldn’t load rewards: {error}</p>

  const events: RewardEvent[] = Array.isArray(data?.events) ? data!.events! : []

  if (events.length === 0) {
    return (
      <div className="empty-state">
        <p>No reward history found for this address yet.</p>
        <p className="info-note">stETH rewards accrue daily via rebase once you hold a balance.</p>
      </div>
    )
  }

  return (
    <div className="table-wrap">
      <table className="rewards-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Type</th>
            <th className="num">Reward (stETH)</th>
            <th className="num">Balance (stETH)</th>
          </tr>
        </thead>
        <tbody>
          {events.map((ev, i) => (
            <tr key={i}>
              <td>{formatTimestamp(ev.blockTime)}</td>
              <td>{ev.type ?? '—'}</td>
              <td className="num">{formatUnits(ev.rewards)}</td>
              <td className="num">{formatUnits(ev.balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
