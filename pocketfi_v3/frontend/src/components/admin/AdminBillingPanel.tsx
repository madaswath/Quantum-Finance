import React, { useEffect, useState } from 'react'
import { GlassCard } from '../GlassCard'
import {
  adminSetUserPlan,
  fetchAdminBillingInsights,
  fetchAdminBillingOverview,
  fetchAdminBillingPayments,
  fetchAdminBillingPricing,
  fetchAdminBillingUsers,
  updateAdminBillingPricing,
  updateAdminUserPricing,
} from '../../services/api'
import {
  Banknote,
  Brain,
  Crown,
  Loader2,
  RefreshCw,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
  Tag,
} from 'lucide-react'

const CATALOG_PRICES = {
  wealth_monthly_inr: 299,
  wealth_annual_inr: 2499,
  founder_annual_inr: 1499,
  founder_lifetime_inr: 6999,
} as const

type PricingField = keyof typeof CATALOG_PRICES

const PRICING_FIELDS: { key: PricingField; label: string }[] = [
  { key: 'wealth_monthly_inr', label: 'Wealth Monthly' },
  { key: 'wealth_annual_inr', label: 'Wealth Annual' },
  { key: 'founder_annual_inr', label: 'Founder Annual' },
  { key: 'founder_lifetime_inr', label: 'Founder Lifetime' },
]

const formatInr = (value: number) =>
  `₹${Math.round(value).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`

const PLAN_OPTIONS = [
  { id: 'wealth_monthly', label: 'Wealth Monthly' },
  { id: 'wealth_quarterly', label: 'Wealth Quarterly' },
  { id: 'wealth_semiannual', label: 'Wealth 6-Month' },
  { id: 'wealth_annual', label: 'Wealth Annual' },
  { id: 'founder_annual', label: 'Founder Annual' },
]

