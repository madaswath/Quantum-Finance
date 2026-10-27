import React from 'react'
import { GroupedSelectOptions } from './TaxonomySelectOptions'
import {
  ALL_ASSET_CATEGORIES,
  ASSET_CATEGORIES,
  LIABILITY_TYPES,
  getAssetSubcategories,
  getAssetSubcategoryGroups,
} from '../utils/taxonomy'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AccountResolution {
  classification: 'asset' | 'liability'
  action: 'create' | 'map' | 'skip'
  new_name?: string
  main_category?: string
  subcategory?: string
  opening_balance?: number
  invested_value?: number
  interest_rate?: number
  original_amount?: number
  emi_amount?: number
  start_date?: string
  due_date?: string
  balance_as_of?: string
  lender_bank?: string
  loan_account_no?: string
  mapped_account_id?: string
  account_type?: string
}

export const buildDefaultAccountResolution = (src: string): AccountResolution => ({
  classification: 'asset',
  action: 'create',
  new_name: src,
  main_category: 'Debt',
  subcategory: getAssetSubcategories('Debt')[0] || ASSET_CATEGORIES[0],
  opening_balance: 0,
  invested_value: 0,
  interest_rate: 0,
  start_date: '',
  balance_as_of: new Date().toISOString().split('T')[0],
})

// ─── Component ────────────────────────────────────────────────────────────────

interface AccountResolutionFormProps {
  unmappedSrc: string
  resolution: AccountResolution
  existingAccounts: { id: string; name: string; type: string }[]
  onChange: (patch: Partial<AccountResolution>) => void
}

const F = 'w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-border-subtle pf-text font-mono text-xs'
const FL = 'w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-danger-border text-danger font-mono text-xs'
const LB = 'block pf-text-muted mb-1 font-mono text-[11px]'

