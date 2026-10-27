import { useCallback, useMemo, useState } from 'react'

/** Shared async lifecycle for PocketFi screens — see THEME_V3.md §1 invariant 3. */
export type AsyncStatus =
  | 'idle'
  | 'loading'
  | 'success'
  | 'empty'
  | 'error'
  | 'pending'
  | 'partial'

export interface AsyncState<T> {
  status: AsyncStatus
  data: T | null
  error: string | null
}

export interface UseAsyncStateOptions<T> {
  initialStatus?: AsyncStatus
  initialData?: T | null
  isEmpty?: (data: T) => boolean
}

export function deriveAsyncState<T>(
  loading: boolean,
  error: unknown,
  data: T | null | undefined,
  isEmpty?: (data: T) => boolean,
): AsyncState<T> {
  if (loading) {
    return { status: 'loading', data: data ?? null, error: null }
  }
  if (error != null) {
    const message = error instanceof Error ? error.message : String(error)
    return { status: 'error', data: data ?? null, error: message }
  }
  if (data == null) {
    return { status: 'empty', data: null, error: null }
  }
  if (isEmpty?.(data)) {
    return { status: 'empty', data, error: null }
  }
  return { status: 'success', data, error: null }
}

export function useAsyncState<T>(options: UseAsyncStateOptions<T> = {}) {
  const { initialStatus = 'idle', initialData = null, isEmpty } = options

  const [state, setState] = useState<AsyncState<T>>({
    status: initialStatus,
    data: initialData,
    error: null,
  })

  const setLoading = useCallback((data?: T | null) => {
    setState((prev) => ({
      status: 'loading',
      data: data !== undefined ? data : prev.data,
      error: null,
    }))
  }, [])

  const setPending = useCallback((data?: T | null) => {
    setState((prev) => ({
      status: 'pending',
      data: data !== undefined ? data : prev.data,
      error: null,
    }))
  }, [])

  const setSuccess = useCallback((data: T) => {
    setState({
      status: isEmpty?.(data) ? 'empty' : 'success',
      data,
      error: null,
    })
  }, [isEmpty])

  const setPartial = useCallback((data: T) => {
    setState({ status: 'partial', data, error: null })
  }, [])

  const setEmpty = useCallback(() => {
    setState({ status: 'empty', data: null, error: null })
  }, [])

  const setError = useCallback((error: unknown, data?: T | null) => {
    const message = error instanceof Error ? error.message : String(error)
    setState((prev) => ({
      status: 'error',
      data: data !== undefined ? data : prev.data,
      error: message,
    }))
  }, [])

  const reset = useCallback(() => {
    setState({ status: 'idle', data: initialData, error: null })
  }, [initialData])

  const isLoading = state.status === 'loading'
  const isPending = state.status === 'pending'
  const isSuccess = state.status === 'success'
  const isEmptyState = state.status === 'empty'
  const isError = state.status === 'error'

  return useMemo(
    () => ({
      ...state,
      isLoading,
      isPending,
      isSuccess,
      isEmptyState,
      isError,
      setLoading,
      setPending,
      setSuccess,
      setPartial,
      setEmpty,
      setError,
      reset,
    }),
    [
      state,
      isLoading,
      isPending,
      isSuccess,
      isEmptyState,
      isError,
      setLoading,
      setPending,
      setSuccess,
      setPartial,
      setEmpty,
      setError,
      reset,
    ],
  )
}

export type UseAsyncStateReturn<T> = ReturnType<typeof useAsyncState<T>>
