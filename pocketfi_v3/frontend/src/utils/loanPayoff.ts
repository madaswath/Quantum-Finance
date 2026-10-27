export const INCOME_HIKE_RATE = 8

export type LoanRow = {
  name?: string
  liability_type?: string
  outstanding_amount?: number | string
  interest_rate?: number | string
  emi_amount?: number | string
  due_date?: string | null
  start_date?: string | null
  tenure_months?: number | string | null
}

export type ReadyLoan = {
  name: string
  kind: 'term' | 'interest'
  outstanding: number
  annual_interest_rate: number
  monthly_emi: number
  months_to_close: number
  months_remaining: number
}

export type LoanGap = {
  name: string
  reason: string
}

function num(value: number | string | undefined): number {
  const parsed = parseFloat(String(value ?? 0))
  return Number.isFinite(parsed) ? parsed : 0
}

type ScheduleKind = 'skip' | 'term' | 'interest'

export function scheduleKind(liabilityType: string | undefined): ScheduleKind {
  const label = String(liabilityType || '').toLowerCase()
  if (label.includes('credit') || label.includes('card')) return 'skip'
  if (label.includes('gold') || label.includes('jewel')) return 'interest'
  if (
    label.includes('home')
    || label.includes('vehicle')
    || label.includes('car')
    || label.includes('personal')
    || label.includes('education')
    || label.includes('business')
  ) {
    return 'term'
  }
  return 'skip'
}

export function monthsUntilDate(dueDate: string | null | undefined): number | null {
  if (!dueDate) return null
  const end = new Date(dueDate)
  if (Number.isNaN(end.getTime())) return null
  const now = new Date()
  const months = (end.getFullYear() - now.getFullYear()) * 12 + (end.getMonth() - now.getMonth())
  if (months < 0) return 0
  return Math.max(1, months)
}

export function remainingTermMonths(startDate: string | null | undefined, tenureMonths: number): number | null {
  if (!startDate || tenureMonths <= 0) return null
  const start = new Date(startDate)
  if (Number.isNaN(start.getTime())) return null
  const now = new Date()
  const elapsed = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth())
  return Math.max(0, tenureMonths - Math.max(0, elapsed))
}

export function monthsToClose(outstanding: number, annualRate: number, monthlyEmi: number): number | null {
  let balance = outstanding
  if (balance <= 1) return 0
  if (monthlyEmi <= 0) return null
  const monthlyRate = annualRate / 100 / 12
  if (monthlyEmi <= balance * monthlyRate + 0.5) return null
  let months = 0
  while (balance > 1 && months < 1200) {
    const interest = balance * monthlyRate
    const pay = Math.min(monthlyEmi, balance + interest)
    balance = Math.max(0, balance - (pay - interest))
    months += 1
  }
  return balance <= 1 ? months : null
}

export function assessLoans(rows: LoanRow[]): { ready: ReadyLoan[]; gaps: LoanGap[] } {
  const ready: ReadyLoan[] = []
  const gaps: LoanGap[] = []
  rows.forEach((row) => {
    const outstanding = num(row.outstanding_amount)
    if (outstanding <= 1) return
    const kind = scheduleKind(row.liability_type)
    if (kind === 'skip') return
    const name = row.name || (kind === 'interest' ? 'Jewel loan' : 'Loan')
    const rate = num(row.interest_rate)
    if (kind === 'interest') {
      if (rate <= 0) {
        gaps.push({ name, reason: 'interest rate is missing' })
        return
      }
      const months = monthsUntilDate(row.due_date)
      if (months == null) {
        gaps.push({ name, reason: 'the end date is missing' })
        return
      }
      if (months === 0) return
      ready.push({
        name,
        kind: 'interest',
        outstanding,
        annual_interest_rate: rate,
        monthly_emi: 0,
        months_to_close: months,
        months_remaining: months,
      })
      return
    }
    const emi = num(row.emi_amount)
    const tenure = num(row.tenure_months)
    const remaining = remainingTermMonths(row.start_date, tenure)
    if (emi <= 0) {
      gaps.push({ name, reason: 'EMI is missing' })
      return
    }
    if (remaining == null) {
      gaps.push({ name, reason: 'tenure in months and the start date are missing' })
      return
    }
    if (remaining === 0) return
    const affordable = monthsToClose(outstanding, rate, emi)
    if (affordable == null) {
      gaps.push({ name, reason: 'EMI does not cover the interest, so this term loan never closes' })
      return
    }
    ready.push({
      name,
      kind: 'term',
      outstanding,
      annual_interest_rate: rate,
      monthly_emi: emi,
      months_to_close: remaining,
      months_remaining: remaining,
    })
  })
  return { ready, gaps }
}

export function emiStillDueAfterMonths(loans: ReadyLoan[], monthsElapsed: number): number {
  return loans.reduce((sum, loan) => {
    if (loan.kind !== 'term') return sum
    return sum + (loan.months_to_close > monthsElapsed ? loan.monthly_emi : 0)
  }, 0)
}
