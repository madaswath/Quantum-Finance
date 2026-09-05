import React, { useState, useEffect } from 'react'
import { GlassCard } from '../components/GlassCard'
import { PremiumGate } from '../components/billing/PremiumGate'
import {
  PieChart, Plus, ArrowUpRight, TrendingUp, ShieldAlert, Sparkles, Building2, CreditCard, Edit2, Trash2,
  Landmark, Wallet, Layers, ArrowRight, AlertTriangle, Search, Home, Car, User, GraduationCap, Coins,
  Briefcase, Users, MoreHorizontal, ShieldCheck, Bitcoin, ChevronRight, ChevronDown, ChevronLeft, X, Info
} from 'lucide-react'
import {
  fetchAssets, createAsset, updateAsset, fetchLiabilities, createLiability, updateLiability, fetchAccounts, createAccount, updateAccount, deleteAccount
} from '../services/api'
import {
  COMMON_ASSET_TYPES, ALL_ASSET_CATEGORIES, COMMON_LIABILITY_TYPES, ASSET_CATEGORIES, LIABILITY_TYPES,
  getAssetSubcategories, getAssetSubcategoryGroups, isCashSavingsAssetClass, accountTypeForAssetClass,
} from '../utils/taxonomy'
import { CASH_ACCOUNT_TYPES, computePortfolioTotals, buildAssetTabRows, buildLiabilityTabRows, findLinkedAsset, findLinkedLiability, getAccountHoldingType, inferAssetClassFromAccount, normalizeId, hasPortfolioNameConflict } from '../utils/portfolioAggregation'
import { formatINRCompact } from '../utils/formatCurrency'
import { GroupedSelectOptions } from '../components/TaxonomySelectOptions'
import { consumeQuickAction, QUICK_ACTION_EVENT, QuickAction } from '../utils/quickActions'
import { MobilePortfolio } from '../components/mobile/MobilePortfolio'

