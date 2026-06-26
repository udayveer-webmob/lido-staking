# Lido: Stake / Wrap / Unwrap / Unstake — Frontend Integration Guide

How the Lido staking flow works end-to-end. **The backend never signs.** Every
endpoint returns one or more **unsigned transactions** (with `bigint` fields encoded
as strings); the wallet signs and submits them, in order.

- **Auth required**: send `Authorization: Bearer <jwt>` on every call here (see the
  *Wallet Auth & JWT* guide). These are not public routes.
- **Ethereum mainnet only** (`chainId: 1`). On dev/local this resolves to the Anvil fork.
- Amounts are **decimal strings** (e.g. `"1.5"`); both stETH and wstETH use 18 decimals.
- Unsigned tx shape: `{ to, data, value, chainId, gasLimit?, ... }` (`value` is a string).
- **Unstake is asynchronous** (request -> finalize ~1-5 days -> claim); see section 4.

---

## 1. Stake — ETH -> stETH (or -> wstETH)

**Endpoint:** `POST /stake/stake`

**Request body**
```json
{
  "protocol": "lido",
  "tokenType": "eth",
  "amount": "1.5",
  "chainId": 1,
  "toWrapped": false,
  "referral": "0x0000000000000000000000000000000000000000"
}
```
- `toWrapped` (optional): `true` stakes **and** wraps in one tx (ETH -> wstETH) via the
  wstETH `receive()` path. Default `false` -> ETH -> stETH.
- `referral` (optional): address for Lido's rewards-share program; omit or use the zero
  address if unused.

**What the backend does**
1. Checks `isStakingPaused()` and `getCurrentStakeLimit()`.
   - If paused or `amount` exceeds the current limit -> **HTTP 400** with a clear message.
2. Builds the tx:
   - default -> `submit(referral)` on the stETH contract, `value` = the ETH amount.
   - `toWrapped: true` -> ETH sent to the wstETH contract (empty calldata).

**Response:** a **single** unsigned tx.
```json
{ "to": "0xae7ab9...fe84", "data": "0xa1903eab...", "value": "1500000000000000000", "chainId": 1 }
```

**Frontend steps**
1. Collect the ETH amount.
2. Call the endpoint.
3. Sign + send the returned tx.
4. On confirmation the user holds stETH (or wstETH if `toWrapped`). stETH balance then
   grows daily via rebase.

---

## 2. Wrap — stETH -> wstETH

**Endpoint:** `POST /stake/lido/wrap`

**Request body**
```json
{ "amount": "1", "userAddress": "0xUSER...", "chainId": 1 }
```

**What the backend does**
- Reads `allowance(user -> wstETH)` for stETH and returns an **array**:
  - allowance **insufficient** -> `[ approve(stETH -> wstETH), wrap(amount) ]`
  - already approved -> `[ wrap(amount) ]`

**Response:** an **array** of unsigned txs (length 1 or 2).
```json
[
  { "to": "0xae7ab9...fe84", "data": "0x095ea7b3...", "value": "0", "chainId": 1 },
  { "to": "0x7f39c5...2ca0", "data": "0xea598cb0...", "value": "0", "chainId": 1 }
]
```

**Frontend steps**
1. Call the endpoint.
2. Sign + send each tx **in order**. If two are returned, **wait for the approve tx to
   confirm** before sending the wrap tx.
3. Result: stETH spent, ~`getWstETHByStETH(amount)` wstETH received.

> Always submit the array in the given order; never reorder or skip the approval.

---

## 3. Unwrap — wstETH -> stETH

**Endpoint:** `POST /stake/lido/unwrap`

**Request body**
```json
{ "amount": "1", "chainId": 1 }
```

