import React from 'react'
import type { LucideIcon } from 'lucide-react'

export const SettingsTabHeader: React.FC<{
  icon: LucideIcon
  title: string
  mobileTitle?: string
  subtitle?: string
  action?: React.ReactNode
  className?: string
}> = ({ icon: Icon, title, mobileTitle, subtitle, action, className = '' }) => (
  <div className={`border-b border-border-subtle pb-3 mb-3 lg:pb-4 lg:mb-5 ${className}`}>
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0 flex-1">
        <h3 className="text-sm lg:text-base font-bold pf-text flex items-center gap-2">
          <Icon className="w-4 h-4 lg:w-5 lg:h-5 text-primary flex-shrink-0" />
          <span className="truncate lg:hidden">{mobileTitle ?? title}</span>
          <span className="truncate hidden lg:inline">{title}</span>
        </h3>
        {subtitle && <p className="text-[11px] pf-text-muted mt-1 hidden lg:block">{subtitle}</p>}
      </div>
      {action}
    </div>
  </div>
)
