import React, { useState, useEffect } from 'react'
import { GlassCard } from './GlassCard'
import { 
  Sparkles, User, Calendar, MapPin, IndianRupee, Target, ArrowRight, CheckCircle2, 
  Upload, FileSpreadsheet, Plus, Trash2, ChevronLeft, ChevronRight, LayoutDashboard, 
  PieChart, ArrowUpDown, Sliders, ShieldCheck, LifeBuoy, X, Check, FileText, Landmark, CreditCard, Percent, Clock, AlertTriangle, RefreshCw
} from 'lucide-react'
import { UserProfile } from '../types'
import {
  updateUserProfile,
  createAccount,
  createAsset,
  createLiability,
  previewCSVImport,
  previewFileImport,
  commitCSVImport,
  fetchFinancialSnapshot,
  patchOnboardingState,
  fetchOnboardingState,
} from '../services/api'
import { formatINR } from '../utils/formatCurrency'
import { parsePositiveMoney, parseRetirementAge } from '../utils/onboardingValidation'
import { ALL_ASSET_CATEGORIES, COMMON_LIABILITY_TYPES, ASSET_CATEGORIES, LIABILITY_TYPES, getAssetSubcategories, getAssetSubcategoryGroups } from '../utils/taxonomy'
import { GroupedSelectOptions } from './TaxonomySelectOptions'
import { AccountResolutionForm } from './AccountResolutionForm'
import { peekConversionIntent } from '../services/conversionIntent'

