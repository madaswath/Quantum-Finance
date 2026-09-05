import React, { Component, ErrorInfo, ReactNode } from 'react'
import { PocketFiLogo } from './PocketFiLogo'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected application error' }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('pocketfi client error:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#09090b] text-white flex flex-col items-center justify-center p-6 font-sans gap-4">
          <PocketFiLogo size="md" />
          <h1 className="text-lg font-bold mb-2">Something went wrong</h1>
          <p className="text-sm text-[#86868b] mb-4 text-center max-w-md">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.assign('/')}
            className="px-4 py-2 rounded-xl bg-cyan-500 text-[#0f172a] text-xs font-bold"
          >
            Reload PocketFi
          </button>
        </div>
      )
    }

    return this.props.children
  }
}
