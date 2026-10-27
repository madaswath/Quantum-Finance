import React from 'react'
import { BottomSheet } from './BottomSheet'
import { Filter, RotateCcw, Check } from 'lucide-react'

export interface FilterSheetProps {
  isOpen: boolean
  onClose: () => void
  onApply: () => void
  onClear: () => void
  activeCount?: number
  title?: string
  children: React.ReactNode
}

export const FilterSheet: React.FC<FilterSheetProps> = ({
  isOpen,
  onClose,
  onApply,
  onClear,
  activeCount = 0,
  title = 'Filter Records',
  children,
}) => {
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={activeCount > 0 ? `${activeCount} filter${activeCount > 1 ? 's' : ''} currently active` : 'Refine view results'}
      footer={
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClear}
            className="pf-touch-target flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border bg-surface text-text-muted hover:text-text hover:bg-surface-muted text-xs font-semibold transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear all</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onApply()
              onClose()
            }}
            className="pf-touch-target flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-brand text-brand-fg text-xs font-semibold shadow hover:opacity-90 active:scale-[0.98] transition-all"
          >
            <Check className="w-4 h-4" />
            <span>Apply filters</span>
          </button>
        </div>
      }
    >
      <div className="space-y-4 py-1">
        {children}
      </div>
    </BottomSheet>
  )
}
