import React, { useState, useEffect, useMemo } from 'react'
import { GlassCard } from '../components/GlassCard'
import { Moon, Sun, Monitor, Palette, Repeat, Tag, ShieldAlert, ShieldCheck, Plus, Trash2, CheckCircle2, User, Building, Briefcase, Calendar, IndianRupee, Loader2, ChevronRight, LayoutGrid, Maximize2, Edit2, X, Download, Crown, type LucideIcon } from 'lucide-react'
import { ThemePreset, DensityMode, UserProfile, AppearanceMode } from '../types'
import { resolveTheme } from '../utils/themeDocument'
import { toRuleAccountValue, isRuleAccountValue } from '../utils/taxonomy'
import {
  fetchCurrentProfile, updateUserProfile,
  fetchRecurringEntries, createRecurringEntry, deleteRecurringEntry,
  fetchCustomCategories, createCustomCategory, updateCustomCategory, deleteCustomCategory,
  fetchBudgetRules, createBudgetRule,
  suspendUserAccount, deleteUserAccount,
  fetchAccounts,
  exportAccountData, fetchBillingStatus, fetchBillingPlans, upgradeBillingPlan, redeemBillingPromo,
  changeBillingPlan, cancelBillingSubscription, reactivateBillingSubscription, createBillingCheckout,
  getPrivacyPreferences, updatePrivacyPreferences,
} from '../services/api'
import { launchRazorpayCheckout } from '../utils/razorpayCheckout'
import { appUrl } from '../routing/appOrigin'
import { formatApiError } from '../utils/formatApiError'
import { UsageMeter } from '../components/billing/UsageMeter'
import { ProUpgradePanel } from '../components/billing/ProUpgradePanel'
import { QuotaGate } from '../components/billing/PremiumGate'
import { openUpgradeModal } from '../components/billing/BillingShell'
import { refreshBilling } from '../core/billing/billingStore'
import { APP_PATHS } from '../routing/paths'
import { buildExpenseCategoryTree, buildIncomeCategoryTree } from '../utils/userCategoryTaxonomy'
import { PF_FIELD, PF_SELECT, PF_LABEL } from '../utils/formClasses'
import { MobileChipBar } from '../components/mobile/mobileLayout'
import { SettingsTabHeader } from '../components/mobile/SettingsTabHeader'
import { SubnavShellLayout } from '../components/navigation/SubnavShellLayout'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { CurrencyFxSettingsCard } from '../components/settings/CurrencyFxSettingsCard'
import { TextSizeSettingsCard } from '../components/settings/TextSizeSettingsCard'
import { NotificationSettingsCard } from '../components/settings/NotificationSettingsCard'

interface SettingsPageProps {
  currentTheme: ThemePreset
  setTheme: (theme: ThemePreset) => void
  appearanceMode?: AppearanceMode
  setAppearanceMode?: (mode: AppearanceMode) => void
  density: DensityMode
  setDensity: (density: DensityMode) => void
  onProfileSaved?: (updated: UserProfile) => void
}

type SettingsTab = 'profile' | 'privacy' | 'wealth' | 'appearance' | 'recurring' | 'categories' | 'rules'
type WealthSubTab = 'overview' | 'plans' | 'subscription'

