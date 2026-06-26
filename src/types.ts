// Shared types for the Lido frontend.
//
// Per the integration guide, the backend NEVER signs. Every action endpoint
// returns one or more *unsigned* transactions; the wallet signs + submits them
// in order. `bigint` fields (value, gasLimit) arrive encoded as strings.

export const MAINNET_CHAIN_ID = 1

// Lido token contracts (mainnet / Anvil fork). Both 18 decimals.
export const STETH_ADDRESS = '0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84'
export const WSTETH_ADDRESS = '0x7f39C581F595B53c5cb19bD0b3f8dA6c935E2Ca0'

/** An unsigned transaction as returned by the backend. */
export interface UnsignedTx {
  to: string
  data: string
  /** Wei amount, encoded as a decimal string. */
  value: string
  chainId: number
  /** Optional gas limit, decimal string or number. */
  gasLimit?: string | number
  [key: string]: unknown
}

/** Money-ish value used across the page-data endpoints. */
export interface EthUsd {
  eth: string | null
  usd: number | null
}

// ----- Action request bodies -----

export interface StakeRequest {
  protocol: 'lido'
  tokenType: 'eth'
  amount: string
  chainId: number
  toWrapped?: boolean
  referral?: string
}

export interface WrapRequest {
  amount: string
  userAddress: string
  chainId: number
}

export interface UnwrapRequest {
  amount: string
  chainId: number
}

// Unstake (async withdrawal) — request which token to withdraw for ETH.
export type WithdrawAsset = 'steth' | 'wsteth'

export interface RequestWithdrawalRequest {
  amount: string
  asset: WithdrawAsset
  userAddress: string
  chainId: number
}

/** A single withdrawal request as returned by GET /stake/lido/withdrawals. */
export interface WithdrawalRequest {
  requestId: string
  amountStETH: string
  isFinalized: boolean
  isClaimed: boolean
  /** true == isFinalized && !isClaimed — ready to claim. */
  claimable: boolean
  /** Estimated seconds to finalization (may be null). */
  etaSeconds: number | null
  status: 'pending' | 'finalized' | 'claimed' | (string & {})
}

// ----- Page-data responses (read-only widgets) -----

export interface StakePageData {
  stats: {
    aprLast: number | null
    aprAverage: number | null
    totalEthStaked: string | null
    stEthMarketCap: number | null
    stakers: number | null
  }
  rewardFee: number | null
  maxTransactionCost: EthUsd | null
}

export interface ExchangeRate {
  stEthPerWstEth: string | null
  wstEthPerStEth: string | null
}

export interface WrapPageData {
  exchangeRate: ExchangeRate
  maxUnlockCost: EthUsd | null
  maxTransactionCost: EthUsd | null
}

export interface UnwrapPageData {
  exchangeRate: ExchangeRate
  maxTransactionCost: EthUsd | null
}

// ----- Rewards -----
// The rewards endpoint proxies Lido's reward-history payload "as-is", so we type
// it loosely and render defensively.
export interface RewardEvent {
  type?: string
  blockTime?: number
  rewards?: string
  balance?: string
  change?: string
  currencyChange?: number
  apr?: number
  [key: string]: unknown
}

export interface RewardsResponse {
  events?: RewardEvent[]
  totals?: Record<string, unknown>
  [key: string]: unknown
}

export type RewardsCurrency = 'USD' | 'EUR' | 'GBP'
