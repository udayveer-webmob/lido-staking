// Single source of truth for the auth session (JWT + which wallet it belongs to).
// The feature API client reads the token from here; React subscribes via
// useSyncExternalStore. Persisted to sessionStorage (a short-lived, per-tab store,
// per the guide's "in memory or a short-lived store" guidance — never a cookie/URL).

import { ApiError } from './http'
import * as authApi from './authApi'

export interface Session {
  token: string
  /** Lower-cased wallet address this token authenticates. */
  address: string
}

const STORAGE_KEY = 'lido.auth.session'

function hydrate(): Session | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Session
    if (parsed && typeof parsed.token === 'string' && typeof parsed.address === 'string') return parsed
  } catch {
    /* ignore */
  }
  return null
}

let session: Session | null = hydrate()
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Stable snapshot for useSyncExternalStore (same ref until it changes). */
export function getSession(): Session | null {
  return session
}

export function getToken(): string | null {
  return session?.token ?? null
}

export function setSession(next: Session): void {
  session = { token: next.token, address: next.address.toLowerCase() }
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  } catch {
    /* ignore quota/availability */
  }
  emit()
}

export function clearSession(): void {
  session = null
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
  emit()
}

// Dedupe concurrent refreshes so a burst of 401s near expiry triggers one call.
let refreshInflight: Promise<string | null> | null = null

/**
 * Try to rotate the JWT. Returns the new token, or null if there's no session or
 * refresh failed. A 401 from refresh means the session is truly dead -> clear it.
 */
export function tryRefresh(): Promise<string | null> {
  const current = session
  if (!current) return Promise.resolve(null)
  if (!refreshInflight) {
    refreshInflight = authApi
      .refresh(current.token)
      .then(({ token }) => {
        setSession({ token, address: current.address })
        return token
      })
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 401) clearSession()
        return null
      })
      .finally(() => {
        refreshInflight = null
      })
  }
  return refreshInflight
}
