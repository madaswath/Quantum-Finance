import React from 'react'
import { Landmark, Plus } from 'lucide-react'
import { EmptyState } from '../ui/EmptyState'

interface DashboardOnboardingHeroProps {
  onConnectAccount?: () => void
  onAddManually?: () => void
  className?: string
}

export const DashboardOnboardingHero: React.FC<DashboardOnboardingHeroProps> = ({
  onConnectAccount,
  onAddManually,
  className = '',
}) => (
  <EmptyState
    className={className}
    icon={Landmark}
    title="Your wealth starts here"
    description="Connect your first account to see your complete financial picture — net worth, cash flow, and personalized insights."
    actionLabel="Connect account"
    onAction={onConnectAccount}
    secondaryActionLabel="Add manually"
    onSecondaryAction={onAddManually}
  />
)
