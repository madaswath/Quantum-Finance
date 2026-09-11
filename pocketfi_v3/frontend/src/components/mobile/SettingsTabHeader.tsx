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
  <div className={`pf-subnav-section-header border-b border-border-subtle ${className}`}>
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0 flex-1">
        <h3 className="text-xs lg:text-sm font-bold pf-text flex items-center gap-1.5">
          <Icon className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-primary flex-shrink-0" />
          <span className="truncate lg:hidden">{mobileTitle ?? title}</span>
          <span className="truncate hidden lg:inline">{title}</span>
        </h3>
        {subtitle && <p className="text-[11px] pf-text-muted mt-1 hidden lg:block">{subtitle}</p>}
      </div>
      {action}
    </div>
  </div>
)
