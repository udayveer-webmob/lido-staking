// Base URL prefixed to every API path (auth + Lido feature routes).
// Empty in dev -> same-origin requests hit the Vite proxy (see vite.config.ts).
// In prod, set VITE_API_BASE_URL to the Nginx `/api` base (e.g. https://host/api).
export const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')
