export const CASH_ACCOUNT_TYPES = new Set(['bank', 'cash', 'wallet'])

export type AccountHoldingType = 'asset' | 'liability'

export const getAccountHoldingType = (
  acc: { id: string; name: string; type: string },
  liabilities: any[],
): AccountHoldingType => {
  if (acc.type === 'credit_card') return 'liability'
  const nameLower = (acc.name || '').toLowerCase()
  if (liabilities.some((l) => (l.name || '').toLowerCase() === nameLower)) return 'liability'
  return 'asset'
}

export const findLinkedAsset = (acc: { id: string; name: string }, assets: any[]) =>
  assets.find(
    (asset) =>
      normalizeId(asset.held_in_account_id) === normalizeId(acc.id) ||
      (asset.name || '').toLowerCase() === (acc.name || '').toLowerCase(),
  )

export const findLinkedLiability = (acc: { id: string; name: string }, liabilities: any[]) =>
  liabilities.find((l) => (l.name || '').toLowerCase() === (acc.name || '').toLowerCase())

const cashAssetClassForAccount = (accType: string) => {
  if (accType === 'wallet') return 'Digital Wallet'
  if (accType === 'cash') return 'Cash Balance'
  if (accType === 'broker') return 'Brokerage / Demat'
  return 'Savings Bank Account'
}

export const inferAssetClassFromAccount = (acc: { name?: string; type?: string }) => {
  const name = (acc.name || '').toLowerCase()
  if (name.includes('fd') || name.includes('fixed deposit')) return 'Fixed Deposit (FD)'
  if (name.includes('rd') || name.includes('recurring deposit')) return 'Recurring Deposit (RD)'
  if (name.includes('chit')) return 'Chit Fund'
  if (name.includes('ppf') || name.includes('nps') || name.includes('epf')) return 'PPF / NPS / EPF'
  if (name.includes('demat') || name.includes('broker')) return 'Brokerage / Demat'
  return cashAssetClassForAccount(acc.type || 'bank')
}

/** One holdings row per asset-classified account, plus assets not tied to any account. */
export const buildAssetTabRows = (accounts: any[], assets: any[], liabilities: any[]) => {
  const assetAccounts = accounts.filter((acc) => getAccountHoldingType(acc, liabilities) === 'asset')
  const liabilityAccounts = accounts.filter((acc) => getAccountHoldingType(acc, liabilities) === 'liability')
  const assetAccountIds = new Set(assetAccounts.map((acc) => normalizeId(acc.id)).filter(Boolean) as string[])
  const assetAccountNames = new Set(assetAccounts.map((acc) => (acc.name || '').toLowerCase()))
  const liabilityAccountNames = new Set(liabilityAccounts.map((acc) => (acc.name || '').toLowerCase()))

  const accountBackedRows = assetAccounts.map((acc) => {
    const linked = findLinkedAsset(acc, assets)
    if (linked) return { ...linked, account_id: acc.id, source: 'account' as const }
    return {
      id: `account-${acc.id}`,
      account_id: acc.id,
      name: acc.name,
      asset_class: linked?.asset_class || inferAssetClassFromAccount(acc),
      current_value: acc.balance,
      invested_value: acc.opening_balance ?? acc.balance,
      interest_rate: 0,
      accrued_interest: 0,
      held_in_account_id: acc.id,
      source: 'account' as const,
    }
  })

  const orphanAssets = assets.filter((asset) => {
    const heldId = normalizeId(asset.held_in_account_id)
    if (heldId && assetAccountIds.has(heldId)) return false
    const assetNameLower = (asset.name || '').toLowerCase()
    if (assetAccountNames.has(assetNameLower)) return false
    if (liabilityAccountNames.has(assetNameLower)) return false
    return true
  })

  return {
    accountBackedRows,
    orphanAssets,
    allRows: [...accountBackedRows, ...orphanAssets.map((asset) => ({ ...asset, source: 'holding' as const }))],
    assetAccountCount: assetAccounts.length,
  }
}

/** One holdings row per liability-classified account, plus liabilities not tied to any account. */
export const buildLiabilityTabRows = (accounts: any[], assets: any[], liabilities: any[]) => {
  const liabilityAccounts = accounts.filter((acc) => getAccountHoldingType(acc, liabilities) === 'liability')
  const liabilityAccountNames = new Set(liabilityAccounts.map((acc) => (acc.name || '').toLowerCase()))

  const accountBackedRows = liabilityAccounts.map((acc) => {
    const linked = findLinkedLiability(acc, liabilities)
    if (linked) return { ...linked, account_id: acc.id, source: 'account' as const }
    return {
      id: `account-${acc.id}`,
      account_id: acc.id,
      name: acc.name,
      liability_type: acc.type === 'credit_card' ? 'Credit Card' : 'Personal Loan',
      outstanding_amount: acc.balance,
      original_amount: acc.opening_balance ?? acc.balance,
      interest_rate: 0,
      emi_amount: 0,
      source: 'account' as const,
    }
  })

  const orphanLiabilities = liabilities.filter(
    (liability) => !liabilityAccountNames.has((liability.name || '').toLowerCase()),
  )

  return {
    accountBackedRows,
    orphanLiabilities,
    allRows: [
      ...accountBackedRows,
      ...orphanLiabilities.map((liability) => ({ ...liability, source: 'holding' as const })),
    ],
    liabilityAccountCount: liabilityAccounts.length,
  }
}

