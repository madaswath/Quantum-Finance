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
    default:
      page = <NotFoundPage navigate={navigate} />
  }

  return <PublicLayout navigate={navigate}>{page}</PublicLayout>
}
