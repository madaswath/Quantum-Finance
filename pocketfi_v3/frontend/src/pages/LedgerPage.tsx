import React, { useState, useEffect, useRef } from 'react'
import { GlassCard } from '../components/GlassCard'
import {
  ArrowUpDown, Plus, Sparkles, Filter, ChevronLeft, ChevronRight, Upload, AlertTriangle, CheckCircle2,
  TrendingUp, TrendingDown, ArrowRight, Clock, Loader2, Calendar, Landmark, Tag, Edit2, Trash2, X
} from 'lucide-react'
import {
  fetchTransactions, createTransaction, updateTransaction, deleteTransaction, parseSMS, fetchAccounts, previewCSVImport, previewFileImport, commitCSVImport
} from '../services/api'
import { INCOME_CATEGORIES, EXPENSE_TAXONOMY, INCOME_TAXONOMY, ASSET_CATEGORIES, ALL_ASSET_CATEGORIES, LIABILITY_TYPES, normalizeTransactionCategory, getAssetSubcategories, getExpenseSubcategories, getExpenseSubcategoryGroups, getAssetSubcategoryGroups, getIncomeSubcategories, getIncomeSubcategoryGroupsForKey, resolveIncomeMainCategoryKey } from '../utils/taxonomy'
import { classifyTransactionType } from '../utils/transactionType'
import { GroupedSelectOptions } from '../components/TaxonomySelectOptions'
import { AccountResolutionForm, buildDefaultAccountResolution, AccountResolution } from '../components/AccountResolutionForm'
import { consumeQuickAction, QUICK_ACTION_EVENT, QuickAction } from '../utils/quickActions'
import { MobileLedger } from '../components/mobile/MobileLedger'
import { useToast } from '../components/ui/Toast'
import { offerTransactionUndo } from '../utils/transactionUndo'
import { ImportColumnMapper } from '../components/import/ImportColumnMapper'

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

  // Column Header Filter Popover States
  const [openHeaderFilter, setOpenHeaderFilter] = useState<string | null>(null)
  const [filterCategory, setFilterCategory] = useState<string>('')
  const [filterSubcategory, setFilterSubcategory] = useState<string>('')
  const [filterAccountId, setFilterAccountId] = useState<string>('')
  const [filterType, setFilterType] = useState<string>('')

  // Pagination State
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)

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
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [showCSVWizard, setShowCSVWizard] = useState(false)
  const [csvPreviewData, setCsvPreviewData] = useState<any>(null)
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

  const renderAccountOption = (account: { id: string; name: string; type: string }) => (
    <option key={account.id} value={account.id}>
      {account.name} ({account.type})
    </option>
  )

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
          filterAccountId || undefined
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
  }, [selectedMonth, selectedYear, filterCategory, filterSubcategory, filterAccountId, filterType, page, limit])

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
      window.setTimeout(() => fileInputRef.current?.click(), 0)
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

  const handlePrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12)
      setSelectedYear(y => y - 1)
    } else {
      setSelectedMonth(m => m - 1)
    }
    setPage(1)
  }

  const handleNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedMonth(1)
      setSelectedYear(y => y + 1)
    } else {
      setSelectedMonth(m => m + 1)
    }
    setPage(1)
  }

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

  const parseCSVClientSide = (text: string) => {
    const rawText = text.replace(/^\ufeff/, '').trim()
    const allLines = rawText.split(/\r?\n/).filter(l => l.trim().length > 0)
    if (allLines.length < 2) return null
    const delimiter = rawText.includes('\t') ? '\t' : (rawText.includes(';') ? ';' : ',')

    const headerKeywords = ["date", "time", "period", "txn", "narration", "description", "particulars", "merchant", "payee", "debit", "credit", "amount", "withdrawal", "deposit", "account", "source"]
    let headerIdx = 0
    for (let idx = 0; idx < Math.min(15, allLines.length); idx++) {
      const lineStr = allLines[idx].toLowerCase()
      if (headerKeywords.some(kw => lineStr.includes(kw))) {
        headerIdx = idx
        break
      }
    }

    const lines = allLines.slice(headerIdx)
    if (lines.length < 2) return null

    const parseCSVRow = (line: string) => {
      const cells: string[] = []
      let cur = ''
      let inQuotes = false
      for (let c = 0; c < line.length; c++) {
        const char = line[c]
        if (char === '"' || char === "'") {
          inQuotes = !inQuotes
        } else if (char === delimiter && !inQuotes) {
          cells.push(cur.trim().replace(/^["']|["']$/g, ''))
          cur = ''
        } else {
          cur += char
        }
      }
      cells.push(cur.trim().replace(/^["']|["']$/g, ''))
      return cells
    }

    const headers = parseCSVRow(lines[0]).map(h => h.toLowerCase())

    let dateIdx = headers.findIndex(h => ['period', 'date', 'time', 'txn', 'day', 'dt'].some(k => h.includes(k)))
    let srcIdx = headers.findIndex(h => ['account', 'source', 'bank', 'card', 'wallet', 'mode', 'payment'].some(k => h.includes(k)))
    let catIdx = headers.findIndex(h => h.includes('category') && !h.includes('sub'))
    let subcatIdx = headers.findIndex(h => ['subcategory', 'sub-category', 'subcat', 'sub_category'].some(k => h.includes(k)))
    let noteIdx = headers.findIndex(h => ['note', 'merchant', 'description', 'detail', 'narration', 'payee', 'particulars', 'remarks', 'title', 'summary', 'name'].some(k => h.includes(k)))
    let debitIdx = headers.findIndex(h => ['debit', 'withdrawal', 'outflow', 'spent', 'paid out'].some(k => h.includes(k)))
    let creditIdx = headers.findIndex(h => ['credit', 'deposit', 'inflow', 'received', 'paid in'].some(k => h.includes(k)))
    let amtIdx = headers.findIndex(h => ['inr', 'amount', 'amt', 'val', 'price', 'sum', 'total', 'cost'].some(k => h.includes(k)))
    let dirIdx = headers.findIndex(h => ['income/expense', 'direction', 'type', 'flow', 'd/c', 'dr/cr', 'cr/dr'].some(k => h.includes(k)))

    if (dateIdx === -1) dateIdx = 0
    if (amtIdx === -1 && debitIdx === -1 && creditIdx === -1) amtIdx = Math.max(headers.length - 2, 0)
    if (dirIdx === -1) dirIdx = Math.max(headers.length - 1, 0)

    const knownAccountNames = accounts.map((a) => a.name)
    const unmappedSources = new Set<string>()
    const previewTxs: any[] = []

    for (let i = 1; i < lines.length; i++) {
      const row = parseCSVRow(lines[i])
      if (row.length === 0 || row.every(c => c === '')) continue

      const rawDate = dateIdx >= 0 && dateIdx < row.length ? row[dateIdx] : ''
      const rawSrc = srcIdx >= 0 && srcIdx < row.length && row[srcIdx] ? row[srcIdx] : 'Cash Account'
      const rawCat = catIdx >= 0 && catIdx < row.length ? row[catIdx] : ''
      const rawSubcat = subcatIdx >= 0 && subcatIdx < row.length ? row[subcatIdx] : ''
      const rawNote = noteIdx >= 0 && noteIdx < row.length ? row[noteIdx] : ''

      const cleanNum = (val: string) => {
        if (!val) return 0
        let s = val.replace(/,/g, '').trim()
        if (s.startsWith('(') && s.endsWith(')')) s = '-' + s.slice(1, -1)
        const cleaned = s.replace(/[^0-9.-]/g, '')
        return parseFloat(cleaned) || 0
      }

      let cleanAmt = 0
      let rawDir = 'Exp.'

      const debitVal = debitIdx >= 0 && debitIdx < row.length ? cleanNum(row[debitIdx]) : 0
      const creditVal = creditIdx >= 0 && creditIdx < row.length ? cleanNum(row[creditIdx]) : 0

      if (debitIdx >= 0 || creditIdx >= 0) {
        if (creditVal > 0 && debitVal === 0) {
          cleanAmt = creditVal
          rawDir = 'Income'
        } else if (debitVal > 0) {
          cleanAmt = debitVal
          rawDir = 'Exp.'
        } else if (creditVal > 0) {
          cleanAmt = creditVal
          rawDir = 'Income'
        } else {
          cleanAmt = 0
          rawDir = 'Exp.'
        }
      } else if (amtIdx >= 0 && amtIdx < row.length) {
        const rawAmtStr = row[amtIdx]
        rawDir = dirIdx >= 0 && dirIdx < row.length ? row[dirIdx] : 'Exp.'
        const parsedAmt = cleanNum(rawAmtStr)
        if (parsedAmt < 0) {
          cleanAmt = Math.abs(parsedAmt)
          rawDir = 'Exp.'
        } else {
          cleanAmt = parsedAmt
        }
      }

      unmappedSources.add(rawSrc)

      const txType = classifyTransactionType(rawDir, {
        source: rawSrc,
        category: rawCat,
        subcategory: rawSubcat,
        knownAccountNames,
      })

      const normalized = normalizeTransactionCategory({
        category: rawCat,
        subcategory: rawSubcat,
        merchant: rawNote,
        source: rawSrc,
        txType: txType as 'income' | 'expense' | 'transfer',
        knownAccountNames,
      })

      previewTxs.push({
        date: rawDate || new Date().toISOString().split('T')[0],
        source: rawSrc,
        type: txType,
        raw_category: rawCat,
        raw_subcategory: rawSubcat,
        category: normalized.category,
        subcategory: normalized.subcategory,
        merchant: rawNote || normalized.category,
        amount: cleanAmt,
        direction_raw: rawDir,
        is_duplicate: false
      })
    }

    const existingAccNames = new Set(accounts.map(a => a.name.toLowerCase()))
    const unmappedList = Array.from(unmappedSources).filter(s => !existingAccNames.has(s.toLowerCase()))

    return {
      total_records: previewTxs.length,
      unmapped_sources: unmappedList,
      duplicate_count: 0,
      existing_accounts: accounts,
      preview_transactions: previewTxs
    }
  }

  const applyImportPreviewToWizard = (preview: any, file: File | null) => {
    setCsvPreviewData(preview)
    setImportSourceFile(file)
    setColumnMapError(null)

    const initResolutions: Record<string, any> = {}
    for (const unmappedSrc of preview.unmapped_sources || []) {
      const isLiab = unmappedSrc.toLowerCase().includes('card') || unmappedSrc.toLowerCase().includes('loan') || unmappedSrc.toLowerCase().includes('outstanding')
      const defaultMainCat = isLiab ? 'Debt' : 'Cash & Savings'
      const defaultSubcat = isLiab ? LIABILITY_TYPES[0] : getAssetSubcategories('Cash & Savings')[0] || ASSET_CATEGORIES[0]

      initResolutions[unmappedSrc] = {
        classification: isLiab ? 'liability' : 'asset',
        action: 'create',
        account_id: accounts[0]?.id || '',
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
    const isXlsx = /\.xlsx$/i.test(file.name)
    try {
      return await previewFileImport(file, {
        columnMap: options?.columnMap,
        rememberFormat: options?.rememberFormat,
      })
    } catch (err: any) {
      if (isXlsx) throw err
      const text = await file.text()
      try {
        return await previewCSVImport(text, file.name, {
          columnMap: options?.columnMap,
          rememberFormat: options?.rememberFormat,
        })
      } catch (inner: any) {
        console.warn('Backend import preview fallback to client parser:', inner)
        return parseCSVClientSide(text)
      }
    }
  }

  const handleCSVFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''

    let preview: any = null
    try {
      preview = await fetchImportPreview(file)
    } catch (err: any) {
      alert(err.response?.data?.detail || err.message || 'Could not read file.')
      return
    }

    const needsColumnMap = preview?.column_mapping?.requires_manual_mapping
    if (!needsColumnMap && (!preview?.preview_transactions || preview.preview_transactions.length === 0)) {
      alert('Could not parse any transaction rows from the file. Please check file format.')
      return
    }

    applyImportPreviewToWizard(preview, file)
  }

  const handleApplyColumnMap = async (columnMap: Record<string, string>, remember: boolean) => {
    if (!importSourceFile) {
      setColumnMapError('Original file is missing — please re-upload the statement.')
      return
    }
    setApplyingColumnMap(true)
    setColumnMapError(null)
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
    }
  }

  const handleCommitCSVImport = async () => {
    if (!csvPreviewData) return
    setImporting(true)

    const finalTxs = csvPreviewData.preview_transactions.map((tx: any) => ({
      ...tx,
      skip: skipDuplicates && tx.is_duplicate
    })).filter((tx: any) => !tx.skip)

    const totalCount = finalTxs.length
    setTotalRowsToImport(totalCount)
    setCompletedRows(0)
    setProgressPct(0)
    setEtaSeconds(Math.ceil(totalCount * 0.05))

    const chunkSize = 15
    const startTime = Date.now()

    try {
      for (let i = 0; i < finalTxs.length; i += chunkSize) {
        const chunk = finalTxs.slice(i, i + chunkSize)
        const currentItem = chunk[chunk.length - 1]
        setCurrentAddingItem(`${currentItem?.merchant || 'Transaction'} (₹${currentItem?.amount || 0})`)

        await commitCSVImport(accountResolutions, chunk)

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

      await new Promise(r => setTimeout(r, 200))
      setShowCSVWizard(false)
      setCsvPreviewData(null)
      loadData({ silent: true })
    } catch (err: any) {
      console.error('CSV Import Error:', err)
      alert(`Error importing transactions: ${err.response?.data?.detail || err.message || 'Import failed'}`)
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

  return (
    <>
      {/* Hidden CSV File Input */}
      <input
        type="file"
        ref={fileInputRef}
        accept=".csv,.tsv,.txt,.xlsx"
        onChange={handleCSVFileChange}
        className="hidden"
      />

      <div className="lg:hidden">
        <MobileLedger
          loading={loading}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          monthlySummary={monthlySummary}
          transactions={transactions}
          total={total}
          page={page}
          totalPages={totalPages}
          onPrevPage={() => setPage((p) => Math.max(1, p - 1))}
          onNextPage={() => setPage((p) => Math.min(totalPages, p + 1))}
          filterType={filterType}
          onFilterType={(type) => {
            setFilterType(type)
            setPage(1)
          }}
          filterCategory={filterCategory}
          onFilterCategory={(cat) => {
            setFilterCategory(cat)
            setPage(1)
          }}
          filterAccountId={filterAccountId}
          onFilterAccount={(id) => {
            setFilterAccountId(id)
            setPage(1)
          }}
          accountOptions={accounts.map((a) => ({ id: a.id, name: a.name }))}
          categoryOptions={[...new Set(transactions.map((t) => (t.category || '').split(' - ')[0]).filter(Boolean))]}
          onEdit={handleOpenEditModal}
        />
      </div>

      <div className="hidden lg:block space-y-6">
      {/* Monthly Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono">
        <GlassCard className="p-4 flex items-center justify-between border-success-border bg-success-muted">
          <div>
            <p className="text-[10px] text-success font-bold uppercase tracking-wider">
              {MONTH_NAMES[selectedMonth - 1]} Total Income
            </p>
            <p className="text-xl font-extrabold text-success">+₹{floatFormat(monthlySummary.total_income)}</p>
          </div>
          <div className="p-3 rounded-2xl bg-success-muted border border-success-border text-success">
            <TrendingUp className="w-6 h-6" />
          </div>
        </GlassCard>

        <GlassCard className="p-4 flex items-center justify-between border-danger-border bg-danger-muted">
          <div>
            <p className="text-[10px] text-danger font-bold uppercase tracking-wider">
              {MONTH_NAMES[selectedMonth - 1]} Total Expense
            </p>
            <p className="text-xl font-extrabold text-danger">-₹{floatFormat(monthlySummary.total_expense)}</p>
          </div>
          <div className="p-3 rounded-2xl bg-danger-muted border border-danger-border text-danger">
            <TrendingDown className="w-6 h-6" />
          </div>
        </GlassCard>

        {(() => {
          const netFlow = (monthlySummary.total_income || 0) - (monthlySummary.total_expense || 0)
          const isPos = netFlow >= 0
          return (
            <GlassCard className={`p-4 flex items-center justify-between ${isPos ? 'border-success-border bg-success-muted' : 'border-danger-border bg-danger-muted'}`}>
              <div>
                <p className={`text-[10px] font-bold uppercase tracking-wider ${isPos ? 'text-success' : 'text-danger'}`}>
                  {MONTH_NAMES[selectedMonth - 1]} Net Cash Flow
                </p>
                <p className={`text-xl font-extrabold ${isPos ? 'text-success' : 'text-danger'}`}>
                  {isPos ? '+' : ''}₹{floatFormat(netFlow)}
                </p>
              </div>
              <div className={`p-3 rounded-2xl ${isPos ? 'bg-success-muted border border-success-border text-success' : 'bg-danger-muted border border-danger-border text-danger'}`}>
                <Sparkles className="w-6 h-6" />
              </div>
            </GlassCard>
          )
        })()}
      </div>

      {/* Transactions Table Grid with Clickable Header Filter Popovers */}
      <GlassCard>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3 text-xs font-mono">
          <div className="flex items-center gap-2 pf-text-muted">
            <span>Showing transactions for</span>
            <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-xl border border-border-subtle pf-text">
              <button
                onClick={handlePrevMonth}
                className="p-1 rounded-lg hover:bg-surface-muted pf-text transition-all"
                title="Previous Month"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="font-bold pf-text px-1.5 flex items-center gap-1.5 text-xs">
                <Calendar className="w-3.5 h-3.5 text-brand" />
                {MONTH_NAMES[selectedMonth - 1]} {selectedYear}
              </span>
              <button
                onClick={handleNextMonth}
                className="p-1 rounded-lg hover:bg-surface-muted pf-text transition-all"
                title="Next Month"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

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
                <th className="pb-3 pr-2"><span>Note</span></th>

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
                        onClick={() => { setFilterType(''); setOpenHeaderFilter(null); setPage(1); }}
                        className={`w-full text-left px-2 py-1 rounded hover:bg-surface-muted ${!filterType ? 'font-bold text-brand' : 'pf-text-muted'}`}
                      >
                        (All Directions)
                      </button>
                      <button
                        onClick={() => { setFilterType('income'); setOpenHeaderFilter(null); setPage(1); }}
                        className={`w-full text-left px-2 py-1 rounded hover:bg-surface-muted ${filterType === 'income' ? 'font-bold pf-text-income' : 'pf-text-muted'}`}
                      >
                        Income
                      </button>
                      <button
                        onClick={() => { setFilterType('expense'); setOpenHeaderFilter(null); setPage(1); }}
                        className={`w-full text-left px-2 py-1 rounded hover:bg-surface-muted ${filterType === 'expense' ? 'font-bold pf-text-expense' : 'pf-text-muted'}`}
                      >
                        Expense
                      </button>
                      <button
                        onClick={() => { setFilterType('transfer'); setOpenHeaderFilter(null); setPage(1); }}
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
                    No transactions found for {MONTH_NAMES[selectedMonth - 1]} {selectedYear}. Use the + menu to add, import CSV, or parse SMS.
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
      </div>

      {/* CSV CONFLICT RESOLUTION WIZARD MODAL */}
      {showCSVWizard && csvPreviewData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-sans">
          <GlassCard elevated className="w-full max-w-4xl p-6 border border-border max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border-subtle pb-4 mb-4">
              <div>
                <h3 className="text-lg font-bold pf-text flex items-center gap-2">
                  <Upload className="w-5 h-5 text-ai" />
                  CSV Account Conflict Resolution Wizard
                </h3>
                <p className="text-xs pf-text-muted">
                  {csvPreviewData.total_records} transactions ready to import
                  {csvPreviewData.row_stats && (
                    <> • {csvPreviewData.row_stats.importable_rows ?? csvPreviewData.total_records} importable
                    {csvPreviewData.row_stats.duplicate_rows != null && ` • ${csvPreviewData.row_stats.duplicate_rows} duplicates`}</>
                  )}
                  {' '}• {csvPreviewData.unmapped_sources.length} unmapped accounts detected
                </p>
              </div>
              <button onClick={() => setShowCSVWizard(false)} className="pf-text-muted hover:pf-text">✕</button>
            </div>

            {importing && (
              <div className="mb-6 p-4 rounded-2xl bg-ai-muted border border-ai-border space-y-3 font-mono">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold pf-text flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-ai" />
                    Importing row {completedRows} of {totalRowsToImport}...
                  </span>
                  <span className="text-ai font-extrabold">{progressPct}%</span>
                </div>

                <div className="w-full h-2.5 bg-surface-muted rounded-full overflow-hidden p-0.5 border border-border-subtle">
                  <div className="h-full bg-gradient-to-r from-purple-500 via-cyan-400 to-success rounded-full transition-all duration-300" style={{ width: `${progressPct}%` }} />
                </div>

                <div className="flex items-center justify-between text-[11px] pf-text-muted">
                  <span className="truncate pf-text-secondary">Adding: {currentAddingItem}</span>
                  <span className="flex items-center gap-1 font-bold text-warning">
                    <Clock className="w-3 h-3" /> ~{etaSeconds}s remaining
                  </span>
                </div>
              </div>
            )}

            {csvPreviewData.column_mapping?.requires_manual_mapping &&
              csvPreviewData.column_mapping?.columns?.length > 0 && (
              <ImportColumnMapper
                columns={csvPreviewData.column_mapping.columns}
                rememberFormat={rememberImportFormat}
                onRememberFormatChange={setRememberImportFormat}
                onApply={handleApplyColumnMap}
                applying={applyingColumnMap}
                error={columnMapError}
              />
            )}

            {csvPreviewData.unmapped_sources.length > 0 && (
              <div className="space-y-4 mb-6">
                <div className="p-3 rounded-xl bg-warning-muted border border-warning-border text-warning flex items-center gap-2 text-xs">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  <span>Map unmapped CSV accounts to existing accounts or configure full account details for new creation.</span>
                </div>

                {csvPreviewData.unmapped_sources.map((unmappedSrc: string) => (
                  <AccountResolutionForm
                    key={unmappedSrc}
                    unmappedSrc={unmappedSrc}
                    resolution={accountResolutions[unmappedSrc] || buildDefaultAccountResolution(unmappedSrc)}
                    existingAccounts={accounts}
                    onChange={(patch) =>
                      setAccountResolutions(prev => ({
                        ...prev,
                        [unmappedSrc]: { ...(prev[unmappedSrc] || buildDefaultAccountResolution(unmappedSrc)), ...patch },
                      }))
                    }
                  />
                ))}
              </div>
            )}

            <div className="flex items-center justify-between border-t border-border-subtle pt-4">
              <label className="flex items-center gap-2 text-xs pf-text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="rounded border-border bg-surface-muted text-ai focus:ring-ai"
                />
                <span>Skip duplicate transactions</span>
              </label>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowCSVWizard(false)}
                  disabled={importing}
                  className="px-4 py-2 rounded-xl bg-surface-muted pf-text hover:bg-surface-elevated"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCommitCSVImport}
                  disabled={importing || csvPreviewData.column_mapping?.requires_manual_mapping}
                  className="pf-btn pf-btn-ai font-bold text-xs transition-all shadow-elevated flex items-center gap-2"
                >
                  {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>Commit {csvPreviewData.total_records} Transactions</span>
                </button>
              </div>
            </div>
          </GlassCard>
        </div>
      )}

      {/* EDIT / MODIFY TRANSACTION MODAL (POPUP ON CLICKING ROW) */}
      {showEditModal && editingTransaction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-sans">
          <GlassCard elevated className="w-full max-w-md p-6 border border-border">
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
                  Transfer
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
                  <div>
                    <label className={TX_LABEL}>From Account *</label>
                    <select
                      required
                      value={accountId}
                      onChange={(e) => handleFromAccountChange(e.target.value)}
                      className={TX_SELECT}
                    >
                      {accounts.map(renderAccountOption)}
                    </select>
                  </div>
                  <div>
                    <label className={TX_LABEL}>To Account *</label>
                    <select
                      required
                      value={toAccountId}
                      onChange={(e) => setToAccountId(e.target.value)}
                      className={TX_SELECT}
                    >
                      {accounts.filter((a) => a.id !== accountId).map(renderAccountOption)}
                    </select>
                  </div>
                </div>
              ) : (
                <div className={TX_GRID}>
                  <div>
                    <label className={TX_LABEL}>Account *</label>
                    <select
                      required
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      className={TX_SELECT}
                    >
                      {accounts.map(renderAccountOption)}
                    </select>
                  </div>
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
                  <div>
                    <label className={TX_LABEL}>Category</label>
                    <select
                      value={expenseMainCat}
                      onChange={(e) => {
                        const catKey = e.target.value
                        setExpenseMainCat(catKey)
                        setExpenseSubCat(getExpenseSubcategories(catKey)[0] || '')
                      }}
                      className={TX_SELECT}
                    >
                      {Object.keys(EXPENSE_TAXONOMY).map(k => (
                        <option key={k} value={k}>{EXPENSE_TAXONOMY[k].label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={TX_LABEL}>Subcategory</label>
                    <select
                      value={expenseSubCat}
                      onChange={(e) => setExpenseSubCat(e.target.value)}
                      className={TX_SELECT}
                    >
                      <GroupedSelectOptions groups={getExpenseSubcategoryGroups(expenseMainCat)} />
                    </select>
                  </div>
                </div>
              )}

              {activeModalTab === 'income' && (
                <div className={TX_GRID}>
                  <div>
                    <label className={TX_LABEL}>Category</label>
                    <select
                      value={incomeMainCat}
                      onChange={(e) => {
                        const catKey = e.target.value
                        setIncomeMainCat(catKey)
                        setIncomeSubCat(getIncomeSubcategories(catKey)[0] || '')
                      }}
                      className={TX_SELECT}
                    >
                      {Object.keys(INCOME_TAXONOMY).map((k) => (
                        <option key={k} value={k}>{INCOME_TAXONOMY[k].label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={TX_LABEL}>Subcategory</label>
                    <select
                      value={incomeSubCat}
                      onChange={(e) => setIncomeSubCat(e.target.value)}
                      className={TX_SELECT}
                    >
                      <GroupedSelectOptions groups={getIncomeSubcategoryGroupsForKey(incomeMainCat)} />
                    </select>
                  </div>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-sans">
          <GlassCard elevated className="w-full max-w-md p-6 border border-border">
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
                  Transfer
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
                  <div>
                    <label className={TX_LABEL}>From Account *</label>
                    <select
                      required
                      value={accountId}
                      onChange={(e) => handleFromAccountChange(e.target.value)}
                      className={TX_SELECT}
                    >
                      {accounts.map(renderAccountOption)}
                    </select>
                  </div>
                  <div>
                    <label className={TX_LABEL}>To Account *</label>
                    <select
                      required
                      value={toAccountId}
                      onChange={(e) => setToAccountId(e.target.value)}
                      className={TX_SELECT}
                    >
                      {accounts.filter((a) => a.id !== accountId).map(renderAccountOption)}
                    </select>
                  </div>
                </div>
              ) : (
                <div className={TX_GRID}>
                  <div>
                    <label className={TX_LABEL}>Account *</label>
                    <select
                      required
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      className={TX_SELECT}
                    >
                      {accounts.map(renderAccountOption)}
                    </select>
                  </div>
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
                  <div>
                    <label className={TX_LABEL}>Category</label>
                    <select
                      value={expenseMainCat}
                      onChange={(e) => {
                        const catKey = e.target.value
                        setExpenseMainCat(catKey)
                        setExpenseSubCat(getExpenseSubcategories(catKey)[0] || '')
                      }}
                      className={TX_SELECT}
                    >
                      {Object.keys(EXPENSE_TAXONOMY).map(k => (
                        <option key={k} value={k}>{EXPENSE_TAXONOMY[k].label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={TX_LABEL}>Subcategory</label>
                    <select
                      value={expenseSubCat}
                      onChange={(e) => setExpenseSubCat(e.target.value)}
                      className={TX_SELECT}
                    >
                      <GroupedSelectOptions groups={getExpenseSubcategoryGroups(expenseMainCat)} />
                    </select>
                  </div>
                </div>
              )}

              {activeModalTab === 'income' && (
                <div className={TX_GRID}>
                  <div>
                    <label className={TX_LABEL}>Category</label>
                    <select
                      value={incomeMainCat}
                      onChange={(e) => {
                        const catKey = e.target.value
                        setIncomeMainCat(catKey)
                        setIncomeSubCat(getIncomeSubcategories(catKey)[0] || '')
                      }}
                      className={TX_SELECT}
                    >
                      {Object.keys(INCOME_TAXONOMY).map((k) => (
                        <option key={k} value={k}>{INCOME_TAXONOMY[k].label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={TX_LABEL}>Subcategory</label>
                    <select
                      value={incomeSubCat}
                      onChange={(e) => setIncomeSubCat(e.target.value)}
                      className={TX_SELECT}
                    >
                      <GroupedSelectOptions groups={getIncomeSubcategoryGroupsForKey(incomeMainCat)} />
                    </select>
                  </div>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-sans">
          <GlassCard elevated className="w-full max-w-lg p-6 border border-border">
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
