import React, { useState, useEffect, useMemo } from 'react'
import { GlassCard } from '../components/GlassCard'
import { Moon, Sun, Palette, Repeat, Tag, ShieldAlert, Plus, Trash2, CheckCircle2, User, Building, Briefcase, Calendar, DollarSign, Loader2, ChevronRight, LifeBuoy, Send, MessageSquare, LayoutGrid, Maximize2, Edit2, X, Download, Crown } from 'lucide-react'
import { ThemePreset, DensityMode, UserProfile } from '../types'
import { GroupedSelectOptions } from '../components/TaxonomySelectOptions'
import {
  EXPENSE_TAXONOMY,
  INCOME_TAXONOMY,
  getExpenseCategoryKeys,
  getExpenseCategoryLabel,
  getExpenseSubcategoryGroups,
  getIncomeSubcategoryGroups,
  toRuleAccountValue,
  isRuleAccountValue,
} from '../utils/taxonomy'
import {
  fetchCurrentProfile, updateUserProfile,
  fetchRecurringEntries, createRecurringEntry, deleteRecurringEntry,
  fetchCustomCategories, createCustomCategory, updateCustomCategory, deleteCustomCategory,
  fetchTaxonomyOverrides, createTaxonomyOverride, updateTaxonomyOverride, deleteTaxonomyOverride,
  fetchBudgetRules, createBudgetRule,
  createSupportTicket, fetchUserTickets,
  suspendUserAccount, deleteUserAccount,
  fetchAccounts,
  exportAccountData, fetchBillingStatus, fetchBillingPlans, upgradeBillingPlan, redeemBillingPromo,
  changeBillingPlan, cancelBillingSubscription, reactivateBillingSubscription, createBillingCheckout,
} from '../services/api'
import { launchRazorpayCheckout } from '../utils/razorpayCheckout'
import { UsageMeter } from '../components/billing/UsageMeter'
import { QuotaGate } from '../components/billing/PremiumGate'
import { openUpgradeModal } from '../components/billing/BillingShell'
import {
  buildMergedExpenseTaxonomy,
  buildMergedIncomeTaxonomy,
  findExpenseMainKeyByLabel,
  findIncomeMainKeyByLabel,
  slugifyMainKey,
  type TaxonomyOverrideRecord,
} from '../utils/taxonomyOverrides'
import { PF_FIELD, PF_SELECT, PF_LABEL } from '../utils/formClasses'
import { MobileChipBar } from '../components/mobile/mobileLayout'

interface SettingsPageProps {
  currentTheme: ThemePreset
  setTheme: (theme: ThemePreset) => void
  density: DensityMode
  setDensity: (density: DensityMode) => void
  onProfileSaved?: (updated: UserProfile) => void
}

type SettingsTab = 'profile' | 'wealth' | 'appearance' | 'recurring' | 'categories' | 'rules' | 'feedback'
type WealthSubTab = 'overview' | 'plans' | 'subscription'

const CUSTOM_MAIN_KEY = '__custom_main__'

const FIELD_CLASS = PF_FIELD
const SELECT_CLASS = PF_SELECT
const LABEL_CLASS = PF_LABEL

const navButtonClass = (active: boolean) =>
  `w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all text-left ${
    active
      ? 'bg-cyanAccent text-black shadow-md shadow-cyanAccent/20'
      : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
  }`

