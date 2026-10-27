import React, { useState, useEffect } from 'react'
import { GlassCard } from '../components/GlassCard'
import {
  Plus, Sparkles, Filter, ChevronLeft, ChevronRight, Upload, AlertTriangle, CheckCircle2,
  TrendingUp, TrendingDown, ArrowRight, Clock, Loader2, Calendar, Landmark, Tag, Edit2, Trash2, X
} from 'lucide-react'
import {
  fetchTransactions, createTransaction, updateTransaction, deleteTransaction, parseSMS, fetchAccounts, previewCSVImport, previewFileImport, commitCSVImport, fetchDashboardAnalytics, fetchDashboardSummary, type ImportPreviewProgress
} from '../services/api'
import { INCOME_CATEGORIES, EXPENSE_TAXONOMY, INCOME_TAXONOMY, ASSET_CATEGORIES, ALL_ASSET_CATEGORIES, LIABILITY_TYPES, normalizeTransactionCategory, getAssetSubcategories, getExpenseSubcategories, getAssetSubcategoryGroups, getIncomeSubcategories, resolveIncomeMainCategoryKey } from '../utils/taxonomy'
import { classifyTransactionType } from '../utils/transactionType'
import { consumeQuickAction, QUICK_ACTION_EVENT, QuickAction } from '../utils/quickActions'
import { MobileLedger } from '../components/mobile/MobileLedger'
import { useToast } from '../components/ui/Toast'
import { offerTransactionUndo } from '../utils/transactionUndo'
import { ImportWizardModal } from '../components/import/ImportWizardModal'
import { CategoryPicker } from '../components/ledger/CategoryPicker'
import { AccountPicker } from '../components/ledger/AccountPicker'
import { LedgerPeriodFilter, analyticsRangeForPeriod, ledgerPeriodLabel } from '../components/ledger/LedgerPeriodFilter'
import { LedgerSubTabBar, type LedgerSubTab } from '../components/ledger/LedgerSubTabBar'
import { PageIntro } from '../components/navigation/PageIntro'
import { TransactionInsightsPanel } from '../components/ledger/TransactionInsightsPanel'
import { formatINRCompact } from '../utils/formatCurrency'
import { EditableImportRow, ImportCompletionStats, rowNeedsReview } from '../components/import/importWizardUtils'
import { parseCsvClientSidePreview } from '../components/import/parseCsvClientSide'
import { APP_PATHS } from '../routing/paths'

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]

const TX_LABEL = 'pf-label mb-1'
const TX_INPUT = 'pf-field'
const TX_SELECT = 'pf-select'
const TX_GRID = 'pf-form-grid'

