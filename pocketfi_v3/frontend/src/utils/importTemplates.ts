/** Common asset_class values for CSV import (freeform strings stored on each asset). */
export const ASSET_IMPORT_CLASS_OPTIONS = [
  'Stocks & Equity',
  'Equity Mutual Funds',
  'Index Funds & ETFs',
  'Gold & Silver',
  'Bank FD',
  'Bank / Post Office RD',
  'PPF',
  'EPF / VPF',
  'NPS (Tier I & II)',
  'Real Estate',
  'Cash & Savings',
  'Other',
]

export const ASSET_IMPORT_TEMPLATE_HEADERS = [
  'name',
  'asset_class',
  'quantity',
  'unit_price',
  'current_value',
  'invested_value',
  'notes',
]

export const LIABILITY_IMPORT_TEMPLATE_HEADERS = [
  'name',
  'liability_type',
  'outstanding_amount',
  'original_amount',
  'interest_rate',
  'emi_amount',
  'lender_bank',
  'notes',
]

export const TRANSACTION_IMPORT_TEMPLATE_HEADERS = [
  'date',
  'description',
  'amount',
  'currency',
  'type',
  'category',
  'from_account',
  'to_account',
  'notes',
]

function downloadCsv(filename: string, headers: string[], sampleRow?: string[]) {
  const lines = [headers.join(',')]
  if (sampleRow) lines.push(sampleRow.map((c) => `"${c.replace(/"/g, '""')}"`).join(','))
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function downloadAssetImportTemplate() {
  downloadCsv('pocketfi-assets-import.csv', ASSET_IMPORT_TEMPLATE_HEADERS, [
    'Reliance Industries',
    'Stocks & Equity',
    '10',
    '2450',
    '24500',
    '22000',
    'Demat holding',
  ])
}

export function downloadLiabilityImportTemplate() {
  downloadCsv('pocketfi-liabilities-import.csv', LIABILITY_IMPORT_TEMPLATE_HEADERS, [
    'Home Loan',
    'Home Loan',
    '2500000',
    '4000000',
    '8.5',
    '35000',
    'HDFC Bank',
    '',
  ])
}

export function downloadTransactionImportTemplate() {
  downloadCsv('pocketfi-transactions-import.csv', TRANSACTION_IMPORT_TEMPLATE_HEADERS, [
    '2026-02-15',
    'Salary credit',
    '85000',
    'INR',
    'IN',
    'Salary',
    'ICICI Bank Account',
    '',
    '',
  ])
}
