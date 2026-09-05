import React from 'react'
import { LayoutDashboard, ArrowUpDown, Wallet, Target, ShieldCheck } from 'lucide-react'
import { cn } from '../utils/cn'

interface MobileNavProps {
  activeTab: string
  setActiveTab: (tab: string) => void
}

export const MobileNav: React.FC<MobileNavProps> = ({ activeTab, setActiveTab }) => {
  const items = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'ledger', label: 'Ledger', icon: ArrowUpDown },
    { id: 'accounts', label: 'Accounts', icon: Wallet },
    { id: 'goals', label: 'Goals', icon: Target },
    { id: 'admin', label: 'Admin', icon: ShieldCheck },
  ]

  return (
    <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#121215]/95 backdrop-blur-2xl border-t border-white/[0.08] px-2 py-2 flex items-center justify-around">
      {items.map((item) => {
        const Icon = item.icon
        const isActive = activeTab === item.id

        return (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={cn(
              'flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-all',
              isActive ? 'text-cyanAccent' : 'text-[#86868b]'
            )}
          >
            <Icon className="w-5 h-5" />
            <span className="text-[10px] font-medium">{item.label}</span>
          </button>
        )
      })}
    </div>
  )
}
