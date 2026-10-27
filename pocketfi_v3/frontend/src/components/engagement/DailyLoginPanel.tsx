import React, { useEffect, useMemo, useState } from 'react'
import { Flame, Lightbulb, Sparkles, X, CheckCircle2, BookOpen, Target } from 'lucide-react'
import {
  DailyCheckinResponse,
  submitDailyTrivia,
} from '../../services/engagementApi'
import { openUpgradeModal } from '../billing/BillingShell'
import { PortfolioPulseCard } from './PortfolioPulseCard'
import { resolveAppRoute } from '../../routing/paths'

const DISMISS_KEY_PREFIX = 'pocketfi.dailyCheckin.dismissed.v1.'

type DailyLoginPanelProps = {
  data: DailyCheckinResponse
  onClose: () => void
  onComplete?: () => void
  onOpenRoute?: (route: string) => void
}

export const DailyLoginPanel: React.FC<DailyLoginPanelProps> = ({ data, onClose, onComplete, onOpenRoute }) => {
  const [selected, setSelected] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [closeAfterAnswer, setCloseAfterAnswer] = useState(false)
  const [result, setResult] = useState<{
    correct: boolean
    correct_index: number
    explanation: string
    xpAwarded: number
  } | null>(null)

  const streak = data.streak?.current_streak ?? data.engagement?.current_streak ?? 0

  const planCards = useMemo(() => {
    const plans = data.plans
    if (!plans) return []
    return [
      { key: 'free', ...plans.free, cta: null },
      { key: 'pro', ...plans.pro, cta: 'Go Pro' },
    ]
  }, [data.plans])

  const handleSubmitTrivia = async () => {
    if (selected == null || submitting || data.daily_trivia.already_answered || result) return
    setSubmitting(true)
    try {
      const res = await submitDailyTrivia(selected)
      setResult({
        correct: res.correct,
        correct_index: res.correct_index,
        explanation: res.explanation,
        xpAwarded: res.xp?.awarded ?? 0,
      })
      try {
        sessionStorage.setItem(`${DISMISS_KEY_PREFIX}${data.date}`, '1')
      } catch {
        /* ignore */
      }
      onComplete?.()
      setCloseAfterAnswer(true)
    } catch {
      setResult({
        correct: false,
        correct_index: -1,
        explanation: 'Could not submit answer. Try again from the Learning center.',
        xpAwarded: 0,
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleDismiss = () => {
    try {
      sessionStorage.setItem(`${DISMISS_KEY_PREFIX}${data.date}`, '1')
    } catch {
      /* ignore */
    }
    onClose()
  }

  useEffect(() => {
    if (!closeAfterAnswer) return
    const timer = window.setTimeout(() => onClose(), 1200)
    return () => window.clearTimeout(timer)
  }, [closeAfterAnswer, onClose])

  return (
    <div className="fixed inset-0 z-[var(--z-overlay)] flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div
        role="dialog"
        aria-labelledby="daily-login-title"
        className="w-full max-w-lg rounded-2xl border border-border-subtle bg-surface-elevated shadow-2xl overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-4 py-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wide pf-text-muted">Daily check-in</p>
            <h2 id="daily-login-title" className="text-lg font-bold pf-text flex items-center gap-2">
              <Flame className="h-5 w-5 text-warning" />
              {streak}-day streak
            </h2>
          </div>
          <button type="button" onClick={handleDismiss} className="rounded-lg p-1 pf-text-muted hover:pf-text" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-4 py-4 space-y-4">
          {data.portfolio_pulse && <PortfolioPulseCard pulse={data.portfolio_pulse} />}

          {data.earned_access?.next_unlock && (
            <p className="text-[11px] pf-text-muted">{data.earned_access.next_unlock}</p>
          )}

          {data.daily_quest && !data.daily_quest.completed && (
            <button
              type="button"
              onClick={() => onOpenRoute?.(resolveAppRoute(data.daily_quest?.action_route || '/app/overview'))}
              className="w-full rounded-xl border border-border-subtle bg-surface-muted/40 px-3 py-3 text-left"
            >
              <p className="text-[10px] font-mono uppercase tracking-wide pf-text-muted flex items-center gap-1">
                <Target className="h-3 w-3" /> Today&apos;s mission · {data.daily_quest.xp_reward} XP
              </p>
              <p className="mt-1 text-sm font-semibold pf-text">{data.daily_quest.title}</p>
              <p className="text-xs pf-text-secondary">{data.daily_quest.description}</p>
            </button>
          )}

          <div className="rounded-xl border border-brand/20 bg-brand/5 px-3 py-3">
            <div className="flex items-start gap-2">
              <Lightbulb className="h-4 w-4 text-brand mt-0.5 shrink-0" />
              <div>
                <p className="text-[10px] font-mono uppercase tracking-wide text-brand font-bold">Today&apos;s financial tip</p>
                <p className="mt-1 text-sm pf-text-secondary leading-relaxed">{data.daily_advice.text}</p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border-subtle bg-surface-muted/40 px-3 py-3">
            <div className="flex items-center gap-2 mb-2">
              <BookOpen className="h-4 w-4 text-ai" />
              <p className="text-xs font-bold pf-text">Daily trivia</p>
            </div>
            <p className="text-sm pf-text-secondary">{data.daily_trivia.question}</p>
            <div className="mt-3 space-y-2">
              {data.daily_trivia.options.map((opt, idx) => {
                const isSelected = selected === idx
                const isCorrectOption = result && idx === result.correct_index
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={Boolean(result) || data.daily_trivia.already_answered}
                    onClick={() => setSelected(idx)}
                    className={`w-full text-left rounded-lg border px-3 py-2 text-xs transition-colors min-h-[44px] ${
                      result && isCorrectOption
                        ? 'border-income bg-income/10'
                        : result && isSelected && !result.correct
                          ? 'border-expense bg-expense/10'
                          : isSelected
                            ? 'border-brand bg-brand/10 pf-text'
                            : 'border-border-subtle pf-text-secondary hover:border-brand/40'
                    }`}
                  >
                    {opt}
                  </button>
                )
              })}
            </div>
            {result && (
              <p className={`mt-3 text-xs ${result.correct ? 'text-income' : 'text-warning'}`}>
                {result.correct ? 'Correct!' : 'Not quite.'} {result.explanation}
                {result.xpAwarded > 0 ? ` (+${result.xpAwarded} XP)` : ''}
                {closeAfterAnswer ? ' Closing…' : ''}
              </p>
            )}
            {!result && !data.daily_trivia.already_answered && (
              <button
                type="button"
                disabled={selected == null || submitting}
                onClick={handleSubmitTrivia}
                className="mt-3 w-full rounded-lg bg-brand text-brand-foreground py-2.5 text-xs font-bold min-h-[44px] disabled:opacity-50"
              >
                {submitting ? 'Submitting…' : 'Submit answer'}
              </button>
            )}
            {data.daily_trivia.already_answered && !result && (
              <p className="mt-2 text-xs pf-text-muted flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-income" /> Already answered today
              </p>
            )}
          </div>

          {planCards.length > 0 && (
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wide pf-text-muted mb-2 flex items-center gap-1">
                <Sparkles className="h-3 w-3" /> Plans
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {planCards.map((plan) => (
                  <div
                    key={plan.key}
                    className={`rounded-xl border p-2.5 text-xs ${
                      plan.key === 'pro' ? 'border-ai/30 bg-ai/5' : 'border-border-subtle'
                    }`}
                  >
                    <p className="font-bold pf-text">{plan.label}</p>
                    {'price' in plan && plan.price && (
                      <p className="text-[10px] font-mono pf-text-muted mt-0.5">{plan.price}</p>
                    )}
                    {'price_annual' in plan && (plan.price_annual || plan.price_monthly) && (
                      <p className="text-[10px] font-mono pf-text-muted mt-0.5">
                        {plan.price_annual ? `${plan.price_annual}/yr` : `${plan.price_monthly}/mo`}
                      </p>
                    )}
                    <ul className="mt-1.5 space-y-0.5 pf-text-muted">
                      {plan.highlights.slice(0, 2).map((h) => (
                        <li key={h}>• {h}</li>
                      ))}
                    </ul>
                    {plan.cta && (
                      <button
                        type="button"
                        className="mt-2 text-[10px] font-bold text-brand"
                        onClick={() => {
                          handleDismiss()
                          openUpgradeModal('pro_annual')
                        }}
                      >
                        {plan.cta}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-border-subtle px-4 py-3">
          <button
            type="button"
            onClick={handleDismiss}
            className="w-full rounded-lg border border-border-subtle py-2.5 text-xs font-bold pf-text-secondary min-h-[44px]"
          >
            Continue to PocketFi
          </button>
        </div>
      </div>
    </div>
  )
}

export const shouldShowDailyCheckin = (
  dateKey: string,
  options?: { alreadyAnswered?: boolean },
): boolean => {
  if (options?.alreadyAnswered) return false
  try {
    return sessionStorage.getItem(`${DISMISS_KEY_PREFIX}${dateKey}`) !== '1'
  } catch {
    return true
  }
}
