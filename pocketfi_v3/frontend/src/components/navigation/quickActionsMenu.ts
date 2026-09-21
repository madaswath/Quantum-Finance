import { Plus, Sparkles, Target, Upload } from 'lucide-react'
import { APP_PATHS } from '../../routing/paths'
import type { QuickAction } from '../../utils/quickActions'

export type QuickActionMenuItem = {
  id: QuickAction
  label: string
  icon: typeof Plus
  path: string
}

export const QUICK_ACTION_MENU: QuickActionMenuItem[] = [
  { id: 'add-transaction', label: 'Add Transaction', icon: Plus, path: APP_PATHS.ledger },
  { id: 'import-csv', label: 'Import CSV', icon: Upload, path: APP_PATHS.ledger },
  { id: 'parse-sms', label: 'Parse SMS', icon: Sparkles, path: APP_PATHS.ledger },
  { id: 'add-holding', label: 'Add Account', icon: Plus, path: APP_PATHS.assets },
  { id: 'add-goal', label: 'Quick Goal', icon: Target, path: APP_PATHS.goals },
]
