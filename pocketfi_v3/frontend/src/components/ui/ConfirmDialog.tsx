import React, { useState, useEffect } from 'react'
import { AlertTriangle, AlertCircle, X } from 'lucide-react'

export interface ConfirmDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'danger' | 'warning' | 'default'
  requiredKeyword?: string
  keywordPlaceholder?: string
  isLoading?: boolean
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'default',
  requiredKeyword,
  keywordPlaceholder = 'Type keyword to confirm',
  isLoading = false,
}) => {
  const [keywordInput, setKeywordInput] = useState('')

  useEffect(() => {
    if (isOpen) {
      setKeywordInput('')
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && !isLoading) onClose()
      }
      window.addEventListener('keydown', handleKeyDown)
      return () => window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, isLoading, onClose])

  if (!isOpen) return null

  const isConfirmedAllowed = requiredKeyword ? keywordInput.trim() === requiredKeyword : true

  const isDanger = variant === 'danger'
  const isWarning = variant === 'warning'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        onClick={() => !isLoading && onClose()}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md bg-surface border border-border rounded-2xl p-6 shadow-2xl z-10 animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isDanger
                  ? 'bg-expense-bg text-expense'
                  : isWarning
                  ? 'bg-warning-bg text-warning'
                  : 'bg-brand-bg text-brand'
              }`}
            >
              {isDanger ? (
                <AlertCircle className="w-5 h-5" />
              ) : (
                <AlertTriangle className="w-5 h-5" />
              )}
            </div>
            <h3 className="text-base font-semibold text-text">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="pf-touch-target text-text-muted hover:text-text p-1.5 rounded-lg hover:bg-surface-muted transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-text-muted mb-5 leading-relaxed">{message}</p>

        {requiredKeyword && (
          <div className="mb-5 space-y-2">
            <label className="block text-xs font-semibold text-text">
              Type <span className="font-mono text-expense font-bold select-all">{requiredKeyword}</span> to confirm:
            </label>
            <input
              type="text"
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              placeholder={keywordPlaceholder}
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-surface text-text text-sm font-mono focus:outline-none focus:ring-2 focus:ring-expense/30 focus:border-expense transition-all"
            />
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-border/50">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="pf-touch-target px-4 py-2.5 rounded-xl border border-border bg-surface text-text hover:bg-surface-muted text-xs font-semibold transition-colors disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!isConfirmedAllowed || isLoading}
            className={`pf-touch-target px-5 py-2.5 rounded-xl text-xs font-semibold shadow transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
              isDanger
                ? 'bg-expense text-white hover:bg-expense/90'
                : isWarning
                ? 'bg-warning text-warning-fg hover:opacity-90'
                : 'bg-brand text-brand-fg hover:opacity-90'
            }`}
          >
            {isLoading ? 'Processing…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
