import React, { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

export interface BottomSheetProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  description?: string
  children: React.ReactNode
  footer?: React.ReactNode
  className?: string
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  className = '',
}) => {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose()
      }
      window.addEventListener('keydown', handleKeyDown)
      return () => {
        document.body.style.overflow = ''
        window.removeEventListener('keydown', handleKeyDown)
      }
    }
    document.body.style.overflow = ''
  }, [isOpen, onClose])

  if (!isOpen) return null

  return createPortal(
    <div className="pf-theme-portal contents">
      <div className="fixed inset-0 z-[var(--z-overlay)] flex items-end lg:items-center justify-center p-0 lg:p-4 animate-in fade-in duration-200 pf-text">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal / Sheet Container */}
      <div
        className={`relative w-full max-w-lg bg-surface border-t lg:border border-border rounded-t-3xl lg:rounded-2xl shadow-2xl z-10 flex flex-col max-h-[90vh] lg:max-h-[min(85vh,640px)] animate-in slide-in-from-bottom lg:zoom-in-95 duration-200 ${className}`}
      >
        {/* Drag handle for mobile */}
        <div className="lg:hidden flex justify-center pt-3 pb-1">
          <div className="w-12 h-1.5 bg-border-strong rounded-full" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/50">
          <div>
            {title && <h3 className="text-base font-semibold pf-text">{title}</h3>}
            {description && <p className="text-xs pf-text-muted mt-0.5">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="pf-touch-target p-2 rounded-xl pf-text-muted hover:pf-text hover:bg-surface-muted transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body content */}
        <div className="px-6 py-4 overflow-y-auto flex-1 overscroll-contain">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="px-6 py-4 border-t border-border/50 bg-surface-muted/30 rounded-b-2xl">
            {footer}
          </div>
        )}
      </div>
    </div>
    </div>,
    document.body,
  )
}
