import React, { useState, useEffect } from 'react'
import { Bell, ChevronDown, UserCheck, Sun, Moon, Check, Trash2, LogOut, ArrowRight, PanelLeftClose, PanelLeftOpen, CalendarClock, Settings, Target } from 'lucide-react'
import { UserProfile, ThemePreset } from '../types'
import { fetchNotifications, resolveNotification } from '../services/api'
import { PocketFiLogoMark } from './PocketFiLogo'
import { BottomSheet } from './ui/BottomSheet'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { APP_PATHS, resolveAppRoute } from '../routing/paths'
import { EngagementTopBarIcons, useEngagementHub } from './engagement/EngagementTopBarIcons'
import { claimProfileTask, type ProfileTask } from '../services/engagementApi'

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
  [APP_PATHS.overview]: 'Home',
  [APP_PATHS.assets]: 'Portfolio',
  [APP_PATHS.ledger]: 'Ledger',
  [APP_PATHS.budget]: 'Budget',
  [APP_PATHS.goals]: 'Goals',
  [APP_PATHS.arthur]: 'Arthur',
  [APP_PATHS.settings]: 'Settings',
  [APP_PATHS.admin]: 'Admin',
}

export const TopBar: React.FC<TopBarProps> = ({
  profile,
  theme,
  setTheme,
  onSignOut,
  sidebarCollapsed = false,
  onSidebarToggle,
  currentPath = APP_PATHS.overview,
  onNavigate,
}) => {
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false)
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false)
  const [notifications, setNotifications] = useState<any[]>([])
  const [claimingMission, setClaimingMission] = useState<string | null>(null)
  const isMobile = useMediaQuery('(max-width: 1023px)')
  const { hub: engagementHub, reloadHub } = useEngagementHub(profile?.user_id)

  const profileMissions = engagementHub?.profile_tasks ?? []
  const pendingMissions = profileMissions.filter((t) => !t.claimed)
  const notifBadgeCount = notifications.length + pendingMissions.filter((t) => t.claimable).length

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

  const handleClaimMission = async (task: ProfileTask) => {
    if (!task.claimable || claimingMission) return
    setClaimingMission(task.id)
    try {
      await claimProfileTask(task.id)
      await reloadHub()
    } catch (err) {
      console.error(err)
    } finally {
      setClaimingMission(null)
    }
  }

  const renderMissionList = (compact = false) => (
    <div className={compact ? 'space-y-2' : 'space-y-2 mb-3 pb-3 border-b border-border-subtle'}>
      <p className={`font-bold pf-text flex items-center gap-1.5 ${compact ? 'text-sm' : 'text-xs'}`}>
        <Target className="w-4 h-4 text-brand" />
        Profile missions ({pendingMissions.length})
      </p>
      {pendingMissions.length === 0 ? (
        <p className="text-xs pf-text-muted py-1">All missions complete</p>
      ) : (
        pendingMissions.map((task) => (
          <div key={task.id} className="p-2.5 rounded-xl bg-surface-muted border border-border-subtle">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold pf-text">{task.title}</p>
                <p className="text-[10px] pf-text-muted">{task.credit_reward} credits · {task.xp_reward} XP</p>
              </div>
              {task.claimable ? (
                <button
                  type="button"
                  onClick={() => handleClaimMission(task)}
                  disabled={claimingMission === task.id}
                  className="text-[10px] font-bold text-brand shrink-0 min-h-[44px] px-2"
                >
                  Claim
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setNotifDropdownOpen(false)
                    onNavigate?.(resolveAppRoute(task.action_route))
                  }}
                  className="text-[10px] font-bold pf-text-muted shrink-0 min-h-[44px] px-2"
                >
                  Go →
                </button>
              )}
            </div>
          </div>
        ))
      )}
    </div>
  )

  const renderAlertsList = () => (
    <>
      {notifications.length === 0 ? (
        <p className="pf-text-muted text-center py-2 font-mono text-xs">No system alerts</p>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          {notifications.map((n) => {
            const displayMessage = n.type === 'recurring_due' && n.message?.includes('|')
              ? n.message.split('|').slice(1).join('|')
              : n.message

            return (
              <div key={n.id} className="p-3 rounded-xl bg-surface-muted border border-border-subtle space-y-2">
                <div>
                  <p className={`font-bold flex items-center gap-1.5 ${n.type === 'recurring_due' ? 'text-brand' : 'text-warning'}`}>
                    {n.type === 'recurring_due' && <CalendarClock className="w-3.5 h-3.5" />}
                    {n.title}
                  </p>
                  <p className="text-[11px] pf-text-secondary mt-0.5">{displayMessage}</p>
                </div>

                {n.type === 'recurring_due' ? (
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      onClick={() => handleResolveNotif(n.id, 'keep')}
                      className="px-2.5 py-1 rounded-lg bg-brand-muted border border-brand-border text-brand hover:bg-brand hover:text-brand-foreground font-mono text-[10px] font-bold flex items-center gap-1 transition-all min-h-[44px]"
                    >
                      <Check className="w-3 h-3" />
                      <span>Dismiss</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      onClick={() => handleResolveNotif(n.id, 'keep')}
                      className="pf-btn pf-btn-success text-[10px] font-bold font-mono px-2.5 py-1 min-h-[44px] rounded-lg flex items-center gap-1 transition-all"
                    >
                      <Check className="w-3 h-3" />
                      <span>Confirm & Keep</span>
                    </button>
                    <button
                      onClick={() => handleResolveNotif(n.id, 'delete')}
                      className="pf-btn pf-btn-danger text-[10px] font-bold font-mono px-2.5 py-1 min-h-[44px] rounded-lg flex items-center gap-1 transition-all"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete Duplicate</span>
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </>
  )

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
    <header className="sticky top-0 z-[var(--z-topbar)] flex items-center gap-2 h-12 lg:h-14 px-2 sm:px-4 lg:px-8 app-topbar safe-top min-h-[3rem] lg:min-h-[3.5rem]">
      <div className="flex flex-1 items-center gap-1.5 sm:gap-3 font-sans min-w-0 overflow-hidden">
        {onSidebarToggle && (
          <button
            type="button"
            onClick={onSidebarToggle}
            className="hidden lg:flex p-2 rounded-xl bg-surface-muted hover:bg-surface-muted border border-border-subtle transition-all text-brand hover:pf-text flex-shrink-0"
            title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        )}
        <div className="flex lg:hidden items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
          <PocketFiLogoMark size="sm" />
          <span className="truncate text-sm font-bold pf-text lg:pf-text min-w-0">
            {PAGE_TITLES[currentPath] || 'PocketFi'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-0.5 sm:gap-1 lg:gap-2 font-sans flex-shrink-0">
        <EngagementTopBarIcons hub={engagementHub} />

        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate(APP_PATHS.settings)}
            title="Settings"
            aria-label="Settings"
            className={`lg:hidden flex h-9 w-9 items-center justify-center rounded-lg border transition-all touch-manipulation ${
              currentPath === APP_PATHS.settings
                ? 'pf-nav-active'
                : 'bg-surface-muted hover:bg-surface-muted border-border-subtle pf-text-muted hover:pf-text'
            }`}
          >
            <Settings className="w-4 h-4" />
          </button>
        )}

        {/* Theme — desktop only to save mobile top bar space */}
        <button
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="hidden lg:flex h-auto w-auto items-center justify-center rounded-xl bg-surface-muted hover:bg-surface-muted border border-border-subtle text-warning hover:pf-text transition-all p-2 gap-1.5 text-xs font-mono touch-manipulation"
        >
          {theme === 'dark' ? (
            <>
              <Moon className="w-4 h-4 text-ai" />
              <span className="hidden lg:inline text-[11px] pf-text-secondary font-bold">Dark</span>
            </>
          ) : (
            <>
              <Sun className="w-4 h-4 text-warning" />
              <span className="hidden lg:inline text-[11px] pf-text font-bold">Light</span>
            </>
          )}
        </button>

        {/* Notifications Bell Dropdown */}
        <div className="relative">
          <button
            onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
            className="flex h-9 w-9 lg:h-auto lg:w-auto items-center justify-center rounded-lg lg:rounded-xl bg-surface-muted hover:bg-surface-muted border border-border-subtle transition-all pf-text-muted hover:pf-text relative touch-manipulation lg:p-2"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {notifBadgeCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[1rem] h-4 px-0.5 rounded-full bg-danger text-danger-foreground font-mono text-[9px] font-bold flex items-center justify-center animate-pulse">
                {notifBadgeCount}
              </span>
            )}
          </button>

          {notifDropdownOpen && !isMobile && (
            <>
              <div className="absolute right-0 top-10 z-50 w-80 max-h-[80vh] overflow-y-auto p-3 rounded-2xl pf-popover space-y-3 text-xs font-sans">
              <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                <span className="font-bold pf-text flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-brand" />
                  Notifications
                </span>
                <button onClick={() => setNotifDropdownOpen(false)} className="pf-text-muted hover:pf-text text-xs">✕</button>
              </div>

              {renderMissionList()}
              <p className="text-[10px] font-mono uppercase tracking-wide pf-text-muted">System alerts</p>
              {renderAlertsList()}
              </div>
            </>
          )}
          {notifDropdownOpen && isMobile && (
              <BottomSheet isOpen={notifDropdownOpen} onClose={() => setNotifDropdownOpen(false)} title="Notifications">
                <div className="space-y-3 max-h-[60vh] overflow-y-auto">
                  {renderMissionList(true)}
                  <p className="text-[10px] font-mono uppercase tracking-wide pf-text-muted">System alerts</p>
                  {renderAlertsList()}
                </div>
              </BottomSheet>
          )}
        </div>

        {/* User Profile & Sign Out Dropdown */}
        <div className="relative">
          <button
            onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
            className="flex h-9 w-9 lg:h-auto items-center justify-center gap-1.5 rounded-lg lg:rounded-xl bg-surface-muted hover:bg-surface-muted border border-border-subtle transition-all text-xs font-medium pf-text lg:px-3 lg:py-1.5 lg:max-w-none touch-manipulation"
            aria-label="Account menu"
          >
            <div className="w-6 h-6 rounded-lg bg-brand-muted border border-brand-border text-brand flex items-center justify-center font-bold text-[10px] flex-shrink-0">
              {profile?.name?.charAt(0) || 'U'}
            </div>
            <span className="truncate max-w-[72px] sm:max-w-[120px] font-bold pf-text-secondary hidden sm:inline">{profile?.name || 'User'}</span>
            <ChevronDown className="w-3.5 h-3.5 pf-text-muted hidden sm:block" />
          </button>

          {profileDropdownOpen && (
            <div className="absolute right-0 top-10 z-50 w-60 p-3 rounded-2xl pf-popover space-y-3 text-xs">
              <div className="border-b border-border-subtle pb-2">
                <p className="font-bold pf-text">{profile?.name || 'User'}</p>
                <p className="text-[10px] pf-text-muted font-mono">{profile?.email || 'user@pocketfi.local'}</p>
              </div>

              <div className="flex items-center justify-between text-[11px] text-success font-mono">
                <span className="flex items-center gap-1"><UserCheck className="w-3.5 h-3.5" /> Authenticated</span>
                {profile?.is_admin ? (
                  <span className="px-1.5 py-0.5 rounded bg-ai-muted border border-ai-border text-ai text-[9px]">ADMIN</span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded bg-success-muted border border-success-border text-success text-[9px]">USER</span>
                )}
              </div>

              {/* Sign Out Option */}
              <button
                onClick={handleLogoutAction}
                className="w-full pt-2.5 border-t border-border-subtle flex items-center justify-between text-danger hover:text-danger font-mono text-xs font-bold transition-colors group cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <LogOut className="w-4 h-4 text-danger group-hover:scale-110 transition-transform" />
                  <span>Sign Out</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-danger" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
