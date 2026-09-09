import React, { useEffect, useState } from 'react'
import { Lock } from 'lucide-react'
import { getFeatureMeta } from '../../core/billing/featureMeta'
import {
  getBillingState,
  hasFeatureAccess,
  isQuotaExhausted,
  subscribeBilling,
} from '../../core/billing/billingStore'
import { openUpgradeModal } from './BillingShell'

type QuotaFeature = 'csv_import' | 'exports' | 'arthur_ai'

type PremiumGateProps = {
  feature: string
  children?: React.ReactNode
  /** lock = show upgrade card; hide = render nothing */
  variant?: 'lock' | 'hide'
  /** section = taller card for full-width panels; inline = compact row */
  layout?: 'section' | 'inline' | 'default'
  className?: string
}

const LockCard: React.FC<{
  feature: string
  layout: PremiumGateProps['layout']
  className?: string
}> = ({ feature, layout = 'default', className = '' }) => {
  const meta = getFeatureMeta(feature)
  const shellClass =
    layout === 'section'
      ? 'pf-lock-card rounded-2xl border border-border-subtle bg-surface-muted p-6 min-h-[12rem] flex items-center justify-center'
      : layout === 'inline'
        ? 'pf-lock-card rounded-lg border border-border-subtle bg-surface-muted px-3 py-2'
        : 'pf-lock-card rounded-xl border border-border-subtle bg-surface-muted p-4'

  return (
    <div className={`${shellClass} ${className}`}>
      <div className={`flex items-start gap-3 ${layout === 'section' ? 'max-w-md w-full' : 'w-full'}`}>
        <div className="rounded-lg bg-surface-muted p-2 pf-text-muted flex-shrink-0">
          <Lock className="h-4 w-4" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold pf-text">{meta.title || meta.subtitle}</p>
          <p className="mt-1 text-xs pf-text-muted">{meta.benefit}</p>
          {meta.priceHint && <p className="mt-1 text-[10px] text-primary/80">{meta.priceHint}</p>}
          <button
            type="button"
            onClick={() => openUpgradeModal()}
            className="mt-3 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-primary-foreground"
          >
            {meta.cta || 'Unlock Wealth'}
          </button>
        </div>
      </div>
    </div>
  )
}

export const PremiumGate: React.FC<PremiumGateProps> = ({
  feature,
  children,
  variant = 'lock',
  layout = 'default',
  className = '',
}) => {
  const [billing, setBilling] = useState(getBillingState())

  useEffect(() => subscribeBilling(() => setBilling(getBillingState())), [])

  const allowed = billing.premium || hasFeatureAccess(feature)
  if (allowed) return children ? <>{children}</> : null
  if (variant === 'hide') return null

  return <LockCard feature={feature} layout={layout} className={className} />
}

/** Shows children until a free-tier usage quota is exhausted, then shows the upgrade lock. */
export const QuotaGate: React.FC<{
  feature: QuotaFeature
  children: React.ReactNode
  layout?: PremiumGateProps['layout']
  className?: string
}> = ({ feature, children, layout = 'inline', className }) => {
  const [billing, setBilling] = useState(getBillingState())

  useEffect(() => subscribeBilling(() => setBilling(getBillingState())), [])

  if (billing.premium || !isQuotaExhausted(feature)) return <>{children}</>
  return <LockCard feature={feature} layout={layout} className={className} />
}
