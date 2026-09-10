export type QuickAction =
  | 'add-transaction'
  | 'add-transfer'
  | 'import-csv'
  | 'parse-sms'
  | 'add-holding'
  | 'add-goal'

export const QUICK_ACTION_KEY = 'pocketfi_pending_quick_action'
export const QUICK_ACTION_EVENT = 'pocketfi-quick-action'

export function dispatchQuickAction(action: QuickAction): void {
  sessionStorage.setItem(QUICK_ACTION_KEY, action)
  window.dispatchEvent(new CustomEvent(QUICK_ACTION_EVENT, { detail: action }))
}

export function consumeQuickAction(): QuickAction | null {
  const value = sessionStorage.getItem(QUICK_ACTION_KEY)
  if (!value) return null
  sessionStorage.removeItem(QUICK_ACTION_KEY)
  return value as QuickAction
}
