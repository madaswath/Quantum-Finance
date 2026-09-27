import React, { useState } from 'react'
import { Calculator } from 'lucide-react'
import { PUBLIC_TOOL_PATHS } from '../routing/paths'
import { GlassCard } from '../components/GlassCard'
import {
  allocationFields,
  emergencyFields,
  emiFields,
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

  const noopNav: NavigateFn = (path) => {
    if (path.startsWith('http')) window.open(path, '_blank', 'noopener')
    else navigate?.(path)
  }

  return (
    <div className="mobile-page max-w-3xl mx-auto pb-10 space-y-4 font-sans">
      <div>
        <h1 className="text-lg font-extrabold pf-text flex items-center gap-2">
          <Calculator className="w-5 h-5 text-brand" />
          Calculators
        </h1>
        <p className="text-xs pf-text-muted mt-0.5">Free planning tools — same engines as pocketfi.in/tools</p>
      </div>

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
            {active === 'fire' && <FireCalculatorPage navigate={noopNav} />}
            {active === 'sip' && <SipCalculatorPage />}
            {active === 'step-up-sip' && <StepUpSipCalculatorPage />}
            {active === 'health' && <HealthCheckPage />}
            {active === 'goal' && (
              <SimpleCalculatorPage title="Goal Calculator" slug="goal-calculator" fields={goalFields} renderResult={renderGoal} />
            )}
            {active === 'emi' && (
              <SimpleCalculatorPage title="EMI Calculator" slug="emi-calculator" fields={emiFields} renderResult={renderEmi} />
            )}
            {active === 'emergency' && (
              <SimpleCalculatorPage
                title="Emergency Fund"
                slug="emergency-fund-calculator"
                fields={emergencyFields}
                renderResult={renderEmergency}
              />
            )}
            {active === 'net-worth' && (
              <SimpleCalculatorPage
                title="Net Worth"
                slug="net-worth-calculator"
                fields={netWorthFields}
                renderResult={renderNetWorth}
              />
            )}
            {active === 'allocation' && (
              <SimpleCalculatorPage
                title="Asset Allocation"
                slug="asset-allocation-calculator"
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
