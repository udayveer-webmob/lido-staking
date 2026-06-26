import { useEffect, useState } from 'react'

interface PageDataState<T> {
  data: T | null
  loading: boolean
  error: string | null
}

/** Fetch read-only page data once on mount. `deps` re-fetches when changed. */
export function usePageData<T>(fetcher: () => Promise<T>, deps: unknown[] = []): PageDataState<T> {
  const [state, setState] = useState<PageDataState<T>>({ data: null, loading: true, error: null })

  useEffect(() => {
    let active = true
    // Mark loading on (re)fetch. Disabled rule: this hook's whole purpose is to
    // sync React state to an external fetch keyed on `deps` — the recommended use.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState((s) => (s.loading && s.data === null ? s : { data: s.data, loading: true, error: null }))
    fetcher()
      .then((data) => {
        if (active) setState({ data, loading: false, error: null })
      })
      .catch((err: unknown) => {
        if (active) setState({ data: null, loading: false, error: err instanceof Error ? err.message : 'Failed to load.' })
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return state
}
