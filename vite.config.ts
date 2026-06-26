import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Where the Lido backend lives during development. All API routes share the
  // `/stake` prefix, so we proxy just that prefix to avoid CORS in dev.
  const apiTarget = env.VITE_API_PROXY_TARGET || 'http://localhost:3000'
  // Direct Ethereum node for read-only calls (receipts/balances). Defaults to the
  // shared Anvil fork; override with VITE_RPC_TARGET (e.g. http://localhost:8545).
  const rpcTarget = env.VITE_RPC_TARGET || 'https://anvil.cropr.finance'

  return {
    plugins: [react()],
    server: {
      proxy: {
        // Auth + feature routes live at the backend root locally. Proxy both so
        // the browser can call them same-origin (no CORS) in dev.
        '/auth': { target: apiTarget, changeOrigin: true },
        '/stake': { target: apiTarget, changeOrigin: true },
        // Read-only JSON-RPC -> Anvil node (served at root). Used for receipt
        // polling + balances so the UI doesn't depend on MetaMask's flaky local
        // block tracker.
        '/rpc': { target: rpcTarget, changeOrigin: true, rewrite: (p) => p.replace(/^\/rpc/, '') || '/' },
      },
    },
  }
})
