import { useCallback, useState } from 'react'
import { useWallet } from './useWallet'
import type { UnsignedTx } from '../types'

export type TxPhase = 'idle' | 'building' | 'signing' | 'mining' | 'success' | 'error'

export interface TxFlowState {
  phase: TxPhase
  message: string | null
  /** e.g. "Confirming transaction 1 of 2…" */
  step: string | null
  hashes: string[]
  isBusy: boolean
  /**
   * Run an action: `build` fetches the unsigned tx(s) from the backend, then the
   * wallet signs + submits them in order, waiting for each to confirm.
   * Resolves to `true` on success, `false` if it errored.
   */
  run: (build: () => Promise<UnsignedTx[] | UnsignedTx>, successMessage?: string) => Promise<boolean>
  reset: () => void
}

export function useTxFlow(): TxFlowState {
  const { send } = useWallet()
  const [phase, setPhase] = useState<TxPhase>('idle')
  const [message, setMessage] = useState<string | null>(null)
  const [step, setStep] = useState<string | null>(null)
  const [hashes, setHashes] = useState<string[]>([])

  const reset = useCallback(() => {
    setPhase('idle')
    setMessage(null)
    setStep(null)
    setHashes([])
  }, [])

  const run = useCallback<TxFlowState['run']>(
    async (build, successMessage = 'Transaction confirmed.') => {
      setPhase('building')
      setMessage(null)
      setStep('Preparing transaction…')
      setHashes([])
      try {
        const built = await build()
        const txs = Array.isArray(built) ? built : [built]
        if (txs.length === 0) throw new Error('Backend returned no transactions.')

        await send(txs, ({ index, total, hash, phase: stepPhase }) => {
          const label = total > 1 ? `transaction ${index + 1} of ${total}` : 'transaction'
          if (stepPhase === 'signing') {
            setPhase('signing')
            setStep(`Awaiting signature for ${label}…`)
          } else if (stepPhase === 'mining') {
            setPhase('mining')
            setStep(`Confirming ${label} on-chain…`)
            if (hash) setHashes((h) => [...h, hash])
          }
        })

        setPhase('success')
        setStep(null)
        setMessage(successMessage)
        return true
      } catch (err) {
        setPhase('error')
        setStep(null)
        setMessage(humanizeError(err))
        return false
      }
    },
    [send],
  )

  return { phase, message, step, hashes, isBusy: phase === 'building' || phase === 'signing' || phase === 'mining', run, reset }
}

function humanizeError(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code: unknown }).code
    // EIP-1193 user rejection
    if (code === 4001) return 'You rejected the request in your wallet.'
  }
  if (err instanceof Error) return err.message
  return 'Something went wrong.'
}