export const normalizeId = (value: unknown): string | null => {
  if (value === null || value === undefined || value === '') return null
  return String(value)
}

export const normalizePortfolioName = (value: string): string =>
  (value || '').trim().toLowerCase()

export const hasPortfolioNameConflict = (
  name: string,
  accounts: Array<{ id?: string; name?: string }>,
  assets: Array<{ id?: string; name?: string }>,
  liabilities: Array<{ id?: string; name?: string }> = [],
  exclude?: { accountId?: string; assetId?: string; liabilityId?: string },
): boolean => {
  const key = normalizePortfolioName(name)
  if (!key) return false

  const sameExcludedId = (rowId: unknown, excludeId?: string) =>
    Boolean(excludeId) && normalizeId(rowId) === normalizeId(excludeId)

  if (
    accounts.some(
      (row) =>
        normalizePortfolioName(row.name || '') === key &&
        !sameExcludedId(row.id, exclude?.accountId),
    )
  ) {
    return true
  }

  if (
    assets.some(
      (row) =>
        normalizePortfolioName(row.name || '') === key &&
        !sameExcludedId(row.id, exclude?.assetId),
    )
  ) {
    return true
  }

  return liabilities.some(
    (row) =>
      normalizePortfolioName(row.name || '') === key &&
      !sameExcludedId(row.id, exclude?.liabilityId),
  )
}

export const isAccountRepresented = (
  acc: { id: string; name: string },
  linkedAccountIds: Set<string>,
  assetNames: Set<string>,
  liabilityNames: Set<string>,
): boolean => {
  const accId = normalizeId(acc.id)
  const nameLower = (acc.name || '').toLowerCase()
  return (
    (accId !== null && linkedAccountIds.has(accId)) ||
    assetNames.has(nameLower) ||
    liabilityNames.has(nameLower)
  )
}

export const isCashMirrorAsset = (
  asset: { held_in_account_id?: string | null },
  accountsById: Map<string, { type: string }>,
): boolean => {
  const accountId = normalizeId(asset.held_in_account_id)
  if (!accountId) return false
  const acc = accountsById.get(accountId)
  return Boolean(acc && CASH_ACCOUNT_TYPES.has(acc.type))
}

export const computePortfolioTotals = (
  accounts: any[],
  assets: any[],
  liabilities: any[],
) => {
  const linkedAccountIds = new Set(
    assets.map((a) => normalizeId(a.held_in_account_id)).filter(Boolean) as string[],
  )
  const assetNames = new Set(assets.map((a) => (a.name || '').toLowerCase()))
  const liabilityNames = new Set(liabilities.map((l) => (l.name || '').toLowerCase()))

  const recordedAssetHoldings = assets.reduce(
    (sum, a) => sum + (parseFloat(a.current_value) || 0),
    0,
  )

  let standaloneAccountBalances = 0
  let totalPositiveAccountBalances = 0
  let totalCreditCardDebt = 0

  accounts.forEach((acc) => {
    const bal = parseFloat(acc.balance) || 0
    if (acc.type === 'credit_card') {
      if (bal !== 0) totalCreditCardDebt += Math.abs(bal)
      return
    }
    if (acc.type !== 'credit_card' && bal > 0) {
      totalPositiveAccountBalances += bal
    }

    if (getAccountHoldingType(acc, liabilities) === 'liability') {
      return
    }

    if (isAccountRepresented(acc, linkedAccountIds, assetNames, liabilityNames)) {
      return
    }

    if (acc.type === 'credit_card') {
      return
    }

    if (bal > 0) standaloneAccountBalances += bal
  })

  const totalAssets = recordedAssetHoldings + standaloneAccountBalances

  let totalLiabilities = liabilities.reduce((sum, l) => {
    const val = parseFloat(l.outstanding_amount) || 0
    const isCard = String(l.liability_type || '').toLowerCase().includes('card')
    if (isCard) return sum + Math.abs(val)
    return sum + (val > 0 ? val : 0)
  }, 0)

  accounts.forEach((acc) => {
    const bal = parseFloat(acc.balance) || 0
    const nameLower = (acc.name || '').toLowerCase()
    if (acc.type === 'credit_card' && !liabilityNames.has(nameLower) && bal < 0) {
      totalLiabilities += Math.abs(bal)
    }
  })

  return {
    totalAssets,
    totalLiabilities,
    netWorth: totalAssets - totalLiabilities,
    recordedAssetHoldings,
    standaloneAccountBalances,
    totalAccountBalances: totalPositiveAccountBalances,
    totalAccountDebt: totalCreditCardDebt,
    linkedAccountIds,
    assetNames,
    liabilityNames,
  }
}
