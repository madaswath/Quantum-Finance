import React, { useState, useEffect, useRef } from 'react'
import { scheduleKind } from '../utils/loanPayoff'
import { GlassCard } from '../components/GlassCard'
import { PremiumGate } from '../components/billing/PremiumGate'
import {
  PieChart, Plus, ArrowUpRight, TrendingUp, ShieldAlert, Sparkles, Building2, CreditCard, Edit2, Trash2,
  Landmark, Wallet, Layers, ArrowRight, AlertTriangle, Search, Home, Car, User, GraduationCap, Coins,
  Briefcase, Users, MoreHorizontal, ShieldCheck, Bitcoin, ChevronRight, ChevronDown, ChevronLeft, X, Info
} from 'lucide-react'
import {
  fetchAssets, createAsset, updateAsset, deleteAsset, fetchLiabilities, createLiability, updateLiability, deleteLiability, fetchAccounts, createAccount, updateAccount, deleteAccount, createRecurringEntry, fetchNetWorthHistory
} from '../services/api'
import {
  COMMON_ASSET_TYPES, ALL_ASSET_CATEGORIES, COMMON_LIABILITY_TYPES, ASSET_CATEGORIES, LIABILITY_TYPES,
  getAssetSubcategories, getAssetSubcategoryGroups, isCashSavingsAssetClass, accountTypeForAssetClass,
  netWorthMonthChange, portfolioBucketLabel, portfolioMoneyBucket,
} from '../utils/taxonomy'
import { CASH_ACCOUNT_TYPES, computePortfolioTotals, buildAssetTabRows, buildLiabilityTabRows, findLinkedAsset, findLinkedLiability, getAccountHoldingType, inferAssetClassFromAccount, normalizeId, hasPortfolioNameConflict } from '../utils/portfolioAggregation'
import { formatINRCompact } from '../utils/formatCurrency'
import { GroupedSelectOptions } from '../components/TaxonomySelectOptions'
import { consumeQuickAction, QUICK_ACTION_EVENT, QuickAction } from '../utils/quickActions'
import { MobilePortfolio } from '../components/mobile/MobilePortfolio'
import { PageIntro } from '../components/navigation/PageIntro'
import { ReauthBanner, extractReauthAccounts } from '../components/portfolio/ReauthBanner'
import {
  PortfolioHoldingSnapshot,
  formatPortfolioDisplayDate,
  type SnapshotField,
} from '../components/portfolio/PortfolioHoldingSnapshot'
import { LoadingState } from '../components/ui/LoadingState'
import { AssetCategoryFields, LiabilityCategoryFields } from '../components/portfolio/CategoryHoldingFields'
import {
  assetExtrasFromRow,
  assetExtrasPayload,
  assetFieldProfile,
  emptyAssetExtras,
  emptyLiabilityExtras,
  isMutualFundClass,
  liabilityExtrasFromRow,
  liabilityExtrasPayload,
  liabilityFieldProfile,
  savedValueLabel,
  type AssetExtraValues,
} from '../utils/holdingProfile'

import { APP_PATHS } from '../routing/paths'
import { resolvePortfolioSubTab, type PortfolioSubTab } from '../routing/appNavigation'

function addMonths(isoDate: string, months: number): string {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return isoDate
  const day = date.getDate()
  date.setDate(1)
  date.setMonth(date.getMonth() + months)
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  date.setDate(Math.min(day, lastDay))
  return date.toISOString().slice(0, 10)
}

type PortfolioPageProps = {
  locationHash?: string
}

