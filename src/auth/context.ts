import { createContext } from 'react'

export interface AuthState {
  /** True when a valid token exists AND it belongs to the connected wallet. */
  isAuthenticated: boolean
  /** Sign-in (SIWE) is in progress (awaiting nonce / signature / verify). */
  isAuthenticating: boolean
  /** The wallet address the current token authenticates (lower-cased), if any. */
  address: string | null
  error: string | null
  /** Run the nonce -> personal_sign -> verify flow for the connected wallet. */
  signIn: () => Promise<void>
  /** Revoke the session server-side and clear the local token. */
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)