const wealthSubTabClass = (active: boolean) =>
  `px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
    active
      ? 'bg-primary text-primary-foreground shadow-sm'
      : 'text-[#86868b] hover:text-white hover:bg-white/[0.05] border border-transparent'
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
  cycle: string | null
  badge?: string
  limited?: boolean
}

const UPGRADE_PLAN_IDS = ['wealth_monthly', 'wealth_quarterly', 'wealth_annual', 'founder_annual'] as const

const PLAN_BUTTON_STYLES: Record<string, string> = {
  wealth_monthly: 'border-white/10 hover:border-white/20 hover:bg-white/[0.03]',
  wealth_quarterly: 'border-white/10 hover:border-white/20 hover:bg-white/[0.03]',
  wealth_annual: 'border-primary/30 hover:border-primary/50 hover:bg-primary/[0.04]',
  founder_annual: 'border-amber-500/25 hover:border-amber-500/40 hover:bg-amber-500/[0.04]',
}

const formatPlanPrice = (price: number, cycle: string | null) => {
  if (cycle === 'monthly') return `₹${price.toLocaleString('en-IN')}/mo`
  if (cycle === 'quarterly') return `₹${price.toLocaleString('en-IN')}/qtr`
  if (cycle === 'annual') return `₹${price.toLocaleString('en-IN')}/yr`
  if (cycle === 'lifetime') return `₹${price.toLocaleString('en-IN')} once`
  return `₹${price.toLocaleString('en-IN')}`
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
    return { label: 'Founding Member', chip: 'border-amber-500/35 text-amber-600 dark:text-amber-300 bg-amber-500/[0.06]' }
  }
  if (tier === 'wealth') {
    return { label: 'PocketFi Wealth', chip: 'border-primary/35 text-primary bg-primary/[0.06]' }
  }
  return { label: 'Free', chip: 'border-white/15 text-slate-500 dark:text-slate-400 bg-white/[0.03]' }
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  currentTheme,
  setTheme,
  density,
  setDensity,
  onProfileSaved,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile')
  const [wealthSubTab, setWealthSubTab] = useState<WealthSubTab>('overview')

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [dob, setDob] = useState('')
  const [occupation, setOccupation] = useState('')
  const [organisation, setOrganisation] = useState('')
  const [monthlyTakeHome, setMonthlyTakeHome] = useState('350000')
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileSuccessMsg, setProfileSuccessMsg] = useState('')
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
  const [catMainKey, setCatMainKey] = useState('')
  const [catMainCustom, setCatMainCustom] = useState('')
  const [catSub, setCatSub] = useState('')
  const [catSubCustom, setCatSubCustom] = useState('')
  const [useCustomSub, setUseCustomSub] = useState(false)
  const [catType, setCatType] = useState<'expense' | 'income'>('expense')
  const [editingCatId, setEditingCatId] = useState<string | null>(null)
  const [editCatType, setEditCatType] = useState<'expense' | 'income'>('expense')
  const [editCatMain, setEditCatMain] = useState('')
  const [editCatSub, setEditCatSub] = useState('')
  const [editCatMainKey, setEditCatMainKey] = useState('')
  const [editCatSubFromList, setEditCatSubFromList] = useState('')
  const [editCatSubCustom, setEditCatSubCustom] = useState('')
  const [editUseCustomSub, setEditUseCustomSub] = useState(false)
  const [savingCatId, setSavingCatId] = useState<string | null>(null)

  const [taxonomyOverrides, setTaxonomyOverrides] = useState<TaxonomyOverrideRecord[]>([])
  const [taxEdit, setTaxEdit] = useState<{
    scope: 'main' | 'sub' | 'add-main' | 'add-sub'
    categoryType: 'expense' | 'income'
    mainKey: string
    originalSub?: string
    draft: string
    overrideId?: string
  } | null>(null)

  const [rulesList, setRulesList] = useState<any[]>([])
  const [ruleCat, setRuleCat] = useState('')
  const [ruleType, setRuleType] = useState('exempt_expense')

  const [userTickets, setUserTickets] = useState<any[]>([])
  const [ticketSubject, setTicketSubject] = useState('')
  const [ticketCategory, setTicketCategory] = useState('General Inquiry')
  const [ticketMessage, setTicketMessage] = useState('')
  const [submittingTicket, setSubmittingTicket] = useState(false)
  const [ticketSuccessMsg, setTicketSuccessMsg] = useState('')

  const expenseMainOptions = useMemo(
    () => getExpenseCategoryKeys().map((key) => ({ key, label: getExpenseCategoryLabel(key) })),
    [],
  )

  const incomeMainOptions = useMemo(
    () => Object.entries(INCOME_TAXONOMY).map(([key, def]) => ({ key, label: def.label })),
    [],
  )

  const customSubcategoryGroups = useMemo(() => {
    if (!catMainKey || catMainKey === CUSTOM_MAIN_KEY) return []
    if (catType === 'expense') return getExpenseSubcategoryGroups(catMainKey)
    return INCOME_TAXONOMY[catMainKey]?.groups || []
  }, [catMainKey, catType])

  const editSubcategoryGroups = useMemo(() => {
    if (!editCatMainKey || editCatMainKey === CUSTOM_MAIN_KEY) return []
    if (editCatType === 'expense') return getExpenseSubcategoryGroups(editCatMainKey)
    return INCOME_TAXONOMY[editCatMainKey]?.groups || []
  }, [editCatMainKey, editCatType])

  const mergedExpenseTaxonomy = useMemo(
    () => buildMergedExpenseTaxonomy(taxonomyOverrides),
    [taxonomyOverrides],
  )
  const mergedIncomeTaxonomy = useMemo(
    () => buildMergedIncomeTaxonomy(taxonomyOverrides),
    [taxonomyOverrides],
  )

  const ruleTargetOptions = useMemo(() => {
    const isExpense = ruleType === 'exempt_expense'
    const categoryGroups = isExpense
      ? expenseMainOptions.map(({ key, label }) => ({
          label,
          items: getExpenseSubcategoryGroups(key).flatMap((g) => g.items),
        }))
      : getIncomeSubcategoryGroups()

    const accountItems = accounts.map((a) => ({
      value: toRuleAccountValue(a.id),
      label: a.name,
    }))

    return { categoryGroups, accountItems }
  }, [ruleType, expenseMainOptions, accounts])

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
      const [prof, rData, cData, rulesData, tData, accData, taxOverrides] = await Promise.all([
        fetchCurrentProfile().catch(() => null),
        fetchRecurringEntries().catch(() => []),
        fetchCustomCategories().catch(() => []),
        fetchBudgetRules().catch(() => []),
        fetchUserTickets().catch(() => []),
        fetchAccounts().catch(() => []),
        fetchTaxonomyOverrides().catch(() => []),
      ])

      if (prof) {
        setName(prof.name || '')
        setEmail(prof.email || '')
        setDob((prof as any).dob || '')
        setOccupation((prof as any).occupation || '')
        setOrganisation((prof as any).organisation || '')
        setMonthlyTakeHome(((prof as any).monthly_take_home || 350000).toString())
      }

      setRecurringList(rData || [])
      setCustomCats(cData || [])
      setRulesList(rulesData || [])
      setUserTickets(tData || [])
      setAccounts(accData || [])
      setTaxonomyOverrides(taxOverrides || [])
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
    setCatMainKey('')
    setCatMainCustom('')
    setCatSub('')
    setCatSubCustom('')
    setUseCustomSub(false)
  }, [catType])

  useEffect(() => {
    setCatSub('')
    setCatSubCustom('')
    setUseCustomSub(false)
  }, [catMainKey])

  useEffect(() => {
    setRuleCat('')
  }, [ruleType])

  const upgradePlans = useMemo(
    () =>
      UPGRADE_PLAN_IDS.map((id) => billingPlans.find((plan) => plan.id === id)).filter(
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
        window.location.href = `/billing/success?txnid=${encodeURIComponent(checkout.txnid)}`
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
      setBillingError(err.response?.data?.detail || 'Checkout failed.')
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
      setBillingMsg(result?.message || 'Promo applied — PocketFi Wealth is now active.')
      const { refreshBilling } = await import('../core/billing/billingStore')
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
      'Cancel at the end of your billing period? You keep PocketFi Wealth until then.\n\nClick Cancel on this dialog to choose immediate cancellation instead.',
    )

    let immediate = false
    if (!atPeriodEnd) {
      immediate = window.confirm('Cancel immediately and lose PocketFi Wealth access now?')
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
    try {
      await updateUserProfile({
        name,
        dob,
        occupation,
        organisation,
        monthly_take_home: parseFloat(monthlyTakeHome) || 350000,
      })
      const freshProfile = await fetchCurrentProfile()
      onProfileSaved?.(freshProfile)
      setProfileSuccessMsg('Profile and Monthly Inflow updated successfully!')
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

  const resolveMainCategoryLabel = (type: 'expense' | 'income', mainKey: string, mainCustom: string) => {
    if (mainKey === CUSTOM_MAIN_KEY) return mainCustom.trim()
    if (type === 'expense') return getExpenseCategoryLabel(mainKey)
    return INCOME_TAXONOMY[mainKey]?.label || mainKey
  }

  const resolveSubcategoryLabel = (
    mainKey: string,
    subFromList: string,
    subCustom: string,
    customSubEnabled: boolean,
  ) => {
    if (mainKey === CUSTOM_MAIN_KEY) return subCustom.trim() || undefined
    if (customSubEnabled) return subCustom.trim() || undefined
    return subFromList.trim() || undefined
  }

  const findTaxOverride = (
    categoryType: 'expense' | 'income',
    mainKey: string,
    operation: TaxonomyOverrideRecord['operation'],
    subcategory?: string | null,
  ) =>
    taxonomyOverrides.find(
      (o) =>
        o.category_type === categoryType &&
        o.main_key === mainKey &&
        o.operation === operation &&
        (subcategory ? o.subcategory === subcategory : !o.subcategory),
    )

  const getEffectiveMainLabel = (categoryType: 'expense' | 'income', mainKey: string, fallback: string) => {
    const renamed = findTaxOverride(categoryType, mainKey, 'rename')
    return renamed?.value || fallback
  }

  const getEffectiveSubLabel = (
    categoryType: 'expense' | 'income',
    mainKey: string,
    originalSub: string,
  ) => {
    const renamed = taxonomyOverrides.find(
      (o) =>
        o.category_type === categoryType &&
        o.main_key === mainKey &&
        o.operation === 'rename' &&
        o.subcategory === originalSub,
    )
    return renamed?.value || originalSub
  }

  const isMainHidden = (categoryType: 'expense' | 'income', mainKey: string) =>
    Boolean(findTaxOverride(categoryType, mainKey, 'hide'))

  const isSubHidden = (categoryType: 'expense' | 'income', mainKey: string, sub: string) =>
    Boolean(
      taxonomyOverrides.find(
        (o) =>
          o.category_type === categoryType &&
          o.main_key === mainKey &&
          o.operation === 'hide' &&
          o.subcategory === sub,
      ),
    )

  const startEditCustomCategory = (cat: any) => {
    setEditingCatId(cat.id)
    setEditCatType(cat.type === 'income' ? 'income' : 'expense')
    const mainKey =
      cat.type === 'income'
        ? findIncomeMainKeyByLabel(cat.main_category) || CUSTOM_MAIN_KEY
        : findExpenseMainKeyByLabel(cat.main_category) || CUSTOM_MAIN_KEY

    setEditCatMainKey(mainKey)
    if (mainKey === CUSTOM_MAIN_KEY) {
      setEditCatMain(cat.main_category || '')
      setEditCatSubCustom(cat.subcategory || '')
      setEditUseCustomSub(false)
      setEditCatSubFromList('')
      setEditCatSub(cat.subcategory || '')
    } else {
      setEditCatMain('')
      const sub = cat.subcategory || ''
      const knownSubs = (cat.type === 'expense'
        ? getExpenseSubcategoryGroups(mainKey)
        : INCOME_TAXONOMY[mainKey]?.groups || []
      ).flatMap((g) => g.items)
      if (sub && knownSubs.includes(sub)) {
        setEditCatSubFromList(sub)
        setEditUseCustomSub(false)
        setEditCatSubCustom('')
      } else if (sub) {
        setEditCatSubFromList('')
        setEditUseCustomSub(true)
        setEditCatSubCustom(sub)
      } else {
        setEditCatSubFromList('')
        setEditUseCustomSub(false)
        setEditCatSubCustom('')
      }
      setEditCatSub(sub)
    }
  }

  const cancelEditCustomCategory = () => {
    setEditingCatId(null)
    setEditCatMain('')
    setEditCatSub('')
    setEditCatMainKey('')
    setEditCatSubFromList('')
    setEditCatSubCustom('')
    setEditUseCustomSub(false)
  }

  const resolveEditMainCategoryLabel = () => {
    if (editCatMainKey === CUSTOM_MAIN_KEY) return editCatMain.trim()
    if (editCatType === 'expense') return getExpenseCategoryLabel(editCatMainKey)
    return INCOME_TAXONOMY[editCatMainKey]?.label || editCatMainKey
  }

  const resolveEditSubcategoryLabel = () => {
    if (editCatMainKey === CUSTOM_MAIN_KEY) return editCatSubCustom.trim() || undefined
    if (editUseCustomSub) return editCatSubCustom.trim() || undefined
    return editCatSubFromList.trim() || undefined
  }

  const handleUpdateCustomCategory = async (id: string) => {
    const mainLabel = resolveEditMainCategoryLabel()
    if (!mainLabel) return
    setSavingCatId(id)
    try {
      await updateCustomCategory(id, {
        main_category: mainLabel,
        subcategory: resolveEditSubcategoryLabel(),
        type: editCatType,
      })
      cancelEditCustomCategory()
      loadData()
    } catch (e) {
      console.error(e)
    } finally {
      setSavingCatId(null)
    }
  }

  const handleHideTaxonomyMain = async (categoryType: 'expense' | 'income', mainKey: string, label: string) => {
    if (!window.confirm(`Hide main category "${label}" from your taxonomy?`)) return
    try {
      await createTaxonomyOverride({ category_type: categoryType, main_key: mainKey, operation: 'hide' })
      loadData()
    } catch (e) {
      console.error(e)
    }
  }

  const handleHideTaxonomySub = async (
    categoryType: 'expense' | 'income',
    mainKey: string,
    originalSub: string,
  ) => {
    if (!window.confirm(`Hide subcategory "${originalSub}"?`)) return
    try {
      await createTaxonomyOverride({
        category_type: categoryType,
        main_key: mainKey,
        subcategory: originalSub,
        operation: 'hide',
      })
      loadData()
    } catch (e) {
      console.error(e)
    }
  }

  const handleSaveTaxonomyEdit = async () => {
    if (!taxEdit || !taxEdit.draft.trim()) return
    const { scope, categoryType, mainKey, originalSub, draft, overrideId } = taxEdit
    try {
      if (scope === 'add-main') {
        await createTaxonomyOverride({
          category_type: categoryType,
          main_key: slugifyMainKey(draft),
          operation: 'add',
          value: draft.trim(),
        })
      } else if (scope === 'add-sub') {
        await createTaxonomyOverride({
          category_type: categoryType,
          main_key: mainKey,
          subcategory: draft.trim(),
          operation: 'add',
        })
      } else if (scope === 'main') {
        const payload = {
          category_type: categoryType,
          main_key: mainKey,
          operation: 'rename' as const,
          value: draft.trim(),
        }
        if (overrideId) await updateTaxonomyOverride(overrideId, payload)
        else await createTaxonomyOverride(payload)
      } else if (scope === 'sub' && originalSub) {
        const payload = {
          category_type: categoryType,
          main_key: mainKey,
          subcategory: originalSub,
          operation: 'rename' as const,
          value: draft.trim(),
        }
        if (overrideId) await updateTaxonomyOverride(overrideId, payload)
        else await createTaxonomyOverride(payload)
      }
      setTaxEdit(null)
      loadData()
    } catch (e) {
      console.error(e)
    }
  }

  const handleRestoreTaxonomyOverride = async (overrideId: string) => {
    try {
      await deleteTaxonomyOverride(overrideId)
      loadData()
    } catch (e) {
      console.error(e)
    }
  }

  const renderSystemTaxonomyColumn = (
    categoryType: 'expense' | 'income',
    baseTaxonomy: Record<string, { label: string; groups: { label: string; items: string[] }[] }>,
    merged: ReturnType<typeof buildMergedExpenseTaxonomy>,
    accentClass: string,
  ) => (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className={`font-bold ${accentClass} uppercase tracking-wider`}>
          {categoryType === 'expense' ? 'Expense' : 'Income'} Categories
        </p>
        <button
          type="button"
          onClick={() =>
            setTaxEdit({ scope: 'add-main', categoryType, mainKey: '', draft: '' })
          }
          className="text-[10px] px-2 py-1 rounded-lg bg-cyanAccent/20 text-cyan-300 font-bold flex items-center gap-1"
        >
          <Plus className="w-3 h-3" /> Main
        </button>
      </div>
      <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
        {Object.entries(baseTaxonomy).map(([mainKey, def]) => {
          if (isMainHidden(categoryType, mainKey)) return null
          const effectiveLabel = getEffectiveMainLabel(categoryType, mainKey, def.label)
          const mainRenameOverride = findTaxOverride(categoryType, mainKey, 'rename')
          const isEditingMain =
            taxEdit?.scope === 'main' && taxEdit.categoryType === categoryType && taxEdit.mainKey === mainKey

          return (
            <div key={mainKey} className="p-2 rounded-lg bg-white/[0.03] border border-white/5">
              <div className="flex items-center justify-between gap-2">
                {isEditingMain ? (
                  <input
                    value={taxEdit.draft}
                    onChange={(e) => setTaxEdit({ ...taxEdit, draft: e.target.value })}
                    className={`${FIELD_CLASS} text-sm`}
                  />
                ) : (
                  <p className="font-bold text-white text-sm">{effectiveLabel}</p>
                )}
                <div className="flex items-center gap-1">
                  {isEditingMain ? (
                    <>
                      <button type="button" onClick={() => setTaxEdit(null)} className="p-1 text-[#86868b]"><X className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={handleSaveTaxonomyEdit} className="p-1 text-cyan-300"><CheckCircle2 className="w-3.5 h-3.5" /></button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setTaxEdit({
                            scope: 'main',
                            categoryType,
                            mainKey,
                            draft: effectiveLabel,
                            overrideId: mainRenameOverride?.id,
                          })
                        }
                        className="p-1 text-cyan-300"
                        title="Rename main category"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleHideTaxonomyMain(categoryType, mainKey, effectiveLabel)}
                        className="p-1 text-rose-400"
                        title="Hide main category"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setTaxEdit({ scope: 'add-sub', categoryType, mainKey, draft: '' })
                        }
                        className="p-1 text-emerald-300"
                        title="Add subcategory"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {taxEdit?.scope === 'add-sub' && taxEdit.categoryType === categoryType && taxEdit.mainKey === mainKey && (
                <div className="mt-2 flex gap-2">
                  <input
                    value={taxEdit.draft}
                    onChange={(e) => setTaxEdit({ ...taxEdit, draft: e.target.value })}
                    placeholder="New subcategory name"
                    className={`${FIELD_CLASS} text-xs`}
                  />
                  <button type="button" onClick={handleSaveTaxonomyEdit} className="px-2 py-1 rounded bg-cyanAccent text-black text-xs font-bold">Add</button>
                </div>
              )}

              {def.groups.map((group) => (
                <div key={group.label} className="mt-2">
                  <p className="text-slate-400 text-[10px] uppercase">{group.label}</p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {group.items.map((originalSub) => {
                      if (isSubHidden(categoryType, mainKey, originalSub)) return null
                      const displaySub = getEffectiveSubLabel(categoryType, mainKey, originalSub)
                      const subRenameOverride = taxonomyOverrides.find(
                        (o) =>
                          o.category_type === categoryType &&
                          o.main_key === mainKey &&
                          o.operation === 'rename' &&
                          o.subcategory === originalSub,
                      )
                      const isEditingSub =
                        taxEdit?.scope === 'sub' &&
                        taxEdit.categoryType === categoryType &&
                        taxEdit.mainKey === mainKey &&
                        taxEdit.originalSub === originalSub

                      return (
                        <span
                          key={originalSub}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[#86868b]"
                        >
                          {isEditingSub ? (
                            <>
                              <input
                                value={taxEdit.draft}
                                onChange={(e) => setTaxEdit({ ...taxEdit, draft: e.target.value })}
                                className="bg-transparent border-b border-white/20 text-white text-[10px] w-24"
                              />
                              <button type="button" onClick={() => setTaxEdit(null)}><X className="w-3 h-3" /></button>
                              <button type="button" onClick={handleSaveTaxonomyEdit}><CheckCircle2 className="w-3 h-3 text-cyan-300" /></button>
                            </>
                          ) : (
                            <>
                              <span>{displaySub}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setTaxEdit({
                                    scope: 'sub',
                                    categoryType,
                                    mainKey,
                                    originalSub,
                                    draft: displaySub,
                                    overrideId: subRenameOverride?.id,
                                  })
                                }
                                className="text-cyan-300"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleHideTaxonomySub(categoryType, mainKey, originalSub)}
                                className="text-rose-400"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </>
                          )}
                        </span>
                      )
                    })}
                    {taxonomyOverrides
                      .filter(
                        (o) =>
                          o.category_type === categoryType &&
                          o.main_key === mainKey &&
                          o.operation === 'add' &&
                          o.subcategory,
                      )
                      .map((o) => (
                        <span
                          key={o.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300"
                        >
                          {o.subcategory}
                          <button type="button" onClick={() => handleRestoreTaxonomyOverride(o.id)} className="text-rose-300">
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )
        })}

        {merged
          .filter((cat) => cat.isCustomMain)
          .map((cat) => (
            <div key={cat.key} className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
              <div className="flex items-center justify-between">
                <p className="font-bold text-emerald-300 text-sm">{cat.label}</p>
                {cat.overrideIds[0] && (
                  <button
                    type="button"
                    onClick={() => handleRestoreTaxonomyOverride(cat.overrideIds[0])}
                    className="p-1 text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}

        {taxEdit?.scope === 'add-main' && taxEdit.categoryType === categoryType && (
          <div className="p-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 flex gap-2">
            <input
              value={taxEdit.draft}
              onChange={(e) => setTaxEdit({ ...taxEdit, draft: e.target.value })}
              placeholder="New main category name"
              className={`${FIELD_CLASS} text-xs`}
            />
            <button type="button" onClick={handleSaveTaxonomyEdit} className="px-2 py-1 rounded bg-cyanAccent text-black text-xs font-bold">Add</button>
            <button type="button" onClick={() => setTaxEdit(null)} className="px-2 py-1 rounded border border-white/10 text-xs">Cancel</button>
          </div>
        )}
      </div>
    </div>
  )

  const handleCreateCustomCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    const mainLabel = resolveMainCategoryLabel(catType, catMainKey, catMainCustom)
    if (!mainLabel) return

    const subLabel = resolveSubcategoryLabel(catMainKey, catSub, catSubCustom, useCustomSub)

    try {
      await createCustomCategory({
        main_category: mainLabel,
        subcategory: subLabel,
        type: catType,
      })
      setCatMainKey('')
      setCatMainCustom('')
      setCatSub('')
      setCatSubCustom('')
      setUseCustomSub(false)
      loadData()
    } catch (e) {
      console.error(e)
    }
  }

  const handleDeleteCustomCategory = async (id: string) => {
    if (!window.confirm('Delete this custom category?')) return
    try {
      await deleteCustomCategory(id)
      if (editingCatId === id) cancelEditCustomCategory()
      loadData()
    } catch (e) {
      console.error(e)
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

  const handleCreateSupportTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmittingTicket(true)
    setTicketSuccessMsg('')
    try {
      const res = await createSupportTicket({
        subject: ticketSubject,
        category: ticketCategory,
        message: ticketMessage,
      })
      setTicketSuccessMsg(res.message || 'Support Ticket created successfully! Confirmation sent from support@pocketfi.in')
      setTicketSubject('')
      setTicketMessage('')
      await loadData()
      setTimeout(() => setTicketSuccessMsg(''), 4000)
    } catch (err) {
      console.error(err)
    } finally {
      setSubmittingTicket(false)
    }
  }

  const settingsTabs: { id: SettingsTab; label: string; icon: React.ElementType }[] = [
    { id: 'profile', label: 'Profile & Inflow', icon: User },
    { id: 'wealth', label: 'PocketFi Wealth', icon: Crown },
    { id: 'appearance', label: 'Theme & Appearance', icon: Palette },
    { id: 'recurring', label: 'Recurring Entries', icon: Repeat },
    { id: 'categories', label: 'Custom Categories', icon: Tag },
    { id: 'rules', label: 'Exempt Rules', icon: ShieldAlert },
    { id: 'feedback', label: 'Feedback & Support', icon: LifeBuoy },
  ]

  const MOBILE_SETTINGS_TAB_LABELS: Record<SettingsTab, string> = {
    profile: 'Profile',
    wealth: 'Wealth',
    appearance: 'Theme',
    recurring: 'Recurring',
    categories: 'Categories',
    rules: 'Rules',
    feedback: 'Support',
  }

  return (
    <div className="flex flex-col md:flex-row gap-6 font-sans text-sm">
      <div className="lg:hidden space-y-3">
        <MobileChipBar
          items={settingsTabs.map(({ id }) => ({
            id,
            label: MOBILE_SETTINGS_TAB_LABELS[id],
            active: activeTab === id,
            onClick: () => setActiveTab(id),
          }))}
        />
      </div>

      <GlassCard elevated className="hidden lg:block w-full md:w-64 flex-shrink-0 p-3 space-y-1 self-start">
        {settingsTabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={navButtonClass(activeTab === id)}
          >
            <div className="flex items-center gap-2.5">
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span>{label}</span>
            </div>
            {activeTab === id && <ChevronRight className="w-4 h-4 flex-shrink-0" />}
          </button>
        ))}
      </GlassCard>

      <div className="flex-1 space-y-6">
        {activeTab === 'profile' && (
          <GlassCard elevated>
            <div className="border-b border-white/10 pb-4 mb-6">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <User className="w-5 h-5 text-cyanAccent" />
                <span>Personal Profile & Monthly Take-Home Salary Inflow</span>
              </h3>
              <p className="text-xs text-[#86868b] mt-1">
                Updates to monthly take-home salary auto-recalculate budget caps and investment surplus
              </p>
            </div>

            {profileSuccessMsg && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 font-mono">
                <CheckCircle2 className="w-4 h-4" />
                <span>{profileSuccessMsg}</span>
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLASS}>Full Name</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#86868b] absolute left-3 top-3" />
                    <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aswath" className={`${FIELD_CLASS} pl-9`} />
                  </div>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Email Address (Readonly)</label>
                  <input type="text" disabled value={email} className="w-full p-2.5 rounded-xl bg-white/[0.02] border border-white/5 text-[#86868b] font-mono text-sm" />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Date of Birth</label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-[#86868b] absolute left-3 top-3" />
                    <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={`${FIELD_CLASS} pl-9`} />
                  </div>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Occupation / Profession</label>
                  <div className="relative">
                    <Briefcase className="w-4 h-4 text-[#86868b] absolute left-3 top-3" />
                    <input type="text" value={occupation} onChange={(e) => setOccupation(e.target.value)} placeholder="e.g. Senior Software Architect" className={`${FIELD_CLASS} pl-9`} />
                  </div>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Organisation / Company</label>
                  <div className="relative">
                    <Building className="w-4 h-4 text-[#86868b] absolute left-3 top-3" />
                    <input type="text" value={organisation} onChange={(e) => setOrganisation(e.target.value)} placeholder="e.g. Quantum Finance Ltd" className={`${FIELD_CLASS} pl-9`} />
                  </div>
                </div>
                <div>
                  <label className={`${LABEL_CLASS} text-cyanAccent font-bold`}>Monthly Take-Home Salary (₹ Inflow) *</label>
                  <div className="relative">
                    <DollarSign className="w-4 h-4 text-cyanAccent absolute left-3 top-3" />
                    <input type="number" required value={monthlyTakeHome} onChange={(e) => setMonthlyTakeHome(e.target.value)} placeholder="350000" className="w-full pl-9 p-2.5 rounded-xl bg-cyanAccent/10 border border-cyanAccent/40 text-cyanAccent font-mono font-bold text-sm" />
                  </div>
                </div>
              </div>
              <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                <QuotaGate feature="exports">
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={handleExportData}
                    title="Download profile, accounts, transactions, goals, and budgets as JSON"
                    className="px-4 py-2 rounded-xl border border-white/10 bg-white/[0.03] text-xs font-semibold text-slate-300 hover:bg-white/[0.06] hover:text-white transition-all flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                    <span>{exporting ? 'Exporting…' : 'Export JSON'}</span>
                  </button>
                </QuotaGate>
                <button type="submit" disabled={savingProfile} className="px-5 py-2 rounded-xl bg-cyanAccent text-black text-sm font-bold hover:bg-cyan-300 transition-all flex items-center gap-2 disabled:opacity-60">
                  {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>{savingProfile ? 'Saving…' : 'Save Profile'}</span>
                </button>
              </div>
            </form>

            <div className="mt-8 pt-6 border-t border-rose-500/20 space-y-4">
              <h4 className="text-xs font-bold font-mono text-rose-400 uppercase tracking-wider flex items-center gap-2">
                <ShieldAlert className="w-4 h-4" />
                <span>Account Security & Danger Zone</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-sans">
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2">
                  <p className="font-bold text-amber-300">Suspend Account</p>
                  <p className="text-[11px] text-slate-300">Temporarily suspends your account and logs you out.</p>
                  <button type="button" onClick={async () => { if (window.confirm('Suspend your account?')) { await suspendUserAccount(); window.location.reload() } }} className="px-4 py-2 rounded-xl bg-amber-500 text-black font-bold hover:bg-amber-400 transition-all shadow cursor-pointer text-sm">Suspend Account</button>
                </div>
                <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2">
                  <p className="font-bold text-rose-400">Delete Account & Reset Data</p>
                  <p className="text-[11px] text-slate-300">Permanently deletes your account and all financial data.</p>
                  <button type="button" onClick={async () => { if (window.confirm('PERMANENTLY DELETE your account and all data?')) { await deleteUserAccount(); window.location.reload() } }} className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold hover:bg-rose-500 transition-all shadow cursor-pointer text-sm">Delete Account Permanently</button>
                </div>
              </div>
            </div>
          </GlassCard>
        )}

        {activeTab === 'wealth' && (
          <GlassCard elevated>
            <div className="border-b border-white/10 pb-4 mb-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Crown className="w-5 h-5 text-primary" />
                    <span>PocketFi Wealth</span>
                  </h3>
                  <p className="text-xs text-[#86868b] mt-1">
                    Plan status, usage limits, upgrades, and subscription management
                  </p>
                </div>
                <span className={`inline-flex items-center rounded-md border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${planPresentation.chip}`}>
                  {planPresentation.label}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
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
            </div>

            {wealthSubTab === 'overview' && (
              <div className="space-y-4 text-xs">
                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] text-[#86868b]">
                    <span>
                      Plan: <span className="font-semibold text-white capitalize">{billingStatus?.plan_tier || 'free'}</span>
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
                    <p className="text-[11px] text-[#86868b]">
                      {billingManage.subscription.cancelled_at_period_end ? (
                        <>
                          Subscription ends on{' '}
                          <span className="font-semibold text-amber-600 dark:text-amber-300">
                            {formatShortDate(billingManage.subscription.current_period_end)}
                          </span>
                        </>
                      ) : (
                        <>
                          Next renewal on{' '}
                          <span className="font-semibold text-white">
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-white/10 p-3">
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
                        onClick={openUpgradeModal}
                        className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-[11px] font-bold text-white hover:bg-white/[0.08]"
                      >
                        Quick Upgrade
                      </button>
                    </div>
                  )}

                  {isWealthPlan && billingManage?.can_manage && (
                    <button
                      type="button"
                      onClick={() => setWealthSubTab('subscription')}
                      className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-[11px] font-bold text-white hover:bg-white/[0.08]"
                    >
                      Manage Subscription
                    </button>
                  )}
                </div>
              </div>
            )}

            {wealthSubTab === 'plans' && (
              <div className="space-y-4 text-xs">
                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-[#86868b] mb-3">
                      {isWealthPlan ? 'Switch billing cycle' : 'Choose a Wealth plan'}
                    </p>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                      {(isWealthPlan ? billingManage?.upgrade_options || [] : upgradePlans).map((plan: any) => {
                        const planId = isWealthPlan ? plan.plan_id : plan.id
                        const cycle = isWealthPlan ? plan.cycle : plan.cycle
                        const priceLabel = isWealthPlan
                          ? `Pay ${formatInrAmount(plan.amount_due_inr)}`
                          : formatPlanPrice(plan.price_inr, plan.cycle)
                        const isChanging = isWealthPlan ? changingPlanId === planId : upgradingPlanId === planId

                        return (
                          <button
                            key={planId}
                            type="button"
                            disabled={Boolean(isWealthPlan ? changingPlanId : upgradingPlanId)}
                            onClick={() =>
                              isWealthPlan
                                ? handleChangePlan(planId, plan.amount_due_inr)
                                : handleUpgradePlan(planId)
                            }
                            className={`rounded-lg border px-2.5 py-2 text-left transition-colors disabled:opacity-60 ${
                              PLAN_BUTTON_STYLES[planId] || 'border-white/10 hover:bg-white/[0.03]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-bold text-white">{planCycleLabel(cycle)}</span>
                              {!isWealthPlan && plan.badge && (
                                <span className="text-[8px] font-bold uppercase text-primary">Best</span>
                              )}
                              {!isWealthPlan && plan.limited && (
                                <span className="text-[8px] font-bold uppercase text-amber-600 dark:text-amber-400">Ltd</span>
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] font-bold text-white">{priceLabel}</p>
                            {isWealthPlan && plan.credit_inr > 0 && (
                              <p className="text-[9px] text-[#86868b]">−{formatInrAmount(plan.credit_inr)} credit</p>
                            )}
                            {isChanging && (
                              <p className="mt-0.5 flex items-center gap-1 text-[9px] text-[#86868b]">
                                <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                {isWealthPlan ? 'Updating…' : 'Activating…'}
                              </p>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {!isWealthPlan && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
                      <input
                        type="text"
                        value={promoCode}
                        onChange={(e) => setPromoCode(e.target.value)}
                        placeholder="Promo code (e.g. pocketfi100)"
                        className="min-w-0 flex-1 h-9 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs text-white placeholder:text-[#86868b]"
                      />
                      <button
                        type="button"
                        disabled={redeemingPromo}
                        onClick={handleRedeemPromo}
                        className="h-9 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-[11px] font-bold text-white hover:bg-white/[0.08] disabled:opacity-60"
                      >
                        {redeemingPromo ? 'Applying…' : 'Apply Promo'}
                      </button>
                    </div>
                  )}

                  {billingMsg && <p className="text-[11px] text-emerald-600 dark:text-emerald-300">{billingMsg}</p>}
                  {billingError && <p className="text-[11px] text-rose-600 dark:text-rose-300">{billingError}</p>}
                  {billingStatus?.payments_enabled && (
                    <p className="text-[10px] text-[#86868b]">Secure checkout powered by Razorpay. Prices are verified on the server.</p>
                  )}
                </div>
              </div>
            )}

            {wealthSubTab === 'subscription' && isWealthPlan && (
              <div className="space-y-4 text-xs">
                {billingManage?.can_manage ? (
                  <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] text-[#86868b]">
                        {billingManage.subscription?.cancelled_at_period_end ? (
                          <>
                            Cancels on{' '}
                            <span className="font-semibold text-amber-600 dark:text-amber-300">
                              {formatShortDate(billingManage.subscription?.current_period_end)}
                            </span>
                          </>
                        ) : (
                          <>
                            Renews{' '}
                            <span className="font-semibold text-white">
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
                            className="h-8 rounded-md border border-rose-500/30 px-3 text-[11px] font-bold text-rose-600 dark:text-rose-300 hover:bg-rose-500/[0.06] disabled:opacity-60"
                          >
                            {cancellingSubscription ? 'Cancelling…' : 'Cancel plan'}
                          </button>
                        )}
                      </div>
                    </div>

                    {billingManage.credit_inr > 0 && (
                      <p className="text-[11px] text-[#86868b]">
                        Unused time credit: <span className="font-semibold text-white">{formatInrAmount(billingManage.credit_inr)}</span>
                      </p>
                    )}

                    <p className="text-[11px] text-[#86868b]">
                      To switch billing cycles, open the <button type="button" onClick={() => setWealthSubTab('plans')} className="font-bold text-primary hover:underline">Change Plan</button> tab.
                    </p>

                    {billingMsg && <p className="text-[11px] text-emerald-600 dark:text-emerald-300">{billingMsg}</p>}
                    {billingError && <p className="text-[11px] text-rose-600 dark:text-rose-300">{billingError}</p>}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#86868b]">Subscription management is not available for this account.</p>
                )}
              </div>
            )}
          </GlassCard>
        )}

        {activeTab === 'appearance' && (
          <GlassCard elevated className="space-y-8">
            <div className="border-b border-white/10 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Palette className="w-5 h-5 text-cyanAccent" />
                <span>Theme & Interface Density</span>
              </h3>
            </div>

            <div>
              <p className={LABEL_CLASS}>Color Theme</p>
              <div className="grid grid-cols-2 gap-3 max-w-md">
                {[
                  { id: 'dark' as ThemePreset, label: 'Dark Mode', icon: Moon, cls: 'bg-black text-white border-white/20' },
                  { id: 'light' as ThemePreset, label: 'Light Mode', icon: Sun, cls: 'bg-slate-100 text-slate-900 border-slate-300' },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTheme(t.id)}
                    className={`p-4 rounded-2xl border flex flex-col items-center gap-2 transition-all text-sm ${t.cls} ${
                      currentTheme === t.id ? 'ring-2 ring-cyanAccent scale-[1.02]' : 'opacity-80 hover:opacity-100'
                    }`}
                  >
                    <t.icon className="w-5 h-5" />
                    <span className="font-bold">{t.label}</span>
                  </button>
                ))}
              </div>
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
                    className={`p-4 rounded-2xl border border-white/10 flex flex-col items-start gap-1 transition-all text-sm text-left ${
                      density === d.id ? 'bg-cyanAccent/15 ring-2 ring-cyanAccent' : 'bg-white/[0.03] hover:bg-white/[0.06]'
                    }`}
                  >
                    <d.icon className="w-5 h-5 text-cyanAccent" />
                    <span className="font-bold text-white">{d.label}</span>
                    <span className="text-[11px] text-[#86868b]">{d.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          </GlassCard>
        )}

        {activeTab === 'recurring' && (
          <GlassCard elevated>
            <h3 className="text-base font-bold text-white mb-1 flex items-center gap-2">
              <Repeat className="w-5 h-5 text-cyanAccent" />
              <span>Recurring Bills & Automated Inflows</span>
            </h3>
            <p className="text-xs text-[#86868b] mb-4">Due-date reminders appear in notifications 5 days before each due date.</p>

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
                <button type="submit" className="w-full p-2.5 rounded-xl bg-cyanAccent hover:bg-cyan-300 text-black text-sm font-bold flex items-center justify-center gap-1">
                  <Plus className="w-4 h-4" /> Add Entry
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {recurringList.length === 0 ? (
                <p className="text-xs text-[#86868b] text-center py-4 font-mono">No recurring entries yet.</p>
              ) : (
                recurringList.map((rec) => (
                  <div key={rec.id} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between text-sm">
                    <div>
                      <span className="font-bold text-white">{rec.title}</span>
                      <span className="text-xs text-[#86868b] ml-2">Due: {rec.next_due_date}</span>
                      {rec.account_name && <span className="text-xs text-cyan-300 ml-2">· {rec.account_name}</span>}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`font-bold font-mono ${rec.type === 'income' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        ₹{parseFloat(rec.amount).toLocaleString('en-IN')}
                      </span>
                      <button onClick={() => handleDeleteRecurring(rec.id)} className="text-rose-400 hover:text-rose-300">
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
          <div className="space-y-6">
            <GlassCard elevated>
              <h3 className="text-base font-bold text-white mb-1 flex items-center gap-2">
                <Tag className="w-5 h-5 text-cyanAccent" />
                <span>Custom Categories</span>
              </h3>
              <p className="text-xs text-[#86868b] mb-4">Map custom labels to system taxonomy categories and subcategories.</p>

              <form onSubmit={handleCreateCustomCategory} className="space-y-4 mb-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className={LABEL_CLASS}>Type</label>
                    <select value={catType} onChange={(e) => setCatType(e.target.value as 'expense' | 'income')} className={SELECT_CLASS}>
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                    </select>
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Main Category</label>
                    <select
                      value={catMainKey}
                      onChange={(e) => setCatMainKey(e.target.value)}
                      className={SELECT_CLASS}
                      required={!catMainCustom.trim()}
                    >
                      <option value="">Select category...</option>
                      {(catType === 'expense' ? expenseMainOptions : incomeMainOptions).map((opt) => (
                        <option key={opt.key} value={opt.key}>{opt.label}</option>
                      ))}
                      <option value={CUSTOM_MAIN_KEY}>+ Add new main category...</option>
                    </select>
                  </div>
                  {catMainKey === CUSTOM_MAIN_KEY && (
                    <div className="sm:col-span-2">
                      <label className={LABEL_CLASS}>New Main Category Name *</label>
                      <input
                        type="text"
                        required
                        value={catMainCustom}
                        onChange={(e) => setCatMainCustom(e.target.value)}
                        placeholder="e.g. Pet Care, Side Hustle"
                        className={FIELD_CLASS}
                      />
                    </div>
                  )}
                  {catMainKey && catMainKey !== CUSTOM_MAIN_KEY && (
                    <div>
                      <label className={LABEL_CLASS}>Subcategory (from list)</label>
                      <select
                        value={catSub}
                        onChange={(e) => setCatSub(e.target.value)}
                        className={SELECT_CLASS}
                        disabled={useCustomSub}
                      >
                        <option value="">Optional...</option>
                        <GroupedSelectOptions groups={customSubcategoryGroups} />
                      </select>
                    </div>
                  )}
                </div>

                {catMainKey && catMainKey !== CUSTOM_MAIN_KEY && (
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useCustomSub}
                      onChange={(e) => setUseCustomSub(e.target.checked)}
                      className="rounded border-white/20"
                    />
                    <span>Use a custom subcategory name instead of the list</span>
                  </label>
                )}

                {(catMainKey === CUSTOM_MAIN_KEY || useCustomSub) && (
                  <div>
                    <label className={LABEL_CLASS}>
                      {catMainKey === CUSTOM_MAIN_KEY ? 'Subcategory (optional)' : 'Custom Subcategory Name'}
                    </label>
                    <input
                      type="text"
                      value={catSubCustom}
                      onChange={(e) => setCatSubCustom(e.target.value)}
                      placeholder="e.g. Vet Bills, Freelance Projects"
                      className={FIELD_CLASS}
                      required={useCustomSub && catMainKey !== CUSTOM_MAIN_KEY}
                    />
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!catMainKey && !catMainCustom.trim()}
                    className="px-5 py-2.5 rounded-xl bg-cyanAccent hover:bg-cyan-300 text-black text-sm font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" /> Create Category
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {customCats.length === 0 ? (
                  <p className="text-xs text-[#86868b] text-center py-4 font-mono">No custom categories yet.</p>
                ) : (
                  customCats.map((c) => (
                    <div key={c.id} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-sm">
                      {editingCatId === c.id ? (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            <div>
                              <label className={LABEL_CLASS}>Type</label>
                              <select
                                value={editCatType}
                                onChange={(e) => {
                                  setEditCatType(e.target.value as 'expense' | 'income')
                                  setEditCatMainKey('')
                                  setEditCatSubFromList('')
                                  setEditCatSubCustom('')
                                  setEditUseCustomSub(false)
                                }}
                                className={SELECT_CLASS}
                              >
                                <option value="expense">Expense</option>
                                <option value="income">Income</option>
                              </select>
                            </div>
                            <div>
                              <label className={LABEL_CLASS}>Main Category</label>
                              <select
                                value={editCatMainKey}
                                onChange={(e) => setEditCatMainKey(e.target.value)}
                                className={SELECT_CLASS}
                                required={editCatMainKey !== CUSTOM_MAIN_KEY}
                              >
                                <option value="">Select category...</option>
                                {(editCatType === 'expense' ? expenseMainOptions : incomeMainOptions).map((opt) => (
                                  <option key={opt.key} value={opt.key}>{opt.label}</option>
                                ))}
                                <option value={CUSTOM_MAIN_KEY}>+ Custom main category...</option>
                              </select>
                            </div>
                            {editCatMainKey === CUSTOM_MAIN_KEY && (
                              <div>
                                <label className={LABEL_CLASS}>Custom Main Name *</label>
                                <input
                                  type="text"
                                  required
                                  value={editCatMain}
                                  onChange={(e) => setEditCatMain(e.target.value)}
                                  className={FIELD_CLASS}
                                />
                              </div>
                            )}
                            {editCatMainKey && editCatMainKey !== CUSTOM_MAIN_KEY && (
                              <div>
                                <label className={LABEL_CLASS}>Subcategory (from list)</label>
                                <select
                                  value={editCatSubFromList}
                                  onChange={(e) => setEditCatSubFromList(e.target.value)}
                                  className={SELECT_CLASS}
                                  disabled={editUseCustomSub}
                                >
                                  <option value="">Optional...</option>
                                  <GroupedSelectOptions groups={editSubcategoryGroups} />
                                </select>
                              </div>
                            )}
                          </div>
                          {editCatMainKey && editCatMainKey !== CUSTOM_MAIN_KEY && (
                            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editUseCustomSub}
                                onChange={(e) => setEditUseCustomSub(e.target.checked)}
                                className="rounded border-white/20"
                              />
                              <span>Use custom subcategory name</span>
                            </label>
                          )}
                          {(editCatMainKey === CUSTOM_MAIN_KEY || editUseCustomSub) && (
                            <div>
                              <label className={LABEL_CLASS}>Subcategory</label>
                              <input
                                type="text"
                                value={editCatSubCustom}
                                onChange={(e) => setEditCatSubCustom(e.target.value)}
                                placeholder="Optional"
                                className={FIELD_CLASS}
                                required={editUseCustomSub && editCatMainKey !== CUSTOM_MAIN_KEY}
                              />
                            </div>
                          )}
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={cancelEditCustomCategory}
                              className="px-3 py-1.5 rounded-lg border border-white/10 text-[#86868b] hover:text-white text-xs flex items-center gap-1"
                            >
                              <X className="w-3.5 h-3.5" /> Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateCustomCategory(c.id)}
                              disabled={savingCatId === c.id || !resolveEditMainCategoryLabel()}
                              className="px-3 py-1.5 rounded-lg bg-cyanAccent text-black text-xs font-bold flex items-center gap-1 disabled:opacity-50"
                            >
                              {savingCatId === c.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <span className="font-bold text-white">
                              {c.main_category}{c.subcategory ? ` › ${c.subcategory}` : ''}
                            </span>
                            <span className="ml-2 px-2 py-0.5 rounded bg-white/10 text-[#86868b] text-xs">{c.type}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => startEditCustomCategory(c)}
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-cyan-500/20 text-cyan-300"
                              title="Edit category"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomCategory(c.id)}
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-rose-400"
                              title="Delete category"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </GlassCard>

            <GlassCard elevated>
              <h4 className="text-sm font-bold text-white mb-1">System Categories</h4>
              <p className="text-xs text-[#86868b] mb-4">
                Rename, hide, or add main categories and subcategories. Changes apply to your account only.
              </p>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
                {renderSystemTaxonomyColumn('expense', EXPENSE_TAXONOMY, mergedExpenseTaxonomy, 'text-rose-300')}
                {renderSystemTaxonomyColumn('income', INCOME_TAXONOMY, mergedIncomeTaxonomy, 'text-emerald-300')}
              </div>
            </GlassCard>
          </div>
        )}

        {activeTab === 'rules' && (
          <GlassCard elevated>
            <h3 className="text-base font-bold text-white mb-1 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-cyanAccent" />
              <span>Budget Exemption Rules</span>
            </h3>
            <p className="text-xs text-[#86868b] mb-4">
              Exempt specific {ruleType === 'exempt_expense' ? 'expense categories or debit accounts' : 'income categories or credit accounts'} from budget calculations.
            </p>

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
                <button type="submit" className="w-full p-2.5 rounded-xl bg-cyanAccent hover:bg-cyan-300 text-black text-sm font-bold flex items-center justify-center gap-1">
                  <Plus className="w-4 h-4" /> Add Exemption
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {rulesList.length === 0 ? (
                <p className="text-xs text-[#86868b] text-center py-4 font-mono">No exemption rules yet.</p>
              ) : (
                rulesList.map((rule) => (
                  <div key={rule.id} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between text-sm">
                    <span className="font-bold text-white">{formatRuleCategoryLabel(rule.category)}</span>
                    <span className="text-xs text-[#86868b]">{rule.type === 'exempt_expense' ? 'Expense Exempt' : 'Income Exempt'}</span>
                  </div>
                ))
              )}
            </div>
          </GlassCard>
        )}

        {activeTab === 'feedback' && (
          <div className="space-y-6">
            <GlassCard elevated>
              <div className="border-b border-white/10 pb-4 mb-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <LifeBuoy className="w-5 h-5 text-cyanAccent" />
                  <span>Submit Feedback or Raise a Support Ticket</span>
                </h3>
                <p className="text-xs text-[#86868b] mt-1">Our support team will reply to your email from support@pocketfi.in</p>
              </div>

              {ticketSuccessMsg && (
                <div className="mb-4 p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 font-mono">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{ticketSuccessMsg}</span>
                </div>
              )}

              <form onSubmit={handleCreateSupportTicket} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={LABEL_CLASS}>Subject / Topic *</label>
                    <input type="text" required value={ticketSubject} onChange={(e) => setTicketSubject(e.target.value)} placeholder="e.g. Issue importing CSV" className={FIELD_CLASS} />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Category *</label>
                    <select value={ticketCategory} onChange={(e) => setTicketCategory(e.target.value)} className={SELECT_CLASS}>
                      <option value="General Inquiry">General Inquiry</option>
                      <option value="Bug Report">Bug Report</option>
                      <option value="Feature Request">Feature Request</option>
                      <option value="Budgeting & FIRE Support">Budgeting & FIRE Support</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Message *</label>
                  <textarea required rows={4} value={ticketMessage} onChange={(e) => setTicketMessage(e.target.value)} placeholder="Describe your query..." className={`${FIELD_CLASS} p-3 placeholder-[#86868b] focus:outline-none focus:border-cyan-400`} />
                </div>
                <div className="flex justify-end">
                  <button type="submit" disabled={submittingTicket} className="px-6 py-2.5 rounded-xl bg-cyanAccent text-black text-sm font-bold hover:bg-cyan-300 transition-all shadow-lg flex items-center gap-2">
                    {submittingTicket ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    <span>{submittingTicket ? 'Submitting...' : 'Submit Support Ticket'}</span>
                  </button>
                </div>
              </form>
            </GlassCard>

            <GlassCard elevated>
              <div className="border-b border-white/10 pb-3 mb-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">Your Support Tickets</h3>
              </div>
              {userTickets.length === 0 ? (
                <p className="text-xs text-[#86868b] font-mono py-4 text-center">No support tickets yet.</p>
              ) : (
                <div className="space-y-3">
                  {userTickets.map((t) => (
                    <div key={t.id} className="p-4 rounded-xl bg-white/[0.03] border border-white/10 text-sm space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-cyan-300">{t.subject}</span>
                        <span className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] border ${t.status === 'replied' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-rose-500/20 text-rose-400 border-rose-500/30'}`}>
                          {t.status === 'replied' ? 'Replied' : 'Open'}
                        </span>
                      </div>
                      <p className="text-slate-300 text-xs">{t.message}</p>
                      {t.admin_response && (
                        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 space-y-1">
                          <p className="font-bold text-[11px] flex items-center gap-1.5">
                            <MessageSquare className="w-3.5 h-3.5" />
                            Admin Reply:
                          </p>
                          <p className="text-white text-xs">{t.admin_response}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </div>
        )}
      </div>
    </div>
  )
}
