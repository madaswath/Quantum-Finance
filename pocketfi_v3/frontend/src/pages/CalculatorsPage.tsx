import React, { useEffect, useState } from 'react'
import { PUBLIC_TOOL_PATHS } from '../routing/paths'
import { GlassCard } from '../components/GlassCard'
import { fetchBudgets, fetchCurrentProfile } from '../services/api'
import {
  allocationFields,
  emergencyFields,
  emiFields,
  composeNetWorth,
  goalFields,
  netWorthFields,
  renderAllocation,
  renderEmergency,
  renderEmi,
  renderGoal,
  renderNetWorth,
  SimpleCalculatorPage,
} from '../website/pages/tools/SimpleCalculatorPage'
import { FireCalculatorPage } from '../website/pages/tools/FireCalculatorPage'
import { SipCalculatorPage } from '../website/pages/tools/SipCalculatorPage'
import { StepUpSipCalculatorPage } from '../website/pages/tools/StepUpSipCalculatorPage'
import { HealthCheckPage } from '../website/pages/tools/HealthCheckPage'
import type { NavigateFn } from '../routing/navigation'
import { PageIntro } from '../components/navigation/PageIntro'

const TOOL_LIST = [
  { id: 'fire', label: 'FIRE Calculator', blurb: 'Retirement corpus and timeline.' },
  { id: 'sip', label: 'SIP Calculator', blurb: 'Project wealth from monthly SIPs.' },
  { id: 'step-up-sip', label: 'Step-up SIP', blurb: 'Model annual SIP increases.' },
  { id: 'goal', label: 'Goal Calculator', blurb: 'Monthly SIP for inflation-adjusted goals.' },
  { id: 'emi', label: 'EMI Calculator', blurb: 'Loan EMI and total interest.' },
  { id: 'emergency', label: 'Emergency Fund', blurb: 'Target liquid safety net size.' },
  { id: 'net-worth', label: 'Net Worth', blurb: 'Assets minus liabilities.' },
  { id: 'allocation', label: 'Asset Allocation', blurb: 'Age and risk-based allocation guide.' },
  { id: 'health', label: 'Financial Health Check', blurb: 'Quick score on savings and debt.' },
] as const

type ToolId = (typeof TOOL_LIST)[number]['id']

/** In-app hub for the same calculators as the public website tools section. */
export const CalculatorsPage: React.FC<{ navigate?: NavigateFn }> = ({ navigate }) => {
  const [active, setActive] = useState<ToolId | null>(null)
  const [planSeed, setPlanSeed] = useState<{ income: number; living: number; age: number; retireAge: number }>({
    income: 0,
    living: 0,
    age: 0,
    retireAge: 0,
  })

  useEffect(() => {
    Promise.all([fetchCurrentProfile().catch(() => null), fetchBudgets().catch(() => [])]).then(([profile, budgets]) => {
      const rows = Array.isArray(budgets) ? budgets : []
      const living = rows
        .filter((row: { category?: string }) => row.category && !String(row.category).includes(' - '))
        .reduce((sum: number, row: { allocated_amount?: number; allocated?: number }) => sum + Number(row.allocated_amount || row.allocated || 0), 0)
      const dob = profile?.dob ? new Date(profile.dob) : null
      const age = dob && !Number.isNaN(dob.getTime()) ? new Date().getFullYear() - dob.getFullYear() : 0
      setPlanSeed({
        income: Number(profile?.monthly_take_home || 0),
        living,
        age,
        retireAge: Number(profile?.planned_retirement_age || 0),
      })
    })
  }, [])

  const sourceNote = planSeed.income > 0 || planSeed.living > 0
    ? `Filled from your saved plan${planSeed.income > 0 ? ` (take-home ₹${Math.round(planSeed.income).toLocaleString('en-IN')}` : ''}${planSeed.living > 0 ? `${planSeed.income > 0 ? ', ' : ' ('}budget caps ₹${Math.round(planSeed.living).toLocaleString('en-IN')}` : ''}${planSeed.income > 0 || planSeed.living > 0 ? ')' : ''}. Typing here does not change Budget.`
    : 'Typing here does not change Budget.'

  const noopNav: NavigateFn = (path) => {
    if (path.startsWith('http')) window.open(path, '_blank', 'noopener')
    else navigate?.(path)
  }

  return (
    <div className="mobile-page max-w-3xl mx-auto pb-10 space-y-4 font-sans">
      <PageIntro title="Calculators" />

      {!active ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {TOOL_LIST.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => setActive(tool.id)}
              className="text-left rounded-2xl border border-border-subtle bg-surface-muted p-4 hover:border-brand/40 transition-colors"
            >
              <p className="text-sm font-bold pf-text">{tool.label}</p>
              <p className="text-xs pf-text-muted mt-1">{tool.blurb}</p>
            </button>
          ))}
          <GlassCard elevated className="sm:col-span-2 text-xs pf-text-muted">
            Public tools hub:{' '}
            <a href={PUBLIC_TOOL_PATHS.hub} className="text-brand font-semibold hover:underline">
              {PUBLIC_TOOL_PATHS.hub}
            </a>
          </GlassCard>
        </div>
      ) : (
        <div className="space-y-3">
          <button type="button" onClick={() => setActive(null)} className="text-xs font-bold text-brand hover:underline">
            ← All calculators
          </button>
          <div className="rounded-2xl border border-border-subtle bg-surface overflow-hidden [&_h1]:text-xl [&_h1]:pf-text [&_input]:pf-field [&_button]:rounded-xl">
            {active === 'fire' && (
              <FireCalculatorPage
                navigate={noopNav}
                sourceNote={sourceNote}
                seed={{
                  current_age: planSeed.age || undefined,
                  target_retirement_age: planSeed.retireAge || undefined,
                  current_annual_expense: planSeed.living > 0 ? planSeed.living * 12 : undefined,
                }}
              />
            )}
            {active === 'sip' && <SipCalculatorPage />}
            {active === 'step-up-sip' && <StepUpSipCalculatorPage />}
            {active === 'health' && <HealthCheckPage />}
            {active === 'goal' && (
              <SimpleCalculatorPage
                title="Goal Calculator"
                intro="Find the monthly SIP that reaches a goal after inflation."
                slug="goal"
                fields={goalFields}
                renderResult={renderGoal}
              />
            )}
            {active === 'emi' && (
              <SimpleCalculatorPage
                title="EMI Calculator"
                intro="Monthly payment, total interest, and the balance left each year."
                slug="emi"
                fields={emiFields}
                renderResult={renderEmi}
              />
            )}
            {active === 'emergency' && (
              <SimpleCalculatorPage
                title="Emergency Fund"
                intro="Months of spending you can cover from cash you can use quickly."
                slug="emergency-fund"
                fields={emergencyFields}
                renderResult={renderEmergency}
                sourceNote={sourceNote}
                seed={planSeed.living > 0 ? { monthly_expenses: Math.round(planSeed.living) } : undefined}
              />
            )}
            {active === 'net-worth' && (
              <SimpleCalculatorPage
                title="Net Worth"
                intro="What you own, what you owe, and the gap between them."
                slug="net-worth"
                fields={netWorthFields}
                composePayload={composeNetWorth}
                renderResult={renderNetWorth}
              />
            )}
            {active === 'allocation' && (
              <SimpleCalculatorPage
                title="Asset Allocation"
                intro="A starting mix of equity, debt, and gold. This is a guide, not a product recommendation."
                slug="asset-allocation"
                fields={allocationFields}
                renderResult={renderAllocation}
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
