import React, { useEffect } from 'react'
import { PUBLIC_PATHS, PUBLIC_TOOL_PATHS } from '../routing/paths'
import type { NavigateFn } from '../routing/navigation'
import { PublicLayout } from './PublicLayout'
import { PublicNavigateContext } from './components/ToolBackLink'
import { applyPublicPageSeo } from './publicSeo'
import { HomePage } from './pages/HomePage'
import { FeaturesPage } from './pages/FeaturesPage'
import { PricingPage } from './pages/PricingPage'
import { SecurityPage } from './pages/SecurityPage'
import { AboutPage } from './pages/AboutPage'
import { ContactPage } from './pages/ContactPage'
import { FaqPage } from './pages/FaqPage'
import {
  CancellationPolicyPage,
  NotFoundPage,
  PrivacyPage,
  RefundPolicyPage,
  TermsPage,
} from './pages/LegalAndErrorPages'
import { ToolsHubPage } from './pages/tools/ToolsHubPage'
import { FireCalculatorPage } from './pages/tools/FireCalculatorPage'
import { SipCalculatorPage } from './pages/tools/SipCalculatorPage'
import { StepUpSipCalculatorPage } from './pages/tools/StepUpSipCalculatorPage'
import { HealthCheckPage } from './pages/tools/HealthCheckPage'
import { PublicLearnHubPage } from './pages/learn/PublicLearnHubPage'
import { PublicLearnArticlePage } from './pages/learn/PublicLearnArticlePage'
import {
  SimpleCalculatorPage,
  allocationFields,
  emergencyFields,
  emiFields,
  goalFields,
  composeNetWorth,
  netWorthFields,
  renderAllocation,
  renderEmergency,
  renderEmi,
  renderGoal,
  renderNetWorth,
} from './pages/tools/SimpleCalculatorPage'

interface PublicSiteProps {
  pathname: string
  navigate: NavigateFn
}

export const PublicSite: React.FC<PublicSiteProps> = ({ pathname, navigate }) => {
  useEffect(() => {
    applyPublicPageSeo(pathname)
  }, [pathname])

  let page: React.ReactNode

  switch (pathname) {
    case PUBLIC_PATHS.home:
      page = <HomePage navigate={navigate} />
      break
    case PUBLIC_PATHS.features:
      page = <FeaturesPage navigate={navigate} />
      break
    case PUBLIC_PATHS.pricing:
      page = <PricingPage navigate={navigate} />
      break
    case PUBLIC_PATHS.security:
      page = <SecurityPage navigate={navigate} />
      break
    case PUBLIC_PATHS.about:
      page = <AboutPage navigate={navigate} />
      break
    case PUBLIC_PATHS.contact:
      page = <ContactPage navigate={navigate} />
      break
    case PUBLIC_PATHS.faq:
      page = <FaqPage navigate={navigate} />
      break
    case PUBLIC_PATHS.terms:
      page = <TermsPage />
      break
    case PUBLIC_PATHS.privacy:
      page = <PrivacyPage />
      break
    case PUBLIC_PATHS.refundPolicy:
      page = <RefundPolicyPage />
      break
    case PUBLIC_PATHS.cancellationPolicy:
      page = <CancellationPolicyPage navigate={navigate} />
      break
    case PUBLIC_PATHS.tools:
    case PUBLIC_TOOL_PATHS.hub:
      page = <ToolsHubPage navigate={navigate} />
      break
    case PUBLIC_TOOL_PATHS.fire:
      page = <FireCalculatorPage navigate={navigate} variant="fire" />
      break
    case PUBLIC_TOOL_PATHS.sip:
      page = <SipCalculatorPage />
      break
    case PUBLIC_TOOL_PATHS.health:
      page = <HealthCheckPage />
      break
    case PUBLIC_TOOL_PATHS.goal:
      page = (
        <SimpleCalculatorPage
          title="Goal Calculator"
          intro="Find the monthly SIP that reaches a goal after inflation, starting from what you have already saved."
          slug="goal"
          fields={goalFields}
          renderResult={renderGoal}
        />
      )
      break
    case PUBLIC_TOOL_PATHS.emi:
      page = (
        <SimpleCalculatorPage
          title="EMI Calculator"
          intro="See the monthly payment, the interest you pay, and how the balance falls each year."
          slug="emi"
          fields={emiFields}
          renderResult={renderEmi}
        />
      )
      break
    case PUBLIC_TOOL_PATHS.netWorth:
      page = (
        <SimpleCalculatorPage
          title="Net Worth Calculator"
          intro="Add what you own and what you still owe. The result is the gap between the two."
          slug="net-worth"
          fields={netWorthFields}
          composePayload={composeNetWorth}
          renderResult={renderNetWorth}
        />
      )
      break
    case PUBLIC_TOOL_PATHS.emergencyFund:
      page = (
        <SimpleCalculatorPage
          title="Emergency Fund Calculator"
          intro="A cash buffer is a number of months of spending you can cover without selling investments."
          slug="emergency-fund"
          fields={emergencyFields}
          renderResult={renderEmergency}
        />
      )
      break
    case PUBLIC_TOOL_PATHS.assetAllocation:
      page = (
        <SimpleCalculatorPage
          title="Asset Allocation Calculator"
          intro="A starting mix of equity, debt, and gold from your age and how much swing you can accept. This is a guide, not a product recommendation."
          slug="asset-allocation"
          fields={allocationFields}
          renderResult={renderAllocation}
        />
      )
      break
    case PUBLIC_TOOL_PATHS.retirement:
      page = <FireCalculatorPage navigate={navigate} variant="retirement" />
      break
    case PUBLIC_TOOL_PATHS.stepUpSip:
      page = <StepUpSipCalculatorPage />
      break
    case PUBLIC_PATHS.learn:
      page = <PublicLearnHubPage navigate={navigate} />
      break
    default:
      if (pathname.startsWith('/learn/')) {
        page = <PublicLearnArticlePage slug={pathname.replace('/learn/', '')} navigate={navigate} />
      } else {
        page = <NotFoundPage navigate={navigate} />
      }
  }

  return (
    <PublicNavigateContext.Provider value={navigate}>
      <PublicLayout navigate={navigate} pathname={pathname}>{page}</PublicLayout>
    </PublicNavigateContext.Provider>
  )
}
