// Wallet auth endpoints (Sign-In with Ethereum -> JWT).
// These are public / Bearer-only routes; they do NOT go through the feature
// client's 401-refresh-retry (that would recurse on the refresh call itself).

import { httpRequest } from './http'
import { MAINNET_CHAIN_ID } from '../types'

export interface NonceResponse {
  nonce: string
  /** Ready-to-sign SIWE message — sign verbatim, don't rebuild. */
  message: string
}

export interface TokenResponse {
  token: string
}

/** Step 1 (public): get the exact message to sign. Rate limit 10/60s. */
export function getNonce(address: string, chainId: number = MAINNET_CHAIN_ID): Promise<NonceResponse> {
  const q = new URLSearchParams({ address, chainId: String(chainId) })
  return httpRequest<NonceResponse>(`/auth/wallet/nonce?${q.toString()}`)
}

/** Step 3 (public): exchange the signature for a JWT. Rate limit 5/60s. */
export function verify(params: { address: string; signature: string; message: string }): Promise<TokenResponse> {
  return httpRequest<TokenResponse>('/auth/wallet/verify', {
    method: 'POST',
    body: JSON.stringify(params),
  })
}

/** Rotate to a fresh JWT (extends the session without re-signing). Rate limit 30/60s. */
export function refresh(token: string): Promise<TokenResponse> {
  return httpRequest<TokenResponse>('/auth/wallet/refresh', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  })
}

/** Revoke the current session server-side. */
export function logout(token: string): Promise<{ message: string }> {
  return httpRequest<{ message: string }>('/auth/wallet/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  })
}
