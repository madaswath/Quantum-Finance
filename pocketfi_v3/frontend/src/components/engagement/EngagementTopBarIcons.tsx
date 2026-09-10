import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Flame, Trophy, BookOpen, Coins, Sparkles, X } from 'lucide-react'
import { type DashboardEngagementHub } from '../../services/engagementApi'
import { BottomSheet } from '../ui/BottomSheet'
import { openLearningCenter } from '../../utils/engagementEvents'
import { useMediaQuery } from '../../hooks/useMediaQuery'

interface EngagementTopBarIconsProps {
  hub: DashboardEngagementHub | null
}

const LevelProgressRing: React.FC<{
  progress: number
  size?: number
  strokeWidth?: number
  children?: React.ReactNode
}> = ({ progress, size = 36, strokeWidth = 3, children }) => {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (progress / 100) * circumference

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-border-subtle/80"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#pfLevelGradient)"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />
        <defs>
          <linearGradient id="pfLevelGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--pf-brand)" />
            <stop offset="100%" stopColor="var(--pf-ai)" />
          </linearGradient>
        </defs>
      </svg>
      {children}
    </div>
  )
}

const StatTile: React.FC<{
  label: string
  value: string
  hint?: string
  accent?: 'brand' | 'warning' | 'ai'
}> = ({ label, value, hint, accent = 'brand' }) => {
  const accentClass =
    accent === 'warning'
      ? 'border-warning-border bg-warning-bg/50'
      : accent === 'ai'
        ? 'border-ai-border bg-ai-bg/40'
        : 'border-brand-border bg-brand-bg/40'

  return (
    <div className={`rounded-xl border px-3 py-2.5 ${accentClass}`}>
      <p className="text-[10px] font-mono uppercase tracking-wide pf-text-muted">{label}</p>
      <p className="mt-0.5 text-base font-extrabold pf-text tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-[10px] pf-text-secondary">{hint}</p>}
    </div>
  )
}

const POPOVER_WIDTH = 352