interface OnboardingWizardProps {
  profile: UserProfile
  onComplete: (updatedProfile: UserProfile) => void
  onDismiss?: () => void
}

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({ profile, onComplete, onDismiss }) => {
  const [step, setStep] = useState<number>(1)
  const [saving, setSaving] = useState<boolean>(false)
  const [financialSnapshot, setFinancialSnapshot] = useState<any>(null)
  const [snapshotLoading, setSnapshotLoading] = useState(false)
  const [onboardingHydrated, setOnboardingHydrated] = useState(false)
  const [accountsAlreadyPersisted, setAccountsAlreadyPersisted] = useState(false)
  const [step1Errors, setStep1Errors] = useState<Record<string, string>>({})

  // STEP 1 STATE: Personal & Financial Profile
  const [name, setName] = useState<string>(profile.name || '')
  const [dob, setDob] = useState<string>(profile.dob || '1995-08-15')
  const [place, setPlace] = useState<string>(profile.place || 'Mumbai, MH')
  const [monthlyIncome, setMonthlyIncome] = useState<string>(
    profile.monthly_take_home ? String(profile.monthly_take_home) : '350000'
  )
  const [retirementAge, setRetirementAge] = useState<string>(
    profile.planned_retirement_age ? String(profile.planned_retirement_age) : '55'
  )
  const [primaryGoal, setPrimaryGoal] = useState<'home' | 'fire' | 'safety' | 'wealth'>('fire')
  const savedCalculator = peekConversionIntent()

  const GOAL_OPTIONS = [
    { id: 'home' as const, label: 'Home', icon: Landmark, hint: 'Save for a home' },
    { id: 'fire' as const, label: 'FIRE', icon: Target, hint: 'Retire early' },
    { id: 'safety' as const, label: 'Safety', icon: ShieldCheck, hint: 'Emergency fund' },
    { id: 'wealth' as const, label: 'Pro', icon: PieChart, hint: 'Grow net worth' },
  ]

  const handlePreviousStep = () => {
    if (step <= 1 || saving) return
    const prev = step - 1
    setStep(prev)
    void patchOnboardingState({ current_step: prev }).catch(() => null)
  }

  const syncOnboardingStep = async (nextStep: number, stepsPatch?: Record<string, boolean>) => {
    const stepKeys = ['profile', 'accounts', 'snapshot', 'tour'] as const
    const steps_completed: Record<string, boolean> = {}
    stepKeys.forEach((key, idx) => {
      if (stepsPatch && key in stepsPatch) {
        steps_completed[key] = Boolean(stepsPatch[key])
      } else {
        steps_completed[key] = idx < nextStep - 1
      }
    })
    try {
      await patchOnboardingState({
        current_step: nextStep,
        steps_completed,
        primary_goal: primaryGoal,
      })
    } catch {
      /* non-blocking */
    }
  }

  // Calculate age from DOB
  const calculateAge = (dobString: string): number => {
    if (!dobString) return 30
    const birthDate = new Date(dobString)
    const today = new Date()
    let age = today.getFullYear() - birthDate.getFullYear()
    const m = today.getMonth() - birthDate.getMonth()
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--
    }
    return age
  }

  // STEP 2 STATE: Accounts & CSV Import Wizard (Synced with Portfolio Taxonomy)
  const [activeTab, setActiveTab] = useState<'manual' | 'csv'>('manual')
  const [mainCategory, setMainCategory] = useState<'asset' | 'liability'>('asset')
  
  // Asset & Liability Specific Fields
  const [assetCategoryKey, setAssetCategoryKey] = useState<string>('Equity')
  const [assetSubcat, setAssetSubcat] = useState<string>('Direct Stock / Shares')
  const [liabilityType, setLiabilityType] = useState<string>('home_loan')

  const [itemTitle, setItemTitle] = useState<string>('')
  const [itemAmount, setItemAmount] = useState<string>('') // Asset Value or Liability Outstanding
  const [investedValue, setInvestedValue] = useState<string>('')
  const [totalPrincipal, setTotalPrincipal] = useState<string>('')
  const [interestRate, setInterestRate] = useState<string>('')
  const [monthlyEmi, setMonthlyEmi] = useState<string>('')
  const [startDate, setStartDate] = useState<string>('2024-01-01')
  const [asOfDate, setAsOfDate] = useState<string>(new Date().toISOString().split('T')[0])
  const [lenderBank, setLenderBank] = useState<string>('')
  const [loanAccountNo, setLoanAccountNo] = useState<string>('')

  const [addedItems, setAddedItems] = useState<any[]>([])

  // CSV Wizard State
  const [csvFile, setCsvFile] = useState<File | null>(null)
  const [csvPreviewData, setCsvPreviewData] = useState<any>(null)
  const [skipDuplicates, setSkipDuplicates] = useState(true)
  const [importingCsv, setImportingCsv] = useState(false)
  const [csvImportProgress, setCsvImportProgress] = useState({ completed: 0, total: 0, pct: 0 })
  const [parsedRows, setParsedRows] = useState<any[]>([])
  const [csvHeaders, setCsvHeaders] = useState<string[]>([])
  const [dateCol, setDateCol] = useState<string>('')
  const [amountCol, setAmountCol] = useState<string>('')
  const [categoryCol, setCategoryCol] = useState<string>('')
  const [merchantCol, setMerchantCol] = useState<string>('')
  const [accountCol, setAccountCol] = useState<string>('')
  const [typeCol, setTypeCol] = useState<string>('')

  // CSV Account Conflict Resolution State
  const [unmappedSources, setUnmappedSources] = useState<string[]>([])
  const [accountResolutions, setAccountResolutions] = useState<Record<string, {
    classification: 'asset' | 'liability'
    action: 'create' | 'map' | 'skip'
    targetAccountName?: string
    new_name?: string
    main_category: string
    subcategory: string
    opening_balance?: number
    invested_value?: number
    interest_rate?: number
    original_amount?: number
    emi_amount?: number
    start_date?: string
    balance_as_of?: string
    lender_bank?: string
    loan_account_no?: string
  }>>({})

  // STEP 3 STATE: Interactive App Feature Tour Carousel
  const [tourIndex, setTourIndex] = useState<number>(0)
  const [importError, setImportError] = useState<string>('')

  const tourSlides = [
    {
      icon: Sparkles,
      badge: 'Your money',
      title: 'Spending, budget, and goals together',
      description: 'PocketFi keeps the ledger, the monthly budget, and the retirement number in one place. You add the figures, or you upload a statement and review it first.',
      color: 'from-cyan-500 to-blue-600'
    },
    {
      icon: LayoutDashboard,
      badge: 'This month',
      title: 'What is left to spend',
      description: 'The budget starts from take-home pay. Loan EMIs sit inside the living cost used for goals.',
      color: 'from-purple-500 to-indigo-600'
    },
    {
      icon: PieChart,
      badge: 'What you own',
      title: 'Cash, investments, and property',
      description: 'Accounts, holdings, and loans stay linked. Editing a loan updates the matching liability.',
      color: 'from-emerald-500 to-teal-600'
    },
    {
      icon: ArrowUpDown,
      badge: 'Bring a file',
      title: 'Review before anything is saved',
      description: 'Upload a bank statement or an investment export. PocketFi shows the rows before they change your budget or portfolio.',
      color: 'from-amber-500 to-orange-600'
    },
    {
      icon: Target,
      badge: 'A number you can explain',
      title: 'Retirement from your budget',
      description: 'The FIRE target uses your income, your budget caps, and your EMIs. It waits if age or living cost is missing.',
      color: 'from-rose-500 to-pink-600'
    },
    {
      icon: LifeBuoy,
      badge: 'Arthur',
      title: 'Questions about your own numbers',
      description: 'Arthur explains the ledger and the plan you stored. He does not move money and does not give regulated investment advice.',
      color: 'from-cyan-400 to-success'
    }
  ]

  // Handle Manual Item Addition
  const handleAddItemManual = () => {
    if (!itemTitle || !itemAmount) return
    const amt = parseFloat(itemAmount) || 0
    const ir = parseFloat(interestRate) || 0
    const emi = parseFloat(monthlyEmi) || 0
    const princ = parseFloat(totalPrincipal) || amt

    if (mainCategory === 'asset') {
      setAddedItems([
        ...addedItems,
        {
          mainCat: 'asset',
          categoryKey: assetCategoryKey,
          category: ALL_ASSET_CATEGORIES[assetCategoryKey]?.label || assetCategoryKey,
          subcategory: assetSubcat,
          title: itemTitle,
          amount: amt,
          investedValue: parseFloat(investedValue) || amt,
          asOfDate,
          interestRate: ir
        }
      ])
    } else {
      const selectedLiabObj = COMMON_LIABILITY_TYPES.find(l => l.type === liabilityType)
      setAddedItems([
        ...addedItems,
        {
          mainCat: 'liability',
          category: 'Liability',
          subcategory: selectedLiabObj?.name || 'Liability',
          title: itemTitle,
          amount: amt,
          totalPrincipal: princ,
          interestRate: ir,
          monthlyEmi: emi,
          startDate,
          asOfDate,
          lenderBank,
          loanAccountNo,
        }
      ])
    }

    setItemTitle('')
    setItemAmount('')
    setInvestedValue('')
    setTotalPrincipal('')
    setInterestRate('')
    setMonthlyEmi('')
    setLenderBank('')
    setLoanAccountNo('')
  }

  const buildDefaultAccountResolution = (unmappedSrc: string) => {
    const isLiab =
      unmappedSrc.toLowerCase().includes('card') ||
      unmappedSrc.toLowerCase().includes('loan') ||
      unmappedSrc.toLowerCase().includes('outstanding')
    const defaultMainCat = isLiab ? 'Debt' : 'Cash & Savings'
    const defaultSubcat = isLiab
      ? LIABILITY_TYPES[0]
      : getAssetSubcategories('Cash & Savings')[0] || ASSET_CATEGORIES[0]

    return {
      classification: isLiab ? 'liability' : 'asset',
      action: 'create',
      account_id: '',
      new_name: unmappedSrc,
      main_category: defaultMainCat,
      subcategory: defaultSubcat,
      account_type: isLiab ? 'credit_card' : 'bank',
      opening_balance: 0,
      invested_value: 0,
      interest_rate: 0,
      original_amount: 0,
      emi_amount: 0,
      start_date: new Date().toISOString().split('T')[0],
      due_date: new Date().toISOString().split('T')[0],
      lender_bank: '',
      loan_account_no: '',
      balance_as_of: new Date().toISOString().split('T')[0],
    }
  }

  const persistManualItem = async (item: any) => {
    if (item.mainCat === 'asset') {
      if (item.categoryKey === 'Cash & Savings') {
        await createAccount({
          name: item.title,
          type: 'bank',
          balance: item.amount,
          opening_balance: item.amount,
          balance_as_of: item.asOfDate || new Date().toISOString().split('T')[0],
        })
      } else {
        await createAsset({
          name: item.title,
          asset_class: item.subcategory,
          current_value: item.amount,
          invested_value: item.investedValue || item.amount,
          interest_rate: item.interestRate || 0,
          start_date: item.asOfDate || null,
          currency: 'INR',
        })
      }
      return
    }

    await createLiability({
      name: item.title,
      liability_type: item.subcategory,
      outstanding_amount: item.amount,
      original_amount: item.totalPrincipal || item.amount,
      interest_rate: item.interestRate || 0,
      emi_amount: item.monthlyEmi || 0,
      start_date: item.startDate || null,
      due_date: item.asOfDate || null,
      lender_bank: item.lenderBank || null,
      loan_account_no: item.loanAccountNo || null,
      currency: 'INR',
    })
  }

  const persistCsvAccountResolution = async (src: string, res: any) => {
    if (!res || res.action !== 'create') return

    if (res.classification === 'asset') {
      if (res.main_category === 'Cash & Savings') {
        await createAccount({
          name: res.new_name || src,
          type: res.account_type || 'bank',
          balance: res.opening_balance || 0,
          opening_balance: res.opening_balance || 0,
          balance_as_of: res.balance_as_of || new Date().toISOString().split('T')[0],
        })
      } else {
        await createAsset({
          name: res.new_name || src,
          asset_class: res.subcategory,
          current_value: res.opening_balance || 0,
          invested_value: res.invested_value || res.opening_balance || 0,
          interest_rate: res.interest_rate || 0,
          start_date: res.balance_as_of || null,
          currency: 'INR',
        })
      }
      return
    }

    await createLiability({
      name: res.new_name || src,
      liability_type: res.subcategory,
      outstanding_amount: res.opening_balance || 0,
      original_amount: res.original_amount || res.opening_balance || 0,
      interest_rate: res.interest_rate || 0,
      emi_amount: res.emi_amount || 0,
      start_date: res.start_date || null,
      due_date: res.due_date || null,
      lender_bank: res.lender_bank || null,
      loan_account_no: res.loan_account_no || null,
      currency: 'INR',
    })
  }

  // Handle CSV File Upload & Parse via backend preview
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setCsvFile(file)
    e.target.value = ''

    const applyPreview = (preview: any) => {
      setCsvPreviewData(preview)
      setParsedRows(preview.preview_transactions || [])
      const sources: string[] = preview.unmapped_sources || []
      setUnmappedSources(sources)
      const initialResolutions: Record<string, any> = {}
      sources.forEach((src: string) => {
        initialResolutions[src] = buildDefaultAccountResolution(src)
      })
      setAccountResolutions(initialResolutions)
    }

    try {
      applyPreview(await previewFileImport(file))
    } catch (err: any) {
      if (/\.xlsx$/i.test(file.name)) {
        alert(`Could not parse file: ${err?.response?.data?.detail || err?.message || 'Could not read spreadsheet.'}`)
        return
      }
      try {
        applyPreview(await previewCSVImport(await file.text(), file.name))
      } catch (inner: any) {
        console.error('Import preview failed:', inner)
        alert(`Could not parse file: ${inner?.response?.data?.detail || inner?.message || 'Please check the file format.'}`)
      }
    }
  }

  // Complete Step 1: Save Personal Info
  const handleNextFromStep1 = async (e: React.FormEvent) => {
    e.preventDefault()
    setStep1Errors({})
    const incomeParsed = parsePositiveMoney(monthlyIncome)
    const ageParsed = parseRetirementAge(retirementAge)
    const errors: Record<string, string> = {}
    if (incomeParsed.ok === false) errors.monthlyIncome = incomeParsed.message
    if (ageParsed.ok === false) errors.retirementAge = ageParsed.message
    if (incomeParsed.ok === false || ageParsed.ok === false) {
      setStep1Errors(errors)
      return
    }

    const monthlyTakeHome = incomeParsed.value
    const plannedRetirementAge = ageParsed.value

    setSaving(true)
    try {
      await updateUserProfile({
        name,
        dob,
        place,
        monthly_take_home: monthlyTakeHome,
        planned_retirement_age: plannedRetirementAge,
      })
      await syncOnboardingStep(2, { profile: true })
      setSaving(false)
      setStep(2)
    } catch (err: any) {
      setSaving(false)
      const detail = err?.response?.data?.detail
      const message =
        typeof detail === 'string'
          ? detail
          : Array.isArray(detail)
            ? detail.map((d: any) => d?.msg || d).join(' ')
            : 'Could not save profile. Check your inputs and try again.'
      setStep1Errors({ form: message })
    }
  }

  // Complete Step 2: Save Accounts & Imported CSV Transactions with Conflict Resolution
  const handleNextFromStep2 = async () => {
    setSaving(true)
    setImportError('')
    try {
      if (accountsAlreadyPersisted) {
        await syncOnboardingStep(3, { profile: true, accounts: true })
        setSaving(false)
        setStep(3)
        return
      }

      for (const item of addedItems) {
        await persistManualItem(item)
      }

      for (const src of unmappedSources) {
        await persistCsvAccountResolution(src, accountResolutions[src])
      }

      if (csvPreviewData?.preview_transactions?.length) {
        setImportingCsv(true)
        const finalTxs = csvPreviewData.preview_transactions
          .map((tx: any) => ({ ...tx, skip: skipDuplicates && tx.is_duplicate }))
          .filter((tx: any) => !tx.skip)

        const totalCount = finalTxs.length
        setCsvImportProgress({ completed: 0, total: totalCount, pct: 0 })

        const chunkSize = 15
        for (let i = 0; i < finalTxs.length; i += chunkSize) {
          const chunk = finalTxs.slice(i, i + chunkSize)
          await commitCSVImport(accountResolutions, chunk)
          const completed = Math.min(totalCount, i + chunk.length)
          setCsvImportProgress({
            completed,
            total: totalCount,
            pct: Math.round((completed / Math.max(1, totalCount)) * 100),
          })
        }
        setImportingCsv(false)
      }

      setSaving(false)
      await syncOnboardingStep(3, { profile: true, accounts: true })
      setAccountsAlreadyPersisted(true)
      setAddedItems([])
      setStep(3)
    } catch (err: any) {
      console.error('Onboarding step 2 save failed:', err)
      setImportError(err.response?.data?.detail || err.message || 'Failed to save accounts or import CSV.')
      setSaving(false)
      setImportingCsv(false)
    }
  }

  const handleFinishOnboarding = async () => {
    setSaving(true)
    try {
      const updated = await updateUserProfile({
        onboarding_completed: true
      })
      await patchOnboardingState({
        current_step: 4,
        steps_completed: { profile: true, accounts: true, snapshot: true, tour: true },
        primary_goal: primaryGoal,
      })
      setSaving(false)
      onComplete(updated)
    } catch (err) {
      setSaving(false)
      onComplete({ ...profile, onboarding_completed: true })
    }
  }

  const assetCategoriesList = Object.keys(ALL_ASSET_CATEGORIES)
  const currentSubcategories = getAssetSubcategories(assetCategoryKey)

  useEffect(() => {
    if (step !== 3) return
    setSnapshotLoading(true)
    fetchFinancialSnapshot()
      .then((data) => setFinancialSnapshot(data))
      .catch(() => setFinancialSnapshot(null))
      .finally(() => setSnapshotLoading(false))
  }, [step])

  useEffect(() => {
    let cancelled = false
    fetchOnboardingState()
      .then((state) => {
        if (cancelled) return
        const savedStep = Math.max(1, Math.min(4, Number(state.current_step) || 1))
        let resumeStep = savedStep
        if (state.steps_completed?.profile && savedStep < 2) {
          resumeStep = 2
        }
        if (state.steps_completed?.accounts && savedStep < 3) {
          resumeStep = 3
        }
        setStep(resumeStep)
        setAccountsAlreadyPersisted(Boolean(state.steps_completed?.accounts))
        const goal = state.primary_goal
        if (goal === 'home' || goal === 'fire' || goal === 'safety' || goal === 'wealth') {
          setPrimaryGoal(goal)
        }
      })
      .catch(() => {
        /* first visit — keep defaults */
      })
      .finally(() => {
        if (!cancelled) setOnboardingHydrated(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const stepTitle =
    step === 1
      ? 'Who you are'
      : step === 2
        ? 'This month’s money'
        : step === 3
          ? 'Your first number'
          : 'How the app helps'

  const stepSubtitle =
    step === 1
      ? 'Income, age, and the age you plan to stop working. Goals use these.'
      : step === 2
        ? 'Add one account, or upload one file. You can skip the rest and add it later.'
        : step === 3
          ? 'Net worth from what you just entered. Illustrative until a statement is confirmed.'
          : 'A short look at budget, portfolio, and goals. Setup stays open until you finish it.'

  return (
    <div
      className="pf-onboarding-backdrop fixed inset-0 z-[var(--z-overlay)] bg-black/85 backdrop-blur-xl font-sans flex items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pf-onboarding-title"
    >
      <div className="pf-onboarding-shell mx-auto flex h-[100dvh] max-h-[100dvh] w-full max-w-3xl flex-col sm:h-auto sm:max-h-[92vh]">
        <GlassCard
          elevated
          className="pf-onboarding-card !p-0 relative flex min-h-0 flex-1 flex-col overflow-hidden border border-brand/30 sm:rounded-3xl sm:shadow-2xl"
        >
          <header className="flex-shrink-0 border-b border-border-subtle bg-surface px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:px-8 sm:pt-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand-muted border border-brand/40 text-brand flex items-center justify-center font-extrabold text-sm flex-shrink-0">
                {step} / 4
              </div>
              <div className="min-w-0 flex-1">
                <h2 id="pf-onboarding-title" className="text-base sm:text-lg font-extrabold pf-text truncate">
                  {stepTitle}
                </h2>
                <p className="text-[11px] sm:text-xs pf-text-muted leading-snug">{stepSubtitle}</p>
              </div>
              <div className="flex flex-shrink-0 items-center gap-1">
                {onDismiss && (
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="hidden sm:inline text-xs font-bold text-brand hover:underline min-h-[44px] px-2"
                  >
                    Skip for now — we’ll ask again next visit
                  </button>
                )}
                {onDismiss && (
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="p-2.5 rounded-lg hover:bg-surface-muted pf-text-muted hover:pf-text min-h-[44px] min-w-[44px] flex items-center justify-center"
                    title="Close"
                    aria-label="Close onboarding"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 flex-1">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className={`h-2 flex-1 max-w-10 rounded-full transition-all ${step >= n ? 'bg-brand' : 'bg-white/10'}`}
                  />
                ))}
              </div>
              {onDismiss && (
                <button
                  type="button"
                  onClick={onDismiss}
                  className="sm:hidden text-xs font-bold text-brand min-h-[44px] px-1 whitespace-nowrap"
                >
                  Skip — ask again next visit
                </button>
              )}
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-8 sm:py-5 pb-8">
            {!onboardingHydrated && (
              <p className="text-center text-xs pf-text-muted py-6">Restoring your onboarding progress…</p>
            )}

            {importError && (
              <div className="mb-4 p-3 rounded-xl bg-danger-muted border border-danger-border text-danger text-xs">
                {importError}
              </div>
            )}

        {/* STEP 1: PERSONAL & FINANCIAL DEMOGRAPHICS FORM */}
        {onboardingHydrated && step === 1 && (
          <form id="pf-onboarding-step1" onSubmit={handleNextFromStep1} className="space-y-4 text-xs font-sans">
            {step1Errors.form && (
              <div className="p-3 rounded-xl bg-danger-muted border border-danger-border text-danger text-xs">
                {step1Errors.form}
              </div>
            )}
            <div>
              <p className="pf-section-label mb-2">What are you building toward?</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {GOAL_OPTIONS.map((goal) => {
                  const Icon = goal.icon
                  const selected = primaryGoal === goal.id
                  return (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => setPrimaryGoal(goal.id)}
                      className={`p-3 rounded-xl border text-left transition-all touch-manipulation min-h-[72px] ${
                        selected ? 'border-brand bg-brand-bg ring-2 ring-brand/30' : 'border-border-subtle bg-surface-muted hover:border-brand/40'
                      }`}
                    >
                      <Icon className={`w-4 h-4 mb-1.5 ${selected ? 'text-brand' : 'pf-text-muted'}`} />
                      <p className="font-bold pf-text text-xs">{goal.label}</p>
                      <p className="text-[10px] pf-text-muted mt-0.5 leading-tight">{goal.hint}</p>
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block pf-text-muted mb-1 font-mono">Full Name *</label>
                <div className="relative">
                  <User className="w-4 h-4 text-brand absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aswath"
                    className="w-full pl-9 p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text placeholder:pf-text-muted focus:outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div>
                <label className="block pf-text-muted mb-1 font-mono">
                  Date of Birth (Age: <span className="text-brand font-bold">{calculateAge(dob)} yrs</span>) *
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-brand absolute left-3 top-3" />
                  <input
                    type="date"
                    required
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="pf-onboarding-field w-full pl-9 p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text focus:outline-none focus:border-brand font-mono max-w-full"
                  />
                </div>
              </div>

              <div>
                <label className="block pf-text-muted mb-1 font-mono">City / Location *</label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-brand absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={place}
                    onChange={(e) => setPlace(e.target.value)}
                    placeholder="e.g. Mumbai, MH"
                    className="w-full pl-9 p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text placeholder:pf-text-muted focus:outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div>
                {savedCalculator?.payload && (
                  <p className="mb-2 text-[11px] pf-text-secondary">
                    From the calculator
                    {savedCalculator.payload.monthly_sip ? `: monthly SIP ₹${Number(savedCalculator.payload.monthly_sip).toLocaleString('en-IN')}` : ''}
                    {savedCalculator.payload.fire_number ? `: retirement target ₹${Number(savedCalculator.payload.fire_number).toLocaleString('en-IN')}` : ''}
                    . Saving this step is what updates the budget.
                  </p>
                )}
                <label className="block pf-text-muted mb-1 font-mono">Monthly Gross Income (₹ Inflow) *</label>
                <div className="relative">
                  <IndianRupee className="w-4 h-4 text-brand absolute left-3 top-3" />
                  <input
                    type="number"
                    required
                    min={1}
                    step="0.01"
                    inputMode="decimal"
                    value={monthlyIncome}
                    onChange={(e) => {
                      setMonthlyIncome(e.target.value)
                      if (step1Errors.monthlyIncome) {
                        setStep1Errors((prev) => {
                          const next = { ...prev }
                          delete next.monthlyIncome
                          return next
                        })
                      }
                    }}
                    placeholder="350000"
                    className="pf-onboarding-field w-full pl-9 p-2.5 rounded-xl bg-brand-muted border border-brand/40 text-brand font-mono font-bold focus:outline-none focus:border-brand"
                  />
                </div>
                {step1Errors.monthlyIncome && (
                  <p className="mt-1 text-[11px] text-danger">{step1Errors.monthlyIncome}</p>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block pf-text-muted mb-1 font-mono">Planned Retirement Age (FIRE Goal Horizon) *</label>
                <div className="relative">
                  <Target className="w-4 h-4 text-brand absolute left-3 top-3" />
                  <input
                    type="number"
                    required
                    min="35"
                    max="75"
                    value={retirementAge}
                    onChange={(e) => {
                      setRetirementAge(e.target.value)
                      if (step1Errors.retirementAge) {
                        setStep1Errors((prev) => {
                          const next = { ...prev }
                          delete next.retirementAge
                          return next
                        })
                      }
                    }}
                    placeholder="55"
                    className="pf-onboarding-field w-full pl-9 p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono focus:outline-none focus:border-brand"
                  />
                </div>
                {step1Errors.retirementAge && (
                  <p className="mt-1 text-[11px] text-danger">{step1Errors.retirementAge}</p>
                )}
              </div>
            </div>
          </form>
        )}

        {/* STEP 2: ACCOUNTS SETUP & EXACT CSV CONFLICT RESOLUTION WIZARD */}
        {onboardingHydrated && step === 2 && (
          <div className="space-y-5 text-xs font-sans">
            {/* Tab Selection: Manual Accounts vs CSV Import Wizard */}
            <div className="flex items-center gap-3 border-b border-border-subtle pb-3">
              <button
                type="button"
                onClick={() => setActiveTab('manual')}
                className={`px-4 py-2 rounded-xl font-bold flex items-center gap-2 transition-all cursor-pointer ${
                  activeTab === 'manual' ? 'bg-brand text-brand-foreground' : 'bg-surface-muted pf-text-muted hover:pf-text'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>Add Assets & Liabilities Manually</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('csv')}
                className={`px-4 py-2 rounded-xl font-bold flex items-center gap-2 transition-all cursor-pointer ${
                  activeTab === 'csv' ? 'bg-brand text-brand-foreground' : 'bg-surface-muted pf-text-muted hover:pf-text'
                }`}
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Import CSV Bank Statement</span>
              </button>
            </div>

            {/* TAB A: TWO-TIER MANUAL ASSETS & LIABILITIES CREATION */}
            {activeTab === 'manual' ? (
              <div className="space-y-4">
                {/* Main Category Toggle: Assets vs Liabilities */}
                <div className="grid grid-cols-2 gap-3 p-1 rounded-xl bg-surface-muted border border-border-subtle">
                  <button
                    type="button"
                    onClick={() => setMainCategory('asset')}
                    className={`py-2 rounded-lg font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      mainCategory === 'asset' ? 'bg-emerald-500 text-black shadow' : 'pf-text-muted hover:pf-text'
                    }`}
                  >
                    <Landmark className="w-4 h-4" />
                    <span>Assets (Wealth & Inflow)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMainCategory('liability')}
                    className={`py-2 rounded-lg font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      mainCategory === 'liability' ? 'bg-rose-500 text-white shadow' : 'pf-text-muted hover:pf-text'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Liabilities (Loans & Debts)</span>
                  </button>
                </div>

                {/* Parameters Form Card */}
                <div className="p-4 rounded-2xl bg-surface-muted/40 border border-border-subtle space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {mainCategory === 'asset' ? (
                    <>
                      <div>
                        <label className="block pf-text-muted mb-1 font-mono">Asset Category *</label>
                        <select
                          value={assetCategoryKey}
                          onChange={(e) => {
                            setAssetCategoryKey(e.target.value)
                            const sub = getAssetSubcategories(e.target.value)[0] || ''
                            setAssetSubcat(sub)
                          }}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text"
                        >
                          {assetCategoriesList.map(cat => (
                            <option key={cat} value={cat} className="bg-[#1c1c1e]">{ALL_ASSET_CATEGORIES[cat].label}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block pf-text-muted mb-1 font-mono">Asset Subcategory *</label>
                        <select
                          value={assetSubcat}
                          onChange={(e) => setAssetSubcat(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text"
                        >
                          {currentSubcategories.map(sub => (
                            <option key={sub} value={sub} className="bg-[#1c1c1e]">{sub}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block pf-text-muted mb-1 font-mono">Account / Asset Title *</label>
                        <input
                          type="text"
                          value={itemTitle}
                          onChange={(e) => setItemTitle(e.target.value)}
                          placeholder="e.g. HDFC Bank / Zerodha Portfolio"
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text"
                        />
                      </div>

                      <div>
                        <label className="block pf-text-muted mb-1 font-mono">Current Asset Value (₹) *</label>
                        <input
                          type="number"
                          value={itemAmount}
                          onChange={(e) => setItemAmount(e.target.value)}
                          placeholder="e.g. 450000"
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        />
                      </div>

                      <div>
                        <label className="block pf-text-muted mb-1 font-mono">Amount Deposited / Invested (₹)</label>
                        <input
                          type="number"
                          value={investedValue}
                          onChange={(e) => setInvestedValue(e.target.value)}
                          placeholder="Total deposits"
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        />
                      </div>

                      <div>
                        <label className="block pf-text-muted mb-1 font-mono">Interest Rate (% p.a.)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={interestRate}
                          onChange={(e) => setInterestRate(e.target.value)}
                          placeholder="e.g. 7.5"
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        />
                      </div>

                      <div>
                        <label className="block pf-text-muted mb-1 font-mono">Balance As Of Date</label>
                        <input
                          type="date"
                          value={asOfDate}
                          onChange={(e) => setAsOfDate(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label className="block pf-text-muted mb-1 font-mono">Liability / Loan Type *</label>
                        <select
                          value={liabilityType}
                          onChange={(e) => setLiabilityType(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text"
                        >
                          {COMMON_LIABILITY_TYPES.map(l => (
                            <option key={l.type} value={l.type} className="bg-[#1c1c1e]">{l.name}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block pf-text-muted mb-1 font-mono">Liability Title / Account *</label>
                        <input
                          type="text"
                          value={itemTitle}
                          onChange={(e) => setItemTitle(e.target.value)}
                          placeholder="e.g. SBI Home Loan / HDFC Credit Card"
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text"
                        />
                      </div>

                      <div>
                        <label className="block text-danger mb-1 font-mono font-bold">Current Outstanding Amount (₹) *</label>
                        <input
                          type="number"
                          value={itemAmount}
                          onChange={(e) => setItemAmount(e.target.value)}
                          placeholder="e.g. 3500000"
                          className="w-full p-2.5 rounded-xl bg-danger-muted border border-danger-border text-danger font-mono font-bold"
                        />
                      </div>

                      <div>
                        <label className="block pf-text-muted mb-1 font-mono">Interest Rate (% p.a.) *</label>
                        <input
                          type="number"
                          step="0.1"
                          value={interestRate}
                          onChange={(e) => setInterestRate(e.target.value)}
                          placeholder="e.g. 8.5"
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        />
                      </div>

                      <div>
                        <label className="block pf-text-muted mb-1 font-mono">Monthly EMI (₹)</label>
                        <input
                          type="number"
                          value={monthlyEmi}
                          onChange={(e) => setMonthlyEmi(e.target.value)}
                          placeholder="Monthly payment"
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        />
                      </div>

                      <div>
                        <label className="block pf-text-muted mb-1 font-mono">Principal Amount (Original ₹)</label>
                        <input
                          type="number"
                          value={totalPrincipal}
                          onChange={(e) => setTotalPrincipal(e.target.value)}
                          placeholder="Original loan amount"
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        />
                      </div>

                      <div>
                        <label className="block pf-text-muted mb-1 font-mono">Start Date *</label>
                        <input
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        />
                      </div>

                      <div>
                        <label className="block pf-text-muted mb-1 font-mono">Balance As Of Date</label>
                        <input
                          type="date"
                          value={asOfDate}
                          onChange={(e) => setAsOfDate(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        />
                      </div>

                      <div>
                        <label className="block pf-text-muted mb-1 font-mono">Lender / Bank</label>
                        <input
                          type="text"
                          value={lenderBank}
                          onChange={(e) => setLenderBank(e.target.value)}
                          placeholder="e.g. SBI, HDFC"
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text"
                        />
                      </div>

                      <div>
                        <label className="block pf-text-muted mb-1 font-mono">Loan Account No.</label>
                        <input
                          type="text"
                          value={loanAccountNo}
                          onChange={(e) => setLoanAccountNo(e.target.value)}
                          placeholder="e.g. GL20250101"
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        />
                      </div>
                    </>
                  )}
                  </div>
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={handleAddItemManual}
                      className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-brand text-brand-foreground font-bold hover:brightness-110 cursor-pointer flex items-center justify-center gap-2 text-xs shadow-md min-h-[44px]"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add {mainCategory === 'asset' ? 'Asset' : 'Liability'} Item</span>
                    </button>
                  </div>
                </div>

                {/* Added Items List */}
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {addedItems.map((item, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-surface-muted border border-border-subtle flex items-center justify-between">
                      <div>
                        <p className="font-bold pf-text flex items-center gap-2">
                          <span>{item.title}</span>
                          <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono uppercase ${
                            item.mainCat === 'asset' ? 'bg-success-muted border border-success-border text-success' : 'bg-danger-muted border border-danger-border text-danger'
                          }`}>
                            {item.mainCat}
                          </span>
                        </p>
                        <p className="text-[10px] pf-text-muted font-mono">{item.category} • {item.subcategory}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`font-mono font-bold ${item.mainCat === 'asset' ? 'text-success' : 'text-danger'}`}>
                          ₹{item.amount.toLocaleString('en-IN')}
                        </span>
                        <button
                          type="button"
                          onClick={() => setAddedItems(addedItems.filter((_, i) => i !== idx))}
                          className="text-danger hover:text-danger cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* TAB B: EXACT REFERENCE CSV ACCOUNT CONFLICT RESOLUTION WIZARD */
              <div className="space-y-4 font-sans">
                <div className="p-4 rounded-xl bg-brand-muted border border-brand/30 text-center space-y-2">
                  <Upload className="w-6 h-6 text-brand mx-auto" />
                  <p className="font-bold pf-text text-xs">Upload Bank Statement CSV</p>
                  <input
                    type="file"
                    accept=".csv,.tsv,.txt,.xlsx"
                    onChange={handleFileUpload}
                    className="block w-full text-xs pf-text-muted file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-brand text-brand-foreground file:text-[#0f172a] hover:file:brightness-110 cursor-pointer"
                  />
                </div>

                {/* EXACT REFERENCE CSV ACCOUNT CONFLICT RESOLUTION WIZARD PANEL */}
                {parsedRows.length > 0 && (
                  <div className="space-y-4 border border-border-subtle p-4 rounded-2xl bg-surface-muted">
                    <div className="border-b border-border-subtle pb-3">
                      <h3 className="text-base font-bold pf-text flex items-center gap-2">
                        <Upload className="w-4 h-4 text-brand" />
                        CSV Account Conflict Resolution Wizard
                      </h3>
                      <p className="text-xs pf-text-muted">
                        {parsedRows.length} transactions ready to import • {unmappedSources.length} unmapped accounts detected
                        {csvPreviewData?.preview_transactions?.filter((t: any) => t.is_duplicate).length
                          ? ` • ${csvPreviewData.preview_transactions.filter((t: any) => t.is_duplicate).length} possible duplicates`
                          : ''}
                      </p>
                    </div>

                    <label className="flex items-center gap-2 text-xs pf-text-muted cursor-pointer">
                      <input
                        type="checkbox"
                        checked={skipDuplicates}
                        onChange={(e) => setSkipDuplicates(e.target.checked)}
                        className="rounded border-border"
                      />
                      Skip duplicate transactions during import
                    </label>

                    {importingCsv && (
                      <div className="text-xs font-mono text-brand">
                        Importing CSV: {csvImportProgress.completed}/{csvImportProgress.total} ({csvImportProgress.pct}%)
                      </div>
                    )}

                    <div className="p-3 rounded-xl bg-warning-muted border border-warning-border text-warning flex items-center gap-2 text-xs">
                      <AlertTriangle className="w-4 h-4 flex-shrink-0 text-warning" />
                      <span>Map unmapped CSV accounts to existing accounts or configure rich details for new creation.</span>
                    </div>

                    <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
                      {unmappedSources.map((unmappedSrc: string) => (
                        <AccountResolutionForm
                          key={unmappedSrc}
                          unmappedSrc={unmappedSrc}
                          resolution={(accountResolutions[unmappedSrc] || buildDefaultAccountResolution(unmappedSrc)) as any}
                          existingAccounts={[]}
                          onChange={(patch) =>
                            (setAccountResolutions as any)(((prev: any) => ({
                              ...prev,
                              [unmappedSrc]: { ...(prev[unmappedSrc] || buildDefaultAccountResolution(unmappedSrc)), ...patch },
                            })))
                          }
                        />
                      ))}

                    </div>
                  </div>
                )}
              </div>
            )}

            {accountsAlreadyPersisted && (
              <p className="text-[11px] pf-text-muted">
                Accounts from your last session are already saved. Continue to your snapshot or add more in Portfolio later.
              </p>
            )}
          </div>
        )}

        {/* STEP 3: FINANCIAL SNAPSHOT */}
        {onboardingHydrated && step === 3 && (
          <div className="space-y-5 text-xs font-sans">
            {snapshotLoading ? (
              <p className="text-center pf-text-muted py-8">Calculating your financial snapshot…</p>
            ) : financialSnapshot ? (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 font-mono">
                  <div className="p-3 rounded-xl bg-surface-muted border border-border-subtle">
                    <p className="text-[10px] pf-text-muted uppercase">Net Worth</p>
                    <p className="text-lg font-extrabold text-success">{formatINR(financialSnapshot.net_worth || 0)}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-surface-muted border border-border-subtle">
                    <p className="text-[10px] pf-text-muted uppercase">Monthly Surplus</p>
                    <p className="text-lg font-extrabold text-brand">{formatINR(financialSnapshot.monthly_surplus || 0)}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-surface-muted border border-border-subtle">
                    <p className="text-[10px] pf-text-muted uppercase">PocketFi Score</p>
                    <p className="text-lg font-extrabold text-primary">{financialSnapshot.health_score?.score ?? 0}/100</p>
                  </div>
                  <div className="p-3 rounded-xl bg-surface-muted border border-border-subtle">
                    <p className="text-[10px] pf-text-muted uppercase">Savings Rate</p>
                    <p className="text-lg font-extrabold pf-text">{financialSnapshot.savings_rate_pct ?? 0}%</p>
                  </div>
                  <div className="p-3 rounded-xl bg-surface-muted border border-border-subtle">
                    <p className="text-[10px] pf-text-muted uppercase">Emergency Fund</p>
                    <p className="text-lg font-extrabold text-warning">{financialSnapshot.emergency_fund_months ?? 0} mo</p>
                  </div>
                  <div className="p-3 rounded-xl bg-surface-muted border border-border-subtle">
                    <p className="text-[10px] pf-text-muted uppercase">FIRE Target</p>
                    <p className="text-lg font-extrabold text-danger">{formatINR(financialSnapshot.fire_number_standard || 0)}</p>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-ai-muted border border-ai-border text-ai">
                  <p className="font-bold text-ai mb-1 flex items-center gap-1.5"><Sparkles className="w-4 h-4" /> Arthur&apos;s first recommendation</p>
                  <p className="text-[11px] leading-relaxed">{financialSnapshot.arthur_first_insight}</p>
                </div>
              </>
            ) : (
              <p className="text-center pf-text-muted py-8">Could not load snapshot. You can continue to the tour.</p>
            )}
          </div>
        )}

        {/* STEP 4: INTERACTIVE APP FEATURE TOUR (FINBOOM CAROUSEL PATTERN) */}
        {onboardingHydrated && step === 4 && (
          <div className="space-y-6 text-xs font-sans text-center">
            {/* Tour Slide Display */}
            {(() => {
              const currentSlide = tourSlides[tourIndex]
              const IconComp = currentSlide.icon
              return (
                <div className="p-8 rounded-2xl bg-gradient-to-b from-white/[0.08] to-white/[0.02] border border-border-subtle space-y-4 relative overflow-hidden">
                  <div className={`w-16 h-16 rounded-2xl bg-gradient-to-tr ${currentSlide.color} text-white flex items-center justify-center mx-auto shadow-xl`}>
                    <IconComp className="w-8 h-8" />
                  </div>

                  <div>
                    <span className="text-[10px] font-mono uppercase px-2.5 py-1 rounded-full bg-brand-muted border border-brand-border text-brand border border-brand/30">
                      {currentSlide.badge}
                    </span>
                    <h3 className="text-xl font-extrabold pf-text mt-2">{currentSlide.title}</h3>
                    <p className="text-xs pf-text-muted max-w-md mx-auto leading-relaxed mt-1">
                      {currentSlide.description}
                    </p>
                  </div>
                </div>
              )
            })()}

            <div className="flex items-center justify-center gap-1.5 pt-2">
              {tourSlides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setTourIndex(idx)}
                  aria-label={`Tour slide ${idx + 1}`}
                  className={`h-2.5 rounded-full transition-all cursor-pointer min-w-[10px] min-h-[10px] ${
                    tourIndex === idx ? 'bg-brand w-6' : 'bg-white/20 w-2.5'
                  }`}
                />
              ))}
            </div>
          </div>
        )}
          </div>

          <footer className="flex-shrink-0 border-t border-border-subtle px-4 py-3 sm:px-8 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-surface/95 backdrop-blur-sm">
            {step === 1 && onboardingHydrated && (
              <div className="flex justify-end">
                <button
                  type="submit"
                  form="pf-onboarding-step1"
                  disabled={saving}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-brand text-brand-foreground font-bold text-xs hover:brightness-110 transition-all shadow-lg flex items-center justify-center gap-2 min-h-[48px]"
                >
                  <span>{saving ? 'Saving Info...' : 'Continue'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
            {step === 2 && onboardingHydrated && (
              <div className="flex justify-between gap-2">
                <button
                  type="button"
                  onClick={handlePreviousStep}
                  className="px-4 py-3 rounded-xl bg-surface-muted pf-text font-bold text-xs min-h-[48px] min-w-[44px]"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={handleNextFromStep2}
                  disabled={saving}
                  className="flex-1 sm:flex-none px-6 py-3 rounded-xl bg-brand text-brand-foreground font-bold text-xs hover:brightness-110 shadow-lg flex items-center justify-center gap-2 min-h-[48px]"
                >
                  <span>{saving ? 'Importing Data...' : 'Save & View Snapshot'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
            {step === 3 && onboardingHydrated && (
              <div className="flex justify-between gap-2">
                <button
                  type="button"
                  onClick={handlePreviousStep}
                  className="px-4 py-3 rounded-xl bg-surface-muted pf-text font-bold text-xs min-h-[48px] min-w-[44px]"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await syncOnboardingStep(4, { profile: true, accounts: true, snapshot: true })
                    setStep(4)
                  }}
                  className="flex-1 sm:flex-none px-6 py-3 rounded-xl bg-brand text-brand-foreground font-bold text-xs min-h-[48px]"
                >
                  Continue to Tour
                </button>
              </div>
            )}
            {step === 4 && onboardingHydrated && (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={handlePreviousStep}
                  className="px-4 py-3 rounded-xl bg-surface-muted pf-text font-bold text-xs min-h-[48px] w-full sm:w-auto sm:min-w-[44px]"
                >
                  ← Back
                </button>
                <div className="flex gap-2 w-full sm:w-auto sm:flex-1 sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setTourIndex(Math.max(0, tourIndex - 1))}
                    disabled={tourIndex === 0}
                    className="flex-1 sm:flex-none px-4 py-3 rounded-xl bg-surface-muted pf-text font-bold text-xs min-h-[48px] disabled:opacity-40"
                  >
                    Previous slide
                  </button>
                  {tourIndex < tourSlides.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setTourIndex(tourIndex + 1)}
                      className="flex-1 sm:flex-none px-6 py-3 rounded-xl bg-brand text-brand-foreground font-bold text-xs min-h-[48px]"
                    >
                      Next slide
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleFinishOnboarding}
                      disabled={saving}
                      className="flex-1 sm:flex-none px-6 py-3 rounded-xl bg-emerald-500 text-black font-bold text-xs min-h-[48px] flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                      <span>{saving ? 'Launching...' : 'Get Started'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </footer>
        </GlassCard>
      </div>
    </div>
  )
}
