

# Wallet Auth & JWT — Frontend Integration Guide

How to authenticate a wallet (Sign-In with Ethereum / Solana) and use the resulting JWT on
every other API call.

## The model in one line
The backend is **authenticated by default**: a global guard rejects every request with
**401** unless the route is explicitly public (e.g. `/health`, `/polymarket/*`,
`/auth/wallet/*`) **or** you send a valid `Authorization: Bearer <jwt>` header. You get that
JWT by signing a one-time message with the user's wallet.

```
GET  /auth/wallet/nonce   ->  sign the returned message  ->  POST /auth/wallet/verify  ->  { token }
                                                                                   |
                          send `Authorization: Bearer <token>` on every other call  v
```

- JWT lifetime: **4 hours**. Payload: `{ walletAddress, userId, type: 'wallet', jti, iat, exp }`.
- Base URL: routes are at the **root** locally (`http://localhost:3000`). In prod they sit
  behind Nginx under **`/api`** (e.g. `POST /api/auth/wallet/verify`).

---

## Step 1 — Get a nonce / message

**`GET /auth/wallet/nonce?address=<wallet>&chainId=<id>`** (public)

- `address` (required): the user's wallet (EVM or Solana).
- `chainId` (optional, EVM): defaults to `1`.

**Response**
```json
{ "nonce": "9f8c...", "message": "<the exact string to sign>" }
```
`message` is a ready-to-sign SIWE/SIWS message — **sign it verbatim**, don't rebuild it.

> Rate limit: 10 requests / 60s per IP.

## Step 2 — Sign the message with the wallet

Sign `message` with a standard personal-sign (EIP-191). Examples:

```ts
// wagmi / viem
const signature = await signMessageAsync({ message });

// ethers v5/v6
const signature = await signer.signMessage(message);

// raw EIP-1193
const signature = await window.ethereum.request({
  method: 'personal_sign',
  params: [message, address],
});
```
(Solana wallets sign the message bytes with their own `signMessage`.)

## Step 3 — Verify -> get the JWT

**`POST /auth/wallet/verify`** (public)

**Body**
```json
{ "address": "0xUSER...", "signature": "0x...", "message": "<the message from step 1>" }
```

**Response**
```json
{ "token": "<jwt>" }
```
Store the token (see *Token storage* below). It's valid for **4 hours**.

> Rate limit: 5 requests / 60s per IP — so authenticate once and reuse the token, don't
> re-run this flow per request.

---

## Using the JWT on every other API

Attach the token as a Bearer header on **all** non-public calls:

```ts
const res = await fetch(`${BASE_URL}/getPortfolioMetrics?userAddress=${addr}&chainId=1`, {
  headers: { authorization: `Bearer ${token}` },
});
```

Examples across the app (all need the header):
```
GET  /getPortfolioMetrics?userAddress=0x..&chainId=1     // portfolio
GET  /stake/lido/stake-page                              // Lido page data
POST /stake/stake          { protocol: 'lido', ... }     // Lido stake
POST /stake/lido/wrap      { amount, userAddress, ... }  // Lido wrap
GET  /lending/getLendingListBundle?...                   // lending
```

### The `userAddress` rule (account ownership)
On user-scoped endpoints (portfolio, token, staking, etc.), if you pass a `userAddress`
query/body param it **must be the wallet in your JWT, or another wallet linked to the same
user** (via the add-wallet feature). Otherwise you get **403 Forbidden**. Omitting
`userAddress` (token-only lookups) is allowed. A malformed/duplicated `userAddress` returns
**400**.

So: a user signs in with wallet A, and A's token can query A plus any wallet linked to A — but
not an unrelated wallet B.

---

## Keeping the session alive

### Refresh — `POST /auth/wallet/refresh`
Send your current token to get a fresh one (rotates the session id). Use this to extend a
session without making the user sign again.
```
POST /auth/wallet/refresh
Authorization: Bearer <current token>
->  { "token": "<new jwt>" }
```
> Rate limit: 30 / 60s per IP. (Concurrent/retried refreshes with the same old token are
> handled idempotently, so a burst near expiry won't lock the user out.)

### Logout — `POST /auth/wallet/logout`
Revokes the current session server-side (the token can no longer be used).
```
POST /auth/wallet/logout
Authorization: Bearer <token>
->  { "message": "Logged out successfully." }
```

---

## Error handling
| Status | Meaning | What the frontend should do |
|--------|---------|------------------------------|
| `401` | Missing / invalid / expired / **revoked** token | Try `refresh`; if that also 401s, restart the nonce->verify flow |
| `403` | `userAddress` isn't the JWT wallet or a linked wallet | Don't query other users' wallets; use the signed-in wallet (or a linked one) |
| `429` | Rate limit (nonce 10, verify 5, refresh 30 per 60s/IP) | Back off; don't re-auth on every request - reuse the token |
| `400` | Bad params (e.g. malformed `userAddress`) | Fix the request |

Note: a token can be **revoked** before its 4h expiry (logout, or a refresh that rotated the
session), so treat any `401` as "re-authenticate", not just "token expired".

## Token storage (frontend best practice)
- Keep the token in memory or a short-lived store; send it only via the `Authorization`
  header (the API does not use cookies).
- Re-auth or `refresh` when a call returns `401`.
- Don't log the token or put it in URLs.

## Quick reference
| Endpoint | Method | Auth | Rate limit | Purpose |
|----------|--------|------|-----------|---------|
| `/auth/wallet/nonce` | GET | public | 10/60s | get message to sign |
| `/auth/wallet/verify` | POST | public | 5/60s | exchange signature for a JWT |
| `/auth/wallet/refresh` | POST | Bearer | 30/60s | rotate to a fresh JWT |
| `/auth/wallet/logout` | POST | Bearer | 10/60s | revoke the session |
| everything else (portfolio, stake, lending, dex, ...) | — | **Bearer required** unless `@Public` | global 500/60s | your feature calls |