const PrivacyConsentPanel: React.FC = () => {
  const [prefs, setPrefs] = useState<Record<string, boolean> | null>(null)
  const [policy, setPolicy] = useState<{ summary?: string; data_sharing?: string; retention?: { item: string; period: string }[] } | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    getPrivacyPreferences()
      .then((data) => {
        if (cancelled) return
        setPrefs(data.preferences || {})
        setPolicy(data.policy || null)
      })
      .catch(() => {
        if (!cancelled) setError('Privacy settings could not be loaded.')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const toggle = async (key: string, value: boolean) => {
    if (!prefs) return
    const next = { ...prefs, [key]: value }
    setPrefs(next)
    setSaving(true)
    setError('')
    try {
      const data = await updatePrivacyPreferences({ [key]: value })
      setPrefs(data.preferences || next)
    } catch {
      setPrefs(prefs)
      setError('Could not save that choice.')
    } finally {
      setSaving(false)
    }
  }

  if (!prefs) {
    return <p className="text-xs pf-text-muted">{error || 'Loading privacy settings…'}</p>
  }

  const rows: { key: string; title: string; detail: string }[] = [
    {
      key: 'store_bank_sms',
      title: 'Store bank SMS text',
      detail: 'Off by default. When on, the original SMS is kept for 30 days, then deleted.',
    },
    {
      key: 'store_full_loan_numbers',
      title: 'Store full loan account numbers',
      detail: 'Off stores only the last 4 digits. Turning this off masks numbers already saved.',
    },
    {
      key: 'arthur_ledger_context',
      title: 'Share ledger with Arthur',
      detail: 'Lets Arthur use your budgets, goals, and recent transactions when you ask a question.',
    },
    {
      key: 'personalized_insights',
      title: 'Personalized insights',
      detail: 'Uses your own activity for summaries. PocketFi does not sell this data.',
    },
  ]

  return (
    <div className="space-y-4 text-sm">
      {policy?.summary ? <p className="text-xs pf-text-muted">{policy.summary}</p> : null}
      {policy?.data_sharing ? <p className="text-xs pf-text-muted">{policy.data_sharing}</p> : null}
      {rows.map((row) => (
        <label key={row.key} className="flex items-start justify-between gap-4 p-3 rounded-xl border border-border-subtle bg-surface-muted">
          <div>
            <p className="font-bold pf-text">{row.title}</p>
            <p className="text-xs pf-text-muted mt-1">{row.detail}</p>
          </div>
          <input
            type="checkbox"
            checked={Boolean(prefs[row.key])}
            disabled={saving}
            onChange={(e) => toggle(row.key, e.target.checked)}
            className="mt-1 h-5 w-5"
          />
        </label>
      ))}
      {policy?.retention?.length ? (
        <div className="rounded-xl border border-border-subtle p-3 space-y-2">
          <p className="font-bold pf-text">Retention</p>
          {policy.retention.map((item) => (
            <p key={item.item} className="text-xs pf-text-muted">
              <span className="font-semibold pf-text">{item.item}.</span> {item.period}
            </p>
          ))}
        </div>
      ) : null}
      {error ? <p className="text-xs text-expense">{error}</p> : null}
    </div>
  )
}

const FIELD_CLASS = PF_FIELD
const SELECT_CLASS = PF_SELECT
const LABEL_CLASS = PF_LABEL

const wealthSubTabClass = (active: boolean) =>
  `px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
    active
      ? 'bg-primary text-primary-foreground shadow-sm'
      : 'pf-text-muted hover:pf-text hover:bg-surface-muted border border-transparent'
  }`

const defaultDueDate = () => {
  const d = new Date()
  d.setDate(d.getDate() + 7)
  return d.toISOString().split('T')[0]
}

type BillingPlan = {
  id: string
  name: string
  price_inr: number
  list_price_inr?: number
  cycle: string | null
  badge?: string
  limited?: boolean
}

/** Legacy wealth_* checkout IDs remain on the server; UI sells Pro plans only. */
const PRO_PLAN_IDS = ['pro_monthly', 'pro_quarterly', 'pro_semiannual', 'pro_annual'] as const
const FOUNDER_PLAN_IDS = ['founder_annual'] as const

const PLAN_BUTTON_STYLES: Record<string, string> = {
  wealth_monthly: 'border-border-subtle hover:border-border hover:bg-surface-muted',
  wealth_quarterly: 'border-border-subtle hover:border-border hover:bg-surface-muted',
  wealth_semiannual: 'border-border-subtle hover:border-border hover:bg-surface-muted',
  wealth_annual: 'border-primary/30 hover:border-primary/50 hover:bg-primary/[0.04]',
  pro_monthly: 'border-ai-border hover:border-ai-border hover:bg-ai-bg/20',
  pro_quarterly: 'border-ai-border hover:border-ai-border hover:bg-ai-bg/20',
  pro_semiannual: 'border-ai-border hover:border-ai-border hover:bg-ai-bg/20',
  pro_annual: 'border-ai-border hover:border-ai-border hover:bg-ai-bg/30',
  founder_annual: 'border-warning-border hover:border-warning-border hover:bg-warning-muted',
}

const formatPlanPrice = (price: number, cycle: string | null) => {
  if (cycle === 'monthly') return `₹${price.toLocaleString('en-IN')}/mo`
  if (cycle === 'quarterly') return `₹${price.toLocaleString('en-IN')}/qtr`
  if (cycle === 'semiannual') return `₹${price.toLocaleString('en-IN')}/6 mo`
  if (cycle === 'annual') return `₹${price.toLocaleString('en-IN')}/yr`
  if (cycle === 'lifetime') return `₹${price.toLocaleString('en-IN')} once`
  return `₹${price.toLocaleString('en-IN')}`
}

const catalogPlanPriceLabel = (plan: BillingPlan) => {
  const priceText = formatPlanPrice(plan.price_inr, plan.cycle)
  if (plan.list_price_inr && plan.list_price_inr > plan.price_inr) {
    return `${priceText} (was ₹${Math.round(plan.list_price_inr).toLocaleString('en-IN')})`
  }
  return priceText
}

const planCycleLabel = (cycle: string | null) => {
  if (cycle === 'monthly') return 'Monthly'
  if (cycle === 'quarterly') return 'Quarterly'
  if (cycle === 'semiannual') return 'Half-year'
  if (cycle === 'annual') return 'Yearly'
  if (cycle === 'lifetime') return 'Lifetime'
  return 'Plan'
}

const formatInrAmount = (amount: number) => `₹${Math.round(amount).toLocaleString('en-IN')}`

const formatShortDate = (iso: string | null | undefined) => {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

const currentPlanPresentation = (tier: string, founderMember?: boolean) => {
  if (founderMember) {
    return { label: 'Founding Member', chip: 'border-warning-border text-amber-600 dark:text-warning bg-warning-muted' }
  }
  if (tier === 'wealth' || tier === 'pro') {
    return { label: 'Pro', chip: 'border-brand/35 text-brand bg-brand-bg/40' }
  }
  return { label: 'Free', chip: 'border-border-subtle text-slate-500 dark:text-slate-400 bg-surface-muted' }
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  currentTheme,
  setTheme,
  appearanceMode = 'dark',
  setAppearanceMode,
  density,
  setDensity,
  onProfileSaved,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>(() =>
    window.location.hash === '#categories' ? 'categories' : 'profile',
  )
  const [privacyInsights, setPrivacyInsights] = useState(() => localStorage.getItem('pocketfi.privacy.insights.v1') !== '0')
  const [privacyAnalytics, setPrivacyAnalytics] = useState(() => localStorage.getItem('pocketfi.privacy.analytics.v1') !== '0')
  const [wealthSubTab, setWealthSubTab] = useState<WealthSubTab>('overview')

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [dob, setDob] = useState('')
  const [occupation, setOccupation] = useState('')
  const [organisation, setOrganisation] = useState('')
  const [monthlyTakeHome, setMonthlyTakeHome] = useState('350000')
  const [savedTakeHome, setSavedTakeHome] = useState('350000')
  const [retirementAge, setRetirementAge] = useState('60')
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileSuccessMsg, setProfileSuccessMsg] = useState('')
  const [profileCurrency, setProfileCurrency] = useState('INR')

  // High-friction account deletion & suspension states
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showSuspendConfirm, setShowSuspendConfirm] = useState(false)
  const [isDeletingAccount, setIsDeletingAccount] = useState(false)
  const [isSuspendingAccount, setIsSuspendingAccount] = useState(false)
  const [billingStatus, setBillingStatus] = useState<any>(null)
  const [billingPlans, setBillingPlans] = useState<BillingPlan[]>([])
  const [billingMsg, setBillingMsg] = useState('')
  const [billingError, setBillingError] = useState('')
  const [promoCode, setPromoCode] = useState('')
  const [upgradingPlanId, setUpgradingPlanId] = useState<string | null>(null)
  const [changingPlanId, setChangingPlanId] = useState<string | null>(null)
  const [cancellingSubscription, setCancellingSubscription] = useState(false)
  const [reactivatingSubscription, setReactivatingSubscription] = useState(false)
  const [redeemingPromo, setRedeemingPromo] = useState(false)
  const [exporting, setExporting] = useState(false)

  const [accounts, setAccounts] = useState<any[]>([])
  const [recurringList, setRecurringList] = useState<any[]>([])
  const [recTitle, setRecTitle] = useState('')
  const [recAmount, setRecAmount] = useState('')
  const [recType, setRecType] = useState('expense')
  const [recAccountId, setRecAccountId] = useState('')
  const [recDueDate, setRecDueDate] = useState(defaultDueDate)

  const [customCats, setCustomCats] = useState<any[]>([])
  const [catMainName, setCatMainName] = useState('')
  const [catSubName, setCatSubName] = useState('')
  const [catType, setCatType] = useState<'expense' | 'income'>('expense')
  const [editingCatId, setEditingCatId] = useState<string | null>(null)
  const [editCatType, setEditCatType] = useState<'expense' | 'income'>('expense')
  const [editCatMain, setEditCatMain] = useState('')
  const [editCatSub, setEditCatSub] = useState('')
  const [savingCatId, setSavingCatId] = useState<string | null>(null)

  const [rulesList, setRulesList] = useState<any[]>([])
  const [ruleCat, setRuleCat] = useState('')
  const [ruleType, setRuleType] = useState('exempt_expense')

  const expenseCategoryTree = useMemo(() => buildExpenseCategoryTree(customCats), [customCats])
  const incomeCategoryTree = useMemo(() => buildIncomeCategoryTree(customCats), [customCats])

  const mainCategoryNameHints = useMemo(() => {
    const tree = catType === 'expense' ? expenseCategoryTree : incomeCategoryTree
    return tree.map((m) => m.label)
  }, [catType, expenseCategoryTree, incomeCategoryTree])

  const ruleTargetOptions = useMemo(() => {
    const isExpense = ruleType === 'exempt_expense'
    const categoryGroups = isExpense
      ? expenseCategoryTree.map(({ label, subs }) => ({ label, items: subs }))
      : incomeCategoryTree.map(({ label, subs }) => ({ label, items: subs }))

    const accountItems = accounts.map((a) => ({
      value: toRuleAccountValue(a.id),
      label: a.name,
    }))

    return { categoryGroups, accountItems }
  }, [ruleType, expenseCategoryTree, incomeCategoryTree, accounts])

  const formatRuleCategoryLabel = (value: string) => {
    if (isRuleAccountValue(value)) {
      const id = value.replace('account:', '')
      const acc = accounts.find((a) => a.id === id)
      return acc ? `Account: ${acc.name}` : 'Account'
    }
    return value
  }

  const loadData = async () => {
    try {
      const [prof, rData, cData, rulesData, accData] = await Promise.all([
        fetchCurrentProfile().catch(() => null),
        fetchRecurringEntries().catch(() => []),
        fetchCustomCategories().catch(() => []),
        fetchBudgetRules().catch(() => []),
        fetchAccounts().catch(() => []),
      ])

      if (prof) {
        setName(prof.name || '')
        setEmail(prof.email || '')
        setDob((prof as any).dob || '')
        setOccupation((prof as any).occupation || '')
        setOrganisation((prof as any).organisation || '')
        setMonthlyTakeHome(((prof as any).monthly_take_home || 350000).toString())
        setSavedTakeHome(((prof as any).monthly_take_home || 350000).toString())
        setRetirementAge(String((prof as any).planned_retirement_age || 60))
        setProfileCurrency(prof.currency || 'INR')
      }

      setRecurringList(rData || [])
      setCustomCats(cData || [])
      setRulesList(rulesData || [])
      setAccounts(accData || [])
      fetchBillingStatus().then(setBillingStatus).catch(() => null)
      fetchBillingPlans()
        .then((data) => setBillingPlans(data?.plans || []))
        .catch(() => null)
    } catch (e) {
      console.error(e)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    setRuleCat('')
  }, [ruleType])

  const proPlans = useMemo(
    () =>
      PRO_PLAN_IDS.map((id) => billingPlans.find((plan) => plan.id === id)).filter(
        (plan): plan is BillingPlan => Boolean(plan),
      ),
    [billingPlans],
  )

  const founderPlans = useMemo(
    () =>
      FOUNDER_PLAN_IDS.map((id) => billingPlans.find((plan) => plan.id === id)).filter(
        (plan): plan is BillingPlan => Boolean(plan),
      ),
    [billingPlans],
  )

  const planPresentation = currentPlanPresentation(
    billingStatus?.plan_tier || 'free',
    billingStatus?.founder_member,
  )

  const billingManage = billingStatus?.manage
  const isWealthPlan = billingStatus?.plan_tier === 'wealth'
  const isProSubscriber =
    billingStatus?.plan_tier === 'pro' ||
    billingStatus?.plan_tier === 'wealth' ||
    Boolean(billingStatus?.founder_member)

  const wealthSubTabs = useMemo(() => {
    if (isWealthPlan) {
      return [
        { id: 'overview' as const, label: 'Overview' },
        { id: 'subscription' as const, label: 'Subscription' },
        { id: 'plans' as const, label: 'Change Plan' },
      ]
    }
    return [
      { id: 'overview' as const, label: 'Overview' },
      { id: 'plans' as const, label: 'Plans & Promo' },
    ]
  }, [isWealthPlan])

  useEffect(() => {
    if (activeTab !== 'wealth') return
    if (!wealthSubTabs.some((tab) => tab.id === wealthSubTab)) {
      setWealthSubTab('overview')
    }
  }, [activeTab, wealthSubTab, wealthSubTabs])

  const refreshBillingStatus = async () => {
    const status = await fetchBillingStatus()
    setBillingStatus(status)
    return status
  }

  const startPaidCheckout = async (planId: string, founderCode?: string) => {
    try {
      const checkout = await createBillingCheckout(planId, founderCode)
      if (checkout?.razorpay) {
        await launchRazorpayCheckout(checkout.razorpay, checkout.txnid)
        window.location.href = `${appUrl(APP_PATHS.billingSuccess)}?txnid=${encodeURIComponent(checkout.txnid)}`
        return
      }
      setBillingError('Checkout could not be started.')
    } catch (err: any) {
      if (err.response?.status === 503) {
        const result = await upgradeBillingPlan(planId, founderCode)
        await refreshBillingStatus()
        setBillingMsg(result?.message || 'Plan activated (manual beta).')
        return
      }
      setBillingError(formatApiError(err, 'Checkout failed.'))
    }
  }

  const handleUpgradePlan = async (planId: string) => {
    setBillingMsg('')
    setBillingError('')
    setUpgradingPlanId(planId)

    const needsFounderCode = planId.startsWith('founder_')
    let founderCode: string | undefined
    if (needsFounderCode) {
      const code = window.prompt('Enter your founding member code:')
      if (!code) {
        setUpgradingPlanId(null)
        return
      }
      founderCode = code
    }

    try {
      if (billingStatus?.payments_enabled) {
        await startPaidCheckout(planId, founderCode)
        return
      }
      const result = await upgradeBillingPlan(planId, founderCode)
      await refreshBillingStatus()
      setBillingMsg(result?.message || 'Plan activated.')
    } catch (err: any) {
      setBillingError(err.response?.data?.detail || 'Upgrade failed.')
    } finally {
      setUpgradingPlanId(null)
    }
  }

  const handleRedeemPromo = async () => {
    const code = promoCode.trim()
    if (!code) {
      setBillingError('Enter a promo code.')
      return
    }

    setBillingMsg('')
    setBillingError('')
    setRedeemingPromo(true)
    try {
      const result = await redeemBillingPromo(code)
      await refreshBillingStatus()
      setPromoCode('')
      setBillingMsg(result?.message || 'Promo applied — PocketFi Pro is now active.')
      await refreshBilling()
    } catch (err: any) {
      setBillingError(err.response?.data?.detail || 'Promo code could not be applied.')
    } finally {
      setRedeemingPromo(false)
    }
  }

  const handleChangePlan = async (planId: string, amountDue: number) => {
    const confirmed = window.confirm(
      `Upgrade this plan now?\n\nAmount due: ${formatInrAmount(amountDue)}\nUnused time on your current plan is credited automatically.`,
    )
    if (!confirmed) return

    setBillingMsg('')
    setBillingError('')
    setChangingPlanId(planId)
    try {
      if (billingStatus?.payments_enabled) {
        await startPaidCheckout(planId)
        return
      }
      const result = await changeBillingPlan(planId)
      await refreshBillingStatus()
      setBillingMsg(result?.message || 'Plan updated.')
    } catch (err: any) {
      setBillingError(err.response?.data?.detail || 'Plan change failed.')
    } finally {
      setChangingPlanId(null)
    }
  }

  const handleCancelSubscription = async () => {
    const atPeriodEnd = window.confirm(
      'Cancel at the end of your billing period? You keep PocketFi Pro until then.\n\nClick Cancel on this dialog to choose immediate cancellation instead.',
    )

    let immediate = false
    if (!atPeriodEnd) {
      immediate = window.confirm('Cancel immediately and lose PocketFi Pro access now?')
      if (!immediate) return
    }

    setBillingMsg('')
    setBillingError('')
    setCancellingSubscription(true)
    try {
      const result = await cancelBillingSubscription(immediate)
      await refreshBillingStatus()
      setBillingMsg(result?.message || 'Subscription cancelled.')
    } catch (err: any) {
      setBillingError(err.response?.data?.detail || 'Could not cancel subscription.')
    } finally {
      setCancellingSubscription(false)
    }
  }

  const handleReactivateSubscription = async () => {
    setBillingMsg('')
    setBillingError('')
    setReactivatingSubscription(true)
    try {
      const result = await reactivateBillingSubscription()
      await refreshBillingStatus()
      setBillingMsg(result?.message || 'Subscription reactivated.')
    } catch (err: any) {
      setBillingError(err.response?.data?.detail || 'Could not reactivate subscription.')
    } finally {
      setReactivatingSubscription(false)
    }
  }

  const handleExportData = async () => {
    setExporting(true)
    try {
      await exportAccountData()
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Export failed.')
    } finally {
      setExporting(false)
    }
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    setProfileSuccessMsg('')
    const nextTakeHome = parseFloat(monthlyTakeHome) || 0
    const previousTakeHome = parseFloat(savedTakeHome) || 0
    if (nextTakeHome !== previousTakeHome) {
      const ok = window.confirm('Saving a new take-home recalculates the budget category caps to that income.')
      if (!ok) {
        setSavingProfile(false)
        return
      }
    }
    try {
      await updateUserProfile({
        name,
        dob,
        occupation,
        organisation,
        monthly_take_home: nextTakeHome || 350000,
        planned_retirement_age: parseFloat(retirementAge) || 60,
      })
      const freshProfile = await fetchCurrentProfile()
      onProfileSaved?.(freshProfile)
      setProfileSuccessMsg('Profile saved. Budget uses take-home. Goals use date of birth and retirement age.')
      setSavedTakeHome(String(nextTakeHome || 350000))
      setTimeout(() => setProfileSuccessMsg(''), 3000)
    } catch (err) {
      console.error(err)
    } finally {
      setSavingProfile(false)
    }
  }

  const handleCreateRecurring = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createRecurringEntry({
        title: recTitle,
        amount: parseFloat(recAmount),
        type: recType,
        frequency: 'monthly',
        next_due_date: recDueDate,
        account_id: recAccountId || undefined,
        category: recType === 'expense' ? 'Bills & Subscriptions' : 'Salary',
      })
      setRecTitle('')
      setRecAmount('')
      setRecAccountId('')
      setRecDueDate(defaultDueDate())
      loadData()
    } catch (e) {
      console.error(e)
    }
  }

  const handleDeleteRecurring = async (id: string) => {
    try {
      await deleteRecurringEntry(id)
      loadData()
    } catch (e) {
      console.error(e)
    }
  }

  const renderCategoryTreeColumn = (
    title: string,
    tree: ReturnType<typeof buildExpenseCategoryTree>,
    accentClass: string,
  ) => (
    <div>
      <p className={`font-bold ${accentClass} uppercase tracking-wider mb-2`}>{title}</p>
      <div className="space-y-2 max-h-[28rem] overflow-y-auto pr-1">
        {tree.map((main) => (
          <div
            key={main.key}
            className={`p-2 rounded-lg border border-border-subtle ${main.isUserMain ? 'bg-brand-muted/40' : 'bg-surface-muted'}`}
          >
            <p className="font-bold pf-text text-sm">{main.label}</p>
            {main.subs.length > 0 ? (
              <div className="flex flex-wrap gap-1 mt-2">
                {main.subs.map((sub) => (
                  <span
                    key={sub}
                    className={`px-2 py-0.5 rounded-full text-[10px] border ${
                      main.userAddedSubs.has(sub)
                        ? 'bg-brand-muted border-brand-border text-brand font-semibold'
                        : 'bg-surface border-border-subtle pf-text-muted'
                    }`}
                  >
                    {sub}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[10px] pf-text-muted mt-1">No subcategories</p>
            )}
          </div>
        ))}
      </div>
    </div>
  )

  const startEditCategory = (cat: { id: string; type: string; main_category: string; subcategory?: string }) => {
    setEditingCatId(cat.id)
    setEditCatType(cat.type === 'income' ? 'income' : 'expense')
    setEditCatMain(cat.main_category || '')
    setEditCatSub(cat.subcategory || '')
  }

  const cancelEditCategory = () => {
    setEditingCatId(null)
    setEditCatMain('')
    setEditCatSub('')
  }

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    const mainLabel = catMainName.trim()
    if (!mainLabel) return
    const subLabel = catSubName.trim() || undefined
    try {
      await createCustomCategory({
        main_category: mainLabel,
        subcategory: subLabel,
        type: catType,
      })
      setCatMainName('')
      setCatSubName('')
      loadData()
    } catch (err) {
      console.error(err)
    }
  }

  const handleUpdateCategory = async (id: string) => {
    const mainLabel = editCatMain.trim()
    if (!mainLabel) return
    setSavingCatId(id)
    try {
      await updateCustomCategory(id, {
        main_category: mainLabel,
        subcategory: editCatSub.trim() || undefined,
        type: editCatType,
      })
      cancelEditCategory()
      loadData()
    } catch (err) {
      console.error(err)
    } finally {
      setSavingCatId(null)
    }
  }

  const handleDeleteCategory = async (id: string) => {
    if (!window.confirm('Remove this category from your account?')) return
    try {
      await deleteCustomCategory(id)
      if (editingCatId === id) cancelEditCategory()
      loadData()
    } catch (err) {
      console.error(err)
    }
  }

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createBudgetRule({
        category: ruleCat,
        type: ruleType,
        reason: 'User Exemption Rule',
      })
      setRuleCat('')
      loadData()
    } catch (e) {
      console.error(e)
    }
  }

  const settingsTabs: { id: SettingsTab; label: string; icon: LucideIcon }[] = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'privacy', label: 'Privacy & Consent', icon: ShieldCheck },
    { id: 'wealth', label: 'PocketFi Pro', icon: Crown },
    { id: 'appearance', label: 'Theme & Appearance', icon: Palette },
    { id: 'recurring', label: 'Recurring Entries', icon: Repeat },
    { id: 'categories', label: 'Categories', icon: Tag },
    { id: 'rules', label: 'Exempt Rules', icon: ShieldAlert },
  ]

  const MOBILE_SETTINGS_TAB_LABELS: Record<SettingsTab, string> = {
    profile: 'Profile',
    privacy: 'Privacy',
    wealth: 'Pro',
    appearance: 'Theme',
    recurring: 'Recurring',
    categories: 'Categories',
    rules: 'Rules',
  }

  return (
    <SubnavShellLayout
      tabs={settingsTabs.map(({ id, label, icon }) => ({ id, label, icon, mobileLabel: MOBILE_SETTINGS_TAB_LABELS[id] }))}
      activeTab={activeTab}
      onTabChange={(id) => setActiveTab(id as SettingsTab)}
      className="mobile-settings"
    >
        {activeTab === 'profile' && (
          <GlassCard elevated>
            <SettingsTabHeader
              icon={User}
              title="Monthly income"
              mobileTitle="Income"
              subtitle="This amount updates your budget caps."
            />

            {profileSuccessMsg && (
              <div className="mb-4 p-3 rounded-xl bg-success-muted border border-success-border text-success text-xs flex items-center gap-2 font-mono">
                <CheckCircle2 className="w-4 h-4" />
                <span>{profileSuccessMsg}</span>
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
                <div className="min-w-0">
                  <label className={LABEL_CLASS}>Full Name</label>
                  <div className="relative min-w-0">
                    <User className="w-4 h-4 pf-text-muted absolute left-3 top-3" />
                    <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aswath" className={`${FIELD_CLASS} pl-9 min-w-0`} />
                  </div>
                </div>
                <div className="min-w-0">
                  <label className={LABEL_CLASS}>Email Address (Readonly)</label>
                  <input type="text" disabled value={email} className="w-full min-w-0 max-w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text-muted font-mono text-sm box-border" />
                </div>
                <div className="min-w-0 max-w-full overflow-hidden">
                  <label className={LABEL_CLASS}>Date of birth · used by Goals</label>
                  <div className="relative min-w-0 max-w-full">
                    <Calendar className="w-4 h-4 pf-text-muted absolute left-3 top-3 pointer-events-none z-[1]" />
                    <input
                      type="date"
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      className={`${FIELD_CLASS} pl-9 min-w-0 max-w-full box-border appearance-none`}
                    />
                  </div>
                </div>
                <div className="min-w-0">
                  <label className={LABEL_CLASS}>Occupation / Profession</label>
                  <div className="relative min-w-0">
                    <Briefcase className="w-4 h-4 pf-text-muted absolute left-3 top-3" />
                    <input type="text" value={occupation} onChange={(e) => setOccupation(e.target.value)} placeholder="e.g. Senior Software Architect" className={`${FIELD_CLASS} pl-9 min-w-0`} />
                  </div>
                </div>
                <div className="min-w-0">
                  <label className={LABEL_CLASS}>Organisation / Company</label>
                  <div className="relative min-w-0">
                    <Building className="w-4 h-4 pf-text-muted absolute left-3 top-3" />
                    <input type="text" value={organisation} onChange={(e) => setOrganisation(e.target.value)} placeholder="e.g. Quantum Finance Ltd" className={`${FIELD_CLASS} pl-9 min-w-0`} />
                  </div>
                </div>
                <div className="min-w-0 md:col-span-2">
                 <label className={`${LABEL_CLASS} font-semibold text-brand`}>Monthly take-home · used by Budget</label>
                  <div className="relative">
                    <IndianRupee className="w-4 h-4 text-brand absolute left-3 top-3" />
                    <input
                      type="number"
                      required
                      value={monthlyTakeHome}
                      onChange={(e) => setMonthlyTakeHome(e.target.value)}
                      placeholder="350000"
                      className={`${FIELD_CLASS} pl-9 font-mono font-semibold`}
                    />
                  </div>
                  <p className="mt-1 text-[11px] pf-text-secondary">Changing this recalculates the budget caps to the new income.</p>
                </div>
                <div className="min-w-0">
                  <label className={LABEL_CLASS}>Retirement age · used by Goals</label>
                  <input
                    type="number"
                    min={40}
                    max={80}
                    value={retirementAge}
                    onChange={(e) => setRetirementAge(e.target.value)}
                    className={FIELD_CLASS}
                  />
                </div>
              </div>
              <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                <QuotaGate feature="exports">
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={handleExportData}
                    title="Download profile, accounts, transactions, goals, and budgets as JSON"
                    className="px-4 py-2 rounded-xl border border-border-subtle bg-surface-muted text-xs font-semibold pf-text-secondary hover:pf-text transition-all flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                    <span>{exporting ? 'Exporting…' : 'Export JSON'}</span>
                  </button>
                </QuotaGate>
                <button type="submit" disabled={savingProfile} className="px-5 py-2 rounded-xl pf-btn-primary text-sm font-bold flex items-center gap-2 disabled:opacity-60">
                  {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>{savingProfile ? 'Saving…' : 'Save Profile'}</span>
                </button>
              </div>
            </form>

            <div className="mt-8 pt-6 border-t border-expense/30 space-y-4">
              <h4 className="text-xs font-bold font-mono text-expense uppercase tracking-wider flex items-center gap-2">
                <ShieldAlert className="w-4 h-4" />
                <span>Account Security & Danger Zone</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-sans">
                <div className="p-4 rounded-xl bg-warning-bg/40 border border-warning/30 space-y-2">
                  <p className="font-bold text-warning">Suspend Account</p>
                  <p className="text-[11px] text-text-muted">Temporarily suspends your active account sessions and locks financial sync.</p>
                  <button
                    type="button"
                    onClick={() => setShowSuspendConfirm(true)}
                    className="pf-touch-target px-4 py-2 rounded-xl bg-warning text-warning-fg font-bold hover:opacity-90 transition-all shadow text-xs"
                  >
                    Suspend Account
                  </button>
                </div>
                <div className="p-4 rounded-xl bg-expense-bg/40 border border-expense/30 space-y-2">
                  <p className="font-bold text-expense">Delete Account & Reset Data</p>
                  <p className="text-[11px] text-text-muted">Permanently erases your user profile, linked bank connections, encrypted ledgers, and AI chat history under DPDP provisions.</p>
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(true)}
                    className="pf-touch-target px-4 py-2 rounded-xl bg-expense text-white font-bold hover:opacity-90 transition-all shadow text-xs"
                  >
                    Delete Account Permanently
                  </button>
                </div>
              </div>
            </div>

            {/* High-Friction Account Suspension Dialog */}
            <ConfirmDialog
              isOpen={showSuspendConfirm}
              onClose={() => setShowSuspendConfirm(false)}
              variant="warning"
              title="Suspend PocketFi Account"
              message="Are you sure you want to suspend your account? You will be signed out immediately. You can reactivate your account at any time by logging in with your registered email."
              confirmLabel="Suspend Account"
              isLoading={isSuspendingAccount}
              onConfirm={async () => {
                setIsSuspendingAccount(true)
                try {
                  await suspendUserAccount()
                  window.location.reload()
                } catch (e) {
                  console.error(e)
                  setIsSuspendingAccount(false)
                  setShowSuspendConfirm(false)
                }
              }}
            />

            {/* High-Friction DPDP Account Erasure Dialog */}
            <ConfirmDialog
              isOpen={showDeleteConfirm}
              onClose={() => setShowDeleteConfirm(false)}
              variant="danger"
              title="Permanently Delete Account"
              message="This action is irreversible and immediate under DPDP compliance. All your encrypted financial records, account balances, transaction history, and custom budget envelopes will be permanently wiped from our database."
              requiredKeyword="DELETE"
              keywordPlaceholder="Type DELETE to confirm erasure"
              confirmLabel="Permanently Delete"
              isLoading={isDeletingAccount}
              onConfirm={async () => {
                setIsDeletingAccount(true)
                try {
                  await deleteUserAccount()
                  window.location.reload()
                } catch (e) {
                  console.error(e)
                  setIsDeletingAccount(false)
                  setShowDeleteConfirm(false)
                }
              }}
            />
          </GlassCard>
        )}

        {activeTab === 'privacy' && (
          <GlassCard elevated className="space-y-4">
            <SettingsTabHeader
              icon={ShieldCheck}
              title="Privacy & Consent (DPDP)"
              mobileTitle="Privacy"
              subtitle="Control how PocketFi uses your data. Each toggle explains why we ask."
            />
            <PrivacyConsentPanel />
          </GlassCard>
        )}

        {activeTab === 'wealth' && (
          <GlassCard elevated>
            <SettingsTabHeader
              icon={Crown}
              title="PocketFi Pro"
              mobileTitle="Pro"
              subtitle="Pro plan status, usage limits, and subscription management"
              action={
                <span className={`inline-flex flex-shrink-0 items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${planPresentation.chip}`}>
                  {planPresentation.label}
                </span>
              }
            />

            <div className="mb-2 lg:hidden">
              <MobileChipBar
                compact
                items={wealthSubTabs.map((tab) => ({
                  id: tab.id,
                  label: tab.label,
                  active: wealthSubTab === tab.id,
                  onClick: () => setWealthSubTab(tab.id),
                }))}
              />
            </div>

            <div className="hidden lg:flex flex-wrap gap-2 mb-5">
              {wealthSubTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setWealthSubTab(tab.id)}
                  className={wealthSubTabClass(wealthSubTab === tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {wealthSubTab === 'overview' && (
              <div className="space-y-4 text-xs">
                <div className="rounded-xl border border-border-subtle bg-surface-muted p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] pf-text-muted">
                    <span>
                      Plan: <span className="font-semibold pf-text capitalize">{billingStatus?.plan_tier || 'free'}</span>
                      {billingStatus?.subscription?.billing_cycle && (
                        <span className="ml-1 capitalize">· {billingStatus.subscription.billing_cycle.replace('_', ' ')}</span>
                      )}
                    </span>
                    <span>
                      Arthur {billingStatus?.entitlements?.usage?.arthur_messages_per_month ?? 0}/
                      {billingStatus?.entitlements?.limits?.arthur_messages_per_month ?? 5} this month
                    </span>
                  </div>

                  {isWealthPlan && billingManage?.subscription && (
                    <p className="text-[11px] pf-text-muted">
                      {billingManage.subscription.cancelled_at_period_end ? (
                        <>
                          Subscription ends on{' '}
                          <span className="font-semibold text-amber-600 dark:text-warning">
                            {formatShortDate(billingManage.subscription.current_period_end)}
                          </span>
                        </>
                      ) : (
                        <>
                          Next renewal on{' '}
                          <span className="font-semibold pf-text">
                            {formatShortDate(billingManage.subscription.current_period_end)}
                          </span>
                          {billingManage.subscription.remaining_days != null && (
                            <span> · {billingManage.subscription.remaining_days} days left</span>
                          )}
                        </>
                      )}
                    </p>
                  )}

                  {!isWealthPlan && billingStatus?.entitlements?.meters && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-border-subtle p-3">
                      <UsageMeter
                        label="Accounts"
                        used={billingStatus.entitlements.resources?.accounts?.used ?? 0}
                        limit={billingStatus.entitlements.resources?.accounts?.limit}
                      />
                      <UsageMeter
                        label="Goals"
                        used={billingStatus.entitlements.resources?.goals?.used ?? 0}
                        limit={billingStatus.entitlements.resources?.goals?.limit}
                      />
                      <UsageMeter
                        label="Arthur"
                        used={billingStatus.entitlements.meters?.arthur_ai?.used ?? 0}
                        limit={billingStatus.entitlements.meters?.arthur_ai?.limit}
                      />
                      <UsageMeter
                        label="CSV imports"
                        used={billingStatus.entitlements.meters?.csv_import?.used ?? 0}
                        limit={billingStatus.entitlements.meters?.csv_import?.limit}
                      />
                    </div>
                  )}

                  {!isWealthPlan && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setWealthSubTab('plans')}
                        className="rounded-lg border border-primary/30 bg-primary/[0.06] px-3 py-2 text-[11px] font-bold text-primary hover:bg-primary/[0.1]"
                      >
                        View Plans & Promo
                      </button>
                      <button
                        type="button"
                        onClick={() => openUpgradeModal()}
                        className="rounded-lg border border-border-subtle bg-surface-muted px-3 py-2 text-[11px] font-bold pf-text hover:bg-surface-muted"
                      >
                        Quick Upgrade
                      </button>
                    </div>
                  )}

                  {isWealthPlan && billingManage?.can_manage && (
                    <button
                      type="button"
                      onClick={() => setWealthSubTab('subscription')}
                      className="rounded-lg border border-border-subtle bg-surface-muted px-3 py-2 text-[11px] font-bold pf-text hover:bg-surface-muted"
                    >
                      Manage Subscription
                    </button>
                  )}
                </div>
              </div>
            )}

            {wealthSubTab === 'plans' && (
              <div className="space-y-4 text-xs">
                <div className="rounded-xl border border-border-subtle bg-surface-muted p-4 space-y-4">
                  {!isProSubscriber && (
                    <ProUpgradePanel
                      planTier={billingStatus?.plan_tier}
                      entitlements={billingStatus?.entitlements}
                      plans={proPlans}
                      upgradingPlanId={upgradingPlanId}
                      promoCode={promoCode}
                      onPromoCodeChange={setPromoCode}
                      onRedeemPromo={handleRedeemPromo}
                      redeemingPromo={redeemingPromo}
                      onSelectPlan={handleUpgradePlan}
                      onStartTrial={() => openUpgradeModal('pro_annual')}
                    />
                  )}

                  {isWealthPlan && (
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide pf-text-muted mb-3">
                        Switch billing cycle
                      </p>
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                        {(billingManage?.upgrade_options || []).map((plan: any) => {
                          const planId = plan.plan_id
                          const isChanging = changingPlanId === planId
                          return (
                            <button
                              key={planId}
                              type="button"
                              disabled={Boolean(changingPlanId)}
                              onClick={() => handleChangePlan(planId, plan.amount_due_inr)}
                              className={`rounded-lg border px-2.5 py-2 text-left transition-colors disabled:opacity-60 ${
                                PLAN_BUTTON_STYLES[planId] || 'border-border-subtle hover:bg-surface-muted'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-bold pf-text">{planCycleLabel(plan.cycle)}</span>
                              </div>
                              <p className="mt-0.5 text-[11px] font-bold pf-text">
                                Pay {formatInrAmount(plan.amount_due_inr)}
                              </p>
                              {plan.credit_inr > 0 && (
                                <p className="text-[9px] pf-text-muted">−{formatInrAmount(plan.credit_inr)} credit</p>
                              )}
                              {isChanging && (
                                <p className="mt-0.5 flex items-center gap-1 text-[9px] pf-text-muted">
                                  <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                  Updating…
                                </p>
                              )}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {billingMsg && <p className="text-[11px] text-emerald-600 dark:text-success">{billingMsg}</p>}
                  {billingError && <p className="text-[11px] text-rose-600 dark:text-danger">{billingError}</p>}
                  {billingStatus?.payments_enabled && (
                    <>
                      <p className="text-[10px] pf-text-muted">Secure checkout powered by Razorpay. Prices are verified on the server.</p>
                    </>
                  )}
                </div>
              </div>
            )}

            {wealthSubTab === 'subscription' && isWealthPlan && (
              <div className="space-y-4 text-xs">
                {billingManage?.can_manage ? (
                  <div className="rounded-xl border border-border-subtle bg-surface-muted p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] pf-text-muted">
                        {billingManage.subscription?.cancelled_at_period_end ? (
                          <>
                            Cancels on{' '}
                            <span className="font-semibold text-amber-600 dark:text-warning">
                              {formatShortDate(billingManage.subscription?.current_period_end)}
                            </span>
                          </>
                        ) : (
                          <>
                            Renews{' '}
                            <span className="font-semibold pf-text">
                              {formatShortDate(billingManage.subscription?.current_period_end)}
                            </span>
                            {billingManage.subscription?.remaining_days != null && (
                              <span> · {billingManage.subscription.remaining_days} days left</span>
                            )}
                          </>
                        )}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {billingManage.can_reactivate && (
                          <button
                            type="button"
                            disabled={reactivatingSubscription}
                            onClick={handleReactivateSubscription}
                            className="h-8 rounded-md border border-primary/30 px-3 text-[11px] font-bold text-primary hover:bg-primary/[0.06] disabled:opacity-60"
                          >
                            {reactivatingSubscription ? 'Saving…' : 'Keep plan'}
                          </button>
                        )}
                        {billingManage.can_cancel && (
                          <button
                            type="button"
                            disabled={cancellingSubscription}
                            onClick={handleCancelSubscription}
                            className="h-8 rounded-md border border-danger-border px-3 text-[11px] font-bold text-rose-600 dark:text-danger hover:bg-danger-muted disabled:opacity-60"
                          >
                            {cancellingSubscription ? 'Cancelling…' : 'Cancel plan'}
                          </button>
                        )}
                      </div>
                    </div>

                    {billingManage.credit_inr > 0 && (
                      <p className="text-[11px] pf-text-muted">
                        Unused time credit: <span className="font-semibold pf-text">{formatInrAmount(billingManage.credit_inr)}</span>
                      </p>
                    )}

                    <p className="text-[11px] pf-text-muted">
                      To switch billing cycles, open the <button type="button" onClick={() => setWealthSubTab('plans')} className="font-bold text-primary hover:underline">Change Plan</button> tab.
                    </p>

                    {billingMsg && <p className="text-[11px] text-emerald-600 dark:text-success">{billingMsg}</p>}
                    {billingError && <p className="text-[11px] text-rose-600 dark:text-danger">{billingError}</p>}
                  </div>
                ) : (
                  <p className="text-[11px] pf-text-muted">Subscription management is not available for this account.</p>
                )}
              </div>
            )}
          </GlassCard>
        )}

        {activeTab === 'appearance' && (
          <div className="space-y-4 lg:space-y-5">
          <GlassCard elevated className="space-y-6 lg:space-y-8">
            <SettingsTabHeader icon={Palette} title="Theme & Interface Density" mobileTitle="Theme" />

            <div>
              <p className={LABEL_CLASS}>Appearance</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-xl">
                {[
                  { id: 'light' as AppearanceMode, label: 'Light', icon: Sun, cls: 'bg-slate-100 text-slate-900 border-slate-300' },
                  { id: 'dark' as AppearanceMode, label: 'Dark', icon: Moon, cls: 'bg-black text-white border-border' },
                  { id: 'system' as AppearanceMode, label: 'System', icon: Monitor, cls: 'bg-surface-muted pf-text border-border-subtle' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setAppearanceMode?.(t.id)
                      setTheme(resolveTheme(t.id))
                    }}
                    className={`p-4 rounded-2xl border flex flex-col items-center gap-2 transition-all text-sm ${t.cls} ${
                      appearanceMode === t.id ? 'ring-2 ring-brand scale-[1.02]' : 'opacity-80 hover:opacity-100'
                    }`}
                  >
                    <t.icon className="w-5 h-5" />
                    <span className="font-bold">{t.label}</span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] pf-text-muted">Resolved theme: {currentTheme === 'light' ? 'Light' : 'Dark'}</p>
            </div>

            <div>
              <p className={LABEL_CLASS}>Layout Density</p>
              <div className="grid grid-cols-2 gap-3 max-w-md">
                {[
                  { id: 'cozy' as DensityMode, label: 'Cozy Fit', icon: Maximize2, desc: 'More spacing and breathing room' },
                  { id: 'compact' as DensityMode, label: 'Compact Fit', icon: LayoutGrid, desc: 'Tighter layout for more data on screen' },
                ].map((d) => (
                  <button
                    key={d.id}
                    onClick={() => setDensity(d.id)}
                    className={`p-4 rounded-2xl border border-border-subtle flex flex-col items-start gap-1 transition-all text-sm text-left ${
                      density === d.id ? 'bg-brand text-brand-foreground/15 ring-2 ring-brand' : 'bg-surface-muted hover:bg-surface-muted'
                    }`}
                  >
                    <d.icon className="w-5 h-5 text-brand" />
                    <span className="font-bold pf-text">{d.label}</span>
                    <span className="text-[11px] pf-text-muted">{d.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          </GlassCard>

          <CurrencyFxSettingsCard
            profileCurrency={profileCurrency}
            onProfileSaved={() => {
              void fetchCurrentProfile().then((prof) => {
                if (!prof) return
                setProfileCurrency(prof.currency || 'INR')
                onProfileSaved?.(prof)
              })
            }}
          />
          <TextSizeSettingsCard />
          <NotificationSettingsCard />
          </div>
        )}

        {activeTab === 'recurring' && (
          <GlassCard elevated>
            <SettingsTabHeader
              icon={Repeat}
              title="Recurring Bills & Automated Inflows"
              mobileTitle="Recurring"
              subtitle="Due-date reminders appear in notifications 5 days before each due date."
            />

            <form onSubmit={handleCreateRecurring} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
              <div>
                <label className={LABEL_CLASS}>Title</label>
                <input type="text" required placeholder="e.g. House Rent" value={recTitle} onChange={(e) => setRecTitle(e.target.value)} className={FIELD_CLASS} />
              </div>
              <div>
                <label className={LABEL_CLASS}>Amount (₹)</label>
                <input type="number" required placeholder="45000" value={recAmount} onChange={(e) => setRecAmount(e.target.value)} className={`${FIELD_CLASS} font-mono`} />
              </div>
              <div>
                <label className={LABEL_CLASS}>Type</label>
                <select value={recType} onChange={(e) => setRecType(e.target.value)} className={SELECT_CLASS}>
                  <option value="expense">Expense (Debit)</option>
                  <option value="income">Income (Credit)</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLASS}>{recType === 'expense' ? 'Debit Account' : 'Credit Account'}</label>
                <select value={recAccountId} onChange={(e) => setRecAccountId(e.target.value)} className={SELECT_CLASS} required>
                  <option value="">Select account...</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_CLASS}>Next Due Date</label>
                <input type="date" required value={recDueDate} onChange={(e) => setRecDueDate(e.target.value)} className={FIELD_CLASS} />
              </div>
              <div className="flex items-end">
                <button type="submit" className="w-full p-2.5 rounded-xl bg-brand text-brand-foreground hover:brightness-110 text-black text-sm font-bold flex items-center justify-center gap-1">
                  <Plus className="w-4 h-4" /> Add Entry
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {recurringList.length === 0 ? (
                <p className="text-xs pf-text-muted text-center py-4 font-mono">No recurring entries yet.</p>
              ) : (
                recurringList.map((rec) => (
                  <div key={rec.id} className="p-3 rounded-xl bg-surface-muted border border-border-subtle flex items-center justify-between text-sm">
                    <div>
                      <span className="font-bold pf-text">{rec.title}</span>
                      <span className="text-xs pf-text-muted ml-2">Due: {rec.next_due_date}</span>
                      {rec.account_name && <span className="text-xs text-brand ml-2">· {rec.account_name}</span>}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`font-bold font-mono ${rec.type === 'income' ? 'text-success' : 'text-danger'}`}>
                        ₹{parseFloat(rec.amount).toLocaleString('en-IN')}
                      </span>
                      <button onClick={() => handleDeleteRecurring(rec.id)} className="text-danger hover:text-danger">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </GlassCard>
        )}

        {activeTab === 'categories' && (
          <GlassCard elevated>
            <SettingsTabHeader
              icon={Tag}
              title="Categories"
              subtitle="PocketFi system categories for income and expenses. Add main or subcategories — saved to your account and used in ledger, budget, and imports."
            />

            <form onSubmit={handleCreateCategory} className="mb-6 p-4 rounded-xl border border-border-subtle bg-surface-muted space-y-3">
              <p className="text-xs font-bold pf-text">Add category</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className={LABEL_CLASS}>Type</label>
                  <select value={catType} onChange={(e) => setCatType(e.target.value as 'expense' | 'income')} className={SELECT_CLASS}>
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Main category *</label>
                  <input
                    type="text"
                    required
                    list="category-main-hints"
                    value={catMainName}
                    onChange={(e) => setCatMainName(e.target.value)}
                    placeholder="e.g. Food or Pet Care"
                    className={FIELD_CLASS}
                  />
                  <datalist id="category-main-hints">
                    {mainCategoryNameHints.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                  <p className="text-[10px] pf-text-muted mt-1">Match an existing main name to add a subcategory under it.</p>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Subcategory (optional)</label>
                  <input
                    type="text"
                    value={catSubName}
                    onChange={(e) => setCatSubName(e.target.value)}
                    placeholder="e.g. Vet Bills"
                    className={FIELD_CLASS}
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={!catMainName.trim()}
                    className="w-full px-5 py-2.5 rounded-xl bg-brand text-brand-foreground hover:brightness-110 text-black text-sm font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" /> Add
                  </button>
                </div>
              </div>
            </form>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs mb-6">
              {renderCategoryTreeColumn('Expense categories', expenseCategoryTree, 'text-danger')}
              {renderCategoryTreeColumn('Income categories', incomeCategoryTree, 'text-success')}
            </div>

            {customCats.length > 0 && (
              <div className="border-t border-border-subtle pt-4 space-y-2">
                <p className="text-xs font-bold pf-text uppercase tracking-wider">Your additions</p>
                <p className="text-[10px] pf-text-muted mb-2">Edit or remove categories you added. Highlighted tags above show your subcategories.</p>
                {customCats.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-surface-muted border border-border-subtle text-sm">
                    {editingCatId === c.id ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className={LABEL_CLASS}>Type</label>
                            <select
                              value={editCatType}
                              onChange={(e) => setEditCatType(e.target.value as 'expense' | 'income')}
                              className={SELECT_CLASS}
                            >
                              <option value="expense">Expense</option>
                              <option value="income">Income</option>
                            </select>
                          </div>
                          <div>
                            <label className={LABEL_CLASS}>Main category *</label>
                            <input
                              type="text"
                              required
                              value={editCatMain}
                              onChange={(e) => setEditCatMain(e.target.value)}
                              className={FIELD_CLASS}
                            />
                          </div>
                          <div>
                            <label className={LABEL_CLASS}>Subcategory</label>
                            <input
                              type="text"
                              value={editCatSub}
                              onChange={(e) => setEditCatSub(e.target.value)}
                              placeholder="Optional"
                              className={FIELD_CLASS}
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={cancelEditCategory}
                            className="px-3 py-1.5 rounded-lg border border-border-subtle pf-text-muted hover:pf-text text-xs flex items-center gap-1"
                          >
                            <X className="w-3.5 h-3.5" /> Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateCategory(c.id)}
                            disabled={savingCatId === c.id || !editCatMain.trim()}
                            className="px-3 py-1.5 rounded-lg bg-brand text-brand-foreground text-black text-xs font-bold flex items-center gap-1 disabled:opacity-50"
                          >
                            {savingCatId === c.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                            Save
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <span className="font-bold pf-text">
                            {c.main_category}{c.subcategory ? ` › ${c.subcategory}` : ''}
                          </span>
                          <span className="ml-2 px-2 py-0.5 rounded bg-white/10 pf-text-muted text-xs">{c.type}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditCategory(c)}
                            className="p-1.5 rounded-lg bg-surface-muted hover:bg-brand-muted border border-brand-border text-brand"
                            title="Edit"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(c.id)}
                            className="p-1.5 rounded-lg bg-surface-muted hover:bg-danger-muted border border-danger-border text-danger"
                            title="Remove"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        )}

        {activeTab === 'rules' && (
          <GlassCard elevated>
            <SettingsTabHeader
              icon={ShieldAlert}
              title="Budget Exemption Rules"
              mobileTitle="Rules"
              subtitle={`Exempt specific ${ruleType === 'exempt_expense' ? 'expense categories or debit accounts' : 'income categories or credit accounts'} from budget calculations.`}
            />

            <form onSubmit={handleCreateRule} className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
              <div>
                <label className={LABEL_CLASS}>Rule Type</label>
                <select value={ruleType} onChange={(e) => setRuleType(e.target.value)} className={SELECT_CLASS}>
                  <option value="exempt_expense">Exempt Expense from Budget Cap</option>
                  <option value="exempt_income">Exempt Income from Inflow Rule</option>
                </select>
              </div>
              <div className="sm:col-span-1">
                <label className={LABEL_CLASS}>
                  {ruleType === 'exempt_expense' ? 'Category or Account' : 'Category or Account'}
                </label>
                <select value={ruleCat} onChange={(e) => setRuleCat(e.target.value)} className={SELECT_CLASS} required>
                  <option value="">Select target...</option>
                  {ruleTargetOptions.categoryGroups.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.items.map((item) => (
                        <option key={`${group.label}-${item}`} value={item}>{item}</option>
                      ))}
                    </optgroup>
                  ))}
                  {ruleTargetOptions.accountItems.length > 0 && (
                    <optgroup label="Accounts">
                      {ruleTargetOptions.accountItems.map((a) => (
                        <option key={a.value} value={a.value}>{a.label}</option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
              <div className="flex items-end">
                <button type="submit" className="w-full p-2.5 rounded-xl bg-brand text-brand-foreground hover:brightness-110 text-black text-sm font-bold flex items-center justify-center gap-1">
                  <Plus className="w-4 h-4" /> Add Exemption
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {rulesList.length === 0 ? (
                <p className="text-xs pf-text-muted text-center py-4 font-mono">No exemption rules yet.</p>
              ) : (
                rulesList.map((rule) => (
                  <div key={rule.id} className="p-3 rounded-xl bg-surface-muted border border-border-subtle flex items-center justify-between text-sm">
                    <span className="font-bold pf-text">{formatRuleCategoryLabel(rule.category)}</span>
                    <span className="text-xs pf-text-muted">{rule.type === 'exempt_expense' ? 'Expense Exempt' : 'Income Exempt'}</span>
                  </div>
                ))
              )}
            </div>
          </GlassCard>
        )}

    </SubnavShellLayout>
  )
}
