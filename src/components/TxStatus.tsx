import type { TxFlowState } from '../wallet/useTxFlow'

const ETHERSCAN = 'https://etherscan.io/tx/'

export function TxStatus({ flow }: { flow: TxFlowState }) {
  const { phase, message, step, hashes } = flow
  if (phase === 'idle') return null

  const tone = phase === 'error' ? 'error' : phase === 'success' ? 'success' : 'pending'

  return (
    <div className={`tx-status tx-${tone}`} role="status" aria-live="polite">
      <div className="tx-status-row">
        {tone === 'pending' && <span className="spinner" aria-hidden />}
        <span>{step ?? message}</span>
      </div>
      {hashes.length > 0 && (
        <ul className="tx-hashes">
          {hashes.map((h, i) => (
            <li key={h}>
              tx {hashes.length > 1 ? i + 1 : ''}:{' '}
              <a href={`${ETHERSCAN}${h}`} target="_blank" rel="noreferrer">
                {h.slice(0, 10)}…{h.slice(-8)}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
