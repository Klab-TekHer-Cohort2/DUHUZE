import { useCallback, useEffect, useRef, useState } from 'react'
import type { RequestState } from '../types'

export function useAsync<T>(factory: () => Promise<T>, key = '') {
  const factoryRef = useRef(factory)
  factoryRef.current = factory
  const [state, setState] = useState<RequestState<T>>({
    data: null,
    loading: true,
    error: null,
  })

  const reload = useCallback(async () => {
    setState((previous) => ({ ...previous, loading: true, error: null }))
    try {
      const data = await factoryRef.current()
      setState({ data, loading: false, error: null })
    } catch (error) {
      setState((previous) => ({
        ...previous,
        loading: false,
        error: error instanceof Error ? error.message : 'Something went wrong.',
      }))
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload, key])

  return { ...state, reload }
}
