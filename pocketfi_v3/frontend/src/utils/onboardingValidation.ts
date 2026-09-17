const MAX_MONTHLY_TAKE_HOME = 100_000_000

export function parsePositiveMoney(raw: string): { ok: true; value: number } | { ok: false; message: string } {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { ok: false, message: 'Enter a valid number.' }
  }
  const value = Number(trimmed)
  if (!Number.isFinite(value)) {
    return { ok: false, message: 'Enter a valid number.' }
  }
  if (value <= 0) {
    return { ok: false, message: 'Amount must be greater than 0.' }
  }
  if (value > MAX_MONTHLY_TAKE_HOME) {
    return { ok: false, message: 'Monthly inflow exceeds the allowed maximum.' }
  }
  const decimals = trimmed.includes('.') ? trimmed.split('.')[1]?.length ?? 0 : 0
  if (decimals > 2) {
    return { ok: false, message: 'Use at most 2 decimal places.' }
  }
  return { ok: true, value: Math.round(value * 100) / 100 }
}

export function parseRetirementAge(raw: string): { ok: true; value: number } | { ok: false; message: string } {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { ok: false, message: 'Enter a valid retirement age.' }
  }
  const value = Number(trimmed)
  if (!Number.isFinite(value)) {
    return { ok: false, message: 'Enter a valid retirement age.' }
  }
  const age = Math.round(value)
  if (age < 35 || age > 75) {
    return { ok: false, message: 'Planned retirement age must be between 35 and 75.' }
  }
  return { ok: true, value: age }
}