**What the backend does**
- Returns a **single** `unwrap(amount)` tx on the wstETH contract. No approval is needed
  (it burns the caller's own wstETH).

**Response:** a single unsigned tx.
```json
{ "to": "0x7f39c5...2ca0", "data": "0xde0e9a3e...", "value": "0", "chainId": 1 }
```

**Frontend steps**
1. Call the endpoint.
2. Sign + send the tx.
3. Result: wstETH burned, stETH received.

---

## 4. Unstake — withdraw stETH/wstETH for ETH (async)

Lido unstaking is a **3-step asynchronous flow**: **request** -> wait for the protocol
to **finalize** (~1-5 days) -> **claim** ETH. Each request mints an "unstETH" NFT.

### 4a. Request — `POST /stake/lido/request-withdrawal`

**Request body**
```json
{ "amount": "5", "asset": "steth", "userAddress": "0xUSER...", "chainId": 1 }
```
- `asset` (optional): `"steth"` (default) or `"wsteth"` — which token to withdraw.
- The backend splits the amount into per-request entries (max 1000 stETH each) and
  allowance-gates the queue, so the response is an **array**:
  - needs approval -> `[ approve(token -> queue), request ]`
  - already approved -> `[ request ]`

**Response:** array of unsigned txs (length 1 or 2).
```json
[
  { "to": "0xae7ab9...fe84", "data": "0x095ea7b3...", "value": "0", "chainId": 1 },
  { "to": "0x889edC...F9B1", "data": "0xacf41e4d...", "value": "0", "chainId": 1 }
]
```

**Frontend steps**
1. Call the endpoint; sign + send the txs **in order** (approve first if present).
2. Once mined, an unstETH NFT exists; the request shows up in the list below as
   `claimable: false` until finalized. **You don't pass request IDs anywhere** - the
   backend reads them on-chain.

### 4b. List — `GET /stake/lido/withdrawals?userAddress=0x..&chainId=1`

Returns the user's withdrawal requests (newest first), synced from on-chain and
persisted (so history survives after claim, when the NFT is burned).

```json
[
  {
    "requestId": "48213",
    "amountStETH": "5.0",
    "isFinalized": false,
    "isClaimed": false,
    "claimable": false,
    "etaSeconds": 320400,
    "status": "pending"
  }
]
```
- `claimable: true` (== `isFinalized && !isClaimed`) means it's ready for step 4c.
- `etaSeconds`: estimated seconds to finalization (from Lido's wq-api; may be `null`).
- `status`: `pending` -> `finalized` -> `claimed`.

### 4c. Claim — `POST /stake/lido/claim`

**Request body** — pass the `requestId`s you want to claim (must be finalized).
```json
{ "userAddress": "0xUSER...", "requestIds": ["48213"], "chainId": 1 }
```
The backend validates each request is finalized, unclaimed, and owned by the user, then
computes the checkpoint hints and returns **one** claim tx.

**Response:** a single unsigned tx.
```json
{ "to": "0x889edC...F9B1", "data": "0x6 adf...", "value": "0", "chainId": 1 }
```

**Frontend steps**
1. From the list, collect `requestId`s where `claimable: true`.
2. Call claim; sign + send the returned tx.
3. Result: ETH sent to the user, the unstETH NFT(s) burned; the list row flips to
   `status: "claimed"`.

> `400` from claim means a requested id isn't finalized/owned/unclaimed - re-check the
> list and only claim `claimable: true` rows.

---

## Quick reference

| Action | Endpoint | Response | Approval? |
|--------|----------|----------|-----------|
| Stake ETH -> stETH | `POST /stake/stake` (`protocol: lido`) | 1 tx | none (native ETH in) |
| Stake ETH -> wstETH | same, `toWrapped: true` | 1 tx | none |
| Wrap stETH -> wstETH | `POST /stake/lido/wrap` | 1-2 txs | stETH -> wstETH (auto-included if missing) |
| Unwrap wstETH -> stETH | `POST /stake/lido/unwrap` | 1 tx | none |
| Unstake: request | `POST /stake/lido/request-withdrawal` | 1-2 txs | token -> queue (auto-included if missing) |
| Unstake: list status | `GET /stake/lido/withdrawals` | JSON list | n/a (read-only) |
| Unstake: claim | `POST /stake/lido/claim` | 1 tx | none |

**Error handling**
- `400` on stake means staking is paused or the amount exceeds the current stake limit —
  surface the message to the user.
- For wrap and request-withdrawal, branch on response length: a 2-item array requires the
  approve to confirm first.
- `400` on claim means a request id isn't finalized/owned/unclaimed — only claim rows where
  the list shows `claimable: true`.

**Contracts (mainnet)**
- stETH (Lido): `0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84`
- wstETH: `0x7f39C581F595B53c5cb19bD0b3f8dA6c935E2Ca0`
- Withdrawal queue (unstETH): `0x889edC2eDab5f40e902b864aD4d7AdE8E412F9B1`

---

# Page data (read-only)

These power the informational widgets on each page (stats, costs, exchange rate, reward
history). All are **GET** and server-cached (safe to call on page load). Like the rest of the
app they require an `Authorization: Bearer <jwt>` header (see the Wallet Auth & JWT guide) -
only `@Public` routes such as `/health` and `/polymarket/*` skip auth. One call per page.

**Shared conventions**
- `maxTransactionCost` / `maxUnlockCost` are objects `{ eth: string, usd: number }`. They are an
  **upper bound** (static gas limit x live gas price), shown before the user has funds/approval -
  the real cost on confirmation is usually lower.
- `eth` values (exchange rate, total staked) are decimal strings; percentages (`aprLast`,
  `aprAverage`, `rewardFee`) are numbers; `usd`/`stEthMarketCap` are numbers.
- Any field can be `null` if its upstream source (Lido API / price feed) is briefly unavailable -
  render a dash, don't treat it as an error. `stakers` is currently always `null` (no stable
  source yet).

## Stake page — `GET /stake/lido/stake-page`
```json
{
  "stats": {
    "aprLast": 3.12,
    "aprAverage": 3.05,
    "totalEthStaked": "9613245.83",
    "stEthMarketCap": 31250000000,
    "stakers": null
  },
  "rewardFee": 10,
  "maxTransactionCost": { "eth": "0.00231", "usd": 7.42 }
}
```
- `aprLast` = annual percentage rate (latest), `aprAverage` = 7-day average APR.
- `rewardFee` = Lido protocol fee in percent (e.g. `10`).

## Wrap page — `GET /stake/lido/wrap-page`
```json
{
  "exchangeRate": { "stEthPerWstEth": "1.18", "wstEthPerStEth": "0.847" },
  "maxUnlockCost": { "eth": "0.00084", "usd": 2.70 },
  "maxTransactionCost": { "eth": "0.00133", "usd": 4.28 }
}
```
- `stEthPerWstEth` = how much stETH 1 wstETH is worth; `wstEthPerStEth` = the inverse.
- `maxUnlockCost` = the (one-time) approval/"unlock" tx; `maxTransactionCost` = the wrap tx.

## Unwrap page — `GET /stake/lido/unwrap-page`
```json
{
  "exchangeRate": { "stEthPerWstEth": "1.18", "wstEthPerStEth": "0.847" },
  "maxTransactionCost": { "eth": "0.00133", "usd": 4.28 }
}
```

## Reward history — `GET /stake/lido/rewards`
Per-address stETH reward history (proxied from Lido's reward-history backend).

**Query params**
| Param | Required | Notes |
|-------|----------|-------|
| `userAddress` | yes | the wallet to fetch rewards for |
| `currency` | no | `USD` (default) / `EUR` / `GBP` |
| `sort` | no | `desc` (default) / `asc` by time |
| `skip` | no | pagination offset |
| `limit` | no | page size |

```
GET /stake/lido/rewards?userAddress=0xUSER...&currency=USD&sort=desc&limit=50
```
Returns the Lido reward-history payload (daily stETH rewards + transfers/stakes) passed through
as-is; cached ~10 min per address+query.

> All data endpoints are Ethereum-mainnet only (Anvil fork on dev).
