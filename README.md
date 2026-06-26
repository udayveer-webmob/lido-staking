# Lido Staking Frontend

A React + TypeScript + Vite frontend for the Lido staking backend. The user connects an
injected wallet (**MetaMask, Coinbase Wallet, or any other** — discovered via EIP-6963),
**signs in with their wallet (SIWE) to get a JWT**, the **backend builds unsigned
transactions**, and the wallet signs + submits them.

## Wallet selection

Wallets are discovered with [EIP-6963](https://eips.ethereum.org/EIPS/eip-6963) (Multi
Injected Provider Discovery) in [walletDiscovery.ts](src/lib/walletDiscovery.ts), with a
legacy `window.ethereum` fallback — so MetaMask no longer monopolises the connection.
"Connect Wallet" opens a picker ([WalletPicker.tsx](src/components/WalletPicker.tsx)) listing
every installed wallet; the choice is persisted and bound per-provider (events, signing,
sending all use the selected one). No web3 dependency — it's raw EIP-1193.

> Coinbase Wallet appears in the picker when its **browser extension** is installed. To
> support Coinbase via popup/QR with no extension, add `@coinbase/wallet-sdk` and register
> its provider as an extra entry in the discovery store.

## Authentication (required)

The backend is authenticated-by-default: every Lido route returns **401** without a valid
`Authorization: Bearer <jwt>`. The app gates all content behind sign-in:

```
Connect wallet  →  GET /auth/wallet/nonce  →  personal_sign(message)  →  POST /auth/wallet/verify  →  { token }
                                                                                        │
                            attach `Authorization: Bearer <token>` on every Lido call   ▼
```

- JWT lasts **4 hours**; the client auto-**refreshes** (`POST /auth/wallet/refresh`) and
  retries once on a 401 before forcing re-sign. Sign Out calls `POST /auth/wallet/logout`.
- The token is the single source of truth in [authStore.ts](src/lib/authStore.ts), persisted
  to `sessionStorage` (short-lived, per-tab — never a cookie or URL) and bound to the
  connected wallet. Switching accounts drops the session and prompts re-sign.
- A 403 means the `userAddress` you queried isn't your signed-in wallet — the app only ever
  queries the connected wallet, so this shouldn't occur in normal use.

## Tabs

| Tab     | Action                | Endpoint(s)                                  | Notes |
|---------|-----------------------|----------------------------------------------|-------|
| Stake   | ETH → stETH / wstETH  | `POST /stake/stake`                          | Toggle "receive wstETH" to stake+wrap in one tx |
| Unstake | stETH/wstETH → ETH    | `request-withdrawal` · `withdrawals` · `claim` | Async 3-step flow (see below) |
| Wrap    | stETH → wstETH        | `POST /stake/lido/wrap`                       | Auto-runs approval first if allowance is low (1–2 txs in order) |
| Unwrap  | wstETH → stETH        | `POST /stake/lido/unwrap`                     | Single tx, no approval |
| Rewards | reward history        | `GET /stake/lido/rewards`                     | Per-address stETH reward history |

### Unstake (async withdrawal)

Lido unstaking is a 3-step flow, all wired in the Unstake tab:

1. **Request** — `POST /stake/lido/request-withdrawal` (`{ amount, asset: steth|wsteth }`) →
   1–2 txs (approve the queue first if needed, then request). Mints an unstETH NFT.
2. **List/poll** — `GET /stake/lido/withdrawals` → the user's requests with
   `status` (pending → finalized → claimed), `etaSeconds`, and `claimable`. The tab shows
   each as a row with a status badge; finalization takes ~1–5 days.
3. **Claim** — `POST /stake/lido/claim` (`{ requestIds }`) → one tx that sends ETH and burns
   the NFT(s). "Claim" appears per row when `claimable`, plus a "Claim all" action.

Ethereum mainnet only (`chainId: 1`); on dev this is the Anvil fork.

## Setup

```bash
npm install
cp .env.example .env   # optional — defaults work for local dev
npm run dev            # http://localhost:5173
```

### API configuration

Routes live under the `/auth` and `/stake` prefixes. In dev, requests go same-origin and the
Vite proxy forwards both prefixes to the backend — no CORS setup needed.

- `VITE_API_PROXY_TARGET` — dev proxy target (default `http://localhost:3000`).
- `VITE_API_BASE_URL` — base prefixed to every path. Leave **empty** in dev. In prod the
  backend sits behind Nginx under `/api`, so set e.g. `https://your-host/api`.

### Read RPC (receipts + balances)

Tx receipts and token balances are read from a **direct Ethereum node**, not the wallet —
polling MetaMask on local chains (Anvil) frequently returns `null` for a mined tx, leaving
the UI stuck "processing". Reading from the node returns the receipt immediately.

- Dev default: the `/rpc` Vite proxy forwards to `VITE_RPC_TARGET` (default
  `https://anvil.cropr.finance`, the shared Anvil fork). Use `http://localhost:8545`
  for a local Anvil, or point it at whatever node you run.
- `VITE_RPC_URL` — set to an absolute URL to bypass the proxy.
- Prod with neither set: falls back to the wallet provider (fine on real chains).

## Architecture

- `src/lib/config.ts` / `http.ts` — API base + low-level fetch/JSON/error helper.
- `src/lib/authApi.ts` — nonce / verify / refresh / logout endpoints.
- `src/lib/authStore.ts` — JWT session store (sessionStorage, subscriptions, deduped refresh).
- `src/lib/api.ts` — typed Lido client; attaches the Bearer token, refreshes + retries once on 401.
- `src/lib/rpc.ts` — read-only JSON-RPC (receipts + balances) from a direct node; see below.
- `src/lib/useBalance.ts` — connected account's ETH / stETH / wstETH balance (shown per tab, refetched after a tx).
- `src/lib/walletDiscovery.ts` — EIP-6963 wallet discovery + selection store (which wallet to use).
- `src/lib/wallet.ts` — EIP-1193 actions on the active wallet: connect, `personal_sign`, send tx, receipt polling, chain switch. No web3 library.
- `src/lib/format.ts` — wei/decimal/USD/percent formatting, null-safe.
- `src/auth/` — `AuthProvider` + `useAuth` (SIWE sign-in / sign-out / status).
- `src/wallet/` — `WalletProvider` + `useWallet` + `useTxFlow` (drives the sign→mine→confirm UI).
- `src/components/` — reusable UI (account control, auth gate, amount input, tx status, stats).
- `src/tabs/` — one component per tab.

## Scripts

```bash
npm run dev      # dev server
npm run build    # typecheck (tsc -b) + production build
npm run lint     # eslint
npm run preview  # preview the production build
```
