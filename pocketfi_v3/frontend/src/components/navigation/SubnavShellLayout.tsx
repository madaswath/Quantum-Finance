import React from 'react'
import { ChevronRight, type LucideIcon } from 'lucide-react'
import { MobileChipBar } from '../mobile/mobileLayout'
import { cn } from '../../utils/cn'

export type SubnavTabItem = {
  id: string
  label: string
  mobileLabel?: string
  icon: LucideIcon
}

type SubnavShellLayoutProps = {
  tabs: SubnavTabItem[]
  activeTab: string
  onTabChange: (id: string) => void
  children: React.ReactNode
  className?: string
}

export const SubnavShellLayout: React.FC<SubnavShellLayoutProps> = ({
  tabs,
  activeTab,
  onTabChange,
  children,
  className,
}) => (
  <div className={cn('mobile-page pf-subnav-shell font-sans text-sm', className)}>
    <div className="lg:hidden pf-subnav-shell__chips">
      <MobileChipBar
        items={tabs.map(({ id, mobileLabel, label }) => ({
          id,
          label: mobileLabel ?? label,
          active: activeTab === id,
          onClick: () => onTabChange(id),
        }))}
      />
    </div>

    <aside className="pf-subnav-shell__nav hidden lg:block">
      <nav className="pf-subnav-shell__nav-list" aria-label="Section navigation">
        {tabs.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              className={cn('pf-subnav-shell__nav-btn', active && 'pf-nav-active')}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Icon className="w-4 h-4 flex-shrink-0" aria-hidden />
                <span className="truncate">{label}</span>
              </span>
              {active ? <ChevronRight className="w-4 h-4 flex-shrink-0 opacity-60" /> : null}
            </button>
          )
        })}
      </nav>
    </aside>

    <div className="pf-subnav-shell__content">{children}</div>
  </div>
)