export const AccountResolutionForm: React.FC<AccountResolutionFormProps> = ({
  unmappedSrc,
  resolution: res,
  existingAccounts,
  onChange,
}) => {
  const isAsset = res.classification === 'asset'
  const isCreate = res.action === 'create'
  const today = new Date().toISOString().split('T')[0]
  const set = (patch: Partial<AccountResolution>) => onChange(patch)

  return (
    <div className="p-4 rounded-2xl bg-surface-muted border border-border-subtle space-y-3 text-xs font-sans">

      {/* Header: source label + Asset / Liability toggle */}
      <div className="flex flex-wrap items-center justify-between border-b border-border-subtle pb-2 gap-2">
        <span className="font-bold pf-text font-mono text-sm">
          Unmapped: <span className="text-brand">"{unmappedSrc}"</span>
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => set({
              classification: 'asset',
              action: 'create',
              subcategory: getAssetSubcategories(res.main_category || 'Debt')[0] || ASSET_CATEGORIES[0],
            })}
            className={`px-3 py-1 rounded-lg font-bold text-xs transition-all ${isAsset ? 'bg-success-muted border border-success-border text-success shadow' : 'bg-control-bg pf-text-muted hover:pf-text'}`}
          >
            Asset
          </button>
          <button
            type="button"
            onClick={() => set({ classification: 'liability', action: 'create', subcategory: LIABILITY_TYPES[0] })}
            className={`px-3 py-1 rounded-lg font-bold text-xs transition-all ${!isAsset ? 'bg-danger-muted border border-danger-border text-danger shadow' : 'bg-control-bg pf-text-muted hover:pf-text'}`}
          >
            Liability
          </button>
        </div>
      </div>

      {/* Action selector */}
      <div className="flex items-center gap-2">
        <span className="pf-text-muted font-mono text-[11px]">Action:</span>
        <select
          value={res.action}
          onChange={(e) => set({ action: e.target.value as 'create' | 'map' })}
          className="p-1.5 rounded-lg bg-black/60 text-brand text-xs font-bold border border-border-subtle"
        >
          <option value="create">Create New {isAsset ? 'Asset' : 'Liability'} Account</option>
          <option value="map">Map to Existing Account</option>
        </select>
      </div>

      {/* Map to existing */}
      {!isCreate && (
        <div>
          <label className={LB}>Existing Account *</label>
          <select
            value={res.mapped_account_id || ''}
            onChange={(e) => set({ mapped_account_id: e.target.value })}
            className={F}
          >
            <option value="">— Select account —</option>
            {existingAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>{acc.name} ({acc.type})</option>
            ))}
          </select>
        </div>
      )}

      {/* Create form */}
      {isCreate && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

          {/* Name — full width */}
          <div className="sm:col-span-2">
            <label className={LB}>Account Name *</label>
            <input
              type="text"
              value={res.new_name ?? unmappedSrc}
              onChange={(e) => set({ new_name: e.target.value })}
              placeholder={unmappedSrc}
              className={F}
            />
          </div>

          {isAsset ? (
            <>
              <div>
                <label className={LB}>Asset Main Category</label>
                <select
                  value={res.main_category || 'Debt'}
                  onChange={(e) => {
                    const c = e.target.value
                    set({ main_category: c, subcategory: getAssetSubcategories(c)[0] || ASSET_CATEGORIES[0] })
                  }}
                  className={F}
                >
                  {Object.keys(ALL_ASSET_CATEGORIES).map((k) => (
                    <option key={k} value={k}>{ALL_ASSET_CATEGORIES[k].label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className={LB}>Asset Subcategory</label>
                <select
                  value={res.subcategory || ASSET_CATEGORIES[0]}
                  onChange={(e) => set({ subcategory: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-border-subtle text-brand font-mono font-bold text-xs"
                >
                  <GroupedSelectOptions groups={getAssetSubcategoryGroups(res.main_category || 'Debt')} />
                </select>
              </div>

              <div>
                <label className={LB}>Current Value / Balance (₹) *</label>
                <input type="number" step="0.01" value={res.opening_balance ?? ''} placeholder="0"
                  onChange={(e) => set({ opening_balance: parseFloat(e.target.value) || 0 })} className={F} />
              </div>

              <div>
                <label className={LB}>Invested / Deposited Amount (₹)</label>
                <input type="number" step="0.01" value={res.invested_value ?? ''} placeholder="0"
                  onChange={(e) => set({ invested_value: parseFloat(e.target.value) || 0 })} className={F} />
              </div>

              <div>
                <label className={LB}>Interest Rate (% p.a.)</label>
                <input type="number" step="0.1" value={res.interest_rate ?? ''} placeholder="e.g. 7.5"
                  onChange={(e) => set({ interest_rate: parseFloat(e.target.value) || 0 })} className={F} />
              </div>

              <div>
                <label className={LB}>Deposit / Start Date</label>
                <input type="date" value={res.start_date || today}
                  onChange={(e) => set({ start_date: e.target.value })} className={F} />
              </div>

              <div>
                <label className={LB}>Balance As Of Date</label>
                <input type="date" value={res.balance_as_of || today}
                  onChange={(e) => set({ balance_as_of: e.target.value })} className={F} />
              </div>
            </>
          ) : (
            <>
              <div className="sm:col-span-2">
                <label className={LB}>Loan / Debt Type</label>
                <select
                  value={res.subcategory || LIABILITY_TYPES[0]}
                  onChange={(e) => set({ subcategory: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-danger-border text-danger font-mono font-bold text-xs"
                >
                  {LIABILITY_TYPES.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-danger mb-1 font-mono text-[11px] font-bold">Outstanding Amount (₹) *</label>
                <input type="number" step="0.01" value={res.opening_balance ?? ''} placeholder="Current balance owed"
                  onChange={(e) => set({ opening_balance: parseFloat(e.target.value) || 0 })} className={FL} />
              </div>

              <div>
                <label className={LB}>Principal Amount (Original ₹)</label>
                <input type="number" step="0.01" value={res.original_amount ?? ''} placeholder="Original loan principal"
                  onChange={(e) => set({ original_amount: parseFloat(e.target.value) || 0 })} className={F} />
              </div>

              <div>
                <label className={LB}>Interest Rate (%)</label>
                <input type="number" step="0.01" value={res.interest_rate ?? ''} placeholder="e.g. 8.5"
                  onChange={(e) => set({ interest_rate: parseFloat(e.target.value) || 0 })} className={F} />
              </div>

              <div>
                <label className={LB}>Monthly EMI (₹)</label>
                <input type="number" step="0.01" value={res.emi_amount ?? ''} placeholder="Monthly instalment"
                  onChange={(e) => set({ emi_amount: parseFloat(e.target.value) || 0 })} className={F} />
              </div>

              <div>
                <label className={LB}>Loan Start Date</label>
                <input type="date" value={res.start_date || today}
                  onChange={(e) => set({ start_date: e.target.value })} className={F} />
              </div>

              <div>
                <label className={LB}>Loan Due / End Date</label>
                <input type="date" value={res.due_date || today}
                  onChange={(e) => set({ due_date: e.target.value })} className={F} />
              </div>

              <div>
                <label className={LB}>Lender / Bank</label>
                <input type="text" value={res.lender_bank || ''} placeholder="e.g. SBI, HDFC"
                  onChange={(e) => set({ lender_bank: e.target.value })} className={F} />
              </div>

              <div>
                <label className={LB}>Loan Account No.</label>
                <input type="text" value={res.loan_account_no || ''} placeholder="e.g. GL20250101"
                  onChange={(e) => set({ loan_account_no: e.target.value })} className={F} />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
