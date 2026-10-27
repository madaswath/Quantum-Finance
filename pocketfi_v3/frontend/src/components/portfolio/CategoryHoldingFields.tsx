import React from 'react'
import {
  assetFieldProfile,
  liabilityFieldProfile,
  type AssetExtraValues,
  type LiabilityExtraValues,
} from '../../utils/holdingProfile'

const inputClass = 'w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block pf-text-muted mb-1">{label}</label>
      {children}
    </div>
  )
}

export const AssetCategoryFields: React.FC<{
  category: string
  values: AssetExtraValues
  onChange: (next: AssetExtraValues) => void
}> = ({ category, values, onChange }) => {
  const profile = assetFieldProfile(category)
  const set = (key: keyof AssetExtraValues, value: string) => onChange({ ...values, [key]: value })
  const fields: React.ReactNode[] = []

  if (profile.showPayout) {
    fields.push(
      <Field key="payout" label="Interest payout">
        <select className={inputClass} value={values.payout_type} onChange={(e) => set('payout_type', e.target.value)}>
          <option value="">Select</option>
          <option value="cumulative">At maturity</option>
          <option value="monthly">Paid every month</option>
        </select>
      </Field>,
    )
  }
  if (profile.showMaturity) {
    fields.push(
      <Field key="maturity" label="Maturity date">
        <input type="date" className={inputClass} value={values.maturity_date} onChange={(e) => set('maturity_date', e.target.value)} />
      </Field>,
    )
  }
  if (profile.showTenure) {
    fields.push(
      <Field key="tenure" label="Tenure (months)">
        <input type="number" min={1} className={inputClass} value={values.tenure_months} onChange={(e) => set('tenure_months', e.target.value)} />
      </Field>,
    )
  }
  if (profile.showInstallment) {
    fields.push(
      <Field key="installment" label="Monthly installment (₹)">
        <input type="number" step="0.01" className={inputClass} value={values.installment_amount} onChange={(e) => set('installment_amount', e.target.value)} />
      </Field>,
    )
  }
  if (profile.showSip) {
    fields.push(
      <Field key="sip" label="SIP amount (₹)">
        <input type="number" step="0.01" className={inputClass} value={values.installment_amount} onChange={(e) => set('installment_amount', e.target.value)} />
      </Field>,
      <Field key="sipday" label="SIP day of month">
        <input type="number" min={1} max={31} className={inputClass} value={values.installment_day} onChange={(e) => set('installment_day', e.target.value)} />
      </Field>,
    )
  }
  if (profile.showFolio) {
    fields.push(
      <Field key="scheme" label="Scheme code">
        <input className={inputClass} value={values.scheme_code} onChange={(e) => set('scheme_code', e.target.value)} placeholder="AMFI code you entered" />
      </Field>,
      <Field key="folio" label="Folio">
        <input className={inputClass} value={values.folio} onChange={(e) => set('folio', e.target.value)} />
      </Field>,
    )
  }
  if (profile.showSymbol) {
    fields.push(
      <Field key="symbol" label="Symbol">
        <input className={inputClass} value={values.symbol} onChange={(e) => set('symbol', e.target.value)} />
      </Field>,
    )
  }
  if (profile.showUnits) {
    fields.push(
      <Field key="units" label="Units">
        <input type="number" step="0.0001" className={inputClass} value={values.units} onChange={(e) => set('units', e.target.value)} />
      </Field>,
    )
  }
  if (profile.showWeight) {
    fields.push(
      <Field key="grams" label="Weight (grams)">
        <input type="number" step="0.001" className={inputClass} value={values.weight_grams} onChange={(e) => set('weight_grams', e.target.value)} />
      </Field>,
    )
  }
  if (profile.showPurity) {
    fields.push(
      <Field key="purity" label="Purity">
        <input className={inputClass} value={values.purity} onChange={(e) => set('purity', e.target.value)} placeholder="24K, 22K, 999" />
      </Field>,
    )
  }
  if (profile.showTier) {
    fields.push(
      <Field key="tier" label="NPS tier">
        <select className={inputClass} value={values.tier} onChange={(e) => set('tier', e.target.value)}>
          <option value="">Select</option>
          <option value="Tier I">Tier I</option>
          <option value="Tier II">Tier II</option>
        </select>
      </Field>,
    )
  }
  if (profile.showAnnual) {
    fields.push(
      <Field key="annual" label="Contribution this year (₹)">
        <input type="number" step="0.01" className={inputClass} value={values.annual_contribution} onChange={(e) => set('annual_contribution', e.target.value)} />
      </Field>,
    )
  }
  if (profile.showMaturityYear) {
    fields.push(
      <Field key="year" label="Maturity year">
        <input type="number" min={2000} className={inputClass} value={values.maturity_year} onChange={(e) => set('maturity_year', e.target.value)} />
      </Field>,
    )
  }
  if (profile.showLockIn) {
    fields.push(
      <Field key="lock" label="Lock-in ends">
        <input type="date" className={inputClass} value={values.lock_in_end} onChange={(e) => set('lock_in_end', e.target.value)} />
      </Field>,
    )
  }
  if (profile.showCity) {
    fields.push(
      <Field key="city" label="City">
        <input className={inputClass} value={values.city} onChange={(e) => set('city', e.target.value)} />
      </Field>,
    )
  }
  if (profile.showCounterparty) {
    fields.push(
      <Field key="who" label="Held by / person">
        <input className={inputClass} value={values.counterparty} onChange={(e) => set('counterparty', e.target.value)} />
      </Field>,
    )
  }
  if (profile.showEpfSplit) {
    fields.push(
      <Field key="employee" label="Employee share (₹)">
        <input type="number" step="0.01" className={inputClass} value={values.employee_share} onChange={(e) => set('employee_share', e.target.value)} />
      </Field>,
      <Field key="employer" label="Employer share (₹)">
        <input type="number" step="0.01" className={inputClass} value={values.employer_share} onChange={(e) => set('employer_share', e.target.value)} />
      </Field>,
    )
  }

  if (fields.length === 0) return null
  return <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{fields}</div>
}

export const LiabilityCategoryFields: React.FC<{
  category: string
  values: LiabilityExtraValues
  onChange: (next: LiabilityExtraValues) => void
}> = ({ category, values, onChange }) => {
  const profile = liabilityFieldProfile(category)
  const set = (key: keyof LiabilityExtraValues, value: string) => onChange({ ...values, [key]: value })
  if (!profile.showLimit && !profile.showBilling && !profile.showStatement) return null
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {profile.showLimit && (
        <Field label="Credit limit (₹)">
          <input type="number" step="0.01" className={inputClass} value={values.credit_limit} onChange={(e) => set('credit_limit', e.target.value)} />
        </Field>
      )}
      {profile.showStatement && (
        <Field label="Latest statement (₹)">
          <input type="number" step="0.01" className={inputClass} value={values.statement_amount} onChange={(e) => set('statement_amount', e.target.value)} />
        </Field>
      )}
      {profile.showBilling && (
        <Field label="Billing day">
          <input type="number" min={1} max={31} className={inputClass} value={values.billing_day} onChange={(e) => set('billing_day', e.target.value)} placeholder="1–31" />
        </Field>
      )}
      {profile.showBilling && (
        <Field label="Payment due day">
          <input type="number" min={1} max={31} className={inputClass} value={values.payment_due_day} onChange={(e) => set('payment_due_day', e.target.value)} placeholder="1–31" />
        </Field>
      )}
    </div>
  )
}
