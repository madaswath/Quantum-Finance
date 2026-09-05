import React, { useState } from 'react'
import { Target, ChevronUp, ChevronDown, ArrowRight, Flame } from 'lucide-react'
import { GlassCard } from './GlassCard'
import { ThemePreset } from '../types'

export interface GoalProgressItem {
  id: string
  title: string
  target_year: number
  current_amount: number
  target_amount: number
  adjusted_target_amount: number
  progress_pct: number
  monthly_sip: number
  years_left: number
}

export interface GoalsSummaryData {
  goal_count: number
  total_current: number
  total_adjusted_target: number
  overall_progress_pct: number
  total_monthly_sip: number
  goals: GoalProgressItem[]
}

interface GoalsProgressCardProps {
  goalsSummary: GoalsSummaryData | null
  theme?: ThemePreset
  onNavigate?: (path: string) => void
}

const formatIndianLakhs = (val: number) => {
  if (val >= 10000000) return `${(val / 10000000).toFixed(2)}Cr`
  if (val >= 100000) return `${(val / 100000).toFixed(2)}L`
  if (val >= 1000) return `${(val / 1000).toFixed(1)}K`
  return val.toFixed(0)
}

export const GoalsProgressCard: React.FC<GoalsProgressCardProps> = ({
  goalsSummary,
  theme = 'dark',
  onNavigate,
}) => {
  const [collapsed, setCollapsed] = useState(false)
  const isLight = theme === 'light'

  const titleClass = isLight ? 'text-slate-900' : 'text-white'
  const mutedClass = isLight ? 'text-slate-500' : 'text-[#86868b]'
  const rowClass = isLight ? 'bg-slate-50 border border-slate-200' : 'bg-white/[0.02] border border-white/10'
  const labelClass = isLight ? 'text-slate-800' : 'text-slate-200'
  const trackClass = isLight ? 'bg-slate-200' : 'bg-white/10'
  const linkClass = isLight ? 'text-slate-600 hover:text-slate-900' : 'text-[#86868b] hover:text-white'

  const goals = goalsSummary?.goals || []
  const goalCount = goalsSummary?.goal_count || 0
  const overallPct = goalsSummary?.overall_progress_pct || 0
  const totalCurrent = goalsSummary?.total_current || 0
  const totalTarget = goalsSummary?.total_adjusted_target || 0
  const totalSip = goalsSummary?.total_monthly_sip || 0

  return (
    <GlassCard className="overflow-hidden h-full flex flex-col">
      <button
        type="button"
        onClick={() => setCollapsed((prev) => !prev)}
        className={`w-full flex items-center gap-2 pb-3 mb-4 border-b flex-shrink-0 ${
          isLight ? 'border-slate-200' : 'border-white/10'
        }`}
      >
        {collapsed ? (
          <ChevronDown className={`w-4 h-4 flex-shrink-0 ${mutedClass}`} />
        ) : (
          <ChevronUp className={`w-4 h-4 flex-shrink-0 ${mutedClass}`} />
        )}
        <Target className="w-4 h-4 text-purple-400 flex-shrink-0" />
        <h3 className={`text-sm font-bold uppercase tracking-wider font-mono ${titleClass}`}>Goals Progress</h3>
      </button>

      {!collapsed && (
        <div className="flex flex-col flex-1 min-h-0 space-y-4">
          {goalCount === 0 ? (
            <p className={`text-xs text-center py-8 font-sans ${mutedClass}`}>
              No goals yet. Create goals in Goals & FIRE to track your progress here.
            </p>
          ) : (
            <>
              <div className={`rounded-2xl p-4 border-l-4 border-purple-500 ${rowClass}`}>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2">
                    <Flame className="w-4 h-4 text-purple-400" />
                    <span className={`text-xs font-bold uppercase tracking-wider font-mono ${titleClass}`}>
                      Overall
                    </span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono ${
                        isLight ? 'bg-slate-200 text-slate-600' : 'bg-white/10 text-[#86868b]'
                      }`}
                    >
                      {goalCount}
                    </span>
                  </div>
                  <span className="text-lg font-mono font-extrabold text-purple-400">{overallPct}%</span>
                </div>

                <div className={`h-2 rounded-full overflow-hidden mb-2 ${trackClass}`}>
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-purple-500 via-cyan-400 to-emerald-400 transition-all duration-500"
                    style={{ width: `${overallPct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className={mutedClass}>₹{formatIndianLakhs(totalCurrent)} saved</span>
                  <span className="text-cyanAccent font-bold">₹{formatIndianLakhs(totalTarget)} target</span>
                </div>
                {totalSip > 0 && (
                  <p className={`text-[10px] font-mono mt-2 ${mutedClass}`}>
                    Combined SIP: <span className="text-emerald-400 font-bold">₹{formatIndianLakhs(totalSip)}/mo</span>
                  </p>
                )}
              </div>

              <div className="space-y-3 overflow-y-auto pr-1 flex-1 min-h-0" style={{ maxHeight: 280 }}>
                {goals.map((goal) => (
                  <div key={goal.id} className={`rounded-xl p-3 space-y-2 ${rowClass}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className={`text-xs font-bold font-sans truncate ${labelClass}`}>{goal.title}</p>
                        <p className={`text-[10px] font-mono ${mutedClass}`}>
                          Target {goal.target_year} · {goal.years_left}y left
                        </p>
                      </div>
                      <span className="text-xs font-mono font-extrabold text-cyanAccent flex-shrink-0">
                        {goal.progress_pct}%
                      </span>
                    </div>

                    <div className={`h-1.5 rounded-full overflow-hidden ${trackClass}`}>
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyanAccent to-emerald-400 transition-all duration-500"
                        style={{ width: `${goal.progress_pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className={mutedClass}>₹{formatIndianLakhs(goal.current_amount)}</span>
                      <span className={mutedClass}>→</span>
                      <span className="text-cyanAccent">₹{formatIndianLakhs(goal.adjusted_target_amount)}</span>
                    </div>
                  </div>
                ))}
              </div>

              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('/goals')}
                  className={`inline-flex items-center gap-1 text-xs font-sans transition-colors flex-shrink-0 ${linkClass}`}
                >
                  All goals <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </>
          )}
        </div>
      )}
    </GlassCard>
  )
}