export const LedgerPage: React.FC = () => {
  const toast = useToast()
  const [transactions, setTransactions] = useState<any[]>([])
  const [accounts, setAccounts] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [monthlySummary, setMonthlySummary] = useState({ total_income: 0, total_expense: 0, total_invested_assets: 0 })
  const [loading, setLoading] = useState(true)

  // Month / Year Navigation State
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1)
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear())
  const [period, setPeriod] = useState<string>('this_month')
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')
  const [sortBy, setSortBy] = useState('date_desc')
  const [ledgerSubTab, setLedgerSubTab] = useState<LedgerSubTab>('all')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [sortOpen, setSortOpen] = useState(false)
  const [insights, setInsights] = useState<any>(null)
  const [insightsSummary, setInsightsSummary] = useState<any>(null)

  // Column Header Filter Popover States
  const [openHeaderFilter, setOpenHeaderFilter] = useState<string | null>(null)
  const [filterCategory, setFilterCategory] = useState<string>('')
  const [filterSubcategory, setFilterSubcategory] = useState<string>('')
  const [filterAccountId, setFilterAccountId] = useState<string>('')
  const [filterType, setFilterType] = useState<string>('')

  // Pagination State
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(25)

  // Bank SMS Parser state
  const [smsInput, setSmsInput] = useState('')
  const [parsing, setParsing] = useState(false)
  const [parsedData, setParsedData] = useState<any>(null)
  const [showSMSModal, setShowSMSModal] = useState(false)

  // 3-Tab Add Transaction Modal State
  const [showModal, setShowModal] = useState(false)
  const [activeModalTab, setActiveModalTab] = useState<'income' | 'expense' | 'transfer'>('expense')

  // Edit / Modify Transaction Modal State
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingTransaction, setEditingTransaction] = useState<any>(null)

  // CSV Import & Conflict Wizard State
  const [showCSVWizard, setShowCSVWizard] = useState(false)
  const [importWizardStep, setImportWizardStep] = useState(1)
  const [csvPreviewData, setCsvPreviewData] = useState<any>(null)
  const [editedImportTransactions, setEditedImportTransactions] = useState<EditableImportRow[]>([])
  const [importCompletionStats, setImportCompletionStats] = useState<ImportCompletionStats | null>(null)
  const [importUploadError, setImportUploadError] = useState<string | null>(null)
  const [importUploading, setImportUploading] = useState(false)
  const [previewReadProgress, setPreviewReadProgress] = useState<ImportPreviewProgress | null>(null)
  const [accountResolutions, setAccountResolutions] = useState<Record<string, any>>({})
  const [skipDuplicates, setSkipDuplicates] = useState(true)
  const [importSourceFile, setImportSourceFile] = useState<File | null>(null)
  const [rememberImportFormat, setRememberImportFormat] = useState(false)
  const [columnMapError, setColumnMapError] = useState<string | null>(null)
  const [applyingColumnMap, setApplyingColumnMap] = useState(false)

  // Real-time Import Progress Tracker State
  const [importing, setImporting] = useState(false)
  const [completedRows, setCompletedRows] = useState(0)
  const [totalRowsToImport, setTotalRowsToImport] = useState(0)
  const [progressPct, setProgressPct] = useState(0)
  const [etaSeconds, setEtaSeconds] = useState(0)
  const [currentAddingItem, setCurrentAddingItem] = useState('')

  // Transaction Form Fields
  const [amount, setAmount] = useState('')
  const [transactionDate, setTransactionDate] = useState(new Date().toISOString().split('T')[0])
  const [accountId, setAccountId] = useState('')
  const [toAccountId, setToAccountId] = useState('')
  const [merchant, setMerchant] = useState('')
  const [description, setDescription] = useState('')

  // Category State
  const [incomeMainCat, setIncomeMainCat] = useState('Earned')
  const [incomeSubCat, setIncomeSubCat] = useState('Salary')
  const [expenseMainCat, setExpenseMainCat] = useState('Food')
  const [expenseSubCat, setExpenseSubCat] = useState('Eating out')

  const pickDefaultToAccountId = (fromId: string) =>
    accounts.find((a) => a.id !== fromId)?.id || ''

  const handleFromAccountChange = (nextFromId: string) => {
    setAccountId(nextFromId)
    if (toAccountId === nextFromId) {
      setToAccountId(pickDefaultToAccountId(nextFromId))
    }
  }

  const selectTransferTab = () => {
    setActiveModalTab('transfer')
    const from = accountId || accounts[0]?.id || ''
    if (from) setAccountId(from)
    setToAccountId((current) => (current && current !== from ? current : pickDefaultToAccountId(from)))
  }

  const loadData = async (options?: { silent?: boolean }) => {
    if (!options?.silent) setLoading(true)
    try {
      const [txData, accData] = await Promise.all([
        fetchTransactions(
          filterCategory || undefined,
          filterType || undefined,
          page,
          limit,
          selectedMonth,
          selectedYear,
          filterSubcategory || undefined,
          filterAccountId || undefined,
          {
            period: period === 'month' ? 'month' : period,
            start_date: period === 'custom' ? customStart || undefined : undefined,
            end_date: period === 'custom' ? customEnd || undefined : undefined,
            sort: sortBy,
          },
        ),
        fetchAccounts().catch(() => [])
      ])
      setTransactions(txData.items || [])
      setTotal(txData.total || 0)
      setMonthlySummary(txData.monthly_summary || { total_income: 0, total_expense: 0, total_invested_assets: 0 })
      setAccounts(accData || [])
    } catch (e) {
      setTransactions([])
      setTotal(0)
      setMonthlySummary({ total_income: 0, total_expense: 0, total_invested_assets: 0 })
      setAccounts([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [selectedMonth, selectedYear, filterCategory, filterSubcategory, filterAccountId, filterType, page, limit, period, customStart, customEnd, sortBy])

  useEffect(() => {
    if (window.location.hash.replace('#', '').toLowerCase() === 'insights') {
      setLedgerSubTab('insights')
    }
  }, [])

  useEffect(() => {
    if (ledgerSubTab !== 'insights') return
    const apiRange =
      period === 'custom' && customStart && customEnd ? 'custom' : analyticsRangeForPeriod(period)
    Promise.all([fetchDashboardAnalytics(apiRange), fetchDashboardSummary(apiRange)])
      .then(([analytics, summary]) => {
        setInsights(analytics)
        setInsightsSummary(summary)
      })
      .catch(() => {
        setInsights(null)
        setInsightsSummary(null)
      })
  }, [ledgerSubTab, period, selectedMonth, selectedYear, customStart, customEnd, filterAccountId, filterCategory])

  const applyLedgerSubTab = (tab: LedgerSubTab) => {
    setLedgerSubTab(tab)
    if (tab === 'insights') return
    setFilterType(tab === 'all' ? '' : tab)
    setPage(1)
  }

  const runLedgerQuickAction = (action: QuickAction) => {
    if (action === 'add-transaction') {
      setActiveModalTab('expense')
      setShowModal(true)
    }
    if (action === 'add-transfer') {
      setActiveModalTab('transfer')
      setShowModal(true)
    }
    if (action === 'import-csv') {
      window.history.pushState({}, '', `${APP_PATHS.import}#transactions`)
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
    if (action === 'parse-sms') setShowSMSModal(true)
  }

  useEffect(() => {
    const pending = consumeQuickAction()
    if (pending) runLedgerQuickAction(pending)

    const onQuickAction = (event: Event) => {
      const action = (event as CustomEvent<QuickAction>).detail
      if (
        action === 'add-transaction' ||
        action === 'add-transfer' ||
        action === 'import-csv' ||
        action === 'parse-sms'
      ) {
        runLedgerQuickAction(action)
      }
    }
    window.addEventListener(QUICK_ACTION_EVENT, onQuickAction)
    return () => window.removeEventListener(QUICK_ACTION_EVENT, onQuickAction)
  }, [])

  const handleParseSMS = async () => {
    if (!smsInput.trim()) return
    setParsing(true)
    try {
      const res = await parseSMS(smsInput)
      setParsedData(res)
      if (res.success) {
        setAmount(res.amount?.toString() || '')
        setMerchant(res.merchant || '')
        if (res.type === 'income') {
          setActiveModalTab('income')
          const mainKey = resolveIncomeMainCategoryKey('', res.category || 'Salary')
          setIncomeMainCat(mainKey)
          setIncomeSubCat(res.subcategory || res.category || getIncomeSubcategories(mainKey)[0] || 'Salary')
        } else {
          setActiveModalTab('expense')
          setExpenseMainCat('Food')
          setExpenseSubCat('Eating out')
        }
        setShowSMSModal(false)
        setShowModal(true)
      }
    } catch (e) {
      console.error(e)
    } finally {
      setParsing(false)
    }
  }

  const parseCSVClientSide = (text: string) => parseCsvClientSidePreview(accounts, text)

  const closeImportWizard = () => {
    setShowCSVWizard(false)
    setCsvPreviewData(null)
    setImportWizardStep(1)
    setEditedImportTransactions([])
    setImportCompletionStats(null)
    setImportSourceFile(null)
    setImportUploadError(null)
    setColumnMapError(null)
    setPreviewReadProgress(null)
  }

  const openImportWizard = () => {
    setImportWizardStep(1)
    setImportCompletionStats(null)
    setImportUploadError(null)
    setShowCSVWizard(true)
  }

  const applyImportPreviewToWizard = (preview: any, file: File | null) => {
    setCsvPreviewData(preview)
    setImportSourceFile(file)
    setEditedImportTransactions((preview.preview_transactions || []).map((tx: EditableImportRow) => ({ ...tx })))
    setImportWizardStep(preview?.column_mapping?.requires_manual_mapping ? 2 : 2)
    setColumnMapError(null)

    const hints = preview.account_mapping_hints || {}
    const initResolutions: Record<string, any> = {}
    for (const unmappedSrc of preview.unmapped_sources || []) {
      const hint = hints[unmappedSrc]
      if (hint?.suggested_account_id && !hint.requires_review) {
        initResolutions[unmappedSrc] = {
          classification: 'asset',
          action: 'existing',
          account_id: hint.suggested_account_id,
          new_name: hint.suggested_account_name || unmappedSrc,
          main_category: 'Cash & Savings',
          subcategory: getAssetSubcategories('Cash & Savings')[0] || ASSET_CATEGORIES[0],
          account_type: 'bank',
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
        continue
      }

      const isLiab = unmappedSrc.toLowerCase().includes('card') || unmappedSrc.toLowerCase().includes('loan') || unmappedSrc.toLowerCase().includes('outstanding')
      const defaultMainCat = isLiab ? 'Debt' : 'Cash & Savings'
      const defaultSubcat = isLiab ? LIABILITY_TYPES[0] : getAssetSubcategories('Cash & Savings')[0] || ASSET_CATEGORIES[0]

      initResolutions[unmappedSrc] = {
        classification: isLiab ? 'liability' : 'asset',
        action: hint?.suggested_account_id ? 'existing' : 'create',
        account_id: hint?.suggested_account_id || accounts[0]?.id || '',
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
        balance_as_of: new Date().toISOString().split('T')[0]
      }
    }
    setAccountResolutions(initResolutions)
    setShowCSVWizard(true)
  }

  const fetchImportPreview = async (file: File, options?: { columnMap?: Record<string, string>; rememberFormat?: boolean }) => {
    const isStructuredBinary = /\.(xlsx|pdf)$/i.test(file.name)
    const onProgress = (p: ImportPreviewProgress) => setPreviewReadProgress(p)
    try {
      return await previewFileImport(file, {
        columnMap: options?.columnMap,
        rememberFormat: options?.rememberFormat,
        onProgress,
      })
    } catch (err: any) {
      if (isStructuredBinary) throw err
      const text = await file.text()
      try {
        return await previewCSVImport(text, file.name, {
          columnMap: options?.columnMap,
          rememberFormat: options?.rememberFormat,
          onProgress,
        })
      } catch (inner: any) {
        console.warn('Backend import preview fallback to client parser:', inner)
        return parseCSVClientSide(text)
      }
    }
  }

  const processImportFileUpload = async (file: File) => {
    setImportUploading(true)
    setImportUploadError(null)
    setPreviewReadProgress({ completed: 0, total: 1, phase: 'reading_file', pct: 0, etaSeconds: 0 })
    try {
      const preview = await fetchImportPreview(file)
      const needsColumnMap = preview?.column_mapping?.requires_manual_mapping
      if (!needsColumnMap && (!preview?.preview_transactions || preview.preview_transactions.length === 0)) {
        setImportUploadError('Could not parse any transaction rows from the file. Please check file format.')
        setPreviewReadProgress(null)
        return
      }
      // Hold at 100% briefly so the user sees completion before advancing
      setPreviewReadProgress((p) => p ? { ...p, pct: 100, etaSeconds: 0 } : p)
      await new Promise((r) => setTimeout(r, 500))
      setPreviewReadProgress(null)
      applyImportPreviewToWizard(preview, file)
    } catch (err: any) {
      setImportUploadError(err.response?.data?.detail || err.message || 'Could not read file.')
      setPreviewReadProgress(null)
    } finally {
      setImportUploading(false)
    }
  }

  const handleApplyColumnMap = async (columnMap: Record<string, string>, remember: boolean) => {
    if (!importSourceFile) {
      setColumnMapError('Original file is missing — please re-upload the statement.')
      return
    }
    setApplyingColumnMap(true)
    setColumnMapError(null)
    setPreviewReadProgress({ completed: 0, total: 1, phase: 'mapping_columns', pct: 0, etaSeconds: 0 })
    try {
      const preview = await fetchImportPreview(importSourceFile, { columnMap, rememberFormat: remember })
      if (preview?.column_mapping?.requires_manual_mapping) {
        const detail = preview?.column_mapping?.columns?.length
          ? 'Column mapping is still incomplete. Check Date and Amount fields.'
          : 'Column mapping is still incomplete.'
        setColumnMapError(detail)
        setCsvPreviewData(preview)
        return
      }
      if (!preview?.preview_transactions?.length) {
        setColumnMapError('No transaction rows parsed with this mapping.')
        return
      }
      applyImportPreviewToWizard(preview, importSourceFile)
      setImportWizardStep(2)
      if (remember && preview.saved_format_template) {
        toast.success('Format saved for future imports')
      }
    } catch (err: any) {
      const detail = err.response?.data?.detail
      if (detail?.column_map_errors) {
        setColumnMapError(detail.column_map_errors.join(' '))
      } else {
        setColumnMapError(typeof detail === 'string' ? detail : err.message || 'Could not apply mapping')
      }
    } finally {
      setApplyingColumnMap(false)
      setPreviewReadProgress(null)
    }
  }

  const handleCommitCSVImport = async () => {
    if (!csvPreviewData) return
    setImporting(true)

    const sourceRows =
      editedImportTransactions.length > 0
        ? editedImportTransactions
        : csvPreviewData.preview_transactions || []

    const finalTxs = sourceRows
      .map((tx: EditableImportRow) => {
        const { _remember_category, ...rest } = tx
        return {
          ...rest,
          remember_category: Boolean(_remember_category || tx.remember_category),
          skip: skipDuplicates && tx.is_duplicate,
        }
      })
      .filter((tx: any) => !tx.skip)

    const totalCount = finalTxs.length
    setTotalRowsToImport(totalCount)
    setCompletedRows(0)
    setProgressPct(0)
    setEtaSeconds(Math.ceil(totalCount * 0.05))

    const chunkSize = 15
    const startTime = Date.now()
    const completion: ImportCompletionStats = {
      imported: 0,
      duplicatesSkipped: Math.max(0, sourceRows.length - finalTxs.length),
      transferPairsLinked: csvPreviewData.row_stats?.transfer_pairs_linked ?? 0,
      needsReview: sourceRows.filter((tx) => rowNeedsReview(tx)).length,
      failed: 0,
      rememberedRules: 0,
    }

    try {
      for (let i = 0; i < finalTxs.length; i += chunkSize) {
        const chunk = finalTxs.slice(i, i + chunkSize)
        const currentItem = chunk[chunk.length - 1]
        setCurrentAddingItem(`${currentItem?.merchant || 'Transaction'} (₹${currentItem?.amount || 0})`)

        const res = await commitCSVImport(accountResolutions, chunk)
        completion.imported += res?.imported_count ?? chunk.length
        completion.rememberedRules += res?.row_stats?.remembered_category_rules ?? 0

        const processed = Math.min(totalCount, i + chunk.length)
        setCompletedRows(processed)

        const pct = Math.round((processed / totalCount) * 100)
        setProgressPct(pct)

        const elapsedSec = (Date.now() - startTime) / 1000
        const speed = processed / Math.max(0.1, elapsedSec)
        const remSec = Math.max(0, Math.ceil((totalCount - processed) / speed))
        setEtaSeconds(remSec)

        await new Promise(r => setTimeout(r, 0))
      }

      setImportCompletionStats(completion)
      setImportWizardStep(5)
      loadData({ silent: true })
    } catch (err: any) {
      console.error('CSV Import Error:', err)
      completion.failed = Math.max(0, totalCount - completion.imported)
      setImportCompletionStats(completion)
      setImportWizardStep(5)
      toast.error(err.response?.data?.detail || err.message || 'Import failed')
    } finally {
      setImporting(false)
    }
  }

  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      let finalCategory = 'General'
      let finalSubcategory = null

      if (activeModalTab === 'income') {
        finalCategory = INCOME_TAXONOMY[incomeMainCat]?.label || incomeMainCat
        finalSubcategory = incomeSubCat
      } else if (activeModalTab === 'expense') {
        finalCategory = EXPENSE_TAXONOMY[expenseMainCat]?.label || expenseMainCat
        finalSubcategory = expenseSubCat
      } else {
        finalCategory = 'Transfer'
      }

      if (activeModalTab === 'transfer') {
        const from = accountId || accounts[0]?.id || ''
        const to = toAccountId
        if (!from || !to) {
          alert('Select both From and To accounts for a transfer.')
          return
        }
        if (from === to) {
          alert('From and To accounts must be different.')
          return
        }
      }

      const created = await createTransaction({
        account_id: accountId || (accounts[0]?.id || null),
        to_account_id: activeModalTab === 'transfer' ? toAccountId : null,
        amount: parseFloat(amount),
        type: activeModalTab,
        category: finalCategory,
        subcategory: finalSubcategory,
        merchant: merchant || (activeModalTab === 'transfer' ? 'Inter-account Transfer' : 'Direct Transaction'),
        description,
        transaction_date: transactionDate,
        parsed_from_sms: parsedData?.success || false,
        raw_sms: smsInput
      })

      offerTransactionUndo(created?.operation_id, {
        showToast: toast.showToast,
        dismissToast: toast.dismissToast,
        onReverted: () => loadData({ silent: true }),
      })

      setShowModal(false)
      setSmsInput('')
      setParsedData(null)
      setAmount('')
      setMerchant('')
      loadData({ silent: true })
    } catch (err) {
      console.error(err)
    }
  }

  const handleOpenEditModal = (tx: any) => {
    setEditingTransaction(tx)
    setAmount(tx.amount?.toString() || '0')
    setTransactionDate(tx.transaction_date || new Date().toISOString().split('T')[0])
    setAccountId(tx.account_id || '')
    setToAccountId(tx.to_account_id || '')
    setMerchant(tx.merchant || '')
    setDescription(tx.description || '')
    setActiveModalTab(tx.type || 'expense')

    if (tx.type === 'income') {
      const mainKey = resolveIncomeMainCategoryKey(tx.category, tx.subcategory)
      setIncomeMainCat(mainKey)
      const subs = getIncomeSubcategories(mainKey)
      const preferred = tx.subcategory || tx.category || subs[0] || 'Salary'
      setIncomeSubCat(subs.includes(preferred) ? preferred : subs[0] || 'Salary')
    } else if (tx.type === 'expense') {
      const matchCat = Object.keys(EXPENSE_TAXONOMY).find(k => EXPENSE_TAXONOMY[k].label === tx.category) || 'Food'
      setExpenseMainCat(matchCat)
      setExpenseSubCat(tx.subcategory || getExpenseSubcategories(matchCat)[0] || '')
    }

    setShowEditModal(true)
  }

  const handleSaveEditedTransaction = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingTransaction) return

    try {
      let finalCategory = 'General'
      let finalSubcategory = null

      if (activeModalTab === 'income') {
        finalCategory = INCOME_TAXONOMY[incomeMainCat]?.label || incomeMainCat
        finalSubcategory = incomeSubCat
      } else if (activeModalTab === 'expense') {
        finalCategory = EXPENSE_TAXONOMY[expenseMainCat]?.label || expenseMainCat
        finalSubcategory = expenseSubCat
      } else {
        finalCategory = 'Transfer'
      }

      if (activeModalTab === 'transfer') {
        if (!accountId || !toAccountId) {
          alert('Select both From and To accounts for a transfer.')
          return
        }
        if (accountId === toAccountId) {
          alert('From and To accounts must be different.')
          return
        }
      }

      await updateTransaction(editingTransaction.id, {
        account_id: accountId || null,
        to_account_id: activeModalTab === 'transfer' ? (toAccountId || null) : null,
        amount: parseFloat(amount),
        type: activeModalTab,
        category: finalCategory,
        subcategory: finalSubcategory,
        merchant,
        description,
        transaction_date: transactionDate
      })

      setShowEditModal(false)
      setEditingTransaction(null)
      loadData({ silent: true })
    } catch (err) {
      console.error(err)
    }
  }

  const handleDeleteTransactionAction = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this transaction record?')) return
    try {
      await deleteTransaction(id)
      setShowEditModal(false)
      setEditingTransaction(null)
      loadData({ silent: true })
    } catch (err) {
      console.error(err)
    }
  }

  const toggleHeaderPopover = (headerKey: string) => {
    if (openHeaderFilter === headerKey) {
      setOpenHeaderFilter(null)
    } else {
      setOpenHeaderFilter(headerKey)
    }
  }

  const totalPages = Math.ceil(total / limit) || 1
  const periodLabel = ledgerPeriodLabel(period, selectedMonth, selectedYear, customStart, customEnd)
  const netFlow = (monthlySummary.total_income || 0) - (monthlySummary.total_expense || 0)
  const ledgerCategoryOptions = [
    ...new Set([
      ...Object.values(EXPENSE_TAXONOMY).map((t) => t.label),
      ...Object.values(INCOME_TAXONOMY).map((t) => t.label),
      ...transactions.map((t) => (t.category || '').split(' - ')[0]).filter(Boolean),
    ]),
  ].sort()

  const periodFilterProps = {
    period,
    selectedMonth,
    selectedYear,
    customStart,
    customEnd,
    sortBy,
    filtersOpen,
    sortOpen,
    onToggleFilters: () => {
      setSortOpen(false)
      setFiltersOpen((v) => !v)
    },
    onToggleSort: () => {
      setFiltersOpen(false)
      setSortOpen((v) => !v)
    },
    onPeriod: (p: string) => {
      setPeriod(p)
      setPage(1)
    },
    onMonth: (month: number, year: number) => {
      setSelectedMonth(month)
      setSelectedYear(year)
      setPeriod('month')
      setPage(1)
    },
    onCustomStart: setCustomStart,
    onCustomEnd: setCustomEnd,
    onSort: (sort: string) => {
      setSortBy(sort)
      setPage(1)
    },
    onClosePanels: () => {
      setFiltersOpen(false)
      setSortOpen(false)
    },
    filterCategory,
    filterAccountId,
    accounts: accounts.map((a) => ({ id: a.id, name: a.name })),
    categoryOptions: ledgerCategoryOptions,
    onFilterCategory: (value: string) => {
      setFilterCategory(value)
      setPage(1)
    },
    onFilterAccount: (value: string) => {
      setFilterAccountId(value)
      setPage(1)
    },
  }

  const ledgerSummaryMobile = (
    <div className="grid grid-cols-3 gap-2 font-mono">
      <div className="p-3 rounded-xl border border-border-subtle bg-surface-elevated/80 shadow-sm flex flex-col justify-between">
        <p className="text-[9px] pf-text-muted font-bold uppercase tracking-wider">Income</p>
        <p className="text-sm font-extrabold pf-text-income truncate font-mono">+{formatINRCompact(monthlySummary.total_income)}</p>
      </div>
      <div className="p-3 rounded-xl border border-border-subtle bg-surface-elevated/80 shadow-sm flex flex-col justify-between">
        <p className="text-[9px] pf-text-muted font-bold uppercase tracking-wider">Expense</p>
        <p className="text-sm font-extrabold pf-text-expense truncate font-mono">-{formatINRCompact(monthlySummary.total_expense)}</p>
      </div>
      <div className="p-3 rounded-xl border border-brand/40 bg-surface-elevated shadow-sm ring-1 ring-brand/10 flex flex-col justify-between">
        <p className="text-[9px] pf-text-muted font-bold uppercase tracking-wider">Net Flow</p>
        <p className={`text-sm font-extrabold truncate font-mono ${netFlow >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
          {netFlow >= 0 ? '+' : ''}{formatINRCompact(netFlow)}
        </p>
      </div>
    </div>
  )

  const ledgerInsightsView = (
    <TransactionInsightsPanel
      insights={insights}
      summary={insightsSummary}
      period={period}
      selectedMonth={selectedMonth}
      selectedYear={selectedYear}
      customStart={customStart}
      customEnd={customEnd}
    />
  )

  return (
    <>
      <PageIntro title="Transactions" />
      <div className="lg:hidden space-y-3">
        {ledgerSummaryMobile}
        <LedgerPeriodFilter {...periodFilterProps} />
        <LedgerSubTabBar active={ledgerSubTab} onChange={applyLedgerSubTab} compact />
        {ledgerSubTab === 'insights' ? ledgerInsightsView : (
          <MobileLedger
            loading={loading}
            showPeriodChrome={false}
            showTypeChips={false}
            hideDetailFilters
            periodLabel={periodLabel}
            monthlySummary={monthlySummary}
            transactions={transactions}
            total={total}
            page={page}
            totalPages={totalPages}
            onPrevPage={() => setPage((p) => Math.max(1, p - 1))}
            onNextPage={() => setPage((p) => Math.min(totalPages, p + 1))}
            filterType={filterType}
            onFilterType={(type) => {
              applyLedgerSubTab(type === '' ? 'all' : (type as LedgerSubTab))
            }}
            onEdit={handleOpenEditModal}
          />
        )}
      </div>

      <div className="hidden lg:block space-y-4">
        {/* Top Metric Cards in Allocation Tab / Portfolio Format */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono">
          <GlassCard className="p-5 flex items-center justify-between border-border-subtle bg-surface-elevated/80 shadow-sm">
            <div>
              <p className="text-[10px] pf-text-muted uppercase font-bold tracking-wider">
                {periodLabel} · Total Income
              </p>
              <p className="text-2xl font-extrabold pf-text-income">
                +₹{formatINRCompact(monthlySummary.total_income)}
              </p>
              <p className="text-[10px] pf-text-muted mt-1 font-mono">
                {filterCategory
                  ? `Category: ${filterCategory}`
                  : filterAccountId
                    ? `Account: ${accounts.find((a) => a.id === filterAccountId)?.name || 'Filtered'}`
                    : `${total} transaction${total === 1 ? '' : 's'} in range`}
              </p>
            </div>
            <TrendingUp className="w-6 h-6 pf-text-income shrink-0" />
          </GlassCard>

          <GlassCard className="p-5 flex items-center justify-between border-border-subtle bg-surface-elevated/80 shadow-sm">
            <div>
              <p className="text-[10px] pf-text-muted uppercase font-bold tracking-wider">
                {periodLabel} · Total Expense
              </p>
              <p className="text-2xl font-extrabold pf-text-expense">
                -₹{formatINRCompact(monthlySummary.total_expense)}
              </p>
              <p className="text-[10px] pf-text-muted mt-1 font-mono">
                {monthlySummary.total_income > 0
                  ? `${Math.round((monthlySummary.total_expense / monthlySummary.total_income) * 100)}% of income spent`
                  : 'Total outflow in range'}
              </p>
            </div>
            <TrendingDown className="w-6 h-6 pf-text-expense shrink-0" />
          </GlassCard>

          <GlassCard className="p-5 flex items-center justify-between border-brand/40 bg-surface-elevated shadow-sm ring-1 ring-brand/10">
            <div>
              <p className="text-[10px] pf-text-muted uppercase font-bold tracking-wider">
                {periodLabel} · Net Flow
              </p>
              <p className={`text-2xl font-extrabold ${netFlow >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {netFlow >= 0 ? '+' : ''}₹{formatINRCompact(netFlow)}
              </p>
              <p className="text-[10px] pf-text-muted mt-1 font-mono">
                {monthlySummary.total_income > 0 && netFlow >= 0
                  ? `Savings rate ${Math.round((netFlow / monthlySummary.total_income) * 100)}%`
                  : netFlow < 0
                    ? `Deficit ₹${formatINRCompact(Math.abs(netFlow))}`
                    : 'Balanced in range'}
              </p>
            </div>
            <Sparkles className="w-6 h-6 text-brand shrink-0" />
          </GlassCard>
        </div>

        <LedgerPeriodFilter {...periodFilterProps} />
        <LedgerSubTabBar active={ledgerSubTab} onChange={applyLedgerSubTab} />

      {ledgerSubTab === 'insights' ? ledgerInsightsView : (
      <GlassCard>
        <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 mb-3 text-xs font-mono">
          <div className="flex items-center gap-3">
            <span>Per Page:</span>
            <select
              value={limit}
              onChange={(e) => { setLimit(parseInt(e.target.value)); setPage(1); }}
              className="p-1 rounded bg-[#1c1c1e] border border-border-subtle pf-text"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={25}>25</option>
            </select>
            <span>Page {page} of {totalPages}</span>
            <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="p-1 rounded bg-surface-muted disabled:opacity-30">
              <ChevronLeft className="w-4 h-4 pf-text" />
            </button>
            <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="p-1 rounded bg-surface-muted disabled:opacity-30">
              <ChevronRight className="w-4 h-4 pf-text" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto relative">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-subtle pf-text-muted uppercase font-mono">
              <tr>
                <th className="pb-3 pr-2"><span>Period</span></th>

                {/* Accounts Header with Click Popover */}
                <th className="pb-3 pr-2 relative">
                  <button
                    onClick={() => toggleHeaderPopover('accounts')}
                    className={`flex items-center gap-1 hover:pf-text font-bold transition-colors ${
                      filterAccountId ? 'text-brand' : 'pf-text-muted'
                    }`}
                  >
                    <span>Accounts</span>
                    <Filter className="w-3.5 h-3.5" />
                  </button>

                  {openHeaderFilter === 'accounts' && (
                    <div className="absolute top-8 left-0 z-40 w-48 p-2 rounded-xl bg-[#1c1c1e] border border-border shadow-2xl space-y-1 font-sans text-xs">
                      <p className="text-[10px] pf-text-muted uppercase px-2 font-mono">Filter by Account</p>
                      <button
                        onClick={() => { setFilterAccountId(''); setOpenHeaderFilter(null); setPage(1); }}
                        className={`w-full text-left px-2 py-1 rounded hover:bg-surface-muted ${!filterAccountId ? 'font-bold text-brand' : 'pf-text-muted'}`}
                      >
                        (All Accounts)
                      </button>
                      {accounts.map(a => (
                        <button
                          key={a.id}
                          onClick={() => { setFilterAccountId(a.id); setOpenHeaderFilter(null); setPage(1); }}
                          className={`w-full text-left px-2 py-1 rounded hover:bg-surface-muted truncate ${filterAccountId === a.id ? 'font-bold text-brand' : 'pf-text-muted'}`}
                        >
                          {a.name}
                        </button>
                      ))}
                    </div>
                  )}
                </th>

                {/* Category Header with Click Popover */}
                <th className="pb-3 pr-2 relative">
                  <button
                    onClick={() => toggleHeaderPopover('category')}
                    className={`flex items-center gap-1 hover:pf-text font-bold transition-colors ${
                      filterCategory ? 'text-brand' : 'pf-text-muted'
                    }`}
                  >
                    <span>Category</span>
                    <Filter className="w-3.5 h-3.5" />
                  </button>

                  {openHeaderFilter === 'category' && (
                    <div className="absolute top-8 left-0 z-40 w-52 p-2 rounded-xl bg-[#1c1c1e] border border-border shadow-2xl space-y-1 font-sans text-xs">
                      <p className="text-[10px] pf-text-muted uppercase px-2 font-mono">Filter by Category</p>
                      <button
                        onClick={() => { setFilterCategory(''); setOpenHeaderFilter(null); setPage(1); }}
                        className={`w-full text-left px-2 py-1 rounded hover:bg-surface-muted ${!filterCategory ? 'font-bold text-brand' : 'pf-text-muted'}`}
                      >
                        (All Categories)
                      </button>
                      {Object.keys(EXPENSE_TAXONOMY).map(k => (
                        <button
                          key={k}
                          onClick={() => { setFilterCategory(EXPENSE_TAXONOMY[k].label); setOpenHeaderFilter(null); setPage(1); }}
                          className={`w-full text-left px-2 py-1 rounded hover:bg-surface-muted ${filterCategory === EXPENSE_TAXONOMY[k].label ? 'font-bold text-brand' : 'pf-text-muted'}`}
                        >
                          {EXPENSE_TAXONOMY[k].label}
                        </button>
                      ))}
                      {INCOME_CATEGORIES.map(c => (
                        <button
                          key={c}
                          onClick={() => { setFilterCategory(c); setOpenHeaderFilter(null); setPage(1); }}
                          className={`w-full text-left px-2 py-1 rounded hover:bg-surface-muted ${filterCategory === c ? 'font-bold text-brand' : 'pf-text-muted'}`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  )}
                </th>

                <th className="pb-3 pr-2"><span>Subcategory</span></th>
                <th className="pb-3 pr-2"><span>Merchant</span></th>

                {/* Income/Expense Header with Click Popover */}
                <th className="pb-3 pr-2 relative">
                  <button
                    onClick={() => toggleHeaderPopover('type')}
                    className={`flex items-center gap-1 hover:pf-text font-bold transition-colors ${
                      filterType ? 'text-brand' : 'pf-text-muted'
                    }`}
                  >
                    <span>Income/Expense</span>
                    <Filter className="w-3.5 h-3.5" />
                  </button>

                  {openHeaderFilter === 'type' && (
                    <div className="absolute top-8 left-0 z-40 w-44 p-2 rounded-xl bg-[#1c1c1e] border border-border shadow-2xl space-y-1 font-sans text-xs">
                      <p className="text-[10px] pf-text-muted uppercase px-2 font-mono">Filter Direction</p>
                      <button
                        onClick={() => { applyLedgerSubTab('all'); setOpenHeaderFilter(null); }}
                        className={`w-full text-left px-2 py-1 rounded hover:bg-surface-muted ${!filterType ? 'font-bold text-brand' : 'pf-text-muted'}`}
                      >
                        (All Directions)
                      </button>
                      <button
                        onClick={() => { applyLedgerSubTab('income'); setOpenHeaderFilter(null); }}
                        className={`w-full text-left px-2 py-1 rounded hover:bg-surface-muted ${filterType === 'income' ? 'font-bold pf-text-income' : 'pf-text-muted'}`}
                      >
                        Income
                      </button>
                      <button
                        onClick={() => { applyLedgerSubTab('expense'); setOpenHeaderFilter(null); }}
                        className={`w-full text-left px-2 py-1 rounded hover:bg-surface-muted ${filterType === 'expense' ? 'font-bold pf-text-expense' : 'pf-text-muted'}`}
                      >
                        Expense
                      </button>
                      <button
                        onClick={() => { applyLedgerSubTab('transfer'); setOpenHeaderFilter(null); }}
                        className={`w-full text-left px-2 py-1 rounded hover:bg-surface-muted ${filterType === 'transfer' ? 'font-bold text-investment' : 'pf-text-muted'}`}
                      >
                        Transfer
                      </button>
                    </div>
                  )}
                </th>

                <th className="pb-3 text-right">Amount (INR)</th>
              </tr>
            </thead>

            {/* Table Body - CLICK ROW TO EDIT / DELETE TRANSACTION */}
            <tbody className="divide-y divide-white/[0.06] pf-text font-sans">
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center pf-text-muted font-mono text-xs">
                    No transactions found for {periodLabel}. Use the + menu to add, import CSV, or parse SMS.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => {
                  const isIncome = tx.type === 'income'
                  const isExpense = tx.type === 'expense'
                  const isTransfer = tx.type === 'transfer'

                  let catDisplay = tx.category || 'General'
                  let subcatDisplay = tx.subcategory || '-'
                  if (catDisplay.includes(' - ')) {
                    const parts = catDisplay.split(' - ')
                    catDisplay = parts[0].trim()
                    if (subcatDisplay === '-') {
                      subcatDisplay = parts.slice(1).join(' - ').trim()
                    }
                  }

                  return (
                    <tr
                      key={tx.id}
                      onClick={() => handleOpenEditModal(tx)}
                      className="hover:bg-surface-muted transition-colors cursor-pointer group"
                      title="Click to edit or delete transaction entry"
                    >
                      <td className="py-3 font-mono pf-text-muted">{tx.transaction_date}</td>

                      <td className="py-3 font-mono text-brand">
                        {isTransfer ? (
                          <span className="flex items-center gap-1">
                            {tx.account_name || 'Account'} <ArrowRight className="w-3 h-3 pf-text-muted" /> {tx.to_account_name || 'Destination'}
                          </span>
                        ) : (
                          tx.account_name || 'Primary Account'
                        )}
                      </td>

                      {/* Clean 2-Column Split: Distinct Category & Subcategory */}
                      <td className="py-3 font-medium">
                        <span className="px-2 py-0.5 rounded bg-surface-muted pf-text">
                          {catDisplay}
                        </span>
                      </td>

                      <td className="py-3 font-mono pf-text-muted">
                        {subcatDisplay}
                      </td>

                      <td className="py-3 font-medium">
                        {tx.merchant}
                      </td>

                      <td className="py-3">
                        {isIncome && (
                          <span className="pf-pill-income px-2 py-0.5 rounded text-[10px] font-mono font-bold">
                            Income
                          </span>
                        )}
                        {isExpense && (
                          <span className="pf-pill-expense px-2 py-0.5 rounded text-[10px] font-mono font-bold">
                            Exp.
                          </span>
                        )}
                        {isTransfer && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-investment-muted text-investment border border-investment-border">
                            Transfer
                          </span>
                        )}
                      </td>

                      <td className={`py-3 text-right font-mono ${
                        isIncome ? 'pf-txn-amount--income' : isExpense ? 'pf-txn-amount--expense' : 'pf-txn-amount--transfer'
                      }`}>
                        {isIncome ? '+' : isExpense ? '-' : ''}₹{floatFormat(tx.amount)}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>
      )}
      </div>

      {showCSVWizard && (
        <ImportWizardModal
          open={showCSVWizard}
          step={importWizardStep}
          onStepChange={setImportWizardStep}
          onClose={closeImportWizard}
          previewData={csvPreviewData}
          accounts={accounts}
          accountResolutions={accountResolutions}
          onAccountResolutionsChange={setAccountResolutions}
          rememberImportFormat={rememberImportFormat}
          onRememberImportFormatChange={setRememberImportFormat}
          skipDuplicates={skipDuplicates}
          onSkipDuplicatesChange={setSkipDuplicates}
          transactions={editedImportTransactions}
          onTransactionsChange={setEditedImportTransactions}
          onFileUpload={processImportFileUpload}
          onApplyColumnMap={handleApplyColumnMap}
          applyingColumnMap={applyingColumnMap}
          columnMapError={columnMapError}
          uploading={importUploading}
          previewReadProgress={previewReadProgress}
          uploadError={importUploadError}
          importing={importing}
          importProgress={{
            completedRows,
            totalRowsToImport,
            progressPct,
            etaSeconds,
            currentAddingItem,
          }}
          onCommit={handleCommitCSVImport}
          completionStats={importCompletionStats}
        />
      )}

      {/* EDIT / MODIFY TRANSACTION MODAL (POPUP ON CLICKING ROW) */}
      {showEditModal && editingTransaction && (
        <div className="fixed inset-0 z-[var(--z-overlay)] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-sans">
          <GlassCard elevated className="w-full max-w-md p-6 border border-border max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border-subtle pb-4 mb-4">
              <h3 className="text-base font-bold pf-text flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-brand" />
                Modify Transaction Entry
              </h3>
              <button onClick={() => setShowEditModal(false)} className="pf-text-muted hover:pf-text">✕</button>
            </div>

            <form onSubmit={handleSaveEditedTransaction} className="space-y-3 text-xs font-sans">
              <div className="flex gap-2 p-1 bg-surface-muted rounded-xl border border-border-subtle font-mono">
                <button
                  type="button"
                  onClick={() => setActiveModalTab('expense')}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${
                    activeModalTab === 'expense' ? 'bg-expense-muted border border-expense-border pf-text-expense shadow' : 'pf-text-muted hover:pf-text'
                  }`}
                >
                  Expense
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModalTab('income')}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${
                    activeModalTab === 'income' ? 'bg-income-muted border border-income-border pf-text-income shadow' : 'pf-text-muted hover:pf-text'
                  }`}
                >
                  Income
                </button>
                <button
                  type="button"
                  onClick={selectTransferTab}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${
                    activeModalTab === 'transfer' ? 'bg-investment-muted border border-investment-border text-investment shadow' : 'pf-text-muted hover:pf-text'
                  }`}
                >
                  Move between accounts
                </button>
              </div>

              <div>
                <label className={TX_LABEL}>Transaction Date *</label>
                <input
                  type="date"
                  required
                  value={transactionDate}
                  onChange={(e) => setTransactionDate(e.target.value)}
                  className={TX_INPUT}
                />
              </div>

              {activeModalTab === 'transfer' ? (
                <div className={TX_GRID}>
                  <AccountPicker
                    label="From account"
                    required
                    value={accountId}
                    accounts={accounts}
                    onChange={handleFromAccountChange}
                  />
                  <AccountPicker
                    label="To account"
                    required
                    value={toAccountId}
                    accounts={accounts}
                    excludeId={accountId}
                    onChange={setToAccountId}
                  />
                </div>
              ) : (
                <div className={TX_GRID}>
                  <AccountPicker
                    label="Account"
                    required
                    value={accountId}
                    accounts={accounts}
                    onChange={setAccountId}
                  />
                  <div>
                    <label className={TX_LABEL}>Amount (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className={TX_INPUT}
                      placeholder="0.00"
                    />
                  </div>
                </div>
              )}

              {activeModalTab === 'transfer' && (
                <div className={TX_GRID}>
                  <div className="col-span-2">
                    <label className={TX_LABEL}>Amount (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className={TX_INPUT}
                      placeholder="0.00"
                    />
                  </div>
                </div>
              )}

              {activeModalTab === 'expense' && (
                <div className={TX_GRID}>
                  <CategoryPicker
                    mode="expense"
                    label="Category"
                    categoryKey={expenseMainCat}
                    categoryLabel={EXPENSE_TAXONOMY[expenseMainCat]?.label || expenseMainCat}
                    subcategory={expenseSubCat}
                    onCategory={(catKey) => {
                      setExpenseMainCat(catKey)
                      setExpenseSubCat(getExpenseSubcategories(catKey)[0] || '')
                    }}
                    onSubcategory={setExpenseSubCat}
                  />
                </div>
              )}

              {activeModalTab === 'income' && (
                <div className={TX_GRID}>
                  <CategoryPicker
                    mode="income"
                    label="Category"
                    categoryKey={incomeMainCat}
                    categoryLabel={INCOME_TAXONOMY[incomeMainCat]?.label || incomeMainCat}
                    subcategory={incomeSubCat}
                    onCategory={(catKey) => {
                      setIncomeMainCat(catKey)
                      setIncomeSubCat(getIncomeSubcategories(catKey)[0] || '')
                    }}
                    onSubcategory={setIncomeSubCat}
                  />
                </div>
              )}

              {activeModalTab !== 'transfer' && (
              <div>
                <label className={TX_LABEL}>Merchant / Payer Name *</label>
                <input
                  type="text"
                  required
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                  className={TX_INPUT}
                  placeholder="e.g. Swiggy, Bajji, Chai kings, Milk"
                />
              </div>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-border-subtle">
                <button
                  type="button"
                  onClick={() => handleDeleteTransactionAction(editingTransaction.id)}
                  className="pf-btn pf-btn-danger flex items-center gap-1.5 text-xs font-bold transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete</span>
                </button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="px-4 py-2 rounded-xl bg-surface-muted pf-text hover:bg-surface-elevated"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-brand text-brand-foreground font-bold hover:brightness-110 shadow-lg"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </form>
          </GlassCard>
        </div>
      )}

      {/* ADD TRANSACTION MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-[var(--z-overlay)] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-sans">
          <GlassCard elevated className="w-full max-w-md p-6 border border-border max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border-subtle pb-4 mb-4">
              <h3 className="text-base font-bold pf-text">Record New Transaction</h3>
              <button onClick={() => setShowModal(false)} className="pf-text-muted hover:pf-text">✕</button>
            </div>

            <form onSubmit={handleSaveTransaction} className="space-y-3 text-xs font-sans">
              <div className="flex gap-2 p-1 bg-surface-muted rounded-xl border border-border-subtle font-mono">
                <button
                  type="button"
                  onClick={() => setActiveModalTab('expense')}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${
                    activeModalTab === 'expense' ? 'bg-expense-muted border border-expense-border pf-text-expense shadow' : 'pf-text-muted hover:pf-text'
                  }`}
                >
                  Expense
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModalTab('income')}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${
                    activeModalTab === 'income' ? 'bg-income-muted border border-income-border pf-text-income shadow' : 'pf-text-muted hover:pf-text'
                  }`}
                >
                  Income
                </button>
                <button
                  type="button"
                  onClick={selectTransferTab}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${
                    activeModalTab === 'transfer' ? 'bg-investment-muted border border-investment-border text-investment shadow' : 'pf-text-muted hover:pf-text'
                  }`}
                >
                  Move between accounts
                </button>
              </div>

              <div>
                <label className={TX_LABEL}>Transaction Date *</label>
                <input
                  type="date"
                  required
                  value={transactionDate}
                  onChange={(e) => setTransactionDate(e.target.value)}
                  className={TX_INPUT}
                />
              </div>

              {activeModalTab === 'transfer' ? (
                <div className={TX_GRID}>
                  <AccountPicker
                    label="From account"
                    required
                    value={accountId}
                    accounts={accounts}
                    onChange={handleFromAccountChange}
                  />
                  <AccountPicker
                    label="To account"
                    required
                    value={toAccountId}
                    accounts={accounts}
                    excludeId={accountId}
                    onChange={setToAccountId}
                  />
                </div>
              ) : (
                <div className={TX_GRID}>
                  <AccountPicker
                    label="Account"
                    required
                    value={accountId}
                    accounts={accounts}
                    onChange={setAccountId}
                  />
                  <div>
                    <label className={TX_LABEL}>Amount (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className={TX_INPUT}
                      placeholder="0.00"
                    />
                  </div>
                </div>
              )}

              {activeModalTab === 'transfer' && (
                <div className={TX_GRID}>
                  <div className="col-span-2">
                    <label className={TX_LABEL}>Amount (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className={TX_INPUT}
                      placeholder="0.00"
                    />
                  </div>
                </div>
              )}

              {activeModalTab === 'expense' && (
                <div className={TX_GRID}>
                  <CategoryPicker
                    mode="expense"
                    label="Category"
                    categoryKey={expenseMainCat}
                    categoryLabel={EXPENSE_TAXONOMY[expenseMainCat]?.label || expenseMainCat}
                    subcategory={expenseSubCat}
                    onCategory={(catKey) => {
                      setExpenseMainCat(catKey)
                      setExpenseSubCat(getExpenseSubcategories(catKey)[0] || '')
                    }}
                    onSubcategory={setExpenseSubCat}
                  />
                </div>
              )}

              {activeModalTab === 'income' && (
                <div className={TX_GRID}>
                  <CategoryPicker
                    mode="income"
                    label="Category"
                    categoryKey={incomeMainCat}
                    categoryLabel={INCOME_TAXONOMY[incomeMainCat]?.label || incomeMainCat}
                    subcategory={incomeSubCat}
                    onCategory={(catKey) => {
                      setIncomeMainCat(catKey)
                      setIncomeSubCat(getIncomeSubcategories(catKey)[0] || '')
                    }}
                    onSubcategory={setIncomeSubCat}
                  />
                </div>
              )}

              {activeModalTab !== 'transfer' && (
              <div>
                <label className={TX_LABEL}>Merchant / Payer Name</label>
                <input
                  type="text"
                  required
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                  className={TX_INPUT}
                  placeholder="e.g. Swiggy, HDFC Bank, Zerodha"
                />
              </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-subtle">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl bg-surface-muted pf-text hover:bg-surface-elevated"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-brand text-brand-foreground font-bold hover:brightness-110"
                >
                  Save Record
                </button>
              </div>
            </form>
          </GlassCard>
        </div>
      )}

      {/* INSTANT BANK SMS PARSER MODAL */}
      {showSMSModal && (
        <div className="fixed inset-0 z-[var(--z-overlay)] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-sans">
          <GlassCard elevated className="w-full max-w-lg p-6 border border-border max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-ai" />
                <h3 className="text-base font-bold pf-text">Instant Bank SMS Alert Parser</h3>
              </div>
              <button onClick={() => setShowSMSModal(false)} className="pf-text-muted hover:pf-text">✕</button>
            </div>

            <div className="space-y-4 text-xs font-sans">
              <p className="pf-text-muted">Paste bank SMS or debit/credit alert text to parse transaction details instantly:</p>
              <textarea
                value={smsInput}
                onChange={(e) => setSmsInput(e.target.value)}
                placeholder="e.g. Rs. 1,450.00 debited from HDFC Card xx1234 at Swiggy on 29-AUG-26 ref 99401"
                className="w-full p-3 rounded-xl bg-surface-muted border border-border-subtle text-xs pf-text placeholder:pf-text-muted focus:outline-none focus:border-purple-500 font-mono"
                rows={3}
              />
              
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSMSModal(false)}
                  className="px-4 py-2 rounded-xl bg-surface-muted pf-text-muted hover:pf-text"
                >
                  Close
                </button>
                <button
                  onClick={handleParseSMS}
                  disabled={parsing || !smsInput.trim()}
                  className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold transition-all flex items-center gap-2 shadow-lg"
                >
                  {parsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>Parse & Pre-fill Transaction</span>
                </button>
              </div>
            </div>
          </GlassCard>
        </div>
      )}

    </>
  )
}

function floatFormat(num: any) {
  return parseFloat(num || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })
}
