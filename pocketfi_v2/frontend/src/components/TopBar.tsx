import React, { useState, useEffect } from 'react'
import { Bell, ChevronDown, UserCheck, Sun, Moon, Check, Trash2, AlertTriangle, LogOut, ArrowRight, PanelLeftClose, PanelLeftOpen, CalendarClock, Settings } from 'lucide-react'
import { UserProfile, ThemePreset } from '../types'
import { fetchNotifications, resolveNotification } from '../services/api'
import { PocketFiLogoMark } from './PocketFiLogo'

interface TopBarProps {
  profile: UserProfile | null
  theme: ThemePreset
  setTheme: (theme: ThemePreset) => void
  onSignOut?: () => void
  sidebarCollapsed?: boolean
  onSidebarToggle?: () => void
  currentPath?: string
  onNavigate?: (path: string) => void
}

const PAGE_TITLES: Record<string, string> = {
  '/overview': 'Home',
  '/assets': 'Portfolio',
  '/ledger': 'Ledger',
  '/budget': 'Budget',
  '/goals': 'Goals',
  '/settings': 'Settings',
  '/admin': 'Admin',
}

export const TopBar: React.FC<TopBarProps> = ({
  profile,
  theme,
  setTheme,
  onSignOut,
  sidebarCollapsed = false,
  onSidebarToggle,
  currentPath = '/overview',
  onNavigate,
}) => {
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false)
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false)
  const [notifications, setNotifications] = useState<any[]>([])

  const loadNotifications = async () => {
    try {
      const data = await fetchNotifications()
      setNotifications(data)
    } catch (e) {
      console.error(e)
      setNotifications([])
    }
  }

  useEffect(() => {
    if (!profile?.user_id) {
      setNotifications([])
      return
    }
    loadNotifications()
    const interval = setInterval(loadNotifications, 15000)
    return () => clearInterval(interval)
  }, [profile?.user_id])

  const handleResolveNotif = async (id: string, action: 'keep' | 'delete') => {
    try {
      await resolveNotification(id, action)
      setNotifications(prev => prev.filter(n => n.id !== id))
    } catch (err) {
      console.error(err)
    }
  }

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark')
  }

  const handleLogoutAction = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setProfileDropdownOpen(false)
    if (onSignOut) {
      onSignOut()
    }
  }

  return (
    <header className="sticky top-0 z-40 flex items-center gap-2 h-12 lg:h-14 px-2 sm:px-4 lg:px-8 bg-[#18181c]/80 backdrop-blur-xl border-b border-white/[0.06] app-topbar safe-top min-h-[3rem] lg:min-h-[3.5rem]">
      <div className="flex flex-1 items-center gap-1.5 sm:gap-3 font-sans min-w-0 overflow-hidden">
        {onSidebarToggle && (
          <button
            type="button"
            onClick={onSidebarToggle}
            className="hidden lg:flex p-2 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 transition-all text-cyan-300 hover:text-white flex-shrink-0"
            title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        )}
        <div className="flex lg:hidden items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
          <PocketFiLogoMark size="sm" />
          <span className="truncate text-sm font-bold pf-text lg:text-white min-w-0">
            {PAGE_TITLES[currentPath] || 'PocketFi'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-0.5 sm:gap-1.5 lg:gap-3 font-sans flex-shrink-0">
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('/settings')}
            title="Settings"
            aria-label="Settings"
            className={`lg:hidden flex h-9 w-9 items-center justify-center rounded-lg border transition-all touch-manipulation ${
              currentPath === '/settings'
                ? 'bg-primary/20 border-primary/40 text-primary'
                : 'bg-white/[0.06] hover:bg-white/10 border-white/10 text-[#86868b] hover:text-white'
            }`}
          >
            <Settings className="w-4 h-4" />
          </button>
        )}

        {/* Quick Dark Mode / Light Mode Switcher Icon */}
        <button
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="flex h-9 w-9 lg:h-auto lg:w-auto items-center justify-center rounded-lg lg:rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-amber-300 hover:text-white transition-all lg:p-2 lg:gap-1.5 text-xs font-mono touch-manipulation"
        >
          {theme === 'dark' ? (
            <>
              <Moon className="w-4 h-4 text-purple-400" />
              <span className="hidden lg:inline text-[11px] text-slate-300 font-bold">Dark</span>
            </>
          ) : (
            <>
              <Sun className="w-4 h-4 text-amber-400" />
              <span className="hidden lg:inline text-[11px] text-slate-900 font-bold">Light</span>
            </>
          )}
        </button>

        {/* Notifications Bell Dropdown */}
        <div className="relative">
          <button
            onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
            className="flex h-9 w-9 lg:h-auto lg:w-auto items-center justify-center rounded-lg lg:rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition-all text-[#86868b] hover:text-white relative touch-manipulation lg:p-2"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {notifications.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white font-mono text-[9px] font-bold flex items-center justify-center animate-pulse">
                {notifications.length}
              </span>
            )}
          </button>

          {notifDropdownOpen && (
            <div className="absolute right-0 top-10 z-50 w-80 p-3 rounded-2xl bg-[#1c1c1e] border border-white/20 shadow-2xl space-y-3 text-xs font-sans">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="font-bold text-white flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  Notifications ({notifications.length})
                </span>
                <button onClick={() => setNotifDropdownOpen(false)} className="text-[#86868b] hover:text-white text-xs">✕</button>
              </div>

              {notifications.length === 0 ? (
                <p className="text-[#86868b] text-center py-4 font-mono text-xs">No pending notifications</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {notifications.map((n) => {
                    const displayMessage = n.type === 'recurring_due' && n.message?.includes('|')
                      ? n.message.split('|').slice(1).join('|')
                      : n.message

                    return (
                    <div key={n.id} className="p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-2">
                      <div>
                        <p className={`font-bold flex items-center gap-1.5 ${n.type === 'recurring_due' ? 'text-cyan-300' : 'text-amber-300'}`}>
                          {n.type === 'recurring_due' && <CalendarClock className="w-3.5 h-3.5" />}
                          {n.title}
                        </p>
                        <p className="text-[11px] text-slate-300 mt-0.5">{displayMessage}</p>
                      </div>

                      {n.type === 'recurring_due' ? (
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            onClick={() => handleResolveNotif(n.id, 'keep')}
                            className="px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500 hover:text-white font-mono text-[10px] font-bold flex items-center gap-1 transition-all"
                          >
                            <Check className="w-3 h-3" />
                            <span>Dismiss</span>
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            onClick={() => handleResolveNotif(n.id, 'keep')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500 hover:text-white font-mono text-[10px] font-bold flex items-center gap-1 transition-all"
                          >
                            <Check className="w-3 h-3" />
                            <span>Confirm & Keep</span>
                          </button>
                          <button
                            onClick={() => handleResolveNotif(n.id, 'delete')}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500 hover:text-white font-mono text-[10px] font-bold flex items-center gap-1 transition-all"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete Duplicate</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )})}
                </div>
              )}
            </div>
          )}
        </div>

        {/* User Profile & Sign Out Dropdown */}
        <div className="relative">
          <button
            onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
            className="flex h-9 w-9 lg:h-auto items-center justify-center gap-1.5 rounded-lg lg:rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition-all text-xs font-medium text-white lg:px-3 lg:py-1.5 lg:max-w-none touch-manipulation"
            aria-label="Account menu"
          >
            <div className="w-6 h-6 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center font-bold text-[10px] flex-shrink-0">
              {profile?.name?.charAt(0) || 'U'}
            </div>
            <span className="truncate max-w-[72px] sm:max-w-[120px] font-bold text-slate-200 hidden sm:inline">{profile?.name || 'User'}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#86868b] hidden sm:block" />
          </button>

          {profileDropdownOpen && (
            <div className="absolute right-0 top-10 z-50 w-60 p-3 rounded-2xl bg-[#1c1c1e] border border-white/20 shadow-2xl space-y-3 text-xs">
              <div className="border-b border-white/10 pb-2">
                <p className="font-bold text-white">{profile?.name || 'User'}</p>
                <p className="text-[10px] text-[#86868b] font-mono">{profile?.email || 'user@pocketfi.local'}</p>
              </div>

              <div className="flex items-center justify-between text-[11px] text-emerald-400 font-mono">
                <span className="flex items-center gap-1"><UserCheck className="w-3.5 h-3.5" /> Authenticated</span>
                {profile?.is_admin ? (
                  <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[9px] border border-purple-500/30">ADMIN</span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px]">USER</span>
                )}
              </div>

              {/* Sign Out Option */}
              <button
                onClick={handleLogoutAction}
                className="w-full pt-2.5 border-t border-white/10 flex items-center justify-between text-rose-400 hover:text-rose-300 font-mono text-xs font-bold transition-colors group cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <LogOut className="w-4 h-4 text-rose-400 group-hover:scale-110 transition-transform" />
                  <span>Sign Out</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-rose-400" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