export const AdminBillingPanel: React.FC = () => {
  const [overview, setOverview] = useState<any>(null)
  const [payments, setPayments] = useState<any[]>([])
  const [billingUsers, setBillingUsers] = useState<any[]>([])
  const [insights, setInsights] = useState('')
  const [insightsLoading, setInsightsLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [planLoadingId, setPlanLoadingId] = useState<string | null>(null)
  const [selectedPlans, setSelectedPlans] = useState<Record<string, string>>({})
  const [globalPricing, setGlobalPricing] = useState<Record<PricingField, string>>({
    wealth_monthly_inr: '',
    wealth_annual_inr: '',
    founder_annual_inr: '',
    founder_lifetime_inr: '',
  })
  const [pricingSaving, setPricingSaving] = useState(false)
  const [userPricingDrafts, setUserPricingDrafts] = useState<Record<string, Record<PricingField, string>>>({})
  const [userPricingSavingId, setUserPricingSavingId] = useState<string | null>(null)
  const [expandedPricingUserId, setExpandedPricingUserId] = useState<string | null>(null)

  const loadBilling = async () => {
    setLoading(true)
    try {
      const [overviewData, paymentsData, usersData, pricingData] = await Promise.all([
        fetchAdminBillingOverview(),
        fetchAdminBillingPayments(),
        fetchAdminBillingUsers(),
        fetchAdminBillingPricing(),
      ])
      setOverview(overviewData)
      setPayments(paymentsData.payments || [])
      setBillingUsers(usersData.users || [])
      const config = pricingData.config || {}
      setGlobalPricing({
        wealth_monthly_inr: config.wealth_monthly_inr != null ? String(config.wealth_monthly_inr) : '',
        wealth_annual_inr: config.wealth_annual_inr != null ? String(config.wealth_annual_inr) : '',
        founder_annual_inr: config.founder_annual_inr != null ? String(config.founder_annual_inr) : '',
        founder_lifetime_inr: config.founder_lifetime_inr != null ? String(config.founder_lifetime_inr) : '',
      })
      const drafts: Record<string, Record<PricingField, string>> = {}
      for (const user of usersData.users || []) {
        const override = user.pricing_override || {}
        drafts[user.user_id] = {
          wealth_monthly_inr: override.wealth_monthly_inr != null ? String(override.wealth_monthly_inr) : '',
          wealth_annual_inr: override.wealth_annual_inr != null ? String(override.wealth_annual_inr) : '',
          founder_annual_inr: override.founder_annual_inr != null ? String(override.founder_annual_inr) : '',
          founder_lifetime_inr: override.founder_lifetime_inr != null ? String(override.founder_lifetime_inr) : '',
        }
      }
      setUserPricingDrafts(drafts)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadBilling()
  }, [])

  const handleInsights = async () => {
    setInsightsLoading(true)
    try {
      const data = await fetchAdminBillingInsights()
      setInsights(data.insights || '')
      if (data.metrics) setOverview(data.metrics)
    } catch (err: any) {
      setInsights(err.response?.data?.detail || 'Failed to generate insights.')
    } finally {
      setInsightsLoading(false)
    }
  }

  const handlePlanAction = async (
    userId: string,
    action: 'grant_wealth' | 'revoke_wealth' | 'set_free' | 'grant_trial',
  ) => {
    setPlanLoadingId(userId)
    try {
      await adminSetUserPlan(userId, {
        action,
        plan_id: selectedPlans[userId] || 'wealth_annual',
      })
      await loadBilling()
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Plan update failed.')
    } finally {
      setPlanLoadingId(null)
    }
  }

  const parsePriceInput = (value: string): number | null => {
    const trimmed = value.trim()
    if (!trimmed) return null
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
  }

  const handleSaveGlobalPricing = async () => {
    setPricingSaving(true)
    try {
      await updateAdminBillingPricing({
        wealth_monthly_inr: parsePriceInput(globalPricing.wealth_monthly_inr),
        wealth_annual_inr: parsePriceInput(globalPricing.wealth_annual_inr),
        founder_annual_inr: parsePriceInput(globalPricing.founder_annual_inr),
        founder_lifetime_inr: parsePriceInput(globalPricing.founder_lifetime_inr),
      })
      await loadBilling()
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to save global pricing.')
    } finally {
      setPricingSaving(false)
    }
  }

  const handleSaveUserPricing = async (userId: string) => {
    const draft = userPricingDrafts[userId]
    if (!draft) return
    setUserPricingSavingId(userId)
    try {
      await updateAdminUserPricing(userId, {
        wealth_monthly_inr: parsePriceInput(draft.wealth_monthly_inr),
        wealth_annual_inr: parsePriceInput(draft.wealth_annual_inr),
        founder_annual_inr: parsePriceInput(draft.founder_annual_inr),
        founder_lifetime_inr: parsePriceInput(draft.founder_lifetime_inr),
      })
      await loadBilling()
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to save user pricing.')
    } finally {
      setUserPricingSavingId(null)
    }
  }

  if (loading && !overview) {
    return (
      <div className="py-16 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-ai" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold pf-text">Billing & Company P&L</h3>
          <p className="text-xs pf-text-muted">Revenue, AI token costs, user plans, and Razorpay transactions</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={loadBilling}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle px-3 py-2 text-xs font-bold pf-text hover:bg-surface-muted"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            type="button"
            disabled={insightsLoading}
            onClick={handleInsights}
            className="inline-flex items-center gap-1.5 rounded-xl bg-ai-muted border border-ai-border px-3 py-2 text-xs font-bold text-ai hover:bg-ai-muted disabled:opacity-60"
          >
            {insightsLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Arthur Ops Insights
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
        <GlassCard className="p-4">
          <p className="text-[10px] pf-text-muted uppercase font-bold">Total Revenue</p>
          <p className="text-xl font-bold text-success mt-1">{formatInr(overview?.revenue?.total_inr || 0)}</p>
          <p className="text-[10px] pf-text-muted mt-1">This month: {formatInr(overview?.revenue?.this_month_inr || 0)}</p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-[10px] pf-text-muted uppercase font-bold">MRR / ARR</p>
          <p className="text-xl font-bold text-brand mt-1">{formatInr(overview?.revenue?.mrr_estimate_inr || 0)}</p>
          <p className="text-[10px] pf-text-muted mt-1">ARR: {formatInr(overview?.revenue?.arr_estimate_inr || 0)}</p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-[10px] pf-text-muted uppercase font-bold">AI Token Cost</p>
          <p className="text-xl font-bold text-warning mt-1">{formatInr(overview?.costs?.ai_cost_total_inr || 0)}</p>
          <p className="text-[10px] pf-text-muted mt-1">
            {overview?.costs?.arthur_messages_this_month || 0} Arthur msgs · {overview?.costs?.ai_tokens_total || 0} tokens
          </p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-[10px] pf-text-muted uppercase font-bold">Gross Profit</p>
          <p className="text-xl font-bold pf-text mt-1">{formatInr(overview?.profit?.gross_profit_total_inr || 0)}</p>
          <p className="text-[10px] pf-text-muted mt-1">Margin {overview?.profit?.margin_pct || 0}%</p>
        </GlassCard>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <GlassCard className="p-4 flex items-center gap-3">
          <Users className="h-5 w-5 text-ai" />
          <div>
            <p className="text-[10px] pf-text-muted uppercase font-bold">Premium Users</p>
            <p className="text-lg font-bold pf-text">{overview?.users?.premium || 0}</p>
          </div>
        </GlassCard>
        <GlassCard className="p-4 flex items-center gap-3">
          <Banknote className="h-5 w-5 text-success" />
          <div>
            <p className="text-[10px] pf-text-muted uppercase font-bold">Captured Payments</p>
            <p className="text-lg font-bold pf-text">{overview?.revenue?.payment_count || 0}</p>
          </div>
        </GlassCard>
        <GlassCard className="p-4 flex items-center gap-3">
          <TrendingDown className="h-5 w-5 text-danger" />
          <div>
            <p className="text-[10px] pf-text-muted uppercase font-bold">Gateway Fees (est.)</p>
            <p className="text-lg font-bold pf-text">{formatInr(overview?.costs?.payu_fees_total_inr || 0)}</p>
          </div>
        </GlassCard>
      </div>

      <GlassCard elevated>
        <div className="border-b border-border-subtle pb-3 mb-4 flex items-center gap-2">
          <Tag className="h-5 w-5 text-brand" />
          <div>
            <h4 className="text-sm font-bold pf-text">Global Custom Pricing</h4>
            <p className="text-[10px] pf-text-muted">
              Set discounted checkout prices for all users. Leave blank to use catalog prices. Per-user overrides below take priority.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {PRICING_FIELDS.map((field) => (
            <label key={field.key} className="space-y-1">
              <span className="text-[10px] font-bold uppercase pf-text-muted">{field.label}</span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={globalPricing[field.key]}
                  onChange={(e) =>
                    setGlobalPricing((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  placeholder={String(CATALOG_PRICES[field.key])}
                  className="h-9 w-full rounded-lg border border-border-subtle bg-[#1c1c1e] px-3 text-xs pf-text"
                />
                <span className="text-[10px] pf-text-muted whitespace-nowrap">
                  was {formatInr(CATALOG_PRICES[field.key])}
                </span>
              </div>
            </label>
          ))}
        </div>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            disabled={pricingSaving}
            onClick={handleSaveGlobalPricing}
            className="rounded-xl bg-brand-muted border border-brand-border px-4 py-2 text-xs font-bold text-brand hover:bg-brand-muted disabled:opacity-60"
          >
            {pricingSaving ? 'Saving…' : 'Save Global Pricing'}
          </button>
        </div>
      </GlassCard>

      {insights && (
        <GlassCard elevated className="border-ai-border bg-ai-muted">
          <div className="flex items-center gap-2 border-b border-border-subtle pb-3 mb-3">
            <Brain className="h-5 w-5 text-ai" />
            <h4 className="text-sm font-bold pf-text">Arthur Ops — Company Performance</h4>
          </div>
          <pre className="whitespace-pre-wrap text-xs pf-text-secondary font-sans leading-relaxed">{insights}</pre>
        </GlassCard>
      )}

      <GlassCard elevated>
        <div className="border-b border-border-subtle pb-3 mb-4 flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-success" />
          <h4 className="text-sm font-bold pf-text">Payment Transactions</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-subtle pf-text-muted uppercase font-mono">
              <tr>
                <th className="pb-2">User</th>
                <th className="pb-2">Plan</th>
                <th className="pb-2">Amount</th>
                <th className="pb-2">Status</th>
                <th className="pb-2">Provider</th>
                <th className="pb-2">Paid At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center pf-text-muted">No payment records yet.</td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2">
                      <div className="font-bold pf-text">{p.user_name}</div>
                      <div className="text-[10px] pf-text-muted">{p.user_email}</div>
                    </td>
                    <td className="py-2 font-mono">{p.plan_id}</td>
                    <td className="py-2 font-bold text-success">{formatInr(p.amount_inr)}</td>
                    <td className="py-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          p.status === 'captured'
                            ? 'bg-success-muted border border-success-border text-success'
                            : p.status === 'failed'
                              ? 'bg-danger-muted border border-danger-border text-danger'
                              : 'bg-surface-muted border border-border-subtle pf-text-muted'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="py-2 font-mono">{p.provider}</td>
                    <td className="py-2 font-mono pf-text-muted">
                      {p.paid_at ? new Date(p.paid_at).toLocaleString('en-IN') : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>

      <GlassCard elevated>
        <div className="border-b border-border-subtle pb-3 mb-4 flex items-center gap-2">
          <Crown className="h-5 w-5 text-warning" />
          <h4 className="text-sm font-bold pf-text">User Plans & Controls</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-subtle pf-text-muted uppercase font-mono">
              <tr>
                <th className="pb-2">User</th>
                <th className="pb-2">Plan</th>
                <th className="pb-2">Paid Total</th>
                <th className="pb-2">Renewal</th>
                <th className="pb-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {billingUsers.map((u) => (
                <tr key={u.user_id}>
                  <td className="py-2">
                    <div className="font-bold pf-text">{u.name}</div>
                    <div className="text-[10px] pf-text-muted">{u.email}</div>
                  </td>
                  <td className="py-2">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        u.plan_tier === 'wealth'
                          ? 'bg-success-muted border border-success-border text-success'
                          : 'bg-surface-muted border border-border-subtle pf-text-muted'
                      }`}
                    >
                      {u.plan_tier}
                    </span>
                    {u.subscription?.billing_cycle && (
                      <div className="text-[10px] pf-text-muted mt-0.5 capitalize">{u.subscription.billing_cycle}</div>
                    )}
                  </td>
                  <td className="py-2 font-bold text-success">{formatInr(u.total_paid_inr || 0)}</td>
                  <td className="py-2 font-mono pf-text-muted">
                    {u.entitlement?.premium_until
                      ? new Date(u.entitlement.premium_until).toLocaleDateString('en-IN')
                      : u.entitlement?.lifetime
                        ? 'Lifetime'
                        : '—'}
                  </td>
                  <td className="py-2">
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <select
                        value={selectedPlans[u.user_id] || 'wealth_annual'}
                        onChange={(e) => setSelectedPlans((prev) => ({ ...prev, [u.user_id]: e.target.value }))}
                        className="h-8 rounded-lg border border-border-subtle bg-[#1c1c1e] px-2 text-[10px] pf-text"
                      >
                        {PLAN_OPTIONS.map((plan) => (
                          <option key={plan.id} value={plan.id}>
                            {plan.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={planLoadingId === u.user_id}
                        onClick={() => handlePlanAction(u.user_id, 'grant_wealth')}
                        className="rounded-lg bg-success-muted border border-success-border px-2 py-1 text-[10px] font-bold text-success hover:bg-success-muted disabled:opacity-60"
                      >
                        Enable
                      </button>
                      <button
                        type="button"
                        disabled={planLoadingId === u.user_id}
                        onClick={() => handlePlanAction(u.user_id, 'revoke_wealth')}
                        className="rounded-lg bg-danger-muted border border-danger-border px-2 py-1 text-[10px] font-bold text-danger hover:bg-danger-muted disabled:opacity-60"
                      >
                        Reset Free
                      </button>
                      <button
                        type="button"
                        disabled={planLoadingId === u.user_id}
                        onClick={() => handlePlanAction(u.user_id, 'grant_trial')}
                        className="rounded-lg bg-brand-muted border border-brand-border px-2 py-1 text-[10px] font-bold text-brand hover:bg-brand-muted disabled:opacity-60"
                      >
                        7d Trial
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPricingUserId((prev) => (prev === u.user_id ? null : u.user_id))
                        }
                        className="rounded-lg bg-surface-muted border border-border-subtle px-2 py-1 text-[10px] font-bold pf-text-muted hover:bg-surface-elevated"
                      >
                        {expandedPricingUserId === u.user_id ? 'Hide Price' : 'Custom Price'}
                      </button>
                    </div>
                    {expandedPricingUserId === u.user_id && (
                      <div className="mt-2 rounded-lg border border-border-subtle bg-black/20 p-2 space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          {PRICING_FIELDS.map((field) => (
                            <label key={field.key} className="space-y-1">
                              <span className="text-[9px] font-bold uppercase pf-text-muted">{field.label}</span>
                              <input
                                type="number"
                                min={0}
                                step={1}
                                value={userPricingDrafts[u.user_id]?.[field.key] || ''}
                                onChange={(e) =>
                                  setUserPricingDrafts((prev) => ({
                                    ...prev,
                                    [u.user_id]: {
                                      ...(prev[u.user_id] || {
                                        wealth_monthly_inr: '',
                                        wealth_annual_inr: '',
                                        founder_annual_inr: '',
                                        founder_lifetime_inr: '',
                                      }),
                                      [field.key]: e.target.value,
                                    },
                                  }))
                                }
                                placeholder={`Default ${CATALOG_PRICES[field.key]}`}
                                className="h-8 w-full rounded-lg border border-border-subtle bg-[#1c1c1e] px-2 text-[10px] pf-text"
                              />
                            </label>
                          ))}
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={userPricingSavingId === u.user_id}
                            onClick={() => handleSaveUserPricing(u.user_id)}
                            className="rounded-lg bg-brand-muted border border-brand-border px-2 py-1 text-[10px] font-bold text-brand hover:bg-brand-muted disabled:opacity-60"
                          >
                            {userPricingSavingId === u.user_id ? 'Saving…' : 'Save User Pricing'}
                          </button>
                        </div>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  )
}
