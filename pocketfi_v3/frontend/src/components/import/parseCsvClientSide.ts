import { normalizeTransactionCategory } from '../../utils/taxonomy'
import { classifyTransactionType } from '../../utils/transactionType'

type AccountRef = { id: string; name: string }

export function parseCsvClientSidePreview(
  accounts: AccountRef[],
  text: string,
  defaultAccountName?: string,
) {
  const rawText = text.replace(/^\ufeff/, '').trim()
  const allLines = rawText.split(/\r?\n/).filter((l) => l.trim().length > 0)
  if (allLines.length < 2) return null
  const delimiter = rawText.includes('\t') ? '\t' : rawText.includes(';') ? ';' : ','

  const headerKeywords = [
    'date',
    'time',
    'period',
    'txn',
    'narration',
    'description',
    'particulars',
    'merchant',
    'payee',
    'debit',
    'credit',
    'amount',
    'withdrawal',
    'deposit',
    'account',
    'source',
  ]
  let headerIdx = 0
  for (let idx = 0; idx < Math.min(15, allLines.length); idx++) {
    const lineStr = allLines[idx].toLowerCase()
    if (headerKeywords.some((kw) => lineStr.includes(kw))) {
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

  const headers = parseCSVRow(lines[0]).map((h) => h.toLowerCase())

  let dateIdx = headers.findIndex((h) => ['period', 'date', 'time', 'txn', 'day', 'dt'].some((k) => h.includes(k)))
  let srcIdx = headers.findIndex((h) =>
    ['account', 'source', 'bank', 'card', 'wallet', 'mode', 'payment'].some((k) => h.includes(k)),
  )
  let catIdx = headers.findIndex((h) => h.includes('category') && !h.includes('sub'))
  let subcatIdx = headers.findIndex((h) => ['subcategory', 'sub-category', 'subcat', 'sub_category'].some((k) => h.includes(k)))
  let noteIdx = headers.findIndex((h) =>
    ['note', 'merchant', 'description', 'detail', 'narration', 'payee', 'particulars', 'remarks', 'title', 'summary', 'name'].some(
      (k) => h.includes(k),
    ),
  )
  let debitIdx = headers.findIndex((h) => ['debit', 'withdrawal', 'outflow', 'spent', 'paid out'].some((k) => h.includes(k)))
  let creditIdx = headers.findIndex((h) => ['credit', 'deposit', 'inflow', 'received', 'paid in'].some((k) => h.includes(k)))
  let amtIdx = headers.findIndex((h) => ['inr', 'amount', 'amt', 'val', 'price', 'sum', 'total', 'cost'].some((k) => h.includes(k)))
  let dirIdx = headers.findIndex((h) => ['income/expense', 'direction', 'type', 'flow', 'd/c', 'dr/cr', 'cr/dr'].some((k) => h.includes(k)))

  if (dateIdx === -1) dateIdx = 0
  if (amtIdx === -1 && debitIdx === -1 && creditIdx === -1) amtIdx = Math.max(headers.length - 2, 0)
  if (dirIdx === -1) dirIdx = Math.max(headers.length - 1, 0)

  const knownAccountNames = accounts.map((a) => a.name)
  const unmappedSources = new Set<string>()
  const previewTxs: any[] = []

  for (let i = 1; i < lines.length; i++) {
    const row = parseCSVRow(lines[i])
    if (row.length === 0 || row.every((c) => c === '')) continue

    const rawDate = dateIdx >= 0 && dateIdx < row.length ? row[dateIdx] : ''
    const rawSrc =
      srcIdx >= 0 && srcIdx < row.length && row[srcIdx]
        ? row[srcIdx]
        : defaultAccountName || accounts[0]?.name || 'Cash Account'
    const rawCat = catIdx >= 0 && catIdx < row.length ? row[catIdx] : ''
    const rawSubcat = subcatIdx >= 0 && subcatIdx < row.length ? row[subcatIdx] : ''
    const rawNote = noteIdx >= 0 && noteIdx < row.length ? row[noteIdx] : ''

    const cleanNum = (val: string) => {
      if (!val) return 0
      let s = val.replace(/,/g, '').trim()
      if (s.startsWith('(') && s.endsWith(')')) s = `-${s.slice(1, -1)}`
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
      }
    } else if (amtIdx >= 0 && amtIdx < row.length) {
      const rawAmtStr = row[amtIdx]
      rawDir = dirIdx >= 0 && dirIdx < row.length ? row[dirIdx] : 'Exp.'
      const parsedAmt = cleanNum(rawAmtStr)
      cleanAmt = parsedAmt < 0 ? Math.abs(parsedAmt) : parsedAmt
      if (parsedAmt < 0) rawDir = 'Exp.'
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
      is_duplicate: false,
    })
  }

  const existingAccNames = new Set(accounts.map((a) => a.name.toLowerCase()))
  const unmappedList = Array.from(unmappedSources).filter((s) => !existingAccNames.has(s.toLowerCase()))

  return {
    total_records: previewTxs.length,
    unmapped_sources: unmappedList,
    duplicate_count: 0,
    existing_accounts: accounts,
    preview_transactions: previewTxs,
  }
}
