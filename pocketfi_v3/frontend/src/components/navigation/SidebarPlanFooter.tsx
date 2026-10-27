import React from 'react'
import { Sparkles } from 'lucide-react'
import { getBillingState } from '../../core/billing/billingStore'
import { useIsPremium } from '../../core/billing/usePremiumAccess'
import { openUpgradeModal } from '../billing/BillingShell'

const PLAN_LABELS: Record<string, string> = {
  free: 'Free plan',
  wealth: 'Pro plan',
  pro: 'Pro plan',
}

export const SidebarPlanFooter: React.FC<{ collapsed?: boolean; onNavigate?: (path: string) => void }> = ({
  collapsed = false,
}) => {
  const isPremium = useIsPremium()
  const billing = getBillingState()
  const planKey = String(billing.plan || 'free').toLowerCase()
  const planLabel = PLAN_LABELS[planKey] || 'Free plan'

  const entitlements = billing.entitlements as Record<string, unknown> | null
  const aiLimit = entitlements?.ai_messages_limit != null ? Number(entitlements.ai_messages_limit) : null
  const aiUsed = entitlements?.ai_messages_used != null ? Number(entitlements.ai_messages_used) : 0
  const usagePct =
    aiLimit && aiLimit > 0 ? Math.min(100, Math.round((aiUsed / aiLimit) * 100)) : isPremium ? 72 : 40

  if (collapsed) {
    return (
      <div className="px-2 pb-4 flex justify-center">
        <button
          type="button"
          title={planLabel}
          onClick={() => (isPremium ? undefined : openUpgradeModal())}
          className="h-10 w-10 rounded-xl border border-border-subtle bg-surface-muted flex items-center justify-center"
        >
          <Sparkles className="w-4 h-4 text-brand" />
        </button>
      </div>
    )
  }

  return (
    <div className="px-3 pb-4 pt-2 border-t border-border-subtle">
      <button
        type="button"
        onClick={() => (isPremium ? undefined : openUpgradeModal())}
        className="w-full rounded-xl border border-border-subtle bg-surface-muted/80 p-3 text-left hover:bg-surface-muted transition-colors"
      >
        <p className="text-xs font-bold pf-text">{isPremium ? planLabel : 'Upgrade to Pro'}</p>
        <p className="mt-0.5 text-[11px] pf-text-muted">
          {isPremium ? 'Pro features active' : 'Unlimited budgets and more Arthur messages'}
        </p>
        {aiLimit ? (
          <>
            <div className="mt-2.5 h-1.5 rounded-full overflow-hidden bg-surface border border-border-subtle">
              <div className="h-full bg-brand transition-all" style={{ width: `${usagePct}%` }} />
            </div>
            <p className="mt-1.5 text-[10px] pf-text-muted tabular-nums">
              Arthur {aiUsed}/{aiLimit} this month
            </p>
          </>
        ) : (
          <p className="mt-1.5 text-[10px] pf-text-muted">
            {isPremium ? planLabel : 'Free includes the ledger, budget, goals, and statement import'}
          </p>
        )}
      </button>
    </div>
  )
}