export const PortfolioPage: React.FC<PortfolioPageProps> = ({ locationHash = '' }) => {
  const [assets, setAssets] = useState<any[]>([])
  const [liabilities, setLiabilities] = useState<any[]>([])
  const [accounts, setAccounts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  // Sub-Tab Navigation State
  const [activeSubTab, setActiveSubTab] = useState<'assets' | 'liabilities' | 'accounts' | 'allocation'>('assets')
  const [holdingLayout, setHoldingLayout] = useState<'list' | 'group'>('list')
  const [openHoldingId, setOpenHoldingId] = useState<string | null>(null)
  const [emiAsRecurring, setEmiAsRecurring] = useState(false)

  // PER-TAB PAGINATION STATE (5 ITEMS PER PAGE)
  const [assetPage, setAssetPage] = useState(1)
  const [assetBucket, setAssetBucket] = useState<'all' | 'cash' | 'investments' | 'property'>('all')
  const [monthDelta, setMonthDelta] = useState<number | null>(null)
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
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null)
  const [editingLiabilityId, setEditingLiabilityId] = useState<string | null>(null)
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
  const [assetExtras, setAssetExtras] = useState<AssetExtraValues>(emptyAssetExtras())
  const [liabExtras, setLiabExtras] = useState(emptyLiabilityExtras())

  // Liability Form State (Step 2)
  const [liabName, setLiabName] = useState('')
  const [liabType, setLiabType] = useState('Home Loan')
  const [outstandingAmt, setOutstandingAmt] = useState('')
  const [originalAmt, setOriginalAmt] = useState('')
  const [liabInterestRate, setLiabInterestRate] = useState('')
  const [emiAmount, setEmiAmount] = useState('')
  const [liabStartDate, setLiabStartDate] = useState(new Date().toISOString().split('T')[0])
  const [liabTenureMonths, setLiabTenureMonths] = useState('')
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
  const [accTenureMonths, setAccTenureMonths] = useState('')
  const [accDueDate, setAccDueDate] = useState(new Date().toISOString().split('T')[0])
  const [accLenderBank, setAccLenderBank] = useState('')
  const [accLoanAccountNo, setAccLoanAccountNo] = useState('')
  const [accBalAsOf, setAccBalAsOf] = useState(new Date().toISOString().split('T')[0])
  const [accAssetExtras, setAccAssetExtras] = useState<AssetExtraValues>(emptyAssetExtras())
  const [accLiabExtras, setAccLiabExtras] = useState(emptyLiabilityExtras())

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
    fetchNetWorthHistory()
      .then((data) => setMonthDelta(netWorthMonthChange(data.history || [])))
      .catch(() => setMonthDelta(null))
  }, [])

  useEffect(() => {
    const stored = sessionStorage.getItem('pocketfi_asset_bucket')
    if (stored === 'cash' || stored === 'investments' || stored === 'property') {
      setAssetBucket(stored)
      setActiveSubTab('assets')
      sessionStorage.removeItem('pocketfi_asset_bucket')
    }
    const tab = resolvePortfolioSubTab(APP_PATHS.assets, locationHash) as PortfolioSubTab | null
    if (tab) setActiveSubTab(tab)
  }, [locationHash])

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

  const checkAccountDuplicate = (name: string) => {
    const linkedAsset = editingAccount ? findLinkedAsset(editingAccount, assets) : null
    const linkedLiability = editingAccount ? findLinkedLiability(editingAccount, liabilities) : null
    return hasPortfolioNameConflict(name, accounts, assets, liabilities, {
      accountId: editingAccount?.id,
      assetId: linkedAsset?.id,
      liabilityId: linkedLiability?.id,
    })
  }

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

    if (!editingAssetId && checkAssetDuplicate(trimmedName)) {
      setDuplicateWarning(`'${trimmedName}' already exists as an account or asset. Use a unique name or edit the existing record.`)
      return
    }

    const invVal = parseFloat(investedVal) || 0
    const rate = parseFloat(assetInterestRate) || 0
    const accrued = calculateAccruedInterest(invVal, rate, assetStartDate)
    const currVal = parseFloat(currentVal) || (invVal + accrued)
    const balanceAsOf = new Date().toISOString().split('T')[0]

    const extras = assetExtrasPayload(assetExtras)
    try {
      if (editingAssetId) {
        await updateAsset(editingAssetId, {
          name: trimmedName,
          asset_class: assetClass,
          current_value: currVal,
          invested_value: invVal || currVal,
          interest_rate: rate,
          start_date: assetStartDate || null,
          accrued_interest: accrued,
          held_in_account_id: heldInAccountId || null,
          currency: 'INR',
          ...extras,
        })
      } else if (isCashSavingsAssetClass(assetClass)) {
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
          ...extras,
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
          currency: 'INR',
          ...extras,
        })
      }

        if (saveAndAddAnother) {
        setAssetName('')
        setCurrentVal('')
        setInvestedVal('')
        setAssetExtras(emptyAssetExtras())
        setWizardStep(1)
      } else {
        setShowAddModal(false)
        resetHoldingWizard()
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

    if (!editingLiabilityId && checkLiabilityDuplicate(liabName)) {
      setDuplicateWarning(`Liability '${liabName}' already exists. Confirm unique name or update liability.`)
      return
    }

    const outAmt = parseFloat(outstandingAmt) || 0
    const origAmt = parseFloat(originalAmt) || outAmt

    const tenureMonths = parseInt(liabTenureMonths, 10)
    const termEnd = scheduleKind(liabType) === 'term' && liabStartDate && tenureMonths > 0
      ? addMonths(liabStartDate, tenureMonths)
      : (liabDueDate || null)

    try {
      const liabilityPayload = {
        name: liabName,
        liability_type: liabType,
        outstanding_amount: outAmt,
        original_amount: origAmt,
        interest_rate: parseFloat(liabInterestRate) || 0,
        emi_amount: parseFloat(emiAmount) || 0,
        tenure_months: tenureMonths > 0 ? tenureMonths : null,
        start_date: liabStartDate || null,
        due_date: termEnd,
        first_emi_date: firstEmiDate || null,
        lender_bank: lenderBank || null,
        loan_account_no: loanAccountNo || null,
        currency: 'INR',
        ...liabilityExtrasPayload(liabExtras),
      }
      if (editingLiabilityId) {
        await updateLiability(editingLiabilityId, liabilityPayload)
      } else {
        await createLiability(liabilityPayload)
        if (emiAsRecurring && parseFloat(emiAmount) > 0) {
          await createRecurringEntry({
            type: 'expense',
            title: `${liabName} EMI`,
            amount: parseFloat(emiAmount),
            category: 'Debt Payments',
            frequency: 'monthly',
            next_due_date: firstEmiDate || liabDueDate,
          })
        }
      }

      setShowAddModal(false)
      resetHoldingWizard()
      loadData({ silent: true })
    } catch (err) {
      console.error(err)
    }
  }

  const resetHoldingWizard = () => {
    setEditingAssetId(null)
    setEditingLiabilityId(null)
    setWizardStep(1)
    setDuplicateWarning('')
    setAssetExtras(emptyAssetExtras())
    setLiabExtras(emptyLiabilityExtras())
  }

  const openAddHoldingWizard = (tab: 'asset' | 'liability' = 'asset') => {
    resetHoldingWizard()
    setActiveWizardTab(tab)
    setShowAddModal(true)
  }

  const accountForPortfolioRow = (row: { account_id?: string; id?: string; source?: string }) => {
    const accountId = row.account_id || (String(row.id || '').startsWith('account-') ? String(row.id).replace(/^account-/, '') : null)
    if (!accountId) return null
    return accounts.find((acc) => normalizeId(acc.id) === normalizeId(accountId)) || null
  }

  const openEditAssetRow = (row: any) => {
    const acc = accountForPortfolioRow(row)
    if (acc) {
      handleOpenEditAccountModal(acc)
      return
    }
    if (row.source !== 'holding') return
    setEditingAssetId(String(row.id))
    setActiveWizardTab('asset')
    setSelectedAssetSubcat(row.asset_class || '')
    setAssetClass(row.asset_class || 'Direct Stock / Shares')
    setAssetName(row.name || '')
    setCurrentVal(String(row.current_value ?? ''))
    setInvestedVal(String(row.invested_value ?? ''))
    setAssetInterestRate(row.interest_rate ? String(row.interest_rate) : '')
    setAssetStartDate(row.start_date || '')
    setHeldInAccountId(row.held_in_account_id ? String(row.held_in_account_id) : '')
    setAssetExtras(assetExtrasFromRow(row))
    setWizardStep(2)
    setDuplicateWarning('')
    setShowAddModal(true)
  }

  const openEditLiabilityRow = (row: any) => {
    const acc = accountForPortfolioRow(row)
    if (acc) {
      handleOpenEditAccountModal(acc)
      return
    }
    if (row.source !== 'holding') return
    setEditingLiabilityId(String(row.id))
    setActiveWizardTab('liability')
    setSelectedLiabilityType(row.liability_type || 'Personal Loan')
    setLiabType(row.liability_type || 'Personal Loan')
    setLiabName(row.name || '')
    setOutstandingAmt(String(row.outstanding_amount ?? ''))
    setOriginalAmt(String(row.original_amount ?? row.outstanding_amount ?? ''))
    setLiabInterestRate(row.interest_rate ? String(row.interest_rate) : '')
    setEmiAmount(row.emi_amount ? String(row.emi_amount) : '')
    setLiabTenureMonths(row.tenure_months ? String(row.tenure_months) : '')
    setLiabStartDate(row.start_date || new Date().toISOString().split('T')[0])
    setLiabDueDate(row.due_date || new Date().toISOString().split('T')[0])
    setLenderBank(row.lender_bank || '')
    setLoanAccountNo(row.loan_account_no || '')
    setLiabExtras(liabilityExtrasFromRow(row))
    setWizardStep(2)
    setDuplicateWarning('')
    setShowAddModal(true)
  }

  const viewPortfolioRowInAccounts = (row: any) => {
    const acc = accountForPortfolioRow(row)
    if (acc) {
      selectPortfolioTab('accounts')
      handleOpenEditAccountModal(acc)
      return
    }
    if (activeSubTab === 'assets') openEditAssetRow(row)
    else openEditLiabilityRow(row)
  }

  const deleteAssetRow = async (row: any) => {
    const acc = accountForPortfolioRow(row)
    if (acc) {
      await handleDeleteAccountAction(String(acc.id))
      return
    }
    if (row.source === 'holding' && !window.confirm('Delete this asset holding?')) return
    if (row.source === 'holding') {
      await deleteAsset(row.id)
      await loadData({ silent: true })
    }
  }

  const deleteLiabilityRow = async (row: any) => {
    const acc = accountForPortfolioRow(row)
    if (acc) {
      await handleDeleteAccountAction(String(acc.id))
      return
    }
    if (row.source === 'holding' && !window.confirm('Delete this liability?')) return
    if (row.source === 'holding') {
      await deleteLiability(row.id)
      await loadData({ silent: true })
    }
  }

  const assetSnapshotFields = (a: any, inv: number, curr: number): SnapshotField[] => {
    const profile = assetFieldProfile(a.asset_class || '')
    const fields: SnapshotField[] = [
      { label: 'Type', value: a.asset_class || '—' },
      { label: savedValueLabel(a.asset_class || ''), value: `₹${formatINRShort(curr)}` },
    ]
    if (isMutualFundClass(a.asset_class || '')) {
      fields.push({
        label: 'Saved on',
        value: formatPortfolioDisplayDate(a.value_recorded_on),
      })
    }
    if (a.scheme_code) fields.push({ label: 'Scheme code', value: String(a.scheme_code) })
    if (profile.showInvested) fields.push({ label: 'Invested', value: `₹${formatINRShort(inv)}` })
    if (profile.showRate) {
      fields.push({
        label: 'Interest rate',
        value: a.interest_rate > 0 ? `${a.interest_rate}% p.a.` : '—',
      })
    }
    if (profile.showStart) fields.push({ label: 'Start date', value: formatPortfolioDisplayDate(a.start_date) })
    if (a.symbol) fields.push({ label: 'Symbol', value: String(a.symbol) })
    if (a.units) fields.push({ label: 'Units', value: String(a.units) })
    if (a.folio) fields.push({ label: 'Folio', value: String(a.folio) })
    if (a.installment_amount) fields.push({ label: 'Installment', value: `₹${formatINRShort(parseFloat(a.installment_amount))}` })
    if (a.maturity_date) fields.push({ label: 'Maturity', value: formatPortfolioDisplayDate(a.maturity_date) })
    if (a.tenure_months) fields.push({ label: 'Tenure', value: `${a.tenure_months} months` })
    if (a.weight_grams) fields.push({ label: 'Weight', value: `${a.weight_grams} g` })
    if (a.purity) fields.push({ label: 'Purity', value: String(a.purity) })
    if (a.tier) fields.push({ label: 'Tier', value: String(a.tier) })
    if (a.annual_contribution) fields.push({ label: 'This year', value: `₹${formatINRShort(parseFloat(a.annual_contribution))}` })
    if (a.employee_share) fields.push({ label: 'Employee share', value: `₹${formatINRShort(parseFloat(a.employee_share))}` })
    if (a.employer_share) fields.push({ label: 'Employer share', value: `₹${formatINRShort(parseFloat(a.employer_share))}` })
    if (a.city) fields.push({ label: 'City', value: String(a.city) })
    if (a.counterparty) fields.push({ label: 'Held by', value: String(a.counterparty) })
    fields.push({
      label: 'Source',
      value: a.source === 'account' ? 'Linked account' : 'Manual holding',
    })
    return fields
  }

  const liabilitySnapshotFields = (l: any, orig: number, out: number): SnapshotField[] => {
    const profile = liabilityFieldProfile(l.liability_type || '')
    const fields: SnapshotField[] = [
      { label: 'Type', value: l.liability_type || '—' },
      { label: 'Outstanding', value: `₹${formatINRShort(out)}` },
    ]
    if (profile.showPrincipal) fields.push({ label: 'Principal', value: `₹${formatINRShort(orig)}` })
    if (profile.showRate) {
      fields.push({
        label: 'Interest rate',
        value: l.interest_rate > 0 ? `${l.interest_rate}%` : '—',
      })
    }
    if (profile.showEmi) {
      fields.push({
        label: 'Monthly EMI',
        value: l.emi_amount > 0 ? `₹${formatINRShort(parseFloat(l.emi_amount))}` : '—',
      })
    }
    if (profile.showStart) fields.push({ label: 'Start date', value: formatPortfolioDisplayDate(l.start_date) })
    if (profile.showTenure) fields.push({ label: 'Tenure', value: l.tenure_months ? `${l.tenure_months} months` : '—' })
    if (profile.showDue) fields.push({ label: 'Due date', value: formatPortfolioDisplayDate(l.due_date) })
    if (l.credit_limit) fields.push({ label: 'Credit limit', value: `₹${formatINRShort(parseFloat(l.credit_limit))}` })
    if (l.statement_amount) fields.push({ label: 'Statement', value: `₹${formatINRShort(parseFloat(l.statement_amount))}` })
    if (l.billing_day) fields.push({ label: 'Billing day', value: String(l.billing_day) })
    if (l.payment_due_day) fields.push({ label: 'Payment due day', value: String(l.payment_due_day) })
    if (l.lender_bank) fields.push({ label: 'Lender', value: l.lender_bank })
    return fields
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
      setAccTenureMonths(matchingLiab?.tenure_months ? String(matchingLiab.tenure_months) : '')
      if (matchingLiab?.due_date) setAccDueDate(matchingLiab.due_date)
      setAccLenderBank(matchingLiab?.lender_bank || '')
      setAccLoanAccountNo(matchingLiab?.loan_account_no || '')
      setAccLiabExtras(liabilityExtrasFromRow(matchingLiab))
      setAccAssetExtras(emptyAssetExtras())
    } else {
      setAccMainCat('Debt')
      setAccSubcat(matchingAst?.asset_class || inferAssetClassFromAccount(acc))
      setAccInvestedVal((matchingAst?.invested_value || acc.opening_balance || 0).toString())
      setAccInterestRate((matchingAst?.interest_rate || 0).toString())
      if (matchingAst?.start_date) setAccStartDate(matchingAst.start_date)
      else setAccStartDate(new Date().toISOString().split('T')[0])
      setAccAssetExtras(assetExtrasFromRow(matchingAst))
      setAccLiabExtras(emptyLiabilityExtras())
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
    const isCard = /credit card/i.test(accSubcat)
    const finalAccType =
      accClassification === 'liability'
        ? (isCard ? 'credit_card' : (accType === 'credit_card' ? 'bank' : accType || 'bank'))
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
        ...assetExtrasPayload(accAssetExtras),
      }
    }

    return {
      ...base,
      liability_type: accSubcat,
      original_amount: origAmt,
      interest_rate: rate,
      emi_amount: emi,
      tenure_months: parseInt(accTenureMonths, 10) > 0 ? parseInt(accTenureMonths, 10) : null,
      start_date: accStartDate || null,
      due_date: accDueDate || null,
      lender_bank: accLenderBank || null,
      loan_account_no: accLoanAccountNo || null,
      ...liabilityExtrasPayload(accLiabExtras),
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
      case 'TrendingUp': return <TrendingUp className="w-5 h-5 text-investment" />
      case 'PieChart': return <PieChart className="w-5 h-5 text-ai" />
      case 'Coins': return <Coins className="w-5 h-5 text-warning" />
      case 'Wallet': return <Wallet className="w-5 h-5 text-[#38bdf8]" />
      case 'Landmark': return <Landmark className="w-5 h-5 text-teal-400" />
      case 'Home': return <Home className="w-5 h-5 text-orange-400" />
      case 'Briefcase': return <Briefcase className="w-5 h-5 text-investment" />
      case 'ShieldCheck': return <ShieldCheck className="w-5 h-5 text-teal-300" />
      case 'Car': return <Car className="w-5 h-5 text-danger" />
      case 'User': return <User className="w-5 h-5 text-[#38bdf8]" />
      case 'GraduationCap': return <GraduationCap className="w-5 h-5 text-indigo-400" />
      case 'CreditCard': return <CreditCard className="w-5 h-5 text-danger" />
      case 'Users': return <Users className="w-5 h-5 text-teal-300" />
      case 'Bitcoin': return <Bitcoin className="w-5 h-5 text-warning" />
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
  const filteredAssetRows =
    assetBucket === 'all'
      ? assetTabRows
      : assetTabRows.filter((row) => portfolioMoneyBucket(row.asset_class || '') === assetBucket)
  const totalAssetPages = Math.ceil(filteredAssetRows.length / ITEMS_PER_PAGE) || 1
  const paginatedAssets = filteredAssetRows.slice((assetPage - 1) * ITEMS_PER_PAGE, assetPage * ITEMS_PER_PAGE)

  const totalLiabilityPages = Math.ceil(liabilityTabRows.length / ITEMS_PER_PAGE) || 1
  const paginatedLiabilities = liabilityTabRows.slice((liabilityPage - 1) * ITEMS_PER_PAGE, liabilityPage * ITEMS_PER_PAGE)

  const totalAccountPages = Math.ceil(accounts.length / ITEMS_PER_PAGE) || 1
  const paginatedAccounts = accounts.slice((accountPage - 1) * ITEMS_PER_PAGE, accountPage * ITEMS_PER_PAGE)

  const mobilePortfolioRows =
    activeSubTab === 'assets'
      ? filteredAssetRows.map((r) => {
          const bucket = portfolioMoneyBucket(r.asset_class || '')
          const invested = parseFloat(String(r.invested_value || 0))
          const current = parseFloat(String(r.current_value || 0))
          const cash = bucket === 'cash'
          const gain = current - invested
          return {
            id: String(r.id),
            name: r.name,
            value: current,
            subtitle: `${portfolioBucketLabel(bucket)} · ${r.asset_class || 'Holding'}`,
            gainLabel: cash || invested <= 0 ? undefined : `${gain >= 0 ? '+' : ''}₹${formatINRShort(gain)}`,
            gainPositive: gain >= 0,
          }
        })
      : activeSubTab === 'liabilities'
        ? liabilityTabRows.map((r) => ({
            id: String(r.id),
            name: r.name,
            value: parseFloat(String(r.outstanding_amount || r.original_amount || 0)),
            subtitle: r.liability_type,
            note: r.source === 'account' ? 'Same loan as in Accounts' : undefined,
          }))
        : accounts.map((a) => ({
            id: String(a.id),
            name: a.name,
            value: parseFloat(String(a.balance || 0)),
            subtitle: a.type,
            syncStatus: (a.needs_reauth ? 'needs_reauth' : a.last_synced_at ? 'connected' : 'unknown') as 'connected' | 'needs_reauth' | 'unknown',
            lastSyncedAt: a.last_synced_at || null,
          }))

  const reauthAccounts = extractReauthAccounts(accounts)
  const portfolioSubTabsRef = useRef<HTMLDivElement>(null)

  const selectPortfolioTab = (tab: 'assets' | 'liabilities' | 'accounts' | 'allocation') => {
    setActiveSubTab(tab)
    setOpenHoldingId(null)
    if (tab === 'assets') setAssetPage(1)
    else if (tab === 'liabilities') setLiabilityPage(1)
    else if (tab === 'accounts') setAccountPage(1)
    requestAnimationFrame(() => {
      portfolioSubTabsRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' })
    })
  }

  if (loading && accounts.length === 0 && assetTabRows.length === 0) {
    return <LoadingState variant="metric" label="Loading portfolio…" className="min-h-[40vh]" />
  }

  const accountsView = activeSubTab === 'accounts'

  return (
    <>
      <PageIntro
        title={accountsView ? 'Accounts' : 'Portfolio'}
        subtitle={
          accountsView
            ? 'Bank, cash, card, and loan balances. A loan edited here updates the matching liability.'
            : 'Assets are what you own. Liabilities are what you owe. Net worth is assets minus liabilities.'
        }
      />
      <div className="lg:hidden">
        <MobilePortfolio
          netWorth={netWorthVal}
          monthChange={monthDelta}
          totalAssets={totalAssetVal}
          totalLiabilities={totalLiabVal}
          activeTab={activeSubTab}
          onTabChange={(tab) => selectPortfolioTab(tab)}
          rows={mobilePortfolioRows}
          loading={loading}
          categoryGroups={categoryGroups}
          targetAllocations={targets}
          reauthBanner={
            reauthAccounts.length > 0 ? (
              <ReauthBanner accounts={reauthAccounts} onReconnect={() => {}} />
            ) : null
          }
          onAdd={() => openAddHoldingWizard(activeSubTab === 'liabilities' ? 'liability' : 'asset')}
          expandedRowId={
            activeSubTab === 'assets' || activeSubTab === 'liabilities' ? openHoldingId : null
          }
          onRowClick={
            activeSubTab === 'accounts'
              ? (row) => {
                  const acc = accounts.find((a) => String(a.id) === row.id)
                  if (acc) handleOpenEditAccountModal(acc)
                }
              : activeSubTab === 'assets' || activeSubTab === 'liabilities'
                ? (row) => setOpenHoldingId((prev) => (prev === row.id ? null : row.id))
                : undefined
          }
          renderExpandedContent={(row) => {
            if (activeSubTab === 'assets') {
              const a = assetTabRows.find((r) => String(r.id) === row.id)
              if (!a) return null
              const inv = parseFloat(a.invested_value) || 0
              const curr = parseFloat(a.current_value) || 0
              const gain = curr - inv
              const returnPct = inv > 0 ? ((gain / inv) * 100).toFixed(1) : '0'
              return (
                <PortfolioHoldingSnapshot
                  compact
                  fields={assetSnapshotFields(a, inv, curr)}
                  performancePct={returnPct}
                  performanceGain={gain}
                  formatMoney={formatINRShort}
                  onViewDetails={a.source === 'account' ? () => viewPortfolioRowInAccounts(a) : undefined}
                  onEdit={() => openEditAssetRow(a)}
                  onDelete={() => deleteAssetRow(a)}
                />
              )
            }
            if (activeSubTab === 'liabilities') {
              const l = liabilityTabRows.find((r) => String(r.id) === row.id)
              if (!l) return null
              const orig = parseFloat(l.original_amount) || parseFloat(l.outstanding_amount) || 0
              const out = parseFloat(l.outstanding_amount) || 0
              const paid = Math.max(0, orig - out)
              const progressPct = orig > 0 ? Math.min(100, Math.round((paid / orig) * 100)) : 0
              return (
                <PortfolioHoldingSnapshot
                  compact
                  fields={liabilitySnapshotFields(l, orig, out)}
                  progressPct={progressPct}
                  progressPaidLabel={`₹${formatINRShort(paid)} paid`}
                  formatMoney={formatINRShort}
                  onViewDetails={l.source === 'account' ? () => viewPortfolioRowInAccounts(l) : undefined}
                  onEdit={() => openEditLiabilityRow(l)}
                  onDelete={() => deleteLiabilityRow(l)}
                />
              )
            }
            return null
          }}
        />
      </div>

      <div className="hidden lg:block space-y-6">
      {reauthAccounts.length > 0 && (
        <ReauthBanner accounts={reauthAccounts} onReconnect={() => {}} />
      )}
      {/* Net Worth Summary Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-mono">
        <GlassCard className="p-5 flex items-center justify-between border-border-subtle bg-surface-elevated/80 shadow-sm">
          <div>
            <p className="text-[10px] pf-text-muted uppercase font-bold tracking-wider">Total Assets (Holdings + Accounts)</p>
            <p className="text-2xl font-extrabold pf-text-income">₹{formatINRShort(totalAssetVal)}</p>
            <p className="text-[10px] pf-text-muted mt-1 font-mono">
              Holdings ₹{formatINRShort(totalRecordedAssetsVal)} · Accounts ₹{formatINRShort(totalAccountBalances)}
            </p>
          </div>
          <TrendingUp className="w-6 h-6 pf-text-income" />
        </GlassCard>

        <GlassCard className="p-5 flex items-center justify-between border-border-subtle bg-surface-elevated/80 shadow-sm">
          <div>
            <p className="text-[10px] pf-text-muted uppercase font-bold tracking-wider">Total Liabilities & Debt</p>
            <p className="text-2xl font-extrabold pf-text-expense">₹{formatINRShort(totalLiabVal)}</p>
            <p className="text-[10px] pf-text-muted mt-1 font-mono">
              Loans ₹{formatINRShort(totalLiabVal - totalAccountDebt)} · Cards ₹{formatINRShort(totalAccountDebt)}
            </p>
          </div>
          <ShieldAlert className="w-6 h-6 pf-text-expense" />
        </GlassCard>

        <GlassCard className="p-5 flex items-center justify-between border-brand/40 bg-surface-elevated shadow-sm ring-1 ring-brand/10">
          <div>
            <p className="text-[10px] pf-text-muted uppercase font-bold tracking-wider">Consolidated Net Worth</p>
            <p className={`text-2xl font-extrabold ${netWorthVal >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              ₹{formatINRShort(netWorthVal)}
            </p>
            {monthDelta != null && (
              <p className={`text-[10px] mt-1 font-mono ${monthDelta >= 0 ? 'text-success' : 'text-danger'}`}>
                This month {monthDelta >= 0 ? '+' : ''}₹{formatINRShort(monthDelta)}
              </p>
            )}
          </div>
          <Sparkles className="w-6 h-6 text-brand" />
        </GlassCard>
      </div>

      {/* Sub-Tab Navigation Header — stays above tab panels */}
      <div ref={portfolioSubTabsRef} className="flex items-center justify-between border-b border-border-subtle pb-2 scroll-mt-24">
        <div className="flex overflow-x-auto no-scrollbar scroll-smooth gap-1.5 sm:gap-2 p-1 bg-surface-muted rounded-2xl border border-border-subtle max-w-full">
          <button
            onClick={() => selectPortfolioTab('assets')}
            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 sm:gap-2 flex-shrink-0 ${
              activeSubTab === 'assets' ? 'bg-brand text-brand-foreground text-black shadow' : 'pf-text-muted hover:pf-text'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span>
              <span className="hidden sm:inline">Assets & Holdings</span>
              <span className="sm:hidden">Assets</span> ({assetTab.assetAccountCount}{assetTab.orphanAssets.length > 0 ? ` + ${assetTab.orphanAssets.length}` : ''})
            </span>
          </button>

          <button
            onClick={() => selectPortfolioTab('liabilities')}
            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 sm:gap-2 flex-shrink-0 ${
              activeSubTab === 'liabilities' ? 'bg-rose-500 text-white shadow' : 'pf-text-muted hover:pf-text'
            }`}
          >
            <CreditCard className="w-4 h-4 shrink-0" />
            <span>
              <span className="hidden sm:inline">Liabilities & Debt</span>
              <span className="sm:hidden">Debt</span> ({liabilityTab.liabilityAccountCount}{liabilityTab.orphanLiabilities.length > 0 ? ` + ${liabilityTab.orphanLiabilities.length}` : ''})
            </span>
          </button>

          <button
            onClick={() => selectPortfolioTab('accounts')}
            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 sm:gap-2 flex-shrink-0 ${
              activeSubTab === 'accounts' ? 'bg-purple-600 text-white shadow' : 'pf-text-muted hover:pf-text'
            }`}
          >
            <Landmark className="w-4 h-4 shrink-0" />
            <span>
              <span className="hidden sm:inline">Accounts & Cash</span>
              <span className="sm:hidden">Accounts</span> ({accounts.length})
            </span>
          </button>

          <button
            onClick={() => selectPortfolioTab('allocation')}
            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 sm:gap-2 flex-shrink-0 ${
              activeSubTab === 'allocation' ? 'bg-brand text-brand-foreground text-black shadow' : 'pf-text-muted hover:pf-text'
            }`}
          >
            <PieChart className="w-4 h-4 shrink-0" />
            <span>Allocation</span>
          </button>
        </div>
      </div>

      {activeSubTab === 'allocation' && (
      <PremiumGate feature="advanced_portfolio" layout="section">
      <GlassCard elevated className="p-6 border-border-subtle space-y-6">
        <div className="border-b border-border-subtle pb-3">
          <h3 className="text-xl font-extrabold pf-text tracking-tight">Allocation</h3>
          <p className="text-xs pf-text-muted">Asset allocation & rebalancing</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <div className="flex flex-col sm:flex-row items-stretch gap-6 p-4 rounded-2xl bg-surface-muted border border-border-subtle">
              <div className="relative w-52 h-52 mx-auto sm:mx-0 flex items-center justify-center flex-shrink-0">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path className="pf-text/10" strokeWidth="5.5" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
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
                        strokeWidth="5.5"
                        strokeDasharray={`${pct} ${100 - pct}`}
                        strokeDashoffset={`-${accumulatedPct}`}
                        fill="none"
                      />
                    )
                  })}
                </svg>

                <div className="absolute text-center font-sans">
                  <p className="text-xl font-extrabold pf-text font-mono">₹{formatINRShort(totalAssetVal)}</p>
                  <p className="text-[10px] pf-text-muted uppercase tracking-wider font-mono">Total</p>
                </div>
              </div>

              <div className="space-y-3 font-mono text-xs w-full min-w-0">
                {Object.keys(categoryGroups).map(catName => {
                  const catObj = categoryGroups[catName]
                  const pct = totalAssetVal > 0 ? ((catObj.totalVal / totalAssetVal) * 100).toFixed(1) : '0'
                  return (
                    <div key={catName} className="flex items-center justify-between border-b border-border-subtle pb-1.5">
                      <div className="flex items-center gap-2.5">
                        <span className={`w-3 h-3 rounded-full ${catObj.dotColor}`} />
                        <span className="font-bold pf-text">{catName}</span>
                      </div>
                      <div className="flex items-center gap-4 shrink-0 tabular-nums">
                        <span className="font-extrabold pf-text">{pct}%</span>
                        <span className="pf-text-muted text-right">₹{formatINRShort(catObj.totalVal)}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold pf-text mb-3">Target vs Actual</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-sans">
                  <thead className="border-b border-border-subtle pf-text-muted uppercase font-mono">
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
                  <tbody className="divide-y divide-white/[0.06] pf-text font-mono">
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
                          <tr className="hover:bg-surface-muted transition-colors cursor-pointer" onClick={() => toggleRowExpansion(catName)}>
                            <td className="py-3 font-bold pf-text flex items-center gap-2">
                              <span className="pf-text-muted">
                                {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                              </span>
                              <span className={`w-2.5 h-2.5 rounded-full ${catObj.dotColor}`} />
                              <span>{catName}</span>
                            </td>
                            <td className="py-3 text-right font-extrabold pf-text">{actualPct.toFixed(1)}%</td>
                            <td className="py-3 text-right text-slate-300">₹{formatINRShort(catObj.totalVal)}</td>
                            <td className="py-3 text-right pf-text-muted">{tgtPct}%</td>
                            <td className="py-3 text-right pf-text-muted">₹{formatINRShort(tgtVal)}</td>
                            <td className={`py-3 text-right font-bold ${gapPct < 0 ? 'text-danger' : 'text-success'}`}>
                              {gapPct > 0 ? '+' : ''}{gapPct.toFixed(1)}%
                            </td>
                            <td className="py-3 text-right font-bold">
                              {gapVal < 0 ? (
                                <span className="text-investment">Add ₹{formatINRShort(Math.abs(gapVal))}</span>
                              ) : gapVal > 0 ? (
                                <span className="text-warning">Reduce ₹{formatINRShort(gapVal)}</span>
                              ) : (
                                <span className="text-success">Balanced</span>
                              )}
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr>
                              <td colSpan={7} className="p-0 bg-surface-muted">
                                <div className="p-3 pl-8 space-y-2 border-y border-border-subtle font-sans text-xs">
                                  <p className="text-[10px] pf-text-muted uppercase tracking-wider font-mono">
                                    Subcategories under {catName} ({catObj.items.length} holdings / accounts)
                                  </p>
                                  {catObj.items.length === 0 ? (
                                    <p className="text-xs pf-text-muted py-1 italic font-mono">No items recorded under {catName}.</p>
                                  ) : (
                                    catObj.items.map(item => {
                                      const itemPct = totalAssetVal > 0 ? ((item.value / totalAssetVal) * 100).toFixed(1) : '0'
                                      return (
                                        <div key={item.id} className="flex items-center justify-between p-2 rounded-xl bg-surface-muted border border-border-subtle font-mono">
                                          <div className="flex items-center gap-2">
                                            <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] text-brand uppercase">{item.type}</span>
                                            <span className="font-bold pf-text font-sans">{item.name}</span>
                                            <span className="text-[11px] pf-text-muted">({item.subcategory})</span>
                                          </div>
                                          <div className="flex items-center gap-4">
                                            <span className="text-brand font-bold">{itemPct}%</span>
                                            <span className="font-bold pf-text">₹{formatINRShort(item.value)}</span>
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
            {categoryGroups.Equity.items.length + categoryGroups.Debt.items.length > 0 ? (
              <div className="p-4 rounded-2xl border border-border-subtle bg-surface space-y-1">
                <p className="font-bold text-sm pf-text">A suggestion, not a target you set</p>
                <p className="text-xs pf-text-secondary">
                  Cash is {categoryGroups['Cash & Savings'].totalVal > 0 ? `₹${formatINRShort(categoryGroups['Cash & Savings'].totalVal)}` : 'not listed separately'}.
                  Equity is {categoryGroups.Equity.totalVal > 0 ? `₹${formatINRShort(categoryGroups.Equity.totalVal)}` : 'not listed yet'}.
                  Move the next SIP toward the mix you actually want.
                </p>
              </div>
            ) : (
              <p className="text-xs pf-text-secondary">Allocation notes appear after you add an investment.</p>
            )}
          </div>
        </div>
      </GlassCard>
      </PremiumGate>
      )}

      {/* SUB-TAB 1: ASSETS & HOLDINGS (PAGINATED 5 PER PAGE) */}
      {activeSubTab === 'assets' && (
        <GlassCard space-y-4>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex rounded-lg border border-border-subtle overflow-hidden text-xs">
              {([
                ['all', 'All'],
                ['cash', 'Cash'],
                ['investments', 'Investments'],
                ['property', 'Property'],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`px-3 py-1.5 ${assetBucket === id ? 'bg-brand text-white' : ''}`}
                  onClick={() => {
                    setAssetBucket(id)
                    setAssetPage(1)
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {filteredAssetRows.length === 0 ? (
            <p className="text-center py-6 text-xs pf-text-muted font-mono">
              {assetTabRows.length === 0
                ? 'No assets recorded. Add a holding or upload an investment file.'
                : `Nothing in ${assetBucket === 'all' ? 'this list' : portfolioBucketLabel(assetBucket)} yet.`}
            </p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-sans">
                  <thead className="border-b border-border-subtle pf-text-muted uppercase font-mono">
                    <tr>
                      <th className="pb-3">Asset Name</th>
                      <th className="pb-3">Asset Class / Subcategory</th>
                      <th className="pb-3 text-right">Invested Capital</th>
                      <th className="pb-3 text-right">Interest / Rate</th>
                      <th className="pb-3 text-right">Value</th>
                      <th className="pb-3 text-right">Unrealized P&L</th>
                      <th className="pb-3 text-right">Allocation %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] pf-text font-mono">
                    {(holdingLayout === 'group'
                      ? Object.entries(categoryGroups).flatMap(([catName, group]) => group.items.map((item) => ({ ...item, asset_class: item.subcategory || catName, invested_value: item.invested_value || item.value, current_value: item.value, name: item.name, id: item.id })))
                      : paginatedAssets
                    ).map((a) => {
                      const inv = parseFloat(a.invested_value) || 0
                      const curr = parseFloat(a.current_value) || 0
                      const cashBalance = a.source === 'account' && /savings|cash|wallet/i.test(String(a.asset_class || ''))
                      const gain = curr - inv
                      const returnPct = inv > 0 ? ((gain / inv) * 100).toFixed(1) : '0'
                      const allocPct = totalAssetVal > 0 ? ((curr / totalAssetVal) * 100).toFixed(1) : '0'
                      const open = openHoldingId === String(a.id)

                      return (
                        <React.Fragment key={a.id}>
                        <tr className="hover:bg-surface-muted cursor-pointer" onClick={() => setOpenHoldingId(open ? null : String(a.id))}>
                          <td className="py-3 font-medium font-sans pf-text">
                            <span>{a.name}</span>
                            <span className="block text-[10px] pf-text-secondary font-sans">{portfolioBucketLabel(portfolioMoneyBucket(a.asset_class || ''))}</span>
                          </td>
                          <td className="py-3"><span className="px-2 py-0.5 rounded bg-surface-muted text-brand font-sans">{a.asset_class}</span></td>
                          <td className="py-3 text-right pf-text-muted">{cashBalance ? '—' : `₹${formatINRShort(inv)}`}</td>
                          <td className="py-3 text-right text-warning">
                            {a.interest_rate > 0
                              ? `${a.interest_rate}% p.a.`
                              : a.symbol
                                ? String(a.symbol)
                                : a.units
                                  ? `${a.units} units`
                                  : a.folio
                                    ? String(a.folio)
                                    : a.maturity_date
                                      ? formatPortfolioDisplayDate(a.maturity_date)
                                      : '—'}
                            {a.accrued_interest > 0 && <span className="block text-[10px] text-success">+₹{formatINRShort(a.accrued_interest)} accrued</span>}
                          </td>
                          <td className="py-3 text-right font-bold pf-text">₹{formatINRShort(curr)}</td>
                          <td className={`py-3 text-right font-bold ${cashBalance ? 'pf-text-muted' : gain >= 0 ? 'text-success' : 'text-danger'}`}>
                            {cashBalance ? (
                              'Cash balance'
                            ) : (
                              <>
                                {gain >= 0 ? '+' : ''}₹{formatINRShort(gain)}
                                <span className="block text-[10px]">{returnPct}%</span>
                              </>
                            )}
                          </td>
                          <td className="py-3 text-right text-brand font-bold">{allocPct}%</td>
                        </tr>
                        {open ? (
                          <tr>
                            <td colSpan={7} className="bg-surface-muted/50 px-4 py-4">
                              <PortfolioHoldingSnapshot
                                fields={assetSnapshotFields(a, inv, curr)}
                                performancePct={returnPct}
                                performanceGain={gain}
                                formatMoney={formatINRShort}
                                onViewDetails={
                                  a.source === 'account'
                                    ? () => viewPortfolioRowInAccounts(a)
                                    : undefined
                                }
                                onEdit={() => openEditAssetRow(a)}
                                onDelete={() => deleteAssetRow(a)}
                              />
                            </td>
                          </tr>
                        ) : null}
                        </React.Fragment>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* PAGINATION CONTROLS (5 PER PAGE) */}
              <div className="flex items-center justify-between border-t border-border-subtle pt-3 text-xs font-mono pf-text-muted">
                <span>
                  Showing {filteredAssetRows.length === 0 ? 0 : Math.min((assetPage - 1) * ITEMS_PER_PAGE + 1, filteredAssetRows.length)} to {Math.min(assetPage * ITEMS_PER_PAGE, filteredAssetRows.length)} of {filteredAssetRows.length} assets
                  {assetTab.assetAccountCount > 0 && (
                    <span className="pf-text-muted"> · {assetTab.assetAccountCount} from accounts</span>
                  )}
                </span>
                <div className="flex items-center gap-2">
                  <span>Page {assetPage} of {totalAssetPages}</span>
                  <button
                    disabled={assetPage <= 1}
                    onClick={() => setAssetPage(p => p - 1)}
                    className="p-1.5 rounded-lg bg-surface-muted hover:bg-surface-elevated disabled:opacity-30 pf-text"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    disabled={assetPage >= totalAssetPages}
                    onClick={() => setAssetPage(p => p + 1)}
                    className="p-1.5 rounded-lg bg-surface-muted hover:bg-surface-elevated disabled:opacity-30 pf-text"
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
            <p className="text-center py-6 text-xs pf-text-muted font-mono">No liabilities recorded. Click "+ Add Asset / Liability" to add loan or credit card debt.</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-sans">
                  <thead className="border-b border-border-subtle pf-text-muted uppercase font-mono">
                    <tr>
                      <th className="pb-3">Liability Name</th>
                      <th className="pb-3">Loan Type</th>
                      <th className="pb-3 text-right">Original Principal</th>
                      <th className="pb-3 text-right">Interest & EMI</th>
                      <th className="pb-3 text-right">Outstanding Amount</th>
                      <th className="pb-3 text-right">Repayment Progress Bar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] pf-text font-mono">
                    {paginatedLiabilities.map((l) => {
                      const orig = parseFloat(l.original_amount) || parseFloat(l.outstanding_amount) || 0
                      const out = parseFloat(l.outstanding_amount) || 0
                      const paid = Math.max(0, orig - out)
                      const progressPct = orig > 0 ? Math.min(100, Math.round((paid / orig) * 100)) : 0
                      const open = openHoldingId === String(l.id)

                      return (
                        <React.Fragment key={l.id}>
                        <tr className="hover:bg-surface-muted cursor-pointer" onClick={() => setOpenHoldingId(open ? null : String(l.id))}>
                          <td className="py-3 font-medium font-sans pf-text">
                            <div>
                              <span>{l.name}</span>
                              {l.source === 'account' && (
                                <span className="block text-[10px] pf-text-secondary font-sans">Same loan as in Accounts</span>
                              )}
                              {l.lender_bank && <span className="block text-[10px] pf-text-muted">{l.lender_bank} • Acc #{l.loan_account_no || 'N/A'}</span>}
                            </div>
                          </td>
                          <td className="py-3"><span className="px-2 py-0.5 rounded bg-danger-muted border border-danger-border text-danger font-sans">{l.liability_type}</span></td>
                          <td className="py-3 text-right pf-text-muted">₹{formatINRShort(orig)}</td>
                          <td className="py-3 text-right text-warning">
                            {l.credit_limit
                              ? `Limit ₹${formatINRShort(parseFloat(l.credit_limit))}`
                              : l.interest_rate > 0
                                ? `${l.interest_rate}%`
                                : '—'}
                            {l.billing_day
                              ? <span className="block text-[10px] text-slate-300">Bill day {l.billing_day}</span>
                              : l.emi_amount > 0 && <span className="block text-[10px] text-slate-300">EMI: ₹{formatINRShort(l.emi_amount)}/mo</span>}
                          </td>
                          <td className="py-3 text-right font-extrabold text-danger">₹{formatINRShort(out)}</td>
                          <td className="py-3 text-right">
                            <div className="w-36 ml-auto space-y-1 font-mono text-[10px]">
                              <div className="flex justify-between text-slate-300">
                                <span>{progressPct}% Paid</span>
                                <span>₹{formatINRShort(paid)}</span>
                              </div>
                              <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden p-0.5">
                                <div
                                  className="h-full bg-gradient-to-r from-rose-500 via-purple-500 to-success rounded-full"
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>
                            </div>
                          </td>
                        </tr>
                        {open ? (
                          <tr>
                            <td colSpan={6} className="bg-surface-muted/50 px-4 py-4">
                              <PortfolioHoldingSnapshot
                                fields={liabilitySnapshotFields(l, orig, out)}
                                progressPct={progressPct}
                                progressPaidLabel={`₹${formatINRShort(paid)} paid`}
                                formatMoney={formatINRShort}
                                onViewDetails={
                                  l.source === 'account'
                                    ? () => viewPortfolioRowInAccounts(l)
                                    : undefined
                                }
                                onEdit={() => openEditLiabilityRow(l)}
                                onDelete={() => deleteLiabilityRow(l)}
                              />
                            </td>
                          </tr>
                        ) : null}
                        </React.Fragment>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* PAGINATION CONTROLS (5 PER PAGE) */}
              <div className="flex items-center justify-between border-t border-border-subtle pt-3 text-xs font-mono pf-text-muted">
                <span>
                  Showing {Math.min((liabilityPage - 1) * ITEMS_PER_PAGE + 1, liabilityTabRows.length)} to {Math.min(liabilityPage * ITEMS_PER_PAGE, liabilityTabRows.length)} of {liabilityTabRows.length} liabilities
                  {liabilityTab.liabilityAccountCount > 0 && (
                    <span className="pf-text-muted"> · {liabilityTab.liabilityAccountCount} from accounts</span>
                  )}
                </span>
                <div className="flex items-center gap-2">
                  <span>Page {liabilityPage} of {totalLiabilityPages}</span>
                  <button
                    disabled={liabilityPage <= 1}
                    onClick={() => setLiabilityPage(p => p - 1)}
                    className="p-1.5 rounded-lg bg-surface-muted hover:bg-surface-elevated disabled:opacity-30 pf-text"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    disabled={liabilityPage >= totalLiabilityPages}
                    onClick={() => setLiabilityPage(p => p + 1)}
                    className="p-1.5 rounded-lg bg-surface-muted hover:bg-surface-elevated disabled:opacity-30 pf-text"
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
              <h3 className="text-sm font-bold pf-text">Integrated Bank Accounts & Wallets</h3>
              <p className="text-[10px] pf-text-muted font-mono mt-1">
                {assetTab.assetAccountCount} {assetTab.assetAccountCount === 1 ? 'asset account' : 'asset accounts'} · {liabilityTab.liabilityAccountCount} {liabilityTab.liabilityAccountCount === 1 ? 'liability account' : 'liability accounts'} · {accounts.length} total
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
              <p className="text-xs pf-text-muted font-mono">No bank accounts recorded. Use Add Asset / Liability for cash, bank, loans, and investments.</p>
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
                  <thead className="border-b border-border-subtle pf-text-muted uppercase font-mono">
                    <tr>
                      <th className="pb-3">Account Name</th>
                      <th className="pb-3">Account Type</th>
                      <th className="pb-3">Asset / Liability</th>
                      <th className="pb-3">Opening Balance</th>
                      <th className="pb-3">Rate</th>
                      <th className="pb-3">Principal</th>
                      <th className="pb-3">EMI</th>
                      <th className="pb-3">Balance As Of</th>
                      <th className="pb-3 text-right">Current Ledger Balance</th>
                      <th className="pb-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] pf-text font-mono">
                    {paginatedAccounts.map((acc) => {
                      const holdingType = getAccountHoldingType(acc, liabilities)
                      const linkedAsset = findLinkedAssetForAccount(acc)
                      const linkedLiab = findLinkedLiabilityForAccount(acc)
                      const holdingLabel =
                        holdingType === 'liability'
                          ? linkedLiab?.liability_type || 'Liability'
                          : linkedAsset?.asset_class || (CASH_ACCOUNT_TYPES.has(acc.type) ? 'Cash' : 'Asset')

                      return (
                      <tr key={acc.id} className="hover:bg-surface-muted">
                        <td className="py-3 font-medium font-sans pf-text flex items-center gap-2">
                          <Landmark className="w-4 h-4 text-brand" />
                          {acc.name}
                        </td>
                        <td className="py-3 uppercase text-[10px]">
                          <span className="px-2 py-0.5 rounded bg-surface-muted pf-text normal-case">
                            {{ bank: 'Bank', credit_card: 'Credit card', cash: 'Cash', wallet: 'Wallet', broker: 'Broker' }[acc.type as string] || acc.type}
                          </span>
                        </td>
                        <td className="py-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              holdingType === 'liability'
                                ? 'bg-danger-muted border border-danger-border text-danger'
                                : 'bg-success-muted border border-success-border text-success'
                            }`}
                          >
                            {holdingType === 'liability' ? 'Liability' : 'Asset'}
                          </span>
                          <span className="block text-[10px] pf-text-muted mt-0.5 font-sans normal-case">{holdingLabel}</span>
                        </td>
                        <td className="py-3 pf-text-muted">₹{formatINRShort(acc.opening_balance || 0)}</td>
                        <td className="py-3 pf-text">
                          {holdingType === 'liability'
                            ? (linkedLiab?.credit_limit
                              ? `Limit ₹${formatINRShort(parseFloat(linkedLiab.credit_limit))}`
                              : Number(linkedLiab?.interest_rate) > 0
                                ? `${linkedLiab.interest_rate}%`
                                : '—')
                            : (Number(linkedAsset?.interest_rate) > 0
                              ? `${linkedAsset.interest_rate}%`
                              : linkedAsset?.symbol
                                ? String(linkedAsset.symbol)
                                : linkedAsset?.folio
                                  ? String(linkedAsset.folio)
                                  : '—')}
                        </td>
                        <td className="py-3 pf-text-muted">
                          {holdingType === 'liability'
                            ? `₹${formatINRShort(linkedLiab?.original_amount || acc.opening_balance || 0)}`
                            : `₹${formatINRShort(linkedAsset?.invested_value || acc.opening_balance || 0)}`}
                        </td>
                        <td className="py-3 pf-text-muted">
                          {holdingType === 'liability' && Number(linkedLiab?.emi_amount) > 0
                            ? `₹${formatINRShort(linkedLiab.emi_amount)}`
                            : '—'}
                        </td>
                        <td className="py-3 pf-text-muted">{acc.balance_as_of || '—'}</td>
                        <td className={`py-3 text-right font-extrabold ${acc.type === 'credit_card' || acc.balance < 0 ? 'text-danger' : 'text-success'}`}>
                          {acc.type === 'credit_card' ? `Owed ₹${formatINRShort(Math.abs(acc.balance))}` : `₹${formatINRShort(acc.balance)}`}
                        </td>
                        <td className="py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleOpenEditAccountModal(acc)}
                              className="p-1.5 rounded-lg bg-surface-muted hover:bg-surface-elevated text-brand"
                              title="Edit Account"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteAccountAction(acc.id)}
                              className="p-1.5 rounded-lg bg-danger-muted border border-danger-border hover:bg-rose-500 text-danger hover:text-white"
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
              <div className="flex items-center justify-between border-t border-border-subtle pt-3 text-xs font-mono pf-text-muted">
                <span>
                  Showing {Math.min((accountPage - 1) * ITEMS_PER_PAGE + 1, accounts.length)} to {Math.min(accountPage * ITEMS_PER_PAGE, accounts.length)} of {accounts.length} accounts
                </span>
                <div className="flex items-center gap-2">
                  <span>Page {accountPage} of {totalAccountPages}</span>
                  <button
                    disabled={accountPage <= 1}
                    onClick={() => setAccountPage(p => p - 1)}
                    className="p-1.5 rounded-lg bg-surface-muted hover:bg-surface-elevated disabled:opacity-30 pf-text"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    disabled={accountPage >= totalAccountPages}
                    onClick={() => setAccountPage(p => p + 1)}
                    className="p-1.5 rounded-lg bg-surface-muted hover:bg-surface-elevated disabled:opacity-30 pf-text"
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
        <div className="fixed inset-0 z-[var(--z-overlay)] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-sans">
          <GlassCard elevated className="w-full max-w-2xl p-6 border border-border max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border-subtle pb-4 mb-4">
              <div>
                <div className="flex items-center gap-3 mb-1 font-mono text-xs">
                  <div className="flex gap-1.5 p-1 bg-surface-muted rounded-xl border border-border-subtle">
                    <button
                      type="button"
                      onClick={() => { setActiveWizardTab('asset'); setWizardStep(1); }}
                      className={`px-3 py-1 rounded-lg font-bold transition-all ${
                        activeWizardTab === 'asset' ? 'bg-brand text-brand-foreground text-black shadow' : 'pf-text-muted hover:pf-text'
                      }`}
                    >
                      Asset
                    </button>
                    <button
                      type="button"
                      onClick={() => { setActiveWizardTab('liability'); setWizardStep(1); }}
                      className={`px-3 py-1 rounded-lg font-bold transition-all ${
                        activeWizardTab === 'liability' ? 'bg-rose-500 text-white shadow' : 'pf-text-muted hover:pf-text'
                      }`}
                    >
                      Liability
                    </button>
                  </div>
                </div>

                <h3 className="text-lg font-extrabold pf-text">
                  {activeWizardTab === 'asset'
                    ? editingAssetId
                      ? 'Edit Asset'
                      : 'Add Asset'
                    : editingLiabilityId
                      ? 'Edit Liability'
                      : 'Add Liability'}
                </h3>
                <p className="text-xs pf-text-muted">
                  Step {wizardStep} of 2: {wizardStep === 1 ? (activeWizardTab === 'asset' ? 'Select asset type' : 'Select loan type') : (activeWizardTab === 'asset' ? selectedAssetSubcat : selectedLiabilityType)}
                </p>
              </div>

              <button
                onClick={() => {
                  setShowAddModal(false)
                  resetHoldingWizard()
                }}
                className="pf-text-muted hover:pf-text p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {duplicateWarning && (
              <div className="p-3 mb-4 rounded-xl bg-warning-muted border border-warning-border text-warning flex items-center gap-2 text-xs">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>{duplicateWarning}</span>
              </div>
            )}

            {wizardStep === 1 && (
              <div className="space-y-6">
                <div className="relative">
                  <Search className="w-4 h-4 pf-text-muted absolute left-3 top-3" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search asset or loan types..."
                    className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-surface-muted border border-border-subtle text-xs pf-text placeholder:pf-text-muted focus:outline-none focus:border-brand"
                  />
                </div>

                {activeWizardTab === 'asset' ? (
                  <div className="space-y-6">
                    <div>
                      <p className="text-[10px] font-mono uppercase tracking-wider pf-text-muted mb-3">COMMON</p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {COMMON_ASSET_TYPES.filter(t => t.name.toLowerCase().includes(searchQuery.toLowerCase())).map((t) => (
                          <button
                            key={t.name}
                            type="button"
                            onClick={() => handleSelectAssetType(t.name)}
                            className="p-3 rounded-2xl bg-surface-muted hover:bg-surface-muted border border-border-subtle hover:border-brand/40 text-left transition-all flex items-center gap-3 group"
                          >
                            <div className="p-2.5 rounded-xl bg-surface-muted border border-border-subtle group-hover:scale-105 transition-transform">
                              {renderIcon(t.icon)}
                            </div>
                            <span className="text-xs font-bold pf-text">{t.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-[10px] font-mono uppercase tracking-wider pf-text-muted mb-3">ALL CATEGORIES</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {Object.keys(ALL_ASSET_CATEGORIES).map((catKey) => {
                          const catObj = ALL_ASSET_CATEGORIES[catKey]
                          const isExpanded = expandedCategoryKey === catKey

                          return (
                            <div key={catKey} className="rounded-2xl bg-surface-muted border border-border-subtle overflow-hidden">
                              <button
                                type="button"
                                onClick={() => setExpandedCategoryKey(isExpanded ? null : catKey)}
                                className="w-full p-3 flex items-center justify-between text-left hover:bg-surface-muted transition-all"
                              >
                                <div className="flex items-center gap-3">
                                  <div className="p-2.5 rounded-xl bg-surface-muted border border-border-subtle">
                                    {renderIcon(catObj.icon)}
                                  </div>
                                  <div>
                                    <p className="text-xs font-bold pf-text">{catObj.label}</p>
                                    <p className="text-[10px] pf-text-muted font-mono">{getAssetSubcategories(catKey).length} types</p>
                                  </div>
                                </div>
                                <ChevronRight className={`w-4 h-4 pf-text-muted transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                              </button>

                              {isExpanded && (
                                <div className="p-3 border-t border-border-subtle bg-black/30 space-y-3">
                                  {catObj.groups.map((group) => (
                                    <div key={group.label}>
                                      <p className="text-[10px] uppercase tracking-wider pf-text-muted font-mono mb-1 px-1">
                                        {group.label}
                                      </p>
                                      <div className="space-y-1">
                                        {group.items.map((subcat) => (
                                          <button
                                            key={subcat}
                                            type="button"
                                            onClick={() => handleSelectAssetType(subcat)}
                                            className="w-full text-left px-3 py-2 rounded-xl text-xs text-slate-300 hover:pf-text hover:bg-brand-muted border border-brand-border font-mono transition-all flex items-center justify-between"
                                          >
                                            <span>{subcat}</span>
                                            <Plus className="w-3.5 h-3.5 text-brand" />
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
                    <p className="text-[10px] font-mono uppercase tracking-wider pf-text-muted mb-3">SELECT LOAN TYPE</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {COMMON_LIABILITY_TYPES.filter(l => l.name.toLowerCase().includes(searchQuery.toLowerCase())).map((l) => (
                        <button
                          key={l.name}
                          type="button"
                          onClick={() => handleSelectLiabilityType(l)}
                          className="p-3.5 rounded-2xl bg-surface-muted hover:bg-surface-muted border border-border-subtle hover:border-danger-border text-left transition-all flex items-center gap-3 group"
                        >
                          <div className="p-2.5 rounded-xl bg-surface-muted border border-border-subtle group-hover:scale-105 transition-transform">
                            {renderIcon(l.icon)}
                          </div>
                          <span className="text-xs font-bold pf-text">{l.name}</span>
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
                    <div className="p-3 rounded-xl bg-brand-muted border border-brand/30 text-brand font-bold">
                      Asset Details: {assetClass}
                    </div>

                    {isCashSavingsAssetClass(assetClass) && (
                      <div className="p-3 rounded-xl bg-ai-muted border border-ai-border text-ai text-[11px] flex items-start gap-2">
                        <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                        <span>
                          Cash and bank balances are saved as ledger accounts. This will appear under
                          {' '}<strong>Accounts &amp; Cash</strong> and mirror into <strong>Assets &amp; Holdings</strong>.
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block pf-text-muted mb-1">Name *</label>
                        <input
                          type="text"
                          required
                          value={assetName}
                          onChange={(e) => setAssetName(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text"
                          placeholder="e.g. HDFC Savings A/c"
                        />
                      </div>

                      <div>
                        <label className="block pf-text-muted mb-1">Currency</label>
                        <select className="w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-border-subtle pf-text font-mono">
                          <option value="INR">INR ₹</option>
                          <option value="USD">USD $</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block pf-text-muted mb-1">Held in Account</label>
                      <select
                        value={heldInAccountId}
                        onChange={(e) => setHeldInAccountId(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-border-subtle pf-text font-mono"
                      >
                        <option value="">None / External Account</option>
                        {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block pf-text-muted mb-1">{savedValueLabel(assetClass)} (₹) *</label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={currentVal}
                          onChange={(e) => setCurrentVal(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                          placeholder="Total value"
                        />
                        {isMutualFundClass(assetClass) && (
                          <p className="mt-1 text-[11px] pf-text-muted">The amount you last saved. PocketFi does not refresh this from a market feed.</p>
                        )}
                      </div>

                      {assetFieldProfile(assetClass).showInvested && (
                        <div>
                          <label className="block pf-text-muted mb-1">Amount Deposited / Invested Amount (₹)</label>
                          <input
                            type="number"
                            step="0.01"
                            value={investedVal}
                            onChange={(e) => setInvestedVal(e.target.value)}
                            className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                            placeholder="Total deposits"
                          />
                        </div>
                      )}
                    </div>

                    {(assetFieldProfile(assetClass).showRate || assetFieldProfile(assetClass).showStart) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {assetFieldProfile(assetClass).showRate && (
                      <div>
                        <label className="block pf-text-muted mb-1">Interest Rate (%) p.a.</label>
                        <input
                          type="number"
                          step="0.01"
                          value={assetInterestRate}
                          onChange={(e) => setAssetInterestRate(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                          placeholder="e.g. 7.5"
                        />
                      </div>
                      )}

                      {assetFieldProfile(assetClass).showStart && (
                      <div>
                        <label className="block pf-text-muted mb-1">Deposit / Start Date</label>
                        <input
                          type="date"
                          value={assetStartDate}
                          onChange={(e) => setAssetStartDate(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        />
                      </div>
                      )}
                    </div>
                    )}

                    <AssetCategoryFields category={assetClass} values={assetExtras} onChange={setAssetExtras} />

                    <div className="flex items-center justify-between pt-4 border-t border-border-subtle">
                      <button
                        type="button"
                        onClick={() => setWizardStep(1)}
                        className="px-4 py-2 rounded-xl bg-surface-muted pf-text hover:bg-surface-elevated"
                      >
                        Back
                      </button>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={(e) => handleSaveAssetRecord(e, true)}
                          className="px-4 py-2 rounded-xl bg-surface-elevated pf-text hover:bg-surface-elevated font-bold"
                        >
                          Save & Add Another
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2.5 rounded-xl bg-brand text-brand-foreground text-black font-bold hover:brightness-110"
                        >
                          Save Asset
                        </button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleSaveLiabilityRecord} className="space-y-4 text-xs font-sans">
                    <div>
                      <label className="block pf-text-muted mb-1">Name *</label>
                      <input
                        type="text"
                        required
                        value={liabName}
                        onChange={(e) => setLiabName(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text"
                        placeholder="e.g. Home Loan - SBI"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block pf-text-muted mb-1">Type *</label>
                        <select
                          value={liabType}
                          onChange={(e) => setLiabType(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-border-subtle pf-text font-mono"
                        >
                          {LIABILITY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </div>

                      <div>
                        <label className="block pf-text-muted mb-1">Currency</label>
                        <select className="w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-border-subtle pf-text font-mono">
                          <option value="INR">INR ₹</option>
                          <option value="USD">USD $</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block pf-text-muted mb-1">Outstanding Amount (₹) *</label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={outstandingAmt}
                          onChange={(e) => setOutstandingAmt(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                          placeholder="Amount"
                        />
                      </div>

                      {liabilityFieldProfile(liabType).showRate && (
                      <div>
                        <label className="block pf-text-muted mb-1">Interest Rate (%) *</label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={liabInterestRate}
                          onChange={(e) => setLiabInterestRate(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                          placeholder="e.g. 8.5"
                        />
                      </div>
                      )}
                    </div>

                    {(liabilityFieldProfile(liabType).showEmi || liabilityFieldProfile(liabType).showStart) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {liabilityFieldProfile(liabType).showEmi && (
                      <div>
                        <label className="block pf-text-muted mb-1">Monthly EMI (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={emiAmount}
                          onChange={(e) => setEmiAmount(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                          placeholder="Monthly payment"
                        />
                        <label className="mt-2 flex items-center gap-2 text-[11px] pf-text-muted">
                          <input type="checkbox" checked={emiAsRecurring} onChange={(e) => setEmiAsRecurring(e.target.checked)} />
                          Add this EMI as a monthly recurring payment
                        </label>
                      </div>
                      )}

                      {liabilityFieldProfile(liabType).showStart && (
                      <div>
                        <label className="block pf-text-muted mb-1">Start Date *</label>
                        <input
                          type="date"
                          required
                          value={liabStartDate}
                          onChange={(e) => setLiabStartDate(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        />
                      </div>
                      )}
                      {liabilityFieldProfile(liabType).showTenure && (
                        <div>
                          <label className="block pf-text-muted mb-1">Tenure (months) *</label>
                          <input
                            type="number"
                            min={1}
                            required
                            value={liabTenureMonths}
                            onChange={(e) => setLiabTenureMonths(e.target.value)}
                            className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                            placeholder="e.g. 60"
                          />
                          <p className="mt-1 text-[11px] pf-text-muted">EMIs run from the start date for this many months.</p>
                        </div>
                      )}
                    </div>
                    )}

                    {(liabilityFieldProfile(liabType).showPrincipal || liabilityFieldProfile(liabType).showDue) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {liabilityFieldProfile(liabType).showPrincipal && (
                      <div>
                        <label className="block pf-text-muted mb-1">Principal Amount (Original loan amount ₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={originalAmt}
                          onChange={(e) => setOriginalAmt(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                          placeholder="Original loan amount"
                        />
                      </div>
                      )}

                      {liabilityFieldProfile(liabType).showDue && (
                      <div>
                        <label className="block pf-text-muted mb-1">Due Date</label>
                        <input
                          type="date"
                          value={liabDueDate}
                          onChange={(e) => setLiabDueDate(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        />
                      </div>
                      )}
                    </div>
                    )}

                    <LiabilityCategoryFields category={liabType} values={liabExtras} onChange={setLiabExtras} />

                    {(liabilityFieldProfile(liabType).showLender || liabilityFieldProfile(liabType).showAccountNo || liabilityFieldProfile(liabType).showEmi) && (
                    <button
                      type="button"
                      onClick={() => setShowMoreDetails(!showMoreDetails)}
                      className="text-brand font-bold text-xs hover:underline flex items-center gap-1"
                    >
                      {showMoreDetails ? '▲ Less details' : '▼ More details (Lender, Account No, First EMI Date)'}
                    </button>
                    )}

                    {showMoreDetails && (liabilityFieldProfile(liabType).showLender || liabilityFieldProfile(liabType).showAccountNo || liabilityFieldProfile(liabType).showEmi) && (
                      <div className="space-y-3 p-3 rounded-xl bg-surface-muted border border-border-subtle">
                        {liabilityFieldProfile(liabType).showEmi && (
                        <div>
                          <label className="block pf-text-muted mb-1">First EMI Date</label>
                          <input
                            type="date"
                            value={firstEmiDate}
                            onChange={(e) => setFirstEmiDate(e.target.value)}
                            className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                          />
                        </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {liabilityFieldProfile(liabType).showLender && (
                          <div>
                            <label className="block pf-text-muted mb-1">Lender / Bank</label>
                            <input
                              type="text"
                              value={lenderBank}
                              onChange={(e) => setLenderBank(e.target.value)}
                              className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text"
                              placeholder="e.g. SBI, HDFC"
                            />
                          </div>
                          )}

                          {liabilityFieldProfile(liabType).showAccountNo && (
                          <div>
                            <label className="block pf-text-muted mb-1">Loan Account No.</label>
                            <input
                              type="text"
                              value={loanAccountNo}
                              onChange={(e) => setLoanAccountNo(e.target.value)}
                              className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text"
                              placeholder="e.g. GL20250101"
                            />
                          </div>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-4 border-t border-border-subtle">
                      <button
                        type="button"
                        onClick={() => setWizardStep(1)}
                        className="px-4 py-2 rounded-xl bg-surface-muted pf-text hover:bg-surface-elevated"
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
        <div className="fixed inset-0 z-[var(--z-overlay)] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-sans">
          <GlassCard elevated className="w-full max-w-xl p-6 border border-border max-h-[92vh] overflow-y-auto">
            {/* Header & Classification Toggle */}
            <div className="flex items-center justify-between border-b border-border-subtle pb-4 mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <div className="flex gap-1.5 p-1 bg-surface-muted rounded-xl border border-border-subtle font-mono text-xs">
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
                        accClassification === 'asset' ? 'bg-emerald-500 text-black shadow' : 'pf-text-muted hover:pf-text'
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
                        accClassification === 'liability' ? 'bg-rose-500 text-white shadow' : 'pf-text-muted hover:pf-text'
                      }`}
                    >
                      Liability
                    </button>
                  </div>
                </div>

                <h3 className="text-base font-bold pf-text">
                  {editingAccount ? `Modify Account (${editingAccount.name})` : 'Add New Account'}
                </h3>
                <p className="text-xs pf-text-muted">Configure rich details & asset/liability parameters</p>
              </div>

              <button onClick={() => setShowAccountModal(false)} className="pf-text-muted hover:pf-text">✕</button>
            </div>

            {duplicateWarning && (
              <div className="p-3 mb-3 rounded-xl bg-warning-muted border border-warning-border text-warning flex items-center gap-2 text-xs">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>{duplicateWarning}</span>
              </div>
            )}

            <form onSubmit={handleSaveAccount} className="space-y-4 text-xs font-sans">
              <div>
                <label className="block pf-text-muted mb-1">Account Name *</label>
                <input
                  type="text"
                  required
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text"
                  placeholder="e.g. HDFC Salary Account, CUB FD, ICICI Credit Card"
                />
              </div>

              {accClassification === 'asset' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block pf-text-muted mb-1">Asset Main Category</label>
                    <select
                      value={accMainCat}
                      onChange={(e) => {
                        const newCat = e.target.value
                        setAccMainCat(newCat)
                        setAccSubcat(getAssetSubcategories(newCat)[0] || ASSET_CATEGORIES[0])
                      }}
                      className="w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-border-subtle pf-text font-mono"
                    >
                      {Object.keys(ALL_ASSET_CATEGORIES).map(catKey => (
                        <option key={catKey} value={catKey}>{ALL_ASSET_CATEGORIES[catKey].label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block pf-text-muted mb-1">Asset Subcategory</label>
                    <select
                      value={accSubcat}
                      onChange={(e) => setAccSubcat(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-border-subtle text-brand font-mono font-bold"
                    >
                      <GroupedSelectOptions groups={getAssetSubcategoryGroups(accMainCat)} />
                    </select>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block pf-text-muted mb-1">Loan / Debt Subcategory</label>
                  <select
                    value={accSubcat}
                    onChange={(e) => setAccSubcat(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-border-subtle text-danger font-mono font-bold"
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
                      <label className="block pf-text-muted mb-1">{savedValueLabel(accSubcat)} / Balance (₹) *</label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        value={accOpeningBal}
                        onChange={(e) => setAccOpeningBal(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        placeholder="Total value"
                      />
                      {isMutualFundClass(accSubcat) && (
                        <p className="mt-1 text-[11px] pf-text-muted">The amount you last saved. PocketFi does not refresh this from a market feed.</p>
                      )}
                    </div>

                    {assetFieldProfile(accSubcat).showInvested && (
                    <div>
                      <label className="block pf-text-muted mb-1">Amount Deposited / Invested Amount (₹)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={accInvestedVal}
                        onChange={(e) => setAccInvestedVal(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        placeholder="Total deposits"
                      />
                    </div>
                    )}
                  </div>

                  {(assetFieldProfile(accSubcat).showRate || assetFieldProfile(accSubcat).showStart) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {assetFieldProfile(accSubcat).showRate && (
                    <div>
                      <label className="block pf-text-muted mb-1">Interest Rate (%) p.a.</label>
                      <input
                        type="number"
                        step="0.01"
                        value={accInterestRate}
                        onChange={(e) => setAccInterestRate(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        placeholder="e.g. 7.5"
                      />
                    </div>
                    )}

                    {assetFieldProfile(accSubcat).showStart && (
                    <div>
                      <label className="block pf-text-muted mb-1">Deposit / Start Date</label>
                      <input
                        type="date"
                        value={accStartDate}
                        onChange={(e) => setAccStartDate(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                      />
                    </div>
                    )}
                  </div>
                  )}
                  <AssetCategoryFields category={accSubcat} values={accAssetExtras} onChange={setAccAssetExtras} />
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block pf-text-muted mb-1">{liabilityFieldProfile(accSubcat).showLimit ? 'Amount owed (₹) *' : 'Outstanding Amount (₹) *'}</label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        value={accOpeningBal}
                        onChange={(e) => setAccOpeningBal(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        placeholder="Current balance"
                      />
                    </div>

                    {liabilityFieldProfile(accSubcat).showPrincipal && (
                    <div>
                      <label className="block pf-text-muted mb-1">Principal Amount (Original loan ₹)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={accOriginalAmt}
                        onChange={(e) => setAccOriginalAmt(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        placeholder="Original principal"
                      />
                    </div>
                    )}
                  </div>

                  <LiabilityCategoryFields category={accSubcat} values={accLiabExtras} onChange={setAccLiabExtras} />

                  {(liabilityFieldProfile(accSubcat).showRate || liabilityFieldProfile(accSubcat).showEmi || liabilityFieldProfile(accSubcat).showStart) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {liabilityFieldProfile(accSubcat).showRate && (
                    <div>
                      <label className="block pf-text-muted mb-1">Interest Rate (%)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={accInterestRate}
                        onChange={(e) => setAccInterestRate(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        placeholder="e.g. 8.5"
                      />
                    </div>
                    )}

                    {liabilityFieldProfile(accSubcat).showEmi && (
                    <div>
                      <label className="block pf-text-muted mb-1">Monthly EMI (₹)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={accEmiAmount}
                        onChange={(e) => setAccEmiAmount(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        placeholder="Monthly EMI"
                      />
                    </div>
                    )}

                    {liabilityFieldProfile(accSubcat).showStart && (
                    <div>
                      <label className="block pf-text-muted mb-1">Start Date</label>
                      <input
                        type="date"
                        value={accStartDate}
                        onChange={(e) => setAccStartDate(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                      />
                    </div>
                    )}
                    {liabilityFieldProfile(accSubcat).showTenure && (
                      <div>
                        <label className="block pf-text-muted mb-1">Tenure (months)</label>
                        <input
                          type="number"
                          min={1}
                          value={accTenureMonths}
                          onChange={(e) => setAccTenureMonths(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                          placeholder="e.g. 60"
                        />
                      </div>
                    )}
                    {liabilityFieldProfile(accSubcat).showDue && (
                      <div>
                        <label className="block pf-text-muted mb-1">Due date</label>
                        <input
                          type="date"
                          value={accDueDate}
                          onChange={(e) => setAccDueDate(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                        />
                      </div>
                    )}
                  </div>
                  )}

                  {(liabilityFieldProfile(accSubcat).showLender || liabilityFieldProfile(accSubcat).showAccountNo) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {liabilityFieldProfile(accSubcat).showLender && (
                    <div>
                      <label className="block pf-text-muted mb-1">Lender / Bank</label>
                      <input
                        type="text"
                        value={accLenderBank}
                        onChange={(e) => setAccLenderBank(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text text-xs"
                        placeholder="e.g. SBI, HDFC"
                      />
                    </div>
                    )}

                    {liabilityFieldProfile(accSubcat).showAccountNo && (
                    <div>
                      <label className="block pf-text-muted mb-1">Loan Account No.</label>
                      <input
                        type="text"
                        value={accLoanAccountNo}
                        onChange={(e) => setAccLoanAccountNo(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text text-xs"
                        placeholder="e.g. GL20250101"
                      />
                    </div>
                    )}
                  </div>
                  )}
                </>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-subtle">
                <button
                  type="button"
                  onClick={() => setShowAccountModal(false)}
                  className="px-4 py-2 rounded-xl bg-surface-muted pf-text hover:bg-surface-elevated"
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
