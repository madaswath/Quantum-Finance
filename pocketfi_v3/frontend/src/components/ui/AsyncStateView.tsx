import React from 'react'
import type { AsyncState, AsyncStatus } from '../../hooks/useAsyncState'
import { EmptyState, type EmptyStateProps } from './EmptyState'
import { ErrorState, type ErrorStateProps } from './ErrorState'
import { LoadingState, type LoadingStateProps } from './LoadingState'

export interface AsyncStateViewProps<T> {
  state: AsyncState<T>
  /** Treat these statuses as loading (defaults to loading + idle). */
  loadingStatuses?: AsyncStatus[]
  loading?: React.ReactNode
  loadingProps?: LoadingStateProps
  empty?: React.ReactNode
  emptyProps?: EmptyStateProps
  error?: React.ReactNode
  errorProps?: Partial<ErrorStateProps> & { onRetry?: () => void }
  pending?: React.ReactNode
  children: (data: T) => React.ReactNode
}

const DEFAULT_LOADING: AsyncStatus[] = ['idle', 'loading']

export function AsyncStateView<T>({
  state,
  loadingStatuses = DEFAULT_LOADING,
  loading,
  loadingProps,
  empty,
  emptyProps,
  error,
  errorProps,
  pending,
  children,
}: AsyncStateViewProps<T>) {
  if (loadingStatuses.includes(state.status)) {
    return <>{loading ?? <LoadingState {...loadingProps} />}</>
  }

  if (state.status === 'pending') {
    return <>{pending ?? <LoadingState label="Processing…" {...loadingProps} />}</>
  }

  if (state.status === 'error') {
    if (error) return <>{error}</>
    return (
      <ErrorState
        message={state.error ?? errorProps?.message}
        title={errorProps?.title}
        onRetry={errorProps?.onRetry}
        retryLabel={errorProps?.retryLabel}
        compact={errorProps?.compact}
        className={errorProps?.className}
      />
    )
  }

  if (state.status === 'empty' || state.data == null) {
    if (empty) return <>{empty}</>
    if (emptyProps) return <EmptyState {...emptyProps} />
    return (
      <EmptyState
        title="Nothing here yet"
        description="Data will appear once you connect accounts or add transactions."
      />
    )
  }

  return <>{children(state.data)}</>
}
