// Display + conversion helpers. Kept dependency-free (no ethers/viem) since the
// backend already does the heavy lifting and hands us decimal/wei strings.

const DASH = '—' // em dash, shown when a value is null/unavailable

/** Convert a decimal amount string (e.g. "1.5") into a wei `0x` hex string. */
export function decimalToWeiHex(amount: string, decimals = 18): string {
  return '0x' + decimalToWei(amount, decimals).toString(16)
}

/** Convert a decimal amount string into a wei bigint. */
export function decimalToWei(amount: string, decimals = 18): bigint {
  const trimmed = amount.trim()
  if (!/^\d*\.?\d*$/.test(trimmed) || trimmed === '' || trimmed === '.') {
    throw new Error(`Invalid amount: "${amount}"`)
  }
  const [whole, frac = ''] = trimmed.split('.')
  const fracPadded = (frac + '0'.repeat(decimals)).slice(0, decimals)
  return BigInt(whole || '0') * 10n ** BigInt(decimals) + BigInt(fracPadded || '0')
}

/** Format a wei (decimal-string) value as a human decimal with up to `maxFrac` places. */
export function formatUnits(wei: string | bigint | undefined | null, decimals = 18, maxFrac = 6): string {
  if (wei === undefined || wei === null || wei === '') return DASH
  let value: bigint
  try {
    value = typeof wei === 'bigint' ? wei : BigInt(wei)
  } catch {
    return DASH
  }
  const negative = value < 0n
  if (negative) value = -value
  const base = 10n ** BigInt(decimals)
  const whole = value / base
  const frac = value % base
  const fracStr = frac.toString().padStart(decimals, '0').slice(0, maxFrac).replace(/0+$/, '')
  const out = fracStr ? `${whole}.${fracStr}` : `${whole}`
  return negative ? `-${out}` : out
}

/** A plain decimal string (already human units) trimmed to `maxFrac` places. */
export function formatDecimal(value: string | number | null | undefined, maxFrac = 4): string {
  if (value === null || value === undefined || value === '') return DASH
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return DASH
  return n.toLocaleString('en-US', { maximumFractionDigits: maxFrac })
}

export function formatUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return DASH
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return DASH
  return `${formatDecimal(value, 2)}%`
}

/** Short 0x1234…abcd address form. */
export function shortAddress(address: string): string {
  if (!address || address.length < 10) return address
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

export function formatTimestamp(seconds: number | undefined): string {
  if (!seconds || !Number.isFinite(seconds)) return DASH
  // Lido reward history uses unix seconds.
  return new Date(seconds * 1000).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

/** Human ETA from a seconds count, e.g. "~3d 18h". */
export function formatEta(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) return DASH
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `~${d}d ${h}h`
  if (h > 0) return `~${h}h ${m}m`
  return `~${m}m`
}

export { DASH }
