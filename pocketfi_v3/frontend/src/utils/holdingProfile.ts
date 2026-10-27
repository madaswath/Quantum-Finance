import { scheduleKind } from './loanPayoff'

export type AssetFieldProfile = {
  showInvested: boolean
  showRate: boolean
  showStart: boolean
  showMaturity: boolean
  showTenure: boolean
  showInstallment: boolean
  showPayout: boolean
  showUnits: boolean
  showSymbol: boolean
  showFolio: boolean
  showSip: boolean
  showWeight: boolean
  showPurity: boolean
  showTier: boolean
  showAnnual: boolean
  showMaturityYear: boolean
  showLockIn: boolean
  showCity: boolean
  showCounterparty: boolean
  showEpfSplit: boolean
}

export type LiabilityFieldProfile = {
  showRate: boolean
  showEmi: boolean
  showTenure: boolean
  showStart: boolean
  showDue: boolean
  showPrincipal: boolean
  showLender: boolean
  showAccountNo: boolean
  showLimit: boolean
  showBilling: boolean
  showStatement: boolean
}

export function isMutualFundClass(assetClass: string): boolean {
  return /mutual fund|elss|index fund/i.test(assetClass || '')
}

export function savedValueLabel(assetClass: string): string {
  return isMutualFundClass(assetClass) ? 'Saved value' : 'Current value'
}

const has = (name: string, pattern: RegExp) => pattern.test(name)

export function assetFieldProfile(assetClass: string): AssetFieldProfile {
  const name = (assetClass || '').toLowerCase()
  const cash = has(name, /savings bank|current bank|digital wallet|cash in hand/)
  const fd = has(name, /bank fd/)
  const rd = has(name, /\brd\b/)
  const bond = has(name, /bond|ncd|government securit|sovereign gold|floating rate|p2p|invoice/)
  const fund = has(name, /mutual fund|elss|index fund/)
  const listed = has(name, /stock|shares|etf|reit/)
  const metal = has(name, /physical gold|physical silver/)
  const property = has(name, /property|land \/ plot/)
  const crypto = has(name, /crypto|bitcoin|altcoin|nft|staking/)

  return {
    showInvested: !cash,
    showRate: fd || rd || has(name, /scss|high-yield/) || bond,
    showStart: fd || rd || has(name, /scss|nsc|kvp/) || bond,
    showMaturity: fd || has(name, /nsc|kvp/) || bond,
    showTenure: rd || has(name, /scss/),
    showInstallment: rd,
    showPayout: fd,
    showUnits: listed || fund || crypto || has(name, /sovereign gold|esop/),
    showSymbol: listed || crypto,
    showFolio: fund,
    showSip: fund,
    showWeight: metal,
    showPurity: metal,
    showTier: has(name, /nps/),
    showAnnual: has(name, /(^| )ppf|ssy|nps/),
    showMaturityYear: has(name, /(^| )ppf|ssy/),
    showLockIn: has(name, /elss/),
    showCity: property,
    showCounterparty: property || has(name, /security deposit|money lent|fractional/),
    showEpfSplit: has(name, /epf|vpf/),
  }
}

export function liabilityFieldProfile(liabilityType: string): LiabilityFieldProfile {
  const name = (liabilityType || '').toLowerCase()
  const card = has(name, /credit card/)
  const informal = has(name, /friend|family|^other$/)
  const kind = scheduleKind(liabilityType)
  const term = kind === 'term'
  const interest = kind === 'interest'
  return {
    showRate: term || interest,
    showEmi: term,
    showTenure: term,
    showStart: term || interest,
    showDue: interest || informal,
    showPrincipal: term || interest,
    showLender: term || interest || card,
    showAccountNo: term || interest,
    showLimit: card,
    showBilling: card,
    showStatement: card,
  }
}

export type AssetExtraValues = {
  maturity_date: string
  tenure_months: string
  installment_amount: string
  installment_day: string
  payout_type: string
  folio: string
  scheme_code: string
  units: string
  symbol: string
  weight_grams: string
  purity: string
  tier: string
  annual_contribution: string
  maturity_year: string
  lock_in_end: string
  city: string
  counterparty: string
  employee_share: string
  employer_share: string
}

export const emptyAssetExtras = (): AssetExtraValues => ({
  maturity_date: '',
  tenure_months: '',
  installment_amount: '',
  installment_day: '',
  payout_type: '',
  folio: '',
  scheme_code: '',
  units: '',
  symbol: '',
  weight_grams: '',
  purity: '',
  tier: '',
  annual_contribution: '',
  maturity_year: '',
  lock_in_end: '',
  city: '',
  counterparty: '',
  employee_share: '',
  employer_share: '',
})

export type LiabilityExtraValues = {
  credit_limit: string
  billing_day: string
  payment_due_day: string
  statement_amount: string
}

export const emptyLiabilityExtras = (): LiabilityExtraValues => ({
  credit_limit: '',
  billing_day: '',
  payment_due_day: '',
  statement_amount: '',
})

export function assetExtrasFromRow(row: Record<string, unknown> | null | undefined): AssetExtraValues {
  const base = emptyAssetExtras()
  if (!row) return base
  for (const key of Object.keys(base) as (keyof AssetExtraValues)[]) {
    const value = row[key]
    if (value == null || value === '') {
      base[key] = ''
    } else if (key === 'maturity_date' || key === 'lock_in_end') {
      base[key] = String(value).slice(0, 10)
    } else {
      base[key] = String(value)
    }
  }
  return base
}

export function liabilityExtrasFromRow(row: Record<string, unknown> | null | undefined): LiabilityExtraValues {
  const base = emptyLiabilityExtras()
  if (!row) return base
  for (const key of Object.keys(base) as (keyof LiabilityExtraValues)[]) {
    const value = row[key]
    base[key] = value == null ? '' : String(value)
  }
  return base
}

export function assetExtrasPayload(values: AssetExtraValues): Record<string, string | number | null> {
  const num = (raw: string) => {
    const parsed = parseFloat(raw)
    return Number.isFinite(parsed) ? parsed : null
  }
  const int = (raw: string) => {
    const parsed = parseInt(raw, 10)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null
  }
  return {
    maturity_date: values.maturity_date || null,
    tenure_months: int(values.tenure_months),
    installment_amount: num(values.installment_amount),
    installment_day: int(values.installment_day),
    payout_type: values.payout_type || null,
    folio: values.folio || null,
    scheme_code: values.scheme_code || null,
    units: num(values.units),
    symbol: values.symbol || null,
    weight_grams: num(values.weight_grams),
    purity: values.purity || null,
    tier: values.tier || null,
    annual_contribution: num(values.annual_contribution),
    maturity_year: int(values.maturity_year),
    lock_in_end: values.lock_in_end || null,
    city: values.city || null,
    counterparty: values.counterparty || null,
    employee_share: num(values.employee_share),
    employer_share: num(values.employer_share),
  }
}

export function liabilityExtrasPayload(values: LiabilityExtraValues): Record<string, string | number | null> {
  const num = (raw: string) => {
    const parsed = parseFloat(raw)
    return Number.isFinite(parsed) ? parsed : null
  }
  const day = (raw: string) => {
    const parsed = parseInt(raw, 10)
    return Number.isFinite(parsed) && parsed >= 1 && parsed <= 31 ? parsed : null
  }
  return {
    credit_limit: num(values.credit_limit),
    billing_day: day(values.billing_day),
    payment_due_day: day(values.payment_due_day),
    statement_amount: num(values.statement_amount),
  }
}
