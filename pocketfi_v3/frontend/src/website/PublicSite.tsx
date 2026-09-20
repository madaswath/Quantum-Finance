import React, { useEffect } from 'react'
import { PUBLIC_PATHS } from '../routing/paths'
import type { NavigateFn } from '../routing/navigation'
import { PublicLayout } from './PublicLayout'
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
import { PUBLIC_TOOL_PATHS } from '../routing/paths'
import { ToolsHubPage } from './pages/tools/ToolsHubPage'
import { FireCalculatorPage } from './pages/tools/FireCalculatorPage'
import { SipCalculatorPage } from './pages/tools/SipCalculatorPage'
import { HealthCheckPage } from './pages/tools/HealthCheckPage'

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
      page = <FireCalculatorPage navigate={navigate} />
      break
    case PUBLIC_TOOL_PATHS.sip:
      page = <SipCalculatorPage />
      break
    case PUBLIC_TOOL_PATHS.health:
      page = <HealthCheckPage />
      break
    default:
      page = <NotFoundPage navigate={navigate} />
  }

  return <PublicLayout navigate={navigate}>{page}</PublicLayout>
}