const EngagementPopover: React.FC<{
  isOpen: boolean
  onClose: () => void
  title: string
  anchorRef: React.RefObject<HTMLButtonElement | null>
  children: React.ReactNode
}> = ({ isOpen, onClose, title, anchorRef, children }) => {
  const [panelStyle, setPanelStyle] = useState<React.CSSProperties>({})

  useEffect(() => {
    if (!isOpen || !anchorRef.current) return

    const updatePosition = () => {
      const anchor = anchorRef.current
      if (!anchor) return

      const rect = anchor.getBoundingClientRect()
      const width = Math.min(POPOVER_WIDTH, window.innerWidth - 16)
      const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8))

      setPanelStyle({
        position: 'fixed',
        top: rect.bottom + 8,
        left,
        width,
        maxHeight: 'min(70vh, 520px)',
        zIndex: 'var(--z-overlay)',
      })
    }

    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [isOpen, anchorRef])

  if (!isOpen) return null

  return createPortal(
    <div className="pf-theme-portal contents">
      <button
        type="button"
        aria-label="Close panel"
        className="fixed inset-0 z-[calc(var(--z-overlay)-1)]"
        onClick={onClose}
      />
      <div
        style={panelStyle}
        className="overflow-y-auto rounded-2xl pf-popover border border-border shadow-2xl pf-text"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border-subtle bg-surface-elevated/95 px-4 py-3 backdrop-blur-sm">
          <h3 className="text-sm font-semibold pf-text">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="pf-touch-target rounded-lg p-1.5 pf-text-muted transition-colors hover:bg-surface-muted hover:pf-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

export const EngagementTopBarIcons: React.FC<EngagementTopBarIconsProps> = ({ hub }) => {
  const [levelOpen, setLevelOpen] = useState(false)
  const [streakOpen, setStreakOpen] = useState(false)
  const levelButtonRef = useRef<HTMLButtonElement>(null)
  const streakButtonRef = useRef<HTMLButtonElement>(null)
  const isDesktop = useMediaQuery('(min-width: 1024px)')

  const engagement = hub?.engagement

  const xpProgress = useMemo(() => {
    if (!engagement) return 0
    const base = engagement.level_base_xp ?? 0
    const next = engagement.next_level_xp ?? 100
    const span = Math.max(1, next - base)
    return Math.min(100, Math.round((((engagement.total_xp ?? 0) - base) / span) * 100))
  }, [engagement])

  const creditsProgress = useMemo(() => {
    if (!engagement?.credits_target) return 0
    return Math.min(100, Math.round(((engagement.credit_points ?? 0) / engagement.credits_target) * 100))
  }, [engagement])

  if (!engagement || !hub) return null

  const levelPanel = (
    <div className="space-y-4">
      <div className="rounded-2xl border border-brand-border/30 bg-gradient-to-br from-brand-bg/80 via-surface-elevated to-ai-bg/30 p-4">
        <div className="flex items-center gap-4">
          <LevelProgressRing progress={xpProgress} size={72} strokeWidth={4}>
            <Trophy className="w-6 h-6 text-brand" />
          </LevelProgressRing>
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-wider text-brand font-bold">Level {engagement.level}</p>
            <p className="text-lg font-extrabold pf-text truncate">{engagement.level_title}</p>
            <p className="text-xs pf-text-muted mt-0.5">{engagement.total_xp.toLocaleString('en-IN')} XP earned</p>
          </div>
        </div>
        <div className="mt-4">
          <div className="flex justify-between text-[10px] font-mono pf-text-secondary mb-1.5">
            <span>Progress to L{engagement.level + 1}</span>
            <span>{engagement.total_xp} / {engagement.next_level_xp} XP</span>
          </div>
          <div className="h-2.5 rounded-full bg-surface-muted/80 border border-border-subtle overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand to-ai transition-all duration-700"
              style={{ width: `${xpProgress}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <StatTile label="Next level" value={`${xpProgress}%`} hint={`${engagement.next_level_xp - engagement.total_xp} XP left`} />
        <StatTile
          label="Milestone"
          value={`${engagement.xp_milestone}`}
          hint={`${engagement.xp_to_milestone} XP to go`}
          accent="ai"
        />
      </div>
    </div>
  )

  const streakPanel = (
    <div className="space-y-4">
      <div className="rounded-2xl border border-warning-border/40 bg-gradient-to-br from-warning-bg/70 via-surface-elevated to-brand-bg/20 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider pf-text-warning font-bold flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" /> Active streak
            </p>
            <p className="mt-1 text-3xl font-extrabold pf-text tabular-nums">{engagement.current_streak}</p>
            <p className="text-xs pf-text-muted">days in a row</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-mono uppercase tracking-wider pf-text-muted">Best</p>
            <p className="text-lg font-bold pf-text tabular-nums">{engagement.longest_streak}</p>
          </div>
        </div>
        {engagement.streak_saves_available > 0 && (
          <p className="mt-3 text-[11px] pf-text-secondary rounded-lg bg-surface-muted/60 border border-border-subtle px-2.5 py-1.5">
            {engagement.streak_saves_available} streak save{engagement.streak_saves_available === 1 ? '' : 's'} available
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-ai-border/40 bg-gradient-to-br from-ai-bg/50 to-surface-elevated p-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <p className="text-xs font-bold pf-text flex items-center gap-1.5">
            <Coins className="w-4 h-4 pf-text-ai" /> Credit points
          </p>
          <span className="text-sm font-extrabold font-mono pf-text tabular-nums">
            {engagement.credit_points}
            <span className="text-xs font-normal pf-text-muted"> / {engagement.credits_target}</span>
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-surface-muted border border-border-subtle overflow-hidden">
          <div className="h-full bg-gradient-to-r from-ai to-brand transition-all duration-700" style={{ width: `${creditsProgress}%` }} />
        </div>
        <p className="mt-2 text-[10px] pf-text-muted">
          {engagement.credits_cycles_completed} credit cycle{engagement.credits_cycles_completed === 1 ? '' : 's'} completed
        </p>
      </div>

      <button
        type="button"
        onClick={() => {
          setStreakOpen(false)
          openLearningCenter()
        }}
        className="w-full flex items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface-muted py-3 text-xs font-bold pf-text min-h-[48px] touch-manipulation hover:border-brand/40 transition-colors"
      >
        <BookOpen className="w-4 h-4 text-brand" />
        Open Learning Center
        <Sparkles className="w-3.5 h-3.5 pf-text-ai" />
      </button>
    </div>
  )

  return (
    <>
      <div className="relative">
        <button
          ref={levelButtonRef}
          type="button"
          onClick={() => {
            setStreakOpen(false)
            setLevelOpen((open) => !open)
          }}
          className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-brand-border/40 bg-brand-bg/30 touch-manipulation transition-colors hover:bg-brand-bg/50"
          title={`Level ${engagement.level}`}
          aria-label={`Level ${engagement.level}, ${xpProgress} percent to next level`}
          aria-expanded={levelOpen}
        >
          <LevelProgressRing progress={xpProgress} size={32} strokeWidth={2.5}>
            <span className="text-[10px] font-extrabold pf-text">{engagement.level}</span>
          </LevelProgressRing>
        </button>

        {isDesktop ? (
          <EngagementPopover
            isOpen={levelOpen}
            onClose={() => setLevelOpen(false)}
            title="Your level"
            anchorRef={levelButtonRef}
          >
            {levelPanel}
          </EngagementPopover>
        ) : (
          <BottomSheet isOpen={levelOpen} onClose={() => setLevelOpen(false)} title="Your level">
            {levelPanel}
          </BottomSheet>
        )}
      </div>

      <div className="relative">
        <button
          ref={streakButtonRef}
          type="button"
          onClick={() => {
            setLevelOpen(false)
            setStreakOpen((open) => !open)
          }}
          className="relative flex h-9 min-w-[2.35rem] items-center justify-center gap-0.5 rounded-xl border border-warning-border/50 bg-warning-bg/30 px-1.5 touch-manipulation transition-colors hover:bg-warning-bg/50"
          title={`${engagement.current_streak}-day streak`}
          aria-label={`${engagement.current_streak} day streak, ${engagement.credit_points} credits`}
          aria-expanded={streakOpen}
        >
          <Flame className="w-3.5 h-3.5 text-warning shrink-0" />
          <span className="text-[10px] font-extrabold pf-text tabular-nums">{engagement.current_streak}</span>
          <span className="absolute -bottom-1 -right-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-ai text-[8px] font-bold text-ai-fg px-0.5 shadow-sm">
            {engagement.credit_points}
          </span>
        </button>

        {isDesktop ? (
          <EngagementPopover
            isOpen={streakOpen}
            onClose={() => setStreakOpen(false)}
            title="Streak & credits"
            anchorRef={streakButtonRef}
          >
            {streakPanel}
          </EngagementPopover>
        ) : (
          <BottomSheet isOpen={streakOpen} onClose={() => setStreakOpen(false)} title="Streak & credits">
            {streakPanel}
          </BottomSheet>
        )}
      </div>
    </>
  )
}

export { useEngagementHub } from './useEngagementHub'
