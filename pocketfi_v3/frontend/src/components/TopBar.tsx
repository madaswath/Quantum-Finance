import React, { useState, useEffect } from 'react'
import {
  Bell, ChevronDown, UserCheck, Sun, Moon, Check, Trash2, LogOut, ArrowRight,
  PanelLeftClose, PanelLeftOpen, CalendarClock, Target, Sparkles, Search,
} from 'lucide-react'
import { UserProfile, ThemePreset } from '../types'
import { fetchNotifications, resolveNotification } from '../services/api'
import { PocketFiLogoMark } from './PocketFiLogo'
import { BottomSheet } from './ui/BottomSheet'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { APP_PATHS, resolveAppRoute } from '../routing/paths'
import { EngagementTopBarIcons, useEngagementHub } from './engagement/EngagementTopBarIcons'
import { claimProfileTask, type ProfileTask } from '../services/engagementApi'
import { DASHBOARD_INSIGHT_EVENT, getDashboardInsight, type DashboardInsightPayload } from '../utils/dashboardInsight'
import { openArthurChat } from '../utils/arthurEvents'
import { usePremiumAccess } from '../core/billing/usePremiumAccess'
import { TOPBAR_ACTION_CLASS } from '../utils/topbarStyles'

interface TopBarProps {
  profile: UserProfile | null
  theme: ThemePreset
  setTheme: (theme: ThemePreset) => void
  onSignOut?: () => void
  sidebarCollapsed?: boolean
  onSidebarToggle?: () => void
  currentPath?: string
  onNavigate?: (path: string) => void
  onOpenCommandPalette?: () => void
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
  onOpenCommandPalette,
}) => {
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false)
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false)
  const [notifications, setNotifications] = useState<any[]>([])
  const [claimingMission, setClaimingMission] = useState<string | null>(null)
  const isMobile = useMediaQuery('(max-width: 1023px)')
  const { hub: engagementHub, reloadHub } = useEngagementHub(profile?.user_id)
  const { canAccess } = usePremiumAccess()
  const hasHealthScoreAccess = canAccess('advanced_health_score')
  const [dashboardInsight, setDashboardInsightState] = useState<DashboardInsightPayload | null>(() => getDashboardInsight())
  const [scoreInsightOpen, setScoreInsightOpen] = useState(false)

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

  useEffect(() => {
    const syncInsight = () => setDashboardInsightState(getDashboardInsight())
    syncInsight()
    window.addEventListener(DASHBOARD_INSIGHT_EVENT, syncInsight)
    return () => window.removeEventListener(DASHBOARD_INSIGHT_EVENT, syncInsight)
  }, [])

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

  const renderArthurInsight = () => {
    if (!dashboardInsight?.text) return null
    return (
      <div className="mb-3 pb-3 border-b border-border-subtle space-y-2">
        <p className="font-bold pf-text flex items-center gap-1.5 text-xs">
          <Sparkles className="w-4 h-4 pf-text-ai" />
          One thing to know
        </p>
        <div className="rounded-xl border border-ai-border/40 bg-ai-bg/20 px-3 py-2.5">
          <p className="text-xs leading-relaxed pf-text-secondary">{dashboardInsight.text}</p>
          {dashboardInsight.scoreOpportunity?.title && hasHealthScoreAccess ? (
            <p className="mt-2 text-[11px] pf-text-warning">
              <Target className="inline w-3 h-3 mr-1 align-text-bottom" />
              {dashboardInsight.scoreOpportunity.title}: {dashboardInsight.scoreOpportunity.detail}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setNotifDropdownOpen(false)
              openArthurChat()
            }}
            className="pf-btn pf-btn-secondary mt-3 w-full sm:w-auto text-xs min-h-[44px]"
          >
            Explore insight
          </button>
        </div>
      </div>
    )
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
            const pipedTypes = new Set(['recurring_due', 'daily_activity_reminder'])
            const displayMessage =
              pipedTypes.has(n.type) && n.message?.includes('|')
                ? n.message.split('|').slice(1).join('|')
                : n.message
            const dismissOnly = pipedTypes.has(n.type)

            return (
              <div key={n.id} className="p-3 rounded-xl bg-surface-muted border border-border-subtle space-y-2">
                <div>
                  <p
                    className={`font-bold flex items-center gap-1.5 ${
                      n.type === 'recurring_due' || n.type === 'daily_activity_reminder'
                        ? 'text-brand'
                        : 'text-warning'
                    }`}
                  >
                    {n.type === 'recurring_due' && <CalendarClock className="w-3.5 h-3.5" />}
                    {n.title}
                  </p>
                  <p className="text-[11px] pf-text-secondary mt-0.5">{displayMessage}</p>
                </div>

                {dismissOnly ? (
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
    onSignOut?.()
  }

  return (
    <header className="pf-topbar app-topbar sticky top-0 z-[var(--z-topbar)] safe-top">
      <div className="pf-topbar__start">
        {onSidebarToggle ? (
          <button
            type="button"
            onClick={onSidebarToggle}
            className={`${TOPBAR_ACTION_CLASS} hidden lg:inline-flex h-10 w-10`}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        ) : null}

        <div className="pf-topbar__brand lg:hidden">
          <PocketFiLogoMark size="sm" />
        </div>

        {onOpenCommandPalette ? (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="pf-topbar-search hidden lg:flex flex-1 max-w-md mx-4"
            aria-label="Open command palette"
          >
            <Search className="w-4 h-4 pf-text-muted shrink-0" />
            <span className="flex-1 text-left text-sm pf-text-muted truncate">Search transactions and accounts</span>
            <kbd className="text-[10px] font-mono pf-text-muted border border-border-subtle rounded px-1.5 py-0.5 shrink-0">
              ⌘K
            </kbd>
          </button>
        ) : null}
      </div>

      <div className="pf-topbar__end">
        {onOpenCommandPalette ? (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className={`${TOPBAR_ACTION_CLASS} lg:hidden h-10 w-10`}
            aria-label="Search"
          >
            <Search className="w-4 h-4" />
          </button>
        ) : null}
        {dashboardInsight?.healthScore ? (
          <div className="relative">
            <button
              type="button"
              onClick={() => setScoreInsightOpen((open) => !open)}
              className={`${TOPBAR_ACTION_CLASS} h-10 px-2.5 gap-1.5 font-mono text-xs font-bold text-brand`}
              title="Financial score & insights"
            >
              {dashboardInsight.healthScore.score}/100
            </button>
            {scoreInsightOpen && !isMobile ? (
              <div className="absolute right-0 top-11 z-50 w-80 p-4 rounded-2xl pf-popover space-y-3 text-xs shadow-xl border border-border-subtle">
                <div className="flex items-center justify-between">
                  <span className="font-bold pf-text flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 pf-text-ai" />
                    Financial insights
                  </span>
                  <button type="button" onClick={() => setScoreInsightOpen(false)} className="pf-text-muted text-xs min-h-[44px] px-2">
                    Close
                  </button>
                </div>
                <p className="text-2xl font-extrabold font-mono text-brand">{dashboardInsight.healthScore.score}/100</p>
                {dashboardInsight.healthScore.grade ? (
                  <p className="text-xs pf-text-muted">{dashboardInsight.healthScore.grade}</p>
                ) : null}
                {dashboardInsight.text ? <p className="text-xs leading-relaxed pf-text-secondary">{dashboardInsight.text}</p> : null}
                {dashboardInsight.scoreOpportunity?.title ? (
                  <p className="text-[11px] pf-text-warning">
                    <Target className="inline w-3 h-3 mr-1 align-text-bottom" />
                    {dashboardInsight.scoreOpportunity.title}: {dashboardInsight.scoreOpportunity.detail}
                  </p>
                ) : null}
                {onNavigate ? (
                  <button
                    type="button"
                    onClick={() => {
                      setScoreInsightOpen(false)
                      onNavigate(`${APP_PATHS.ledger}#insights`)
                    }}
                    className="pf-btn pf-btn-secondary w-full text-xs min-h-[44px]"
                  >
                    View charts in Insights →
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="flex items-center gap-1 sm:gap-1.5 mr-0.5">
          <EngagementTopBarIcons hub={engagementHub} actionClassName={TOPBAR_ACTION_CLASS} onNavigate={onNavigate} />
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className={`${TOPBAR_ACTION_CLASS} hidden lg:inline-flex h-10 w-10`}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>

        {scoreInsightOpen && isMobile ? (
          <BottomSheet isOpen={scoreInsightOpen} onClose={() => setScoreInsightOpen(false)} title="Financial insights">
            <div className="space-y-3 text-sm">
              {dashboardInsight?.healthScore ? (
                <p className="text-2xl font-extrabold font-mono text-brand">{dashboardInsight.healthScore.score}/100</p>
              ) : null}
              {dashboardInsight?.text ? <p className="pf-text-secondary">{dashboardInsight.text}</p> : null}
              {onNavigate ? (
                <button
                  type="button"
                  onClick={() => {
                    setScoreInsightOpen(false)
                    onNavigate(`${APP_PATHS.ledger}#insights`)
                  }}
                  className="pf-btn pf-btn-secondary w-full min-h-[44px]"
                >
                  View charts in Insights →
                </button>
              ) : null}
            </div>
          </BottomSheet>
        ) : null}

        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
            className={`${TOPBAR_ACTION_CLASS} h-10 w-10 relative`}
            title="Notifications"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {notifBadgeCount > 0 ? (
              <span className="absolute -top-1 -right-1 min-w-[1rem] h-4 px-0.5 rounded-full bg-danger text-danger-foreground font-mono text-[9px] font-bold flex items-center justify-center">
                {notifBadgeCount}
              </span>
            ) : null}
          </button>

          {notifDropdownOpen && !isMobile ? (
            <div className="absolute right-0 top-11 z-50 w-80 max-h-[80vh] overflow-y-auto p-3 rounded-2xl pf-popover space-y-3 text-xs font-sans">
              <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                <span className="font-bold pf-text flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-brand" />
                  Notifications
                </span>
                <button type="button" onClick={() => setNotifDropdownOpen(false)} className="pf-text-muted hover:pf-text text-xs min-h-[44px] px-2">
                  Close
                </button>
              </div>
              {renderArthurInsight()}
              {renderMissionList()}
              <p className="text-[10px] font-mono uppercase tracking-wide pf-text-muted">System alerts</p>
              {renderAlertsList()}
            </div>
          ) : null}

          {notifDropdownOpen && isMobile ? (
            <BottomSheet isOpen={notifDropdownOpen} onClose={() => setNotifDropdownOpen(false)} title="Notifications">
              <div className="space-y-3 max-h-[60vh] overflow-y-auto">
                {renderArthurInsight()}
                {renderMissionList(true)}
                <p className="text-[10px] font-mono uppercase tracking-wide pf-text-muted">System alerts</p>
                {renderAlertsList()}
              </div>
            </BottomSheet>
          ) : null}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
            className={`${TOPBAR_ACTION_CLASS} h-10 pl-1.5 pr-2.5 gap-2 max-w-[160px]`}
            aria-label={profile?.name ? `${profile.name}, account menu` : 'Account menu'}
            aria-expanded={profileDropdownOpen}
          >
            <div className="w-7 h-7 rounded-lg bg-brand-muted border border-brand-border text-brand flex items-center justify-center font-bold text-[10px] flex-shrink-0">
              {profile?.name?.charAt(0) || 'U'}
            </div>
            <span className="truncate text-xs font-bold pf-text hidden sm:inline">{profile?.name || 'Account'}</span>
            <ChevronDown className="w-3.5 h-3.5 pf-text-muted hidden sm:block" />
          </button>

          {profileDropdownOpen ? (
            <div className="absolute right-0 top-11 z-50 w-60 p-3 rounded-2xl pf-popover space-y-3 text-xs">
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

              <button
                type="button"
                onClick={handleLogoutAction}
                className="w-full pt-2.5 border-t border-border-subtle flex items-center justify-between text-danger hover:text-danger font-mono text-xs font-bold transition-colors group cursor-pointer min-h-[44px]"
              >
                <span className="flex items-center gap-2">
                  <LogOut className="w-4 h-4 text-danger group-hover:scale-110 transition-transform" />
                  <span>Sign out</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-danger" />
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  )
}