export const PortfolioPage: React.FC = () => {
  const [assets, setAssets] = useState<any[]>([])
  const [liabilities, setLiabilities] = useState<any[]>([])
  const [accounts, setAccounts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  // Sub-Tab Navigation State
  const [activeSubTab, setActiveSubTab] = useState<'assets' | 'liabilities' | 'accounts'>('assets')

  // PER-TAB PAGINATION STATE (5 ITEMS PER PAGE)
  const [assetPage, setAssetPage] = useState(1)
  const [liabilityPage, setLiabilityPage] = useState(1)
  const [accountPage, setAccountPage] = useState(1)
  const ITEMS_PER_PAGE = 5

  // Target vs Actual Table Expansion State
  const [expandedCategoryRows, setExpandedCategoryRows] = useState<Record<string, boolean>>({
    Equity: false,
    Debt: false,
    'Real Estate': false,
    Commodities: false,
    'Cash & Savings': false
  })

  // Editable Allocation Targets
  const [targets, setTargets] = useState<Record<string, number>>({
    Equity: 55,
    Debt: 20,
    'Real Estate': 10,
    Commodities: 10,
    'Cash & Savings': 5
  })

  // Unified Multi-Step Wizard Modal State (Add Asset / Liability)
  const [showAddModal, setShowAddModal] = useState(false)
  const [activeWizardTab, setActiveWizardTab] = useState<'asset' | 'liability'>('asset')
  const [wizardStep, setWizardStep] = useState<1 | 2>(1)
  const [selectedAssetSubcat, setSelectedAssetSubcat] = useState<string>('')
  const [selectedLiabilityType, setSelectedLiabilityType] = useState<string>('')

  // Step 1 Search Filter State
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedCategoryKey, setExpandedCategoryKey] = useState<string | null>(null)

  // Asset Form State (Step 2)
  const [assetName, setAssetName] = useState('')
  const [assetClass, setAssetClass] = useState('Direct Stock / Shares')
  const [currentVal, setCurrentVal] = useState('')
  const [investedVal, setInvestedVal] = useState('')
  const [assetInterestRate, setAssetInterestRate] = useState('')
  const [assetStartDate, setAssetStartDate] = useState('')
  const [heldInAccountId, setHeldInAccountId] = useState('')

  // Liability Form State (Step 2)
  const [liabName, setLiabName] = useState('')
  const [liabType, setLiabType] = useState('Home Loan')
  const [outstandingAmt, setOutstandingAmt] = useState('')
  const [originalAmt, setOriginalAmt] = useState('')
  const [liabInterestRate, setLiabInterestRate] = useState('')
  const [emiAmount, setEmiAmount] = useState('')
  const [liabStartDate, setLiabStartDate] = useState(new Date().toISOString().split('T')[0])
  const [liabDueDate, setLiabDueDate] = useState(new Date().toISOString().split('T')[0])
  const [firstEmiDate, setFirstEmiDate] = useState(new Date().toISOString().split('T')[0])
  const [lenderBank, setLenderBank] = useState('')
  const [loanAccountNo, setLoanAccountNo] = useState('')
  const [showMoreDetails, setShowMoreDetails] = useState(false)

  // RICH ACCOUNT MODAL STATE (EXACT SAME AS CSV CONFLICT WIZARD)
  const [showAccountModal, setShowAccountModal] = useState(false)
  const [editingAccount, setEditingAccount] = useState<any>(null)
  const [accClassification, setAccClassification] = useState<'asset' | 'liability'>('asset')
  const [accName, setAccName] = useState('')
  const [accType, setAccType] = useState('bank')
  const [accMainCat, setAccMainCat] = useState('Debt')
  const [accSubcat, setAccSubcat] = useState(ASSET_CATEGORIES[0])
  const [accOpeningBal, setAccOpeningBal] = useState('0')
  const [accInvestedVal, setAccInvestedVal] = useState('0')
  const [accInterestRate, setAccInterestRate] = useState('0')
  const [accOriginalAmt, setAccOriginalAmt] = useState('0')
  const [accEmiAmount, setAccEmiAmount] = useState('0')
  const [accStartDate, setAccStartDate] = useState(new Date().toISOString().split('T')[0])
  const [accDueDate, setAccDueDate] = useState(new Date().toISOString().split('T')[0])
  const [accLenderBank, setAccLenderBank] = useState('')
  const [accLoanAccountNo, setAccLoanAccountNo] = useState('')
  const [accBalAsOf, setAccBalAsOf] = useState(new Date().toISOString().split('T')[0])

  const [duplicateWarning, setDuplicateWarning] = useState('')

  const loadData = async (options?: { silent?: boolean }) => {
    if (!options?.silent) setLoading(true)
    try {
      const [accData, assetData, liabData] = await Promise.all([
        fetchAccounts(),
        fetchAssets(),
        fetchLiabilities(),
      ])
      setAccounts(accData || [])
      setAssets(assetData || [])
      setLiabilities(liabData || [])
    } catch (e) {
      setAssets([])
      setLiabilities([])
      setAccounts([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
    const savedTab = sessionStorage.getItem('pocketfi_portfolio_tab') as 'assets' | 'liabilities' | 'accounts' | null
    if (savedTab === 'assets' || savedTab === 'liabilities' || savedTab === 'accounts') {
      setActiveSubTab(savedTab)
      sessionStorage.removeItem('pocketfi_portfolio_tab')
    }
  }, [])

  // CONSOLIDATED CALCULATIONS — no double-counting between accounts and holdings
  const portfolioTotals = computePortfolioTotals(accounts, assets, liabilities)
  const {
    totalAssets: totalAssetVal,
    totalLiabilities: totalLiabVal,
    netWorth: netWorthVal,
    recordedAssetHoldings: totalRecordedAssetsVal,
    standaloneAccountBalances: standaloneAccountBalancesVal,
    totalAccountBalances,
    totalAccountDebt,
    linkedAccountIds,
    assetNames: assetNamesSet,
    liabilityNames: liabilityNamesSet,
  } = portfolioTotals

  const assetTab = buildAssetTabRows(accounts, assets, liabilities)
  const liabilityTab = buildLiabilityTabRows(accounts, assets, liabilities)
  const assetTabRows = assetTab.allRows
  const liabilityTabRows = liabilityTab.allRows

  // CATEGORY GROUPINGS & DYNAMIC ALLOCATION ENGINE
  const getCategoryForAssetClass = (assetClass: string): string => {
    const clsLower = (assetClass || '').toLowerCase()
    if (clsLower.includes('stock') || clsLower.includes('equity') || clsLower.includes('fund') || clsLower.includes('share') || clsLower.includes('esop') || clsLower.includes('rsu')) {
      return 'Equity'
    }
    if (clsLower.includes('fd') || clsLower.includes('deposit') || clsLower.includes('rd') || clsLower.includes('ppf') || clsLower.includes('epf') || clsLower.includes('nps') || clsLower.includes('bond') || clsLower.includes('debt') || clsLower.includes('g-sec') || clsLower.includes('chit')) {
      return 'Debt'
    }
    if (clsLower.includes('property') || clsLower.includes('real estate') || clsLower.includes('land') || clsLower.includes('reit')) {
      return 'Real Estate'
    }
    if (clsLower.includes('gold') || clsLower.includes('silver') || clsLower.includes('commodity')) {
      return 'Commodities'
    }
    if (clsLower.includes('crypto') || clsLower.includes('bitcoin')) {
      return 'Crypto'
    }
    return 'Cash & Savings'
  }

  // Build items grouped by Category (combining Assets + Accounts)
  const categoryGroups: Record<string, { items: any[]; totalVal: number; color: string; dotColor: string }> = {
    Equity: { items: [], totalVal: 0, color: '#3b82f6', dotColor: 'bg-blue-500' },
    Debt: { items: [], totalVal: 0, color: '#14b8a6', dotColor: 'bg-teal-400' },
    'Real Estate': { items: [], totalVal: 0, color: '#f97316', dotColor: 'bg-orange-500' },
    Commodities: { items: [], totalVal: 0, color: '#eab308', dotColor: 'bg-amber-400' },
    'Cash & Savings': { items: [], totalVal: 0, color: '#8b5cf6', dotColor: 'bg-purple-400' }
  }

  // Build items grouped by Category — asset-side rows only (excludes liability accounts)
  assetTabRows.forEach((row) => {
    const cat = getCategoryForAssetClass(row.asset_class || '')
    const val = parseFloat(row.current_value) || 0
    if (!categoryGroups[cat]) return
    categoryGroups[cat].items.push({
      id: row.id,
      name: row.name,
      subcategory: row.asset_class,
      value: val,
      type: row.source === 'account' ? 'account' : 'asset',
    })
    categoryGroups[cat].totalVal += val
  })

  // Calculate Accrued Interest till now
  const calculateAccruedInterest = (invested: number, rate: number, startDateStr: string) => {
    if (!invested || !rate || !startDateStr) return 0
    const start = new Date(startDateStr)
    const today = new Date()
    const diffTime = Math.max(0, today.getTime() - start.getTime())
    const diffDays = diffTime / (1000 * 3600 * 24)
    return (invested * (rate / 100) * (diffDays / 365))
  }

  const handleSelectAssetType = (subcatName: string) => {
    setSelectedAssetSubcat(subcatName)
    setAssetClass(subcatName)
    setAssetName(`My ${subcatName}`)
    setWizardStep(2)
  }

  const handleSelectLiabilityType = (typeObj: any) => {
    setSelectedLiabilityType(typeObj.name)
    setLiabType(typeObj.name)
    setLiabName(`e.g. ${typeObj.name} - SBI`)
    setWizardStep(2)
  }

  const checkAssetDuplicate = (name: string) =>
    hasPortfolioNameConflict(name, accounts, assets, liabilities)

  const checkLiabilityDuplicate = (name: string) =>
    hasPortfolioNameConflict(name, accounts, assets, liabilities)

  const checkAccountDuplicate = (name: string) =>
    hasPortfolioNameConflict(name, accounts, assets, liabilities, {
      accountId: editingAccount?.id,
    })

  const findLinkedAssetForAccount = (acc: any) => findLinkedAsset(acc, assets)
  const findLinkedLiabilityForAccount = (acc: any) => findLinkedLiability(acc, liabilities)

  const handleSaveAssetRecord = async (e: React.FormEvent, saveAndAddAnother = false) => {
    e.preventDefault()
    setDuplicateWarning('')

    const trimmedName = assetName.trim()
    if (!trimmedName) {
      setDuplicateWarning('Asset name is required.')
      return
    }

    if (checkAssetDuplicate(trimmedName)) {
      setDuplicateWarning(`'${trimmedName}' already exists as an account or asset. Use a unique name or edit the existing record.`)
      return
    }

    const invVal = parseFloat(investedVal) || 0
    const rate = parseFloat(assetInterestRate) || 0
    const accrued = calculateAccruedInterest(invVal, rate, assetStartDate)
    const currVal = parseFloat(currentVal) || (invVal + accrued)
    const balanceAsOf = new Date().toISOString().split('T')[0]

    try {
      if (isCashSavingsAssetClass(assetClass)) {
        await createAccount({
          name: trimmedName,
          type: accountTypeForAssetClass(assetClass),
          balance: currVal,
          opening_balance: invVal || currVal,
          balance_as_of: balanceAsOf,
          classification: 'asset',
          asset_class: assetClass,
          invested_value: invVal || currVal,
          interest_rate: rate,
          start_date: assetStartDate || null,
          accrued_interest: accrued,
        })
      } else {
        await createAsset({
          name: trimmedName,
          asset_class: assetClass,
          current_value: currVal,
          invested_value: invVal || currVal,
          interest_rate: rate,
          start_date: assetStartDate || null,
          accrued_interest: accrued,
          held_in_account_id: heldInAccountId || null,
          currency: 'INR'
        })
      }

      if (saveAndAddAnother) {
        setAssetName('')
        setCurrentVal('')
        setInvestedVal('')
        setWizardStep(1)
      } else {
        setShowAddModal(false)
        setWizardStep(1)
      }
      loadData({ silent: true })
    } catch (err: any) {
      console.error(err)
      const message = err?.response?.data?.detail || err?.message || 'Failed to save record.'
      setDuplicateWarning(typeof message === 'string' ? message : 'Failed to save record. Please try again.')
    }
  }

  const handleSaveLiabilityRecord = async (e: React.FormEvent) => {
    e.preventDefault()
    setDuplicateWarning('')

    if (checkLiabilityDuplicate(liabName)) {
      setDuplicateWarning(`Liability '${liabName}' already exists. Confirm unique name or update liability.`)
      return
    }

    const outAmt = parseFloat(outstandingAmt) || 0
    const origAmt = parseFloat(originalAmt) || outAmt

    try {
      await createLiability({
        name: liabName,
        liability_type: liabType,
        outstanding_amount: outAmt,
        original_amount: origAmt,
        interest_rate: parseFloat(liabInterestRate) || 0,
        emi_amount: parseFloat(emiAmount) || 0,
        start_date: liabStartDate || null,
        due_date: liabDueDate || null,
        first_emi_date: firstEmiDate || null,
        lender_bank: lenderBank || null,
        loan_account_no: loanAccountNo || null,
        currency: 'INR'
      })

      setShowAddModal(false)
      setWizardStep(1)
      loadData({ silent: true })
    } catch (err) {
      console.error(err)
    }
  }

  const openAddHoldingWizard = (tab: 'asset' | 'liability' = 'asset') => {
    setActiveSubTab('accounts')
    setActiveWizardTab(tab)
    setWizardStep(1)
    setDuplicateWarning('')
    setShowAddModal(true)
  }

  useEffect(() => {
    const pending = consumeQuickAction()
    if (pending === 'add-holding') openAddHoldingWizard('asset')

    const onQuickAction = (event: Event) => {
      const action = (event as CustomEvent<QuickAction>).detail
      if (action === 'add-holding') openAddHoldingWizard('asset')
    }
    window.addEventListener(QUICK_ACTION_EVENT, onQuickAction)
    return () => window.removeEventListener(QUICK_ACTION_EVENT, onQuickAction)
  }, [])

  const handleOpenEditAccountModal = (acc: any) => {
    setEditingAccount(acc)
    const holdingType = getAccountHoldingType(acc, liabilities)
    setAccClassification(holdingType)
    setAccName(acc.name)
    setAccType(acc.type || 'bank')
    setAccOpeningBal((acc.opening_balance || acc.balance || 0).toString())

    const matchingAst = findLinkedAsset(acc, assets)
    const matchingLiab = findLinkedLiability(acc, liabilities)

    if (holdingType === 'liability') {
      setAccSubcat(matchingLiab?.liability_type || LIABILITY_TYPES[0])
      setAccOriginalAmt((matchingLiab?.original_amount || acc.opening_balance || 0).toString())
      setAccInterestRate((matchingLiab?.interest_rate || 0).toString())
      setAccEmiAmount((matchingLiab?.emi_amount || 0).toString())
      if (matchingLiab?.start_date) setAccStartDate(matchingLiab.start_date)
      if (matchingLiab?.due_date) setAccDueDate(matchingLiab.due_date)
      setAccLenderBank(matchingLiab?.lender_bank || '')
      setAccLoanAccountNo(matchingLiab?.loan_account_no || '')
    } else {
      setAccMainCat('Debt')
      setAccSubcat(matchingAst?.asset_class || inferAssetClassFromAccount(acc))
      setAccInvestedVal((matchingAst?.invested_value || acc.opening_balance || 0).toString())
      setAccInterestRate((matchingAst?.interest_rate || 0).toString())
      if (matchingAst?.start_date) setAccStartDate(matchingAst.start_date)
      else setAccStartDate(new Date().toISOString().split('T')[0])
    }

    setAccBalAsOf(acc.balance_as_of || new Date().toISOString().split('T')[0])
    setDuplicateWarning('')
    setShowAccountModal(true)
  }

  const buildAccountSavePayload = () => {
    const opBal = parseFloat(accOpeningBal) || 0
    const invVal = parseFloat(accInvestedVal) || opBal
    const origAmt = parseFloat(accOriginalAmt) || opBal
    const rate = parseFloat(accInterestRate) || 0
    const emi = parseFloat(accEmiAmount) || 0
    const finalAccType =
      accClassification === 'liability'
        ? 'credit_card'
        : accType === 'credit_card'
          ? 'bank'
          : accType
    const accrued = calculateAccruedInterest(invVal, rate, accStartDate)

    const base = {
      name: accName,
      type: finalAccType,
      classification: accClassification,
      opening_balance: opBal,
      balance: opBal,
      balance_as_of: accBalAsOf,
    }

    if (accClassification === 'asset') {
      return {
        ...base,
        asset_class: accSubcat,
        invested_value: invVal,
        interest_rate: rate,
        start_date: accStartDate || null,
        accrued_interest: accrued,
      }
    }

    return {
      ...base,
      liability_type: accSubcat,
      original_amount: origAmt,
      interest_rate: rate,
      emi_amount: emi,
      start_date: accStartDate || null,
      due_date: accDueDate || null,
      lender_bank: accLenderBank || null,
      loan_account_no: accLoanAccountNo || null,
    }
  }

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    setDuplicateWarning('')

    const trimmedName = accName.trim()
    if (!trimmedName) {
      setDuplicateWarning('Account name is required.')
      return
    }

    if (checkAccountDuplicate(trimmedName)) {
      setDuplicateWarning(`'${trimmedName}' already exists as an account, asset, or liability. Use a unique name.`)
      return
    }

    const payload = { ...buildAccountSavePayload(), name: trimmedName }
    const priorAccount = editingAccount

    try {
      if (priorAccount) {
        await updateAccount(priorAccount.id, payload)
      } else {
        await createAccount(payload)
      }

      setShowAccountModal(false)
      setEditingAccount(null)
      setDuplicateWarning('')
      await loadData({ silent: true })
    } catch (err: any) {
      console.error(err)
      const message = err?.response?.data?.detail || err?.message || 'Failed to save account'
      setDuplicateWarning(typeof message === 'string' ? message : 'Failed to save account. Please try again.')
    }
  }

  const handleDeleteAccountAction = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this account?')) return
    try {
      await deleteAccount(id)
      loadData({ silent: true })
    } catch (err) {
      console.error(err)
    }
  }

  const renderIcon = (iconName: string) => {
    switch (iconName) {
      case 'TrendingUp': return <TrendingUp className="w-5 h-5 text-blue-400" />
      case 'PieChart': return <PieChart className="w-5 h-5 text-purple-400" />
      case 'Coins': return <Coins className="w-5 h-5 text-amber-400" />
      case 'Wallet': return <Wallet className="w-5 h-5 text-[#38bdf8]" />
      case 'Landmark': return <Landmark className="w-5 h-5 text-teal-400" />
      case 'Home': return <Home className="w-5 h-5 text-orange-400" />
      case 'Briefcase': return <Briefcase className="w-5 h-5 text-blue-400" />
      case 'ShieldCheck': return <ShieldCheck className="w-5 h-5 text-teal-300" />
      case 'Car': return <Car className="w-5 h-5 text-rose-400" />
      case 'User': return <User className="w-5 h-5 text-[#38bdf8]" />
      case 'GraduationCap': return <GraduationCap className="w-5 h-5 text-indigo-400" />
      case 'CreditCard': return <CreditCard className="w-5 h-5 text-rose-400" />
      case 'Users': return <Users className="w-5 h-5 text-teal-300" />
      case 'Bitcoin': return <Bitcoin className="w-5 h-5 text-amber-300" />
      default: return <Building2 className="w-5 h-5 text-slate-400" />
    }
  }

  const toggleRowExpansion = (catName: string) => {
    setExpandedCategoryRows(prev => ({
      ...prev,
      [catName]: !prev[catName]
    }))
  }

  // Sliced paginated arrays (5 items per page)
  const totalAssetPages = Math.ceil(assetTabRows.length / ITEMS_PER_PAGE) || 1
  const paginatedAssets = assetTabRows.slice((assetPage - 1) * ITEMS_PER_PAGE, assetPage * ITEMS_PER_PAGE)

  const totalLiabilityPages = Math.ceil(liabilityTabRows.length / ITEMS_PER_PAGE) || 1
  const paginatedLiabilities = liabilityTabRows.slice((liabilityPage - 1) * ITEMS_PER_PAGE, liabilityPage * ITEMS_PER_PAGE)

  const totalAccountPages = Math.ceil(accounts.length / ITEMS_PER_PAGE) || 1
  const paginatedAccounts = accounts.slice((accountPage - 1) * ITEMS_PER_PAGE, accountPage * ITEMS_PER_PAGE)

  const mobilePortfolioRows =
    activeSubTab === 'assets'
      ? assetTabRows.map((r) => ({
          id: String(r.id),
          name: r.name,
          value: parseFloat(String(r.current_value || 0)),
          subtitle: r.asset_class,
        }))
      : activeSubTab === 'liabilities'
        ? liabilityTabRows.map((r) => ({
            id: String(r.id),
            name: r.name,
            value: parseFloat(String(r.outstanding_amount || r.original_amount || 0)),
            subtitle: r.liability_type,
          }))
        : accounts.map((a) => ({
            id: String(a.id),
            name: a.name,
            value: parseFloat(String(a.balance || 0)),
            subtitle: a.type,
          }))

  return (
    <>
      <div className="lg:hidden">
        <MobilePortfolio
          netWorth={netWorthVal}
          totalAssets={totalAssetVal}
          totalLiabilities={totalLiabVal}
          activeTab={activeSubTab}
          onTabChange={(tab) => {
            setActiveSubTab(tab)
            if (tab === 'assets') setAssetPage(1)
            else if (tab === 'liabilities') setLiabilityPage(1)
            else setAccountPage(1)
          }}
          rows={mobilePortfolioRows}
          onAdd={() => openAddHoldingWizard(activeSubTab === 'liabilities' ? 'liability' : 'asset')}
          onRowClick={
            activeSubTab === 'accounts'
              ? (row) => {
                  const acc = accounts.find((a) => String(a.id) === row.id)
                  if (acc) handleOpenEditAccountModal(acc)
                }
              : undefined
          }
        />
      </div>

      <div className="hidden lg:block space-y-6">
      {/* Net Worth Summary Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-mono">
        <GlassCard className="p-5 flex items-center justify-between border-cyan-500/30 bg-cyan-500/5">
          <div>
            <p className="text-[10px] text-[#86868b] uppercase font-bold tracking-wider">Total Assets (Holdings + Accounts)</p>
            <p className="text-2xl font-extrabold text-cyan-300">₹{formatINRShort(totalAssetVal)}</p>
            <p className="text-[10px] text-[#86868b] mt-1 font-mono">
              Holdings ₹{formatINRShort(totalRecordedAssetsVal)} · Accounts ₹{formatINRShort(totalAccountBalances)}
            </p>
          </div>
          <TrendingUp className="w-6 h-6 text-cyan-300" />
        </GlassCard>

        <GlassCard className="p-5 flex items-center justify-between border-rose-500/30 bg-rose-500/5">
          <div>
            <p className="text-[10px] text-[#86868b] uppercase font-bold tracking-wider">Total Liabilities & Debt</p>
            <p className="text-2xl font-extrabold text-rose-400">₹{formatINRShort(totalLiabVal)}</p>
            <p className="text-[10px] text-[#86868b] mt-1 font-mono">
              Loans ₹{formatINRShort(totalLiabVal - totalAccountDebt)} · Cards ₹{formatINRShort(totalAccountDebt)}
            </p>
          </div>
          <ShieldAlert className="w-6 h-6 text-rose-400" />
        </GlassCard>

        <GlassCard className="p-5 flex items-center justify-between border-purple-500/30 bg-purple-500/5">
          <div>
            <p className="text-[10px] text-[#86868b] uppercase font-bold tracking-wider">Consolidated Net Worth</p>
            <p className={`text-2xl font-extrabold ${netWorthVal >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              ₹{formatINRShort(netWorthVal)}
            </p>
          </div>
          <Sparkles className="w-6 h-6 text-purple-400" />
        </GlassCard>
      </div>

      {/* ASSET ALLOCATION & REBALANCING — Wealth only */}
      <PremiumGate feature="advanced_portfolio" layout="section">
      <GlassCard elevated className="p-6 border-white/10 space-y-6">
        <div className="border-b border-white/10 pb-3">
          <h3 className="text-xl font-extrabold text-white tracking-tight">Allocation</h3>
          <p className="text-xs text-[#86868b]">Asset allocation & rebalancing</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <div className="flex flex-col sm:flex-row items-center gap-8 p-4 rounded-2xl bg-white/[0.02] border border-white/5">
              <div className="relative w-44 h-44 flex items-center justify-center flex-shrink-0">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path className="text-white/10" strokeWidth="4" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  {totalAssetVal > 0 && Object.keys(categoryGroups).map((catName, index) => {
                    const catObj = categoryGroups[catName]
                    const pct = (catObj.totalVal / totalAssetVal) * 100
                    if (pct <= 0) return null

                    let accumulatedPct = 0
                    for (let i = 0; i < index; i++) {
                      const prevCat = Object.keys(categoryGroups)[i]
                      accumulatedPct += (categoryGroups[prevCat].totalVal / totalAssetVal) * 100
                    }

                    return (
                      <circle
                        key={catName}
                        cx="18"
                        cy="18"
                        r="15.9155"
                        stroke={catObj.color}
                        strokeWidth="4"
                        strokeDasharray={`${pct} ${100 - pct}`}
                        strokeDashoffset={`-${accumulatedPct}`}
                        fill="none"
                      />
                    )
                  })}
                </svg>

                <div className="absolute text-center font-sans">
                  <p className="text-xl font-extrabold text-white font-mono">₹{formatINRShort(totalAssetVal)}</p>
                  <p className="text-[10px] text-[#86868b] uppercase tracking-wider font-mono">Total</p>
                </div>
              </div>

              <div className="space-y-3 font-mono text-xs w-full">
                {Object.keys(categoryGroups).map(catName => {
                  const catObj = categoryGroups[catName]
                  const pct = totalAssetVal > 0 ? ((catObj.totalVal / totalAssetVal) * 100).toFixed(1) : '0'
                  return (
                    <div key={catName} className="flex items-center justify-between border-b border-white/5 pb-1.5">
                      <div className="flex items-center gap-2.5">
                        <span className={`w-3 h-3 rounded-full ${catObj.dotColor}`} />
                        <span className="font-bold text-white">{catName}</span>
                      </div>
                      <div className="flex items-center gap-6">
                        <span className="font-extrabold text-white">{pct}%</span>
                        <span className="text-[#86868b] w-20 text-right">₹{formatINRShort(catObj.totalVal)}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold text-white mb-3">Target vs Actual</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-sans">
                  <thead className="border-b border-white/10 text-[#86868b] uppercase font-mono">
                    <tr>
                      <th className="pb-3 font-semibold">Category</th>
                      <th className="pb-3 text-right font-semibold">Actual</th>
                      <th className="pb-3 text-right font-semibold">Cur Val</th>
                      <th className="pb-3 text-right font-semibold">Target</th>
                      <th className="pb-3 text-right font-semibold">Tgt Val</th>
                      <th className="pb-3 text-right font-semibold">Gap</th>
                      <th className="pb-3 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-white font-mono">
                    {Object.keys(categoryGroups).map(catName => {
                      const catObj = categoryGroups[catName]
                      const actualPct = totalAssetVal > 0 ? (catObj.totalVal / totalAssetVal) * 100 : 0
                      const tgtPct = targets[catName] || 0
                      const tgtVal = totalAssetVal * (tgtPct / 100)
                      const gapPct = actualPct - tgtPct
                      const gapVal = catObj.totalVal - tgtVal
                      const isExpanded = expandedCategoryRows[catName]

                      return (
                        <React.Fragment key={catName}>
                          <tr className="hover:bg-white/[0.03] transition-colors cursor-pointer" onClick={() => toggleRowExpansion(catName)}>
                            <td className="py-3 font-bold text-white flex items-center gap-2">
                              <span className="text-[#86868b]">
                                {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                              </span>
                              <span className={`w-2.5 h-2.5 rounded-full ${catObj.dotColor}`} />
                              <span>{catName}</span>
                            </td>
                            <td className="py-3 text-right font-extrabold text-white">{actualPct.toFixed(1)}%</td>
                            <td className="py-3 text-right text-slate-300">₹{formatINRShort(catObj.totalVal)}</td>
                            <td className="py-3 text-right text-[#86868b]">{tgtPct}%</td>
                            <td className="py-3 text-right text-[#86868b]">₹{formatINRShort(tgtVal)}</td>
                            <td className={`py-3 text-right font-bold ${gapPct < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                              {gapPct > 0 ? '+' : ''}{gapPct.toFixed(1)}%
                            </td>
                            <td className="py-3 text-right font-bold">
                              {gapVal < 0 ? (
                                <span className="text-blue-400">Add ₹{formatINRShort(Math.abs(gapVal))}</span>
                              ) : gapVal > 0 ? (
                                <span className="text-amber-400">Reduce ₹{formatINRShort(gapVal)}</span>
                              ) : (
                                <span className="text-emerald-400">Balanced</span>
                              )}
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr>
                              <td colSpan={7} className="p-0 bg-black/40">
                                <div className="p-3 pl-8 space-y-2 border-y border-white/10 font-sans text-xs">
                                  <p className="text-[10px] text-[#86868b] uppercase tracking-wider font-mono">
                                    Subcategories under {catName} ({catObj.items.length} holdings / accounts)
                                  </p>
                                  {catObj.items.length === 0 ? (
                                    <p className="text-xs text-[#86868b] py-1 italic font-mono">No items recorded under {catName}.</p>
                                  ) : (
                                    catObj.items.map(item => {
                                      const itemPct = totalAssetVal > 0 ? ((item.value / totalAssetVal) * 100).toFixed(1) : '0'
                                      return (
                                        <div key={item.id} className="flex items-center justify-between p-2 rounded-xl bg-white/[0.04] border border-white/5 font-mono">
                                          <div className="flex items-center gap-2">
                                            <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] text-cyan-300 uppercase">{item.type}</span>
                                            <span className="font-bold text-white font-sans">{item.name}</span>
                                            <span className="text-[11px] text-[#86868b]">({item.subcategory})</span>
                                          </div>
                                          <div className="flex items-center gap-4">
                                            <span className="text-cyan-300 font-bold">{itemPct}%</span>
                                            <span className="font-bold text-white">₹{formatINRShort(item.value)}</span>
                                          </div>
                                        </div>
                                      )
                                    })
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="space-y-4 font-sans text-xs">
            {(categoryGroups['Real Estate'].totalVal === 0 || categoryGroups['Commodities'].totalVal === 0) && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 space-y-1">
                <p className="font-bold flex items-center gap-2 text-sm text-amber-300">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0 text-amber-400" />
                  <span>No Real Estate & Commodities</span>
                </p>
                <p className="text-xs text-amber-200/80">
                  You've set targets but have nothing allocated. ₹{formatINRShort(totalAssetVal * 0.2)} needed to meet targets.
                </p>
              </div>
            )}

            <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-blue-300 space-y-1">
              <p className="font-bold flex items-center gap-2 text-sm text-blue-300">
                <Sparkles className="w-4 h-4 flex-shrink-0 text-blue-400" />
                <span>Trim Cash & Savings</span>
              </p>
              <p className="text-xs text-blue-200/80">
                Overweight in liquid cash. Reducing ₹{formatINRShort(Math.max(0, categoryGroups['Cash & Savings'].totalVal - (totalAssetVal * 0.05)))} brings it to your 5% target.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/30 text-purple-300 space-y-1">
              <p className="font-bold flex items-center gap-2 text-sm text-purple-300">
                <TrendingUp className="w-4 h-4 flex-shrink-0 text-purple-400" />
                <span>Boost Equity</span>
              </p>
              <p className="text-xs text-purple-200/80">
                Underweight by {Math.abs((categoryGroups['Equity'].totalVal / Math.max(1, totalAssetVal) * 100) - 55).toFixed(1)}%. Adding ₹{formatINRShort(Math.max(0, (totalAssetVal * 0.55) - categoryGroups['Equity'].totalVal))} closes the gap to 55%.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 space-y-1">
              <p className="font-bold flex items-center gap-2 text-sm text-emerald-300">
                <ArrowRight className="w-4 h-4 flex-shrink-0 text-emerald-400" />
                <span>Next Investment</span>
              </p>
              <p className="text-xs text-emerald-200/80">
                Route your next SIP or lump-sum to Equity for the biggest impact on balance.
              </p>
            </div>
          </div>
        </div>
      </GlassCard>
      </PremiumGate>

      {/* Sub-Tab Navigation Header */}
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <div className="flex gap-2 p-1 bg-white/[0.04] rounded-2xl border border-white/10">
          <button
            onClick={() => { setActiveSubTab('assets'); setAssetPage(1); }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeSubTab === 'assets' ? 'bg-cyanAccent text-black shadow' : 'text-[#86868b] hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Assets & Holdings ({assetTab.assetAccountCount}{assetTab.orphanAssets.length > 0 ? ` + ${assetTab.orphanAssets.length} other` : ''})</span>
          </button>

          <button
            onClick={() => { setActiveSubTab('liabilities'); setLiabilityPage(1); }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeSubTab === 'liabilities' ? 'bg-rose-500 text-white shadow' : 'text-[#86868b] hover:text-white'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>Liabilities & Debt ({liabilityTab.liabilityAccountCount}{liabilityTab.orphanLiabilities.length > 0 ? ` + ${liabilityTab.orphanLiabilities.length} other` : ''})</span>
          </button>

          <button
            onClick={() => { setActiveSubTab('accounts'); setAccountPage(1); }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeSubTab === 'accounts' ? 'bg-purple-600 text-white shadow' : 'text-[#86868b] hover:text-white'
            }`}
          >
            <Landmark className="w-4 h-4" />
            <span>Accounts & Cash ({accounts.length})</span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: ASSETS & HOLDINGS (PAGINATED 5 PER PAGE) */}
      {activeSubTab === 'assets' && (
        <GlassCard space-y-4>
          {assetTabRows.length === 0 ? (
            <p className="text-center py-6 text-xs text-[#86868b] font-mono">No assets recorded. Click "+ Add Asset / Liability" to open the 2-Step Wizard.</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-sans">
                  <thead className="border-b border-white/10 text-[#86868b] uppercase font-mono">
                    <tr>
                      <th className="pb-3">Asset Name</th>
                      <th className="pb-3">Asset Class / Subcategory</th>
                      <th className="pb-3 text-right">Invested Capital</th>
                      <th className="pb-3 text-right">Interest / Rate</th>
                      <th className="pb-3 text-right">Current Value</th>
                      <th className="pb-3 text-right">Unrealized P&L</th>
                      <th className="pb-3 text-right">Allocation %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-white font-mono">
                    {paginatedAssets.map((a) => {
                      const inv = parseFloat(a.invested_value) || 0
                      const curr = parseFloat(a.current_value) || 0
                      const gain = curr - inv
                      const allocPct = totalAssetVal > 0 ? ((curr / totalAssetVal) * 100).toFixed(1) : '0'

                      return (
                        <tr key={a.id} className="hover:bg-white/[0.02]">
                          <td className="py-3 font-medium font-sans text-white">{a.name}</td>
                          <td className="py-3"><span className="px-2 py-0.5 rounded bg-white/[0.06] text-cyan-300 font-sans">{a.asset_class}</span></td>
                          <td className="py-3 text-right text-[#86868b]">₹{formatINRShort(inv)}</td>
                          <td className="py-3 text-right text-amber-300">
                            {a.interest_rate > 0 ? `${a.interest_rate}% p.a.` : '-'}
                            {a.accrued_interest > 0 && <span className="block text-[10px] text-emerald-400">+₹{formatINRShort(a.accrued_interest)} accrued</span>}
                          </td>
                          <td className="py-3 text-right font-bold text-white">₹{formatINRShort(curr)}</td>
                          <td className={`py-3 text-right font-bold ${gain >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {gain >= 0 ? '+' : ''}₹{formatINRShort(gain)}
                          </td>
                          <td className="py-3 text-right text-cyan-300 font-bold">{allocPct}%</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* PAGINATION CONTROLS (5 PER PAGE) */}
              <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs font-mono text-[#86868b]">
                <span>
                  Showing {Math.min((assetPage - 1) * ITEMS_PER_PAGE + 1, assetTabRows.length)} to {Math.min(assetPage * ITEMS_PER_PAGE, assetTabRows.length)} of {assetTabRows.length} assets
                  {assetTab.assetAccountCount > 0 && (
                    <span className="text-[#86868b]"> · {assetTab.assetAccountCount} from accounts</span>
                  )}
                </span>
                <div className="flex items-center gap-2">
                  <span>Page {assetPage} of {totalAssetPages}</span>
                  <button
                    disabled={assetPage <= 1}
                    onClick={() => setAssetPage(p => p - 1)}
                    className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-30 text-white"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    disabled={assetPage >= totalAssetPages}
                    onClick={() => setAssetPage(p => p + 1)}
                    className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-30 text-white"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </GlassCard>
      )}

      {/* SUB-TAB 2: LIABILITIES & DEBT (PAGINATED 5 PER PAGE) */}
      {activeSubTab === 'liabilities' && (
        <GlassCard space-y-4>
          {liabilityTabRows.length === 0 ? (
            <p className="text-center py-6 text-xs text-[#86868b] font-mono">No liabilities recorded. Click "+ Add Asset / Liability" to add loan or credit card debt.</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-sans">
                  <thead className="border-b border-white/10 text-[#86868b] uppercase font-mono">
                    <tr>
                      <th className="pb-3">Liability Name</th>
                      <th className="pb-3">Loan Type</th>
                      <th className="pb-3 text-right">Original Principal</th>
                      <th className="pb-3 text-right">Interest & EMI</th>
                      <th className="pb-3 text-right">Outstanding Amount</th>
                      <th className="pb-3 text-right">Repayment Progress Bar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-white font-mono">
                    {paginatedLiabilities.map((l) => {
                      const orig = parseFloat(l.original_amount) || parseFloat(l.outstanding_amount) || 0
                      const out = parseFloat(l.outstanding_amount) || 0
                      const paid = Math.max(0, orig - out)
                      const progressPct = orig > 0 ? Math.min(100, Math.round((paid / orig) * 100)) : 0

                      return (
                        <tr key={l.id} className="hover:bg-white/[0.02]">
                          <td className="py-3 font-medium font-sans text-white">
                            <div>
                              <span>{l.name}</span>
                              {l.lender_bank && <span className="block text-[10px] text-[#86868b]">{l.lender_bank} • Acc #{l.loan_account_no || 'N/A'}</span>}
                            </div>
                          </td>
                          <td className="py-3"><span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-sans">{l.liability_type}</span></td>
                          <td className="py-3 text-right text-[#86868b]">₹{formatINRShort(orig)}</td>
                          <td className="py-3 text-right text-amber-300">
                            {l.interest_rate > 0 ? `${l.interest_rate}%` : '-'}
                            {l.emi_amount > 0 && <span className="block text-[10px] text-slate-300">EMI: ₹{formatINRShort(l.emi_amount)}/mo</span>}
                          </td>
                          <td className="py-3 text-right font-extrabold text-rose-400">₹{formatINRShort(out)}</td>
                          <td className="py-3 text-right">
                            <div className="w-36 ml-auto space-y-1 font-mono text-[10px]">
                              <div className="flex justify-between text-slate-300">
                                <span>{progressPct}% Paid</span>
                                <span>₹{formatINRShort(paid)}</span>
                              </div>
                              <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden p-0.5">
                                <div
                                  className="h-full bg-gradient-to-r from-rose-500 via-purple-500 to-emerald-400 rounded-full"
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* PAGINATION CONTROLS (5 PER PAGE) */}
              <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs font-mono text-[#86868b]">
                <span>
                  Showing {Math.min((liabilityPage - 1) * ITEMS_PER_PAGE + 1, liabilityTabRows.length)} to {Math.min(liabilityPage * ITEMS_PER_PAGE, liabilityTabRows.length)} of {liabilityTabRows.length} liabilities
                  {liabilityTab.liabilityAccountCount > 0 && (
                    <span className="text-[#86868b]"> · {liabilityTab.liabilityAccountCount} from accounts</span>
                  )}
                </span>
                <div className="flex items-center gap-2">
                  <span>Page {liabilityPage} of {totalLiabilityPages}</span>
                  <button
                    disabled={liabilityPage <= 1}
                    onClick={() => setLiabilityPage(p => p - 1)}
                    className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-30 text-white"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    disabled={liabilityPage >= totalLiabilityPages}
                    onClick={() => setLiabilityPage(p => p + 1)}
                    className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-30 text-white"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </GlassCard>
      )}

      {/* SUB-TAB 3: ACCOUNTS & CASH (PAGINATED 5 PER PAGE) */}
      {activeSubTab === 'accounts' && (
        <GlassCard space-y-4>
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="text-sm font-bold text-white">Integrated Bank Accounts & Wallets</h3>
              <p className="text-[10px] text-[#86868b] font-mono mt-1">
                {assetTab.assetAccountCount} asset accounts · {liabilityTab.liabilityAccountCount} liability accounts · {accounts.length} total
                {assetTab.assetAccountCount + liabilityTab.liabilityAccountCount === accounts.length ? ' (matched)' : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => openAddHoldingWizard('asset')}
                className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground font-bold text-xs hover:opacity-90 transition-all flex items-center gap-1.5 shadow"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Asset / Liability</span>
              </button>
            </div>
          </div>

          {accounts.length === 0 ? (
            <div className="text-center py-6 space-y-3">
              <p className="text-xs text-[#86868b] font-mono">No bank accounts recorded. Use Add Asset / Liability for cash, bank, loans, and investments.</p>
              <button
                type="button"
                onClick={() => openAddHoldingWizard('asset')}
                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold text-xs hover:opacity-90 transition-all inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Asset / Liability</span>
              </button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-sans">
                  <thead className="border-b border-white/10 text-[#86868b] uppercase font-mono">
                    <tr>
                      <th className="pb-3">Account Name</th>
                      <th className="pb-3">Account Type</th>
                      <th className="pb-3">Asset / Liability</th>
                      <th className="pb-3">Opening Balance</th>
                      <th className="pb-3">Balance As Of</th>
                      <th className="pb-3 text-right">Current Ledger Balance</th>
                      <th className="pb-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-white font-mono">
                    {paginatedAccounts.map((acc) => {
                      const holdingType = getAccountHoldingType(acc, liabilities)
                      const linkedAsset = findLinkedAssetForAccount(acc)
                      const linkedLiab = findLinkedLiabilityForAccount(acc)
                      const holdingLabel =
                        holdingType === 'liability'
                          ? linkedLiab?.liability_type || 'Liability'
                          : linkedAsset?.asset_class || (CASH_ACCOUNT_TYPES.has(acc.type) ? 'Cash' : 'Asset')

                      return (
                      <tr key={acc.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 font-medium font-sans text-white flex items-center gap-2">
                          <Landmark className="w-4 h-4 text-cyan-300" />
                          {acc.name}
                        </td>
                        <td className="py-3 uppercase text-[10px]">
                          <span className="px-2 py-0.5 rounded bg-white/[0.06] text-white">{acc.type}</span>
                        </td>
                        <td className="py-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              holdingType === 'liability'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {holdingType === 'liability' ? 'Liability' : 'Asset'}
                          </span>
                          <span className="block text-[10px] text-[#86868b] mt-0.5 font-sans normal-case">{holdingLabel}</span>
                        </td>
                        <td className="py-3 text-[#86868b]">₹{formatINRShort(acc.opening_balance || 0)}</td>
                        <td className="py-3 text-[#86868b]">{acc.balance_as_of || '2026-08-30'}</td>
                        <td className={`py-3 text-right font-extrabold ${acc.balance >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          ₹{formatINRShort(acc.balance)}
                        </td>
                        <td className="py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleOpenEditAccountModal(acc)}
                              className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-cyan-300"
                              title="Edit Account"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteAccountAction(acc.id)}
                              className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white"
                              title="Delete Account"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )})}
                  </tbody>
                </table>
              </div>

              {/* PAGINATION CONTROLS (5 PER PAGE) */}
              <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs font-mono text-[#86868b]">
                <span>
                  Showing {Math.min((accountPage - 1) * ITEMS_PER_PAGE + 1, accounts.length)} to {Math.min(accountPage * ITEMS_PER_PAGE, accounts.length)} of {accounts.length} accounts
                </span>
                <div className="flex items-center gap-2">
                  <span>Page {accountPage} of {totalAccountPages}</span>
                  <button
                    disabled={accountPage <= 1}
                    onClick={() => setAccountPage(p => p - 1)}
                    className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-30 text-white"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    disabled={accountPage >= totalAccountPages}
                    onClick={() => setAccountPage(p => p + 1)}
                    className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-30 text-white"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </GlassCard>
      )}
      </div>

      {/* 2-STEP MULTI-STEP WIZARD MODAL (ADD ASSET & ADD LIABILITY) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-sans">
          <GlassCard elevated className="w-full max-w-2xl p-6 border border-white/20 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4">
              <div>
                <div className="flex items-center gap-3 mb-1 font-mono text-xs">
                  <div className="flex gap-1.5 p-1 bg-white/[0.04] rounded-xl border border-white/10">
                    <button
                      type="button"
                      onClick={() => { setActiveWizardTab('asset'); setWizardStep(1); }}
                      className={`px-3 py-1 rounded-lg font-bold transition-all ${
                        activeWizardTab === 'asset' ? 'bg-cyanAccent text-black shadow' : 'text-[#86868b] hover:text-white'
                      }`}
                    >
                      Asset
                    </button>
                    <button
                      type="button"
                      onClick={() => { setActiveWizardTab('liability'); setWizardStep(1); }}
                      className={`px-3 py-1 rounded-lg font-bold transition-all ${
                        activeWizardTab === 'liability' ? 'bg-rose-500 text-white shadow' : 'text-[#86868b] hover:text-white'
                      }`}
                    >
                      Liability
                    </button>
                  </div>
                </div>

                <h3 className="text-lg font-extrabold text-white">
                  {activeWizardTab === 'asset' ? 'Add Asset' : 'Add Liability'}
                </h3>
                <p className="text-xs text-[#86868b]">
                  Step {wizardStep} of 2: {wizardStep === 1 ? (activeWizardTab === 'asset' ? 'Select asset type' : 'Select loan type') : (activeWizardTab === 'asset' ? selectedAssetSubcat : selectedLiabilityType)}
                </p>
              </div>

              <button onClick={() => setShowAddModal(false)} className="text-[#86868b] hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            {duplicateWarning && (
              <div className="p-3 mb-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 flex items-center gap-2 text-xs">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>{duplicateWarning}</span>
              </div>
            )}

            {wizardStep === 1 && (
              <div className="space-y-6">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#86868b] absolute left-3 top-3" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search asset or loan types..."
                    className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder-[#86868b] focus:outline-none focus:border-cyanAccent"
                  />
                </div>

                {activeWizardTab === 'asset' ? (
                  <div className="space-y-6">
                    <div>
                      <p className="text-[10px] font-mono uppercase tracking-wider text-[#86868b] mb-3">COMMON</p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {COMMON_ASSET_TYPES.filter(t => t.name.toLowerCase().includes(searchQuery.toLowerCase())).map((t) => (
                          <button
                            key={t.name}
                            type="button"
                            onClick={() => handleSelectAssetType(t.name)}
                            className="p-3 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-cyan-500/40 text-left transition-all flex items-center gap-3 group"
                          >
                            <div className="p-2.5 rounded-xl bg-black/40 border border-white/10 group-hover:scale-105 transition-transform">
                              {renderIcon(t.icon)}
                            </div>
                            <span className="text-xs font-bold text-white">{t.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-[10px] font-mono uppercase tracking-wider text-[#86868b] mb-3">ALL CATEGORIES</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {Object.keys(ALL_ASSET_CATEGORIES).map((catKey) => {
                          const catObj = ALL_ASSET_CATEGORIES[catKey]
                          const isExpanded = expandedCategoryKey === catKey

                          return (
                            <div key={catKey} className="rounded-2xl bg-white/[0.04] border border-white/10 overflow-hidden">
                              <button
                                type="button"
                                onClick={() => setExpandedCategoryKey(isExpanded ? null : catKey)}
                                className="w-full p-3 flex items-center justify-between text-left hover:bg-white/[0.04] transition-all"
                              >
                                <div className="flex items-center gap-3">
                                  <div className="p-2.5 rounded-xl bg-black/40 border border-white/10">
                                    {renderIcon(catObj.icon)}
                                  </div>
                                  <div>
                                    <p className="text-xs font-bold text-white">{catObj.label}</p>
                                    <p className="text-[10px] text-[#86868b] font-mono">{getAssetSubcategories(catKey).length} types</p>
                                  </div>
                                </div>
                                <ChevronRight className={`w-4 h-4 text-[#86868b] transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                              </button>

                              {isExpanded && (
                                <div className="p-3 border-t border-white/10 bg-black/30 space-y-3">
                                  {catObj.groups.map((group) => (
                                    <div key={group.label}>
                                      <p className="text-[10px] uppercase tracking-wider text-[#86868b] font-mono mb-1 px-1">
                                        {group.label}
                                      </p>
                                      <div className="space-y-1">
                                        {group.items.map((subcat) => (
                                          <button
                                            key={subcat}
                                            type="button"
                                            onClick={() => handleSelectAssetType(subcat)}
                                            className="w-full text-left px-3 py-2 rounded-xl text-xs text-slate-300 hover:text-white hover:bg-cyan-500/20 font-mono transition-all flex items-center justify-between"
                                          >
                                            <span>{subcat}</span>
                                            <Plus className="w-3.5 h-3.5 text-cyan-400" />
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#86868b] mb-3">SELECT LOAN TYPE</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {COMMON_LIABILITY_TYPES.filter(l => l.name.toLowerCase().includes(searchQuery.toLowerCase())).map((l) => (
                        <button
                          key={l.name}
                          type="button"
                          onClick={() => handleSelectLiabilityType(l)}
                          className="p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-rose-500/40 text-left transition-all flex items-center gap-3 group"
                        >
                          <div className="p-2.5 rounded-xl bg-black/40 border border-white/10 group-hover:scale-105 transition-transform">
                            {renderIcon(l.icon)}
                          </div>
                          <span className="text-xs font-bold text-white">{l.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {wizardStep === 2 && (
              <div>
                {activeWizardTab === 'asset' ? (
                  <form onSubmit={(e) => handleSaveAssetRecord(e, false)} className="space-y-4 text-xs font-sans">
                    <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 font-bold">
                      Asset Details: {assetClass}
                    </div>

                    {isCashSavingsAssetClass(assetClass) && (
                      <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-200 text-[11px] flex items-start gap-2">
                        <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                        <span>
                          Cash and bank balances are saved as ledger accounts. This will appear under
                          {' '}<strong>Accounts &amp; Cash</strong> and mirror into <strong>Assets &amp; Holdings</strong>.
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[#86868b] mb-1">Name *</label>
                        <input
                          type="text"
                          required
                          value={assetName}
                          onChange={(e) => setAssetName(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white"
                          placeholder="e.g. HDFC Savings A/c"
                        />
                      </div>

                      <div>
                        <label className="block text-[#86868b] mb-1">Currency</label>
                        <select className="w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-white/10 text-white font-mono">
                          <option value="INR">INR ₹</option>
                          <option value="USD">USD $</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[#86868b] mb-1">Held in Account</label>
                      <select
                        value={heldInAccountId}
                        onChange={(e) => setHeldInAccountId(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-white/10 text-white font-mono"
                      >
                        <option value="">None / External Account</option>
                        {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[#86868b] mb-1">Current Value (₹) *</label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={currentVal}
                          onChange={(e) => setCurrentVal(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                          placeholder="Total value"
                        />
                      </div>

                      <div>
                        <label className="block text-[#86868b] mb-1">Amount Deposited / Invested Amount (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={investedVal}
                          onChange={(e) => setInvestedVal(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                          placeholder="Total deposits"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[#86868b] mb-1">Interest Rate (%) p.a.</label>
                        <input
                          type="number"
                          step="0.01"
                          value={assetInterestRate}
                          onChange={(e) => setAssetInterestRate(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                          placeholder="e.g. 7.5"
                        />
                      </div>

                      <div>
                        <label className="block text-[#86868b] mb-1">Deposit / Start Date</label>
                        <input
                          type="date"
                          value={assetStartDate}
                          onChange={(e) => setAssetStartDate(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => setWizardStep(1)}
                        className="px-4 py-2 rounded-xl bg-white/[0.06] text-white hover:bg-white/[0.1]"
                      >
                        Back
                      </button>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={(e) => handleSaveAssetRecord(e, true)}
                          className="px-4 py-2 rounded-xl bg-white/[0.1] text-white hover:bg-white/[0.2] font-bold"
                        >
                          Save & Add Another
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2.5 rounded-xl bg-cyanAccent text-black font-bold hover:bg-cyan-300"
                        >
                          Save Asset
                        </button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleSaveLiabilityRecord} className="space-y-4 text-xs font-sans">
                    <div>
                      <label className="block text-[#86868b] mb-1">Name *</label>
                      <input
                        type="text"
                        required
                        value={liabName}
                        onChange={(e) => setLiabName(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white"
                        placeholder="e.g. Home Loan - SBI"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[#86868b] mb-1">Type *</label>
                        <select
                          value={liabType}
                          onChange={(e) => setLiabType(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-white/10 text-white font-mono"
                        >
                          {LIABILITY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[#86868b] mb-1">Currency</label>
                        <select className="w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-white/10 text-white font-mono">
                          <option value="INR">INR ₹</option>
                          <option value="USD">USD $</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[#86868b] mb-1">Outstanding Amount (₹) *</label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={outstandingAmt}
                          onChange={(e) => setOutstandingAmt(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                          placeholder="Amount"
                        />
                      </div>

                      <div>
                        <label className="block text-[#86868b] mb-1">Interest Rate (%) *</label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={liabInterestRate}
                          onChange={(e) => setLiabInterestRate(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                          placeholder="e.g. 8.5"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[#86868b] mb-1">Monthly EMI (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={emiAmount}
                          onChange={(e) => setEmiAmount(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                          placeholder="Monthly payment"
                        />
                      </div>

                      <div>
                        <label className="block text-[#86868b] mb-1">Start Date *</label>
                        <input
                          type="date"
                          required
                          value={liabStartDate}
                          onChange={(e) => setLiabStartDate(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[#86868b] mb-1">Principal Amount (Original loan amount ₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={originalAmt}
                          onChange={(e) => setOriginalAmt(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                          placeholder="Original loan amount"
                        />
                      </div>

                      <div>
                        <label className="block text-[#86868b] mb-1">Due Date</label>
                        <input
                          type="date"
                          value={liabDueDate}
                          onChange={(e) => setLiabDueDate(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowMoreDetails(!showMoreDetails)}
                      className="text-cyan-300 font-bold text-xs hover:underline flex items-center gap-1"
                    >
                      {showMoreDetails ? '▲ Less details' : '▼ More details (Lender, Account No, First EMI Date)'}
                    </button>

                    {showMoreDetails && (
                      <div className="space-y-3 p-3 rounded-xl bg-white/[0.04] border border-white/10">
                        <div>
                          <label className="block text-[#86868b] mb-1">First EMI Date</label>
                          <input
                            type="date"
                            value={firstEmiDate}
                            onChange={(e) => setFirstEmiDate(e.target.value)}
                            className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[#86868b] mb-1">Lender / Bank</label>
                            <input
                              type="text"
                              value={lenderBank}
                              onChange={(e) => setLenderBank(e.target.value)}
                              className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white"
                              placeholder="e.g. SBI, HDFC"
                            />
                          </div>

                          <div>
                            <label className="block text-[#86868b] mb-1">Loan Account No.</label>
                            <input
                              type="text"
                              value={loanAccountNo}
                              onChange={(e) => setLoanAccountNo(e.target.value)}
                              className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white"
                              placeholder="e.g. GL20250101"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-4 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => setWizardStep(1)}
                        className="px-4 py-2 rounded-xl bg-white/[0.06] text-white hover:bg-white/[0.1]"
                      >
                        Back
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2.5 rounded-xl bg-rose-500 text-white font-bold hover:bg-rose-600 shadow-lg"
                      >
                        Save Liability
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </GlassCard>
        </div>
      )}

      {/* RICH ADD & EDIT ACCOUNT MODAL (EXACT SAME AS CSV CONFLICT WIZARD) */}
      {showAccountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-sans">
          <GlassCard elevated className="w-full max-w-xl p-6 border border-white/20 max-h-[92vh] overflow-y-auto">
            {/* Header & Classification Toggle */}
            <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <div className="flex gap-1.5 p-1 bg-black/40 rounded-xl border border-white/10 font-mono text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setAccClassification('asset')
                        if (accType === 'credit_card') setAccType('bank')
                        if (!getAssetSubcategories(accMainCat).includes(accSubcat)) {
                          setAccSubcat(getAssetSubcategories(accMainCat)[0] || ASSET_CATEGORIES[0])
                        }
                      }}
                      className={`px-3 py-1 rounded-lg font-bold transition-all ${
                        accClassification === 'asset' ? 'bg-emerald-500 text-black shadow' : 'text-[#86868b] hover:text-white'
                      }`}
                    >
                      Asset
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccClassification('liability')
                        if (!LIABILITY_TYPES.includes(accSubcat)) {
                          setAccSubcat(LIABILITY_TYPES[0])
                        }
                      }}
                      className={`px-3 py-1 rounded-lg font-bold transition-all ${
                        accClassification === 'liability' ? 'bg-rose-500 text-white shadow' : 'text-[#86868b] hover:text-white'
                      }`}
                    >
                      Liability
                    </button>
                  </div>
                </div>

                <h3 className="text-base font-bold text-white">
                  {editingAccount ? `Modify Account (${editingAccount.name})` : 'Add New Account'}
                </h3>
                <p className="text-xs text-[#86868b]">Configure rich details & asset/liability parameters</p>
              </div>

              <button onClick={() => setShowAccountModal(false)} className="text-[#86868b] hover:text-white">✕</button>
            </div>

            {duplicateWarning && (
              <div className="p-3 mb-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 flex items-center gap-2 text-xs">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>{duplicateWarning}</span>
              </div>
            )}

            <form onSubmit={handleSaveAccount} className="space-y-4 text-xs font-sans">
              <div>
                <label className="block text-[#86868b] mb-1">Account Name *</label>
                <input
                  type="text"
                  required
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white"
                  placeholder="e.g. HDFC Salary Account, CUB FD, ICICI Credit Card"
                />
              </div>

              {accClassification === 'asset' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#86868b] mb-1">Asset Main Category</label>
                    <select
                      value={accMainCat}
                      onChange={(e) => {
                        const newCat = e.target.value
                        setAccMainCat(newCat)
                        setAccSubcat(getAssetSubcategories(newCat)[0] || ASSET_CATEGORIES[0])
                      }}
                      className="w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-white/10 text-white font-mono"
                    >
                      {Object.keys(ALL_ASSET_CATEGORIES).map(catKey => (
                        <option key={catKey} value={catKey}>{ALL_ASSET_CATEGORIES[catKey].label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[#86868b] mb-1">Asset Subcategory</label>
                    <select
                      value={accSubcat}
                      onChange={(e) => setAccSubcat(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-white/10 text-cyan-300 font-mono font-bold"
                    >
                      <GroupedSelectOptions groups={getAssetSubcategoryGroups(accMainCat)} />
                    </select>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[#86868b] mb-1">Loan / Debt Subcategory</label>
                  <select
                    value={accSubcat}
                    onChange={(e) => setAccSubcat(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-white/10 text-rose-300 font-mono font-bold"
                  >
                    {LIABILITY_TYPES.map(opt => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
              )}

              {accClassification === 'asset' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[#86868b] mb-1">Current Value / Balance (₹) *</label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        value={accOpeningBal}
                        onChange={(e) => setAccOpeningBal(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                        placeholder="Total value"
                      />
                    </div>

                    <div>
                      <label className="block text-[#86868b] mb-1">Amount Deposited / Invested Amount (₹)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={accInvestedVal}
                        onChange={(e) => setAccInvestedVal(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                        placeholder="Total deposits"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[#86868b] mb-1">Interest Rate (%) p.a.</label>
                      <input
                        type="number"
                        step="0.01"
                        value={accInterestRate}
                        onChange={(e) => setAccInterestRate(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                        placeholder="e.g. 7.5"
                      />
                    </div>

                    <div>
                      <label className="block text-[#86868b] mb-1">Deposit / Start Date</label>
                      <input
                        type="date"
                        value={accStartDate}
                        onChange={(e) => setAccStartDate(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[#86868b] mb-1">Outstanding Amount (₹) *</label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        value={accOpeningBal}
                        onChange={(e) => setAccOpeningBal(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                        placeholder="Current balance"
                      />
                    </div>

                    <div>
                      <label className="block text-[#86868b] mb-1">Principal Amount (Original loan ₹)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={accOriginalAmt}
                        onChange={(e) => setAccOriginalAmt(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                        placeholder="Original principal"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[#86868b] mb-1">Interest Rate (%) *</label>
                      <input
                        type="number"
                        step="0.01"
                        value={accInterestRate}
                        onChange={(e) => setAccInterestRate(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                        placeholder="e.g. 8.5"
                      />
                    </div>

                    <div>
                      <label className="block text-[#86868b] mb-1">Monthly EMI (₹)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={accEmiAmount}
                        onChange={(e) => setAccEmiAmount(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                        placeholder="Monthly EMI"
                      />
                    </div>

                    <div>
                      <label className="block text-[#86868b] mb-1">Start Date</label>
                      <input
                        type="date"
                        value={accStartDate}
                        onChange={(e) => setAccStartDate(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[#86868b] mb-1">Lender / Bank</label>
                      <input
                        type="text"
                        value={accLenderBank}
                        onChange={(e) => setAccLenderBank(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white text-xs"
                        placeholder="e.g. SBI, HDFC"
                      />
                    </div>

                    <div>
                      <label className="block text-[#86868b] mb-1">Loan Account No.</label>
                      <input
                        type="text"
                        value={accLoanAccountNo}
                        onChange={(e) => setAccLoanAccountNo(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white text-xs"
                        placeholder="e.g. GL20250101"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowAccountModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/[0.06] text-white hover:bg-white/[0.1]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-purple-600 text-white font-bold hover:bg-purple-500 shadow-lg"
                >
                  {editingAccount ? 'Update Account' : 'Save Account'}
                </button>
              </div>
            </form>
          </GlassCard>
        </div>
      )}
    </>
  )
}

function formatINRShort(val: number): string {
  return formatINRCompact(val)
}
