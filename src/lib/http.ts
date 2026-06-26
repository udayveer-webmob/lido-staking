// Low-level HTTP helper shared by the auth and feature API clients.
// No token/auth logic here — callers attach headers as needed.

import { API_BASE } from './config'

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

export function extractMessage(body: unknown): string | null {
  if (body && typeof body === 'object') {
    const obj = body as Record<string, unknown>
    if (typeof obj.message === 'string') return obj.message
    if (typeof obj.error === 'string') return obj.error
  }
  return null
}

/** Fetch + parse JSON, throwing ApiError on network failure or non-2xx. */
export async function httpRequest<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    })
  } catch {
    throw new ApiError(
      'Could not reach the backend. Is it running and is VITE_API_PROXY_TARGET correct?',
      0,
    )
  }

  const text = await res.text()
  const body = text ? safeJson(text) : null

  if (!res.ok) {
    const message = extractMessage(body) || text || `Request failed (${res.status})`
    throw new ApiError(message, res.status)
  }
  return body as T
}
