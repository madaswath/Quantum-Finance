import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUpDown,
  BookOpen,
  LifeBuoy,
  LayoutDashboard,
  PieChart,
  Plus,
  Search,
  Settings,
  Sliders,
  Sparkles,
  Target,
  Upload,
  Calculator,
} from 'lucide-react'
import { APP_PATHS } from '../../routing/paths'
import { dispatchQuickAction, type QuickAction } from '../../utils/quickActions'

const RECENT_KEY = 'pocketfi_command_recent'
const MAX_RECENT = 5

type CommandItem = {
  id: string
  label: string
  hint?: string
  icon: React.ComponentType<{ className?: string }>
  run: () => void
}

export interface CommandPaletteProps {
  open: boolean
  onClose: () => void
  onNavigate: (path: string) => void
}

function loadRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT) : []
  } catch {
    return []
  }
}

function pushRecent(label: string) {
  const next = [label, ...loadRecent().filter((r) => r !== label)].slice(0, MAX_RECENT)
  localStorage.setItem(RECENT_KEY, JSON.stringify(next))
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onClose, onNavigate }) => {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const runAndClose = useCallback(
    (label: string, fn: () => void) => {
      pushRecent(label)
      fn()
      onClose()
      setQuery('')
    },
    [onClose],
  )

  const actionItems: CommandItem[] = useMemo(
    () => [
      {
        id: 'add-expense',
        label: 'Add expense',
        hint: 'Quick action',
        icon: Plus,
        run: () => dispatchQuickAction('add-transaction'),
      },
      {
        id: 'add-income',
        label: 'Add income',
        hint: 'Quick action',
        icon: Plus,
        run: () => dispatchQuickAction('add-transaction'),
      },
      {
        id: 'transfer',
        label: 'Transfer money',
        hint: 'Quick action',
        icon: ArrowUpDown,
        run: () => dispatchQuickAction('add-transfer'),
      },
      {
        id: 'scan',
        label: 'Scan statement',
        hint: 'Import',
        icon: Upload,
        run: () => onNavigate(`${APP_PATHS.import}#transactions`),
      },
      {
        id: 'goal',
        label: 'Add goal',
        hint: 'Quick action',
        icon: Target,
        run: () => dispatchQuickAction('add-goal'),
      },
    ],
    [],
  )

  const navItems: CommandItem[] = useMemo(
    () => [
      { id: 'home', label: 'Home', icon: LayoutDashboard, run: () => onNavigate(APP_PATHS.overview) },
      { id: 'ledger', label: 'Transactions', icon: ArrowUpDown, run: () => onNavigate(APP_PATHS.ledger) },
      { id: 'portfolio', label: 'Portfolio', icon: PieChart, run: () => onNavigate(APP_PATHS.assets) },
      { id: 'budget', label: 'Budget', icon: Sliders, run: () => onNavigate(APP_PATHS.budget) },
      { id: 'goals', label: 'Goals', icon: Target, run: () => onNavigate(APP_PATHS.goals) },
      { id: 'arthur', label: 'Arthur', icon: Sparkles, run: () => onNavigate(APP_PATHS.arthur) },
      { id: 'learning', label: 'Learning', icon: BookOpen, run: () => onNavigate(APP_PATHS.learning) },
      { id: 'import', label: 'Import CSV', icon: Upload, run: () => onNavigate(APP_PATHS.import) },
      { id: 'calculators', label: 'Calculators', icon: Calculator, run: () => onNavigate(APP_PATHS.calculators) },
      { id: 'feedback', label: 'Feedback', icon: LifeBuoy, run: () => onNavigate(APP_PATHS.feedback) },
      { id: 'settings', label: 'Settings', icon: Settings, run: () => onNavigate(APP_PATHS.settings) },
    ],
    [onNavigate],
  )

  const recentLabels = loadRecent()

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const pool = [...actionItems, ...navItems]
    if (!q) return pool
    return pool.filter(
      (item) => item.label.toLowerCase().includes(q) || item.hint?.toLowerCase().includes(q),
    )
  }, [query, actionItems, navItems])

  useEffect(() => {
    if (open) {
      setActiveIndex(0)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((i) => Math.min(i + 1, filtered.length - 1))
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((i) => Math.max(i - 1, 0))
      }
      if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault()
        runAndClose(filtered[activeIndex].label, filtered[activeIndex].run)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, filtered, activeIndex, onClose, runAndClose])

  if (!open) return null

  const showRecent = !query.trim() && recentLabels.length > 0

  return (
    <div className="fixed inset-0 z-[var(--z-modal)] flex items-start justify-center pt-[12vh] px-4 font-sans">
      <button
        type="button"
        className="absolute inset-0 bg-surface-overlay backdrop-blur-sm"
        aria-label="Close command palette"
        onClick={onClose}
      />
      <div
        className="relative w-full max-w-lg rounded-2xl border border-border-subtle bg-surface shadow-modal overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-label="Search PocketFi"
      >
        <div className="flex items-center gap-3 border-b border-border-subtle px-4 py-3">
          <Search className="w-4 h-4 pf-text-muted shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search PocketFi…"
            className="flex-1 bg-transparent text-sm pf-text outline-none placeholder:pf-text-muted"
          />
          <kbd className="hidden sm:inline text-[10px] font-mono pf-text-muted border border-border-subtle rounded px-1.5 py-0.5">
            esc
          </kbd>
        </div>

        <div className="max-h-[min(60vh,420px)] overflow-y-auto py-2">
          {!query.trim() ? (
            <p className="px-4 py-2 text-xs pf-text-muted">
              Try &quot;ledger&quot;, &quot;goals&quot;, or &quot;add expense&quot;
            </p>
          ) : null}

          {showRecent ? (
            <div className="px-2 pb-2">
              <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider pf-text-muted">Recent</p>
              {recentLabels.map((label) => (
                <button
                  key={label}
                  type="button"
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm pf-text-secondary hover:bg-surface-muted text-left"
                  onClick={() => setQuery(label)}
                >
                  → {label}
                </button>
              ))}
            </div>
          ) : null}

          <div className="px-2">
            {!query.trim() ? (
              <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider pf-text-muted">Actions</p>
            ) : null}
            {filtered.length === 0 ? (
              <p className="px-3 py-4 text-sm pf-text-muted">No matches.</p>
            ) : (
              filtered.map((item, idx) => {
                const Icon = item.icon
                const isAction = actionItems.some((a) => a.id === item.id)
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => runAndClose(item.label, item.run)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-sm transition-colors ${
                      idx === activeIndex ? 'bg-surface-muted pf-text' : 'pf-text-secondary hover:bg-surface-muted/70'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isAction ? 'text-brand' : ''}`} />
                    <span className="flex-1 font-medium">{item.label}</span>
                    {item.hint ? <span className="text-[11px] pf-text-muted">{item.hint}</span> : null}
                  </button>
                )
              })
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
