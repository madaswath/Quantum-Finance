import React, { useState, useEffect } from 'react'
import { GlassCard } from './GlassCard'
import { 
  Sparkles, User, Calendar, MapPin, IndianRupee, Target, ArrowRight, CheckCircle2, 
  Upload, FileSpreadsheet, Plus, Trash2, ChevronLeft, ChevronRight, LayoutDashboard, 
  PieChart, ArrowUpDown, Sliders, ShieldCheck, LifeBuoy, X, Check, FileText, Landmark, CreditCard, Percent, Clock, AlertTriangle, RefreshCw
} from 'lucide-react'
import { UserProfile } from '../types'
import { updateUserProfile, createAccount, createAsset, createLiability, previewCSVImport, commitCSVImport, fetchFinancialSnapshot, patchOnboardingState } from '../services/api'
import { formatINR } from '../utils/formatCurrency'
import { ALL_ASSET_CATEGORIES, COMMON_LIABILITY_TYPES, ASSET_CATEGORIES, LIABILITY_TYPES, getAssetSubcategories, getAssetSubcategoryGroups } from '../utils/taxonomy'
import { GroupedSelectOptions } from './TaxonomySelectOptions'
import { AccountResolutionForm } from './AccountResolutionForm'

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

  const GOAL_OPTIONS = [
    { id: 'home' as const, label: 'Home', icon: Landmark, hint: 'Save for a home' },
    { id: 'fire' as const, label: 'FIRE', icon: Target, hint: 'Retire early' },
    { id: 'safety' as const, label: 'Safety', icon: ShieldCheck, hint: 'Emergency fund' },
    { id: 'wealth' as const, label: 'Wealth', icon: PieChart, hint: 'Grow net worth' },
  ]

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
      badge: 'Welcome to PocketFi',
      title: 'Your Financial Operating System',
      description: 'PocketFi transforms complex multi-account finances into liquid-glass real-time intelligence.',
      color: 'from-cyan-500 to-blue-600'
    },
    {
      icon: LayoutDashboard,
      badge: 'Executive Dashboard',
      title: 'Realtime Portfolio & Run-Rate',
      description: 'Track net worth, monthly salary inflows, and live category expense run-rates at a glance.',
      color: 'from-purple-500 to-indigo-600'
    },
    {
      icon: PieChart,
      badge: 'Asset & Debt Ledger',
      title: 'Integrated Asset Allocation',
      description: 'Monitor stock holdings, mutual funds, gold, real estate, and active EMI liabilities.',
      color: 'from-emerald-500 to-teal-600'
    },
    {
      icon: ArrowUpDown,
      badge: 'Automated Ledger',
      title: 'Transaction Tracker & Parser',
      description: 'Categorize spending automatically with integrated SMS and CSV statement parsing wizards.',
      color: 'from-amber-500 to-orange-600'
    },
    {
      icon: Target,
      badge: 'FIRE Goal Calculator',
      title: 'Retirement Horizon Tracker',
      description: 'Project financial independence targets based on your planned retirement age and corpus.',
      color: 'from-rose-500 to-pink-600'
    },
    {
      icon: LifeBuoy,
      badge: 'Arthur AI Assistant',
      title: '24/7 Fiduciary Advisor',
      description: 'Ask Arthur AI anything about budget allocation, tax planning, and investment strategies.',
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

    const reader = new FileReader()
    reader.onload = async (event) => {
      const text = event.target?.result as string
      if (!text) return

      try {
        const preview = await previewCSVImport(text)
        setCsvPreviewData(preview)
        setParsedRows(preview.preview_transactions || [])

        const sources: string[] = preview.unmapped_sources || []
        setUnmappedSources(sources)

        const initialResolutions: Record<string, any> = {}
        sources.forEach((src: string) => {
          initialResolutions[src] = buildDefaultAccountResolution(src)
        })
        setAccountResolutions(initialResolutions)
      } catch (err: any) {
        console.error('CSV preview failed:', err)
        const detail = err?.response?.data?.detail || err?.message || 'Please check the file format and ensure it includes a header row.'
        alert(`Could not parse CSV: ${detail}`)
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  // Complete Step 1: Save Personal Info
  const handleNextFromStep1 = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await updateUserProfile({
        name,
        dob,
        place,
        monthly_take_home: parseFloat(monthlyIncome) || 350000,
        planned_retirement_age: parseFloat(retirementAge) || 55
      })
      setSaving(false)
      setStep(2)
    } catch (err) {
      setSaving(false)
      setStep(2)
    }
  }

  // Complete Step 2: Save Accounts & Imported CSV Transactions with Conflict Resolution
  const handleNextFromStep2 = async () => {
    setSaving(true)
    setImportError('')
    try {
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

  return (
    <div className="fixed inset-0 z-[var(--z-overlay)] flex items-center justify-center p-4 bg-black/85 backdrop-blur-xl font-sans overflow-y-auto">
      <GlassCard elevated className="w-full max-w-3xl p-8 border border-brand/30 shadow-2xl relative my-8">
        
        {/* STEP PROGRESS HEADER */}
        <div className="flex items-center justify-between border-b border-border-subtle pb-5 mb-6 relative">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-muted border border-brand-border border border-brand/40 text-brand flex items-center justify-center font-extrabold text-sm">
              {step} / 4
            </div>
            <div>
              <h2 className="text-lg font-extrabold pf-text">
                {step === 1
                  ? 'Personal & Financial Profile'
                  : step === 2
                    ? 'Connect Your Money'
                    : step === 3
                      ? 'Your Financial Snapshot'
                      : 'Interactive App Tour'}
              </h2>
              <p className="text-xs pf-text-muted">
                {step === 1
                  ? 'Step 1: Set your demographics & FIRE horizon'
                  : step === 2
                    ? 'Step 2: Add accounts, assets, liabilities, or import CSV'
                    : step === 3
                      ? 'Step 3: PocketFi calculates your wealth baseline'
                      : 'Step 4: Discover PocketFi features'}
              </p>
            </div>
          </div>

          {/* Progress Indicators */}
          <div className="flex items-center gap-1.5">
            <div className={`w-8 h-2 rounded-full transition-all ${step >= 1 ? 'bg-brand text-brand-foreground' : 'bg-white/10'}`} />
            <div className={`w-8 h-2 rounded-full transition-all ${step >= 2 ? 'bg-brand text-brand-foreground' : 'bg-white/10'}`} />
            <div className={`w-8 h-2 rounded-full transition-all ${step >= 3 ? 'bg-brand text-brand-foreground' : 'bg-white/10'}`} />
            <div className={`w-8 h-2 rounded-full transition-all ${step >= 4 ? 'bg-brand text-brand-foreground' : 'bg-white/10'}`} />
          </div>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="text-xs font-bold text-brand hover:underline pf-touch-target px-2"
            >
              Skip for now
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="p-2 rounded-lg hover:bg-surface-muted pf-text-muted hover:pf-text pf-touch-target"
              title="Close"
              aria-label="Close onboarding"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {importError && (
          <div className="mb-4 p-3 rounded-xl bg-danger-muted border border-danger-border border border-danger-border text-danger text-xs">
            {importError}
          </div>
        )}

        {/* STEP 1: PERSONAL & FINANCIAL DEMOGRAPHICS FORM */}
        {step === 1 && (
          <form onSubmit={handleNextFromStep1} className="space-y-4 text-xs font-sans">
            <div>
              <p className="pf-section-label mb-2">What are you building toward?</p>
              <div className="grid grid-cols-2 gap-3">
                {GOAL_OPTIONS.map((goal) => {
                  const Icon = goal.icon
                  const selected = primaryGoal === goal.id
                  return (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => setPrimaryGoal(goal.id)}
                      className={`p-4 rounded-xl border text-left transition-all touch-manipulation min-h-[88px] ${
                        selected ? 'border-brand bg-brand-bg ring-2 ring-brand/30' : 'border-border-subtle bg-surface-muted'
                      }`}
                    >
                      <Icon className={`w-5 h-5 mb-2 ${selected ? 'text-brand' : 'pf-text-muted'}`} />
                      <p className="font-bold pf-text">{goal.label}</p>
                      <p className="text-[10px] pf-text-muted mt-0.5">{goal.hint}</p>
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                    className="w-full pl-9 p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text focus:outline-none focus:border-brand font-mono"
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
                <label className="block pf-text-muted mb-1 font-mono">Monthly Gross Income (₹ Inflow) *</label>
                <div className="relative">
                  <IndianRupee className="w-4 h-4 text-brand absolute left-3 top-3" />
                  <input
                    type="number"
                    required
                    value={monthlyIncome}
                    onChange={(e) => setMonthlyIncome(e.target.value)}
                    placeholder="350000"
                    className="w-full pl-9 p-2.5 rounded-xl bg-brand-muted border border-brand/40 text-brand font-mono font-bold focus:outline-none focus:border-brand"
                  />
                </div>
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
                    onChange={(e) => setRetirementAge(e.target.value)}
                    placeholder="55"
                    className="w-full pl-9 p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono focus:outline-none focus:border-brand"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 flex justify-between gap-2">
              <span />
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-3 rounded-xl bg-brand text-brand-foreground font-bold text-xs hover:brightness-110 transition-all shadow-lg flex items-center gap-2 cursor-pointer min-h-[44px]"
              >
                <span>{saving ? 'Saving Info...' : 'Continue'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {/* STEP 2: ACCOUNTS SETUP & EXACT CSV CONFLICT RESOLUTION WIZARD */}
        {step === 2 && (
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

                {/* Parameters Grid */}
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

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleAddItemManual}
                    className="px-6 py-2.5 rounded-xl bg-emerald-500 text-black font-bold hover:bg-emerald-400 cursor-pointer flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add {mainCategory === 'asset' ? 'Asset' : 'Liability'} Item</span>
                  </button>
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
                    accept=".csv"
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

            <div className="pt-4 flex justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2.5 rounded-xl bg-white/10 pf-text font-bold text-xs hover:bg-white/20 cursor-pointer"
              >
                ← Back
              </button>

              <button
                type="button"
                onClick={handleNextFromStep2}
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-brand text-brand-foreground font-bold text-xs hover:brightness-110 transition-all shadow-lg flex items-center gap-2 cursor-pointer"
              >
                <span>{saving ? 'Importing Data...' : 'Save & View Snapshot'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: FINANCIAL SNAPSHOT */}
        {step === 3 && (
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
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setStep(4)} className="px-6 py-2.5 rounded-xl bg-brand text-brand-foreground font-bold">
                Continue to Tour
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: INTERACTIVE APP FEATURE TOUR (FINBOOM CAROUSEL PATTERN) */}
        {step === 4 && (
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

            {/* Tour Carousel Controls */}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setTourIndex(Math.max(0, tourIndex - 1))}
                disabled={tourIndex === 0}
                className="px-4 py-2 rounded-xl bg-white/10 pf-text font-bold disabled:opacity-30 cursor-pointer"
              >
                Previous
              </button>

              <div className="flex items-center gap-1.5">
                {tourSlides.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setTourIndex(idx)}
                    className={`w-2.5 h-2.5 rounded-full transition-all cursor-pointer ${
                      tourIndex === idx ? 'bg-brand text-brand-foreground w-6' : 'bg-white/20'
                    }`}
                  />
                ))}
              </div>

              {tourIndex < tourSlides.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setTourIndex(tourIndex + 1)}
                  className="px-5 py-2 rounded-xl bg-brand text-brand-foreground font-bold cursor-pointer"
                >
                  Next
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinishOnboarding}
                  disabled={saving}
                  className="px-6 py-2.5 rounded-xl bg-emerald-500 text-black font-bold shadow-lg hover:bg-emerald-400 cursor-pointer flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{saving ? 'Launching...' : 'Get Started & Open Dashboard'}</span>
                </button>
              )}
            </div>
          </div>
        )}

      </GlassCard>
    </div>
  )
}
