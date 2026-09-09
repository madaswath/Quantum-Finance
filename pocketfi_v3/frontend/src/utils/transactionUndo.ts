import { revertOperation } from '../services/api'

export type UndoToastHandlers = {
  showToast: (toast: {
    type: 'success' | 'pending' | 'error'
    title: string
    message?: string
    durationMs?: number
    action?: { label: string; onClick: () => void }
  }) => string
  dismissToast: (id: string) => void
  onReverted?: () => void
}

export const offerTransactionUndo = (
  operationId: string | undefined | null,
  handlers: UndoToastHandlers,
) => {
  if (!operationId) return

  const toastId = handlers.showToast({
    type: 'success',
    title: 'Transaction saved',
    message: 'You can undo this for the next few seconds.',
    durationMs: 15000,
    action: {
      label: 'Undo',
      onClick: async () => {
        handlers.dismissToast(toastId)
        const pendingId = handlers.showToast({
          type: 'pending',
          title: 'Reverting transaction…',
          durationMs: 30000,
        })
        try {
          await revertOperation(operationId)
          handlers.dismissToast(pendingId)
          handlers.showToast({
            type: 'success',
            title: 'Transaction reverted',
            message: 'Your ledger balance was restored.',
          })
          handlers.onReverted?.()
        } catch (err: any) {
          handlers.dismissToast(pendingId)
          handlers.showToast({
            type: 'error',
            title: 'Undo failed',
            message: err.response?.data?.detail || 'The undo window may have expired.',
            durationMs: 6000,
          })
        }
      },
    },
  })
}
