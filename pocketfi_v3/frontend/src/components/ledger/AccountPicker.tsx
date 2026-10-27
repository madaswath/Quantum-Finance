import React, { useMemo, useState } from 'react'
import { Pencil, X } from 'lucide-react'
import { goToAccounts } from './CategoryPicker'

type Account = { id: string; name: string; type?: string }

export function AccountPicker({
  label,
  value,
  accounts,
  onChange,
  excludeId,
  required,
}: {
  label: string
  value: string
  accounts: Account[]
  onChange: (id: string) => void
  excludeId?: string
  required?: boolean
}) {
  const [open, setOpen] = useState(false)
  const options = useMemo(
    () => accounts.filter((a) => a.id !== excludeId),
    [accounts, excludeId],
  )
  const selected = accounts.find((a) => a.id === value)

  const groups = useMemo(() => {
    const map = new Map<string, Account[]>()
    for (const acc of options) {
      const key = (acc.type || 'account').toLowerCase()
      const bucket = map.get(key) || []
      bucket.push(acc)
      map.set(key, bucket)
    }
    return Array.from(map.entries())
  }, [options])

  return (
    <div>
      <p className="pf-label mb-1">{label}{required ? ' *' : ''}</p>
      <button type="button" onClick={() => setOpen(true)} className="pf-field w-full text-left">
        {selected?.name || 'Select account'}
      </button>
      {open ? (
        <div className="fixed inset-0 z-[85] flex flex-col justify-end bg-black/50" onClick={() => setOpen(false)}>
          <div className="bg-surface rounded-t-2xl max-h-[75vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 bg-neutral-900 text-white rounded-t-2xl">
              <span className="font-bold text-sm">Account</span>
              <div className="flex items-center gap-3">
                <button type="button" onClick={goToAccounts} aria-label="Edit accounts">
                  <Pencil className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => setOpen(false)} aria-label="Close">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-3 overflow-y-auto space-y-3">
              {groups.map(([type, items]) => (
                <div key={type}>
                  <p className="text-[10px] uppercase pf-text-muted mb-1 px-1">{type}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {items.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => {
                          onChange(acc.id)
                          setOpen(false)
                        }}
                        className={`min-h-[48px] rounded-xl border px-3 py-2 text-sm font-semibold text-left ${
                          value === acc.id ? 'border-brand bg-brand/10 text-brand' : 'border-border-subtle'
                        }`}
                      >
                        {acc.name}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {options.length === 0 ? (
                <p className="text-sm pf-text-muted text-center py-4">No accounts yet.</p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
