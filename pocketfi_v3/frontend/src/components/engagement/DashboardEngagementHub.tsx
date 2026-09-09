import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Flame,
  Sparkles,
  Trophy,
  Target,
  BookOpen,
  CheckCircle2,
  Coins,
  Crown,
  Zap,
  ArrowRight,
} from 'lucide-react'
import {
  claimProfileTask,
  fetchDashboardEngagementHub,
  type DashboardEngagementHub,
  type ProfileTask,
} from '../../services/engagementApi'
import { openUpgradeModal } from '../billing/BillingShell'
import { resolveAppRoute } from '../../routing/paths'
import { usePremiumAccess } from '../../core/billing/usePremiumAccess'

interface DashboardEngagementHubProps {
  onOpenLearning?: () => void
  onNavigateRoute?: (route: string) => void
}

const difficultyClass = (d: string) => {
  const level = d.toLowerCase()
  if (level === 'beginner') return 'pf-learning-chip pf-learning-chip--beginner'
  if (level === 'intermediate') return 'pf-learning-chip pf-learning-chip--intermediate'
  if (level === 'advanced') return 'pf-learning-chip pf-learning-chip--advanced'
  return 'pf-learning-chip pf-learning-chip--warning'
}

export const DashboardEngagementHubPanel: React.FC<DashboardEngagementHubProps> = ({
  onOpenLearning,
  onNavigateRoute,
}) => {
  const { billing } = usePremiumAccess()
  const [hub, setHub] = useState<DashboardEngagementHub | null>(null)
  const [loading, setLoading] = useState(true)
  const [claiming, setClaiming] = useState<string | null>(null)

  const loadHub = useCallback(async () => {
    try {
      const data = await fetchDashboardEngagementHub()
      setHub(data)
    } catch {
      setHub(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadHub()
  }, [loadHub])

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

  const handleClaimTask = async (task: ProfileTask) => {
    if (!task.claimable || claiming) return
    setClaiming(task.id)
    try {
      await claimProfileTask(task.id)
      await loadHub()
    } finally {
      setClaiming(null)
    }
  }

  if (loading) {
    return (
      <div className="pf-card-standard p-4 animate-pulse">
        <div className="h-5 w-48 bg-surface-muted rounded mb-3" />
        <div className="h-16 bg-surface-muted rounded" />
      </div>
    )
  }

  if (!hub || !engagement) return null

  const premiumPricing = hub.plans?.premium
  const proPricing = hub.plans?.pro

  return (
    <section className="pf-arthur-surface rounded-2xl border border-border-subtle overflow-hidden">
      {/* Welcome + progress */}
      <div className="p-4 sm:p-5 border-b border-border-subtle bg-gradient-to-r from-brand/5 via-transparent to-ai/5">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-wider pf-text-muted">Welcome back</p>
            <h2 className="text-lg sm:text-xl font-extrabold pf-text truncate">
              {hub.welcome.greeting}, {hub.welcome.name}
            </h2>
            <p className="text-xs pf-text-secondary mt-1 max-w-xl">{hub.welcome.message}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning-bg text-warning border border-warning-border text-xs font-bold">
              <Flame className="w-3.5 h-3.5" />
              {engagement.current_streak}d streak
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-bg text-brand border border-brand-border text-xs font-bold">
              <Trophy className="w-3.5 h-3.5" />
              L{engagement.level} · {engagement.level_title}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
          <div>
            <div className="flex justify-between text-[10px] font-mono pf-text-muted mb-1">
              <span>XP · {engagement.total_xp} total</span>
              <span>{engagement.total_xp}/{engagement.next_level_xp} → L{engagement.level + 1}</span>
            </div>
            <div className="h-2 rounded-full bg-surface-muted border border-border-subtle overflow-hidden">
              <div className="h-full bg-brand transition-all" style={{ width: `${xpProgress}%` }} />
            </div>
            <p className="text-[10px] pf-text-muted mt-1 font-mono">
              100 XP per level · {engagement.xp_to_milestone} XP to {engagement.xp_milestone} milestone
            </p>
          </div>
          <div>
            <div className="flex justify-between text-[10px] font-mono pf-text-muted mb-1">
              <span className="inline-flex items-center gap-1"><Coins className="w-3 h-3" /> Credit points</span>
              <span>{engagement.credit_points}/{engagement.credits_target}</span>
            </div>
            <div className="h-2 rounded-full bg-surface-muted border border-border-subtle overflow-hidden">
              <div className="h-full bg-ai transition-all" style={{ width: `${creditsProgress}%` }} />
            </div>
            <p className="text-[10px] pf-text-muted mt-1 font-mono">
              Collect {engagement.credits_target} credits · {engagement.credits_cycles_completed} cycles completed
            </p>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Daily trivia — overview only (interactive trivia lives in DailyLoginPanel) */}
        <div className="xl:col-span-1 rounded-xl border border-border-subtle bg-surface p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 pf-text-ai" />
              <span className="text-xs font-bold pf-text">Daily trivia</span>
            </div>
            <span className={difficultyClass(hub.daily_trivia.difficulty)}>{hub.daily_trivia.difficulty}</span>
          </div>
          <p className="text-sm pf-text-secondary line-clamp-2">{hub.daily_trivia.question}</p>
          {hub.daily_trivia.already_answered ? (
            <p className="text-xs pf-text-muted flex items-center gap-1.5 rounded-lg border border-income-border bg-income-muted px-2.5 py-2">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 pf-text-income" />
              Answered today · check-in complete
            </p>
          ) : (
            <div className="space-y-2">
              <p className="text-xs pf-text-muted">
                Answer today&apos;s question in your daily check-in (+20 XP · +5 credits).
              </p>
              <button
                type="button"
                onClick={onOpenLearning}
                className="w-full pf-btn-ghost py-2 rounded-xl text-xs font-bold border border-border-subtle"
              >
                More in Learning
              </button>
            </div>
          )}
        </div>

        {/* Profile tasks */}
        <div className="xl:col-span-1 rounded-xl border border-border-subtle bg-surface p-3">
          <div className="flex items-center gap-2 mb-2">
            <Target className="w-4 h-4 text-brand" />
            <span className="text-xs font-bold pf-text">Profile missions</span>
          </div>
          <ul className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
            {hub.profile_tasks.map((task) => (
              <li key={task.id} className="rounded-lg border border-border-subtle px-2.5 py-2 bg-surface-muted/40">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold pf-text truncate">{task.title}</p>
                    <p className="text-[10px] pf-text-muted">{task.credit_reward} credits · {task.xp_reward} XP</p>
                  </div>
                  {task.claimed ? (
                    <CheckCircle2 className="w-4 h-4 text-brand shrink-0" />
                  ) : task.claimable ? (
                    <button
                      type="button"
                      onClick={() => handleClaimTask(task)}
                      disabled={claiming === task.id}
                      className="text-[10px] font-bold text-brand shrink-0"
                    >
                      Claim
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigateRoute?.(resolveAppRoute(task.action_route))}
                      className="text-[10px] font-bold pf-text-muted shrink-0"
                    >
                      Go →
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Plans + quest shortcut */}
        <div className="xl:col-span-1 space-y-3">
          {billing.plan === 'free' && (
            <div className="grid grid-cols-1 gap-2">
              <div className="rounded-xl border border-brand-border bg-brand-bg/40 p-3">
                <div className="flex items-center gap-2 mb-1">
                  <Sparkles className="w-4 h-4 text-brand" />
                  <span className="text-xs font-bold text-brand">Premium</span>
                  <span className="text-[10px] font-mono pf-text-muted ml-auto">
                    {premiumPricing?.price_annual ?? premiumPricing?.price_monthly ?? '—'}
                    {premiumPricing?.price_annual ? '/yr' : premiumPricing?.price_monthly ? '/mo' : ''}
                  </span>
                </div>
                <ul className="text-[10px] pf-text-secondary space-y-0.5 mb-2">
                  {hub.plans.premium.highlights.slice(0, 3).map((h) => (
                    <li key={h}>• {h}</li>
                  ))}
                </ul>
                <button type="button" onClick={() => openUpgradeModal('wealth_annual')} className="pf-btn-soft w-full py-1.5 rounded-lg text-[10px] font-bold">
                  Upgrade Premium
                </button>
              </div>
              <div className="rounded-xl border border-ai-border bg-ai-bg/30 p-3">
                <div className="flex items-center gap-2 mb-1">
                  <Crown className="w-4 h-4 pf-text-ai" />
                  <span className="text-xs font-bold pf-text-ai">Pro</span>
                  <span className="text-[10px] font-mono pf-text-muted ml-auto">
                    {proPricing?.price_annual ?? proPricing?.price_monthly ?? '—'}
                    {proPricing?.price_annual ? '/yr' : proPricing?.price_monthly ? '/mo' : ''}
                  </span>
                </div>
                <ul className="text-[10px] pf-text-secondary space-y-0.5 mb-2">
                  {hub.plans.pro.highlights.slice(0, 3).map((h) => (
                    <li key={h}>• {h}</li>
                  ))}
                </ul>
                <button type="button" onClick={() => openUpgradeModal('pro_annual')} className="w-full py-1.5 rounded-lg text-[10px] font-bold border border-ai-border bg-ai text-ai-fg">
                  Go Pro
                </button>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-border-subtle bg-surface-muted p-3">
            <div className="flex items-center gap-2 mb-1">
              <Zap className="w-4 h-4 text-warning" />
              <span className="text-xs font-bold pf-text">Today&apos;s quest</span>
            </div>
            <p className="text-sm font-semibold pf-text">{hub.daily_quest.title}</p>
            <p className="text-[10px] pf-text-muted mt-0.5 line-clamp-2">{hub.daily_quest.description}</p>
            <div className="flex gap-2 mt-2">
              <button
                type="button"
                onClick={() => onNavigateRoute?.(resolveAppRoute(hub.daily_quest.action_route))}
                className="flex-1 pf-btn-secondary py-1.5 rounded-lg text-[10px] font-bold inline-flex items-center justify-center gap-1"
              >
                Start <ArrowRight className="w-3 h-3" />
              </button>
              <button type="button" onClick={onOpenLearning} className="flex-1 pf-btn-ghost py-1.5 rounded-lg text-[10px] font-bold border border-border-subtle">
                Learning
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
