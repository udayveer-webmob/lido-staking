// API client for the Lido feature endpoints. Every call requires a JWT
// (`Authorization: Bearer <token>`); on 401 we try a one-shot token refresh and
// retry before giving up. Action endpoints return unsigned transaction(s);
// page endpoints return read-only widget data.

import { ApiError, httpRequest } from './http'
import { clearSession, getToken, tryRefresh } from './authStore'
import {
  MAINNET_CHAIN_ID,
  type RewardsCurrency,
  type RewardsResponse,
  type StakePageData,
  type UnsignedTx,
  type UnwrapPageData,
  type WithdrawAsset,
  type WithdrawalRequest,
  type WrapPageData,
} from '../types'

export { ApiError }

/** Authenticated request: attaches the Bearer token, refreshes + retries once on 401. */
async function request<T>(path: string, init?: RequestInit, retry = true): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = { ...(init?.headers as Record<string, string>) }
  if (token) headers.Authorization = `Bearer ${token}`

  try {
    return await httpRequest<T>(path, { ...init, headers })
  } catch (err) {
    if (err instanceof ApiError && err.status === 401 && retry) {
      const fresh = await tryRefresh()
      if (fresh) return request<T>(path, init, false)
      // Refresh didn't yield a token — session is gone; surface re-auth.
      clearSession()
    }
    throw err
  }
}

// ----- Actions (return unsigned txs) -----

/** Stake ETH -> stETH (or -> wstETH when toWrapped). Returns a single tx. */
export function stake(params: {
  amount: string
  toWrapped?: boolean
  referral?: string
}): Promise<UnsignedTx> {
  return request<UnsignedTx>('/stake/stake', {
    method: 'POST',
    body: JSON.stringify({
      protocol: 'lido',
      tokenType: 'eth',
      amount: params.amount,
      chainId: MAINNET_CHAIN_ID,
      toWrapped: params.toWrapped ?? false,
      referral: params.referral || '0x0000000000000000000000000000000000000000',
    }),
  })
}

/** Wrap stETH -> wstETH. Returns 1–2 txs ([approve, wrap] if allowance is low). */
export function wrap(params: { amount: string; userAddress: string }): Promise<UnsignedTx[]> {
  return request<UnsignedTx[]>('/stake/lido/wrap', {
    method: 'POST',
    body: JSON.stringify({
      amount: params.amount,
      userAddress: params.userAddress,
      chainId: MAINNET_CHAIN_ID,
    }),
  })
}

/** Unwrap wstETH -> stETH. Returns a single tx (no approval needed). */
export function unwrap(params: { amount: string }): Promise<UnsignedTx> {
  return request<UnsignedTx>('/stake/lido/unwrap', {
    method: 'POST',
    body: JSON.stringify({ amount: params.amount, chainId: MAINNET_CHAIN_ID }),
  })
}

// ----- Unstake (async withdrawal: request -> finalize ~1-5d -> claim) -----

/**
 * Step 4a — request a withdrawal of stETH/wstETH for ETH. Returns 1–2 txs
 * ([approve(token -> queue), request] if allowance is low, else [request]).
 */
export async function requestWithdrawal(params: {
  amount: string
  asset: WithdrawAsset
  userAddress: string
}): Promise<UnsignedTx[]> {
  const result = await request<UnsignedTx | UnsignedTx[]>('/stake/lido/request-withdrawal', {
    method: 'POST',
    body: JSON.stringify({
      amount: params.amount,
      asset: params.asset,
      userAddress: params.userAddress,
      chainId: MAINNET_CHAIN_ID,
    }),
  })
  return Array.isArray(result) ? result : [result]
}

/** Step 4b — list the user's withdrawal requests (newest first), synced on-chain. */
export function getWithdrawals(userAddress: string): Promise<WithdrawalRequest[]> {
  const q = new URLSearchParams({ userAddress, chainId: String(MAINNET_CHAIN_ID) })
  return request<WithdrawalRequest[]>(`/stake/lido/withdrawals?${q.toString()}`)
}

/** Step 4c — claim finalized requests for ETH. Returns a single claim tx. */
export function claimWithdrawals(params: { userAddress: string; requestIds: string[] }): Promise<UnsignedTx> {
  return request<UnsignedTx>('/stake/lido/claim', {
    method: 'POST',
    body: JSON.stringify({
      userAddress: params.userAddress,
      requestIds: params.requestIds,
      chainId: MAINNET_CHAIN_ID,
    }),
  })
}

// ----- Page data (read-only) -----

export function getStakePage(): Promise<StakePageData> {
  return request<StakePageData>('/stake/lido/stake-page')
}

export function getWrapPage(): Promise<WrapPageData> {
  return request<WrapPageData>('/stake/lido/wrap-page')
}

export function getUnwrapPage(): Promise<UnwrapPageData> {
  return request<UnwrapPageData>('/stake/lido/unwrap-page')
}

export function getRewards(params: {
  userAddress: string
  currency?: RewardsCurrency
  sort?: 'asc' | 'desc'
  skip?: number
  limit?: number
}): Promise<RewardsResponse> {
  const q = new URLSearchParams({ userAddress: params.userAddress })
  if (params.currency) q.set('currency', params.currency)
  if (params.sort) q.set('sort', params.sort)
  if (params.skip !== undefined) q.set('skip', String(params.skip))
  if (params.limit !== undefined) q.set('limit', String(params.limit))
  return request<RewardsResponse>(`/stake/lido/rewards?${q.toString()}`)
}
