import React, { useState, useEffect } from 'react'
import { AdminBillingPanel } from '../components/admin/AdminBillingPanel'
import { SubnavShellLayout } from '../components/navigation/SubnavShellLayout'
import {
  Users,
  Activity,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  LifeBuoy,
  Mail,
  Send,
  MessageSquare,
  Trash2,
  Banknote,
  TrendingUp,
} from 'lucide-react'
import { fetchAdminUsers, fetchSystemHealth, resetUserDataAdmin, fetchAdminTickets, replySupportTicket, deleteAdminUser } from '../services/api'
import { UserProfile, SystemHealth } from '../types'
import { mobileCard } from '../components/mobile/mobileLayout'
import { SettingsTabHeader } from '../components/mobile/SettingsTabHeader'

type AdminTab = 'billing' | 'payments' | 'users' | 'support'

const ADMIN_TABS = [
  { id: 'billing' as const, label: 'Billing & P&L', mobileLabel: 'Billing', icon: Banknote },
  { id: 'payments' as const, label: 'Payments', mobileLabel: 'Payments', icon: TrendingUp },
  { id: 'users' as const, label: 'Users & plans', mobileLabel: 'Users', icon: Users },
  { id: 'support' as const, label: 'Support', mobileLabel: 'Support', icon: LifeBuoy },
]

export const AdminPage: React.FC = () => {
  const [adminTab, setAdminTab] = useState<AdminTab>('billing')
  const [users, setUsers] = useState<UserProfile[]>([])
  const [health, setHealth] = useState<SystemHealth | null>(null)
  const [loading, setLoading] = useState(true)

  const [ticketsData, setTicketsData] = useState<{ total_tickets: number; open_tickets: number; replied_tickets: number; tickets: any[] }>({
    total_tickets: 0,
    open_tickets: 0,
    replied_tickets: 0,
    tickets: [],
  })

  const [selectedTicket, setSelectedTicket] = useState<any | null>(null)
  const [replyMessage, setReplyMessage] = useState('')
  const [replying, setReplying] = useState(false)
  const [replySuccessMsg, setReplySuccessMsg] = useState('')

  const [showResetModal, setShowResetModal] = useState(false)
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null)
  const [resetting, setResetting] = useState(false)
  const [successMsg, setSuccessMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const loadAdminData = async () => {
    setLoading(true)
    try {
      const [userData, healthData, tData] = await Promise.all([
        fetchAdminUsers().catch(() => []),
        fetchSystemHealth().catch(() => null),
        fetchAdminTickets().catch(() => ({ total_tickets: 0, open_tickets: 0, replied_tickets: 0, tickets: [] })),
      ])
      setUsers(userData)
      setHealth(healthData)
      setTicketsData(tData)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAdminData()
  }, [])

  const handleSendTicketReply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedTicket || !replyMessage.trim()) return

    setReplying(true)
    setReplySuccessMsg('')
    try {
      const res = await replySupportTicket(selectedTicket.id, replyMessage)
      setReplySuccessMsg(res.message || `Reply sent to ${selectedTicket.user_email} from support@pocketfi.in!`)
      setReplyMessage('')
      await loadAdminData()
      setTimeout(() => {
        setSelectedTicket(null)
        setReplySuccessMsg('')
      }, 1500)
    } catch (err) {
      console.error(err)
    } finally {
      setReplying(false)
    }
  }

  const handleOpenResetModal = (u: UserProfile) => {
    setSelectedUser(u)
    setShowResetModal(true)
    setSuccessMsg('')
    setErrorMsg('')
  }

  const handleConfirmResetData = async () => {
    if (!selectedUser?.user_id) {
      setErrorMsg('Selected user is missing a valid user ID.')
      return
    }
    setResetting(true)
    setErrorMsg('')
    try {
      const res = await resetUserDataAdmin(selectedUser.user_id)
      setSuccessMsg(res.message || `Successfully reset all data for user ${selectedUser.name}`)
      await loadAdminData()
      setTimeout(() => {
        setShowResetModal(false)
        setSelectedUser(null)
        setSuccessMsg('')
      }, 2000)
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Failed to reset user data. Please try again.')
    } finally {
      setResetting(false)
    }
  }

  const handleDeleteUser = async (userId: string, name: string) => {
    if (!window.confirm(`Permanently delete user '${name}'?`)) return
    try {
      await deleteAdminUser(userId)
      await loadAdminData()
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to delete user.')
    }
  }

  return (
    <>
    <SubnavShellLayout
      tabs={ADMIN_TABS}
      activeTab={adminTab}
      onTabChange={(id) => setAdminTab(id as AdminTab)}
      className="mobile-settings"
    >
        {adminTab === 'billing' && (
          <div className="pf-subnav-panel">
            <AdminBillingPanel view="overview" />
          </div>
        )}

        {adminTab === 'payments' && (
          <div className="pf-subnav-panel">
            <AdminBillingPanel view="payments" />
          </div>
        )}

        {adminTab === 'users' && (
          <div className="pf-subnav-panel">
            <AdminBillingPanel
              view="users"
              adminProfiles={users}
              onOpenReset={handleOpenResetModal}
              onDeleteUser={handleDeleteUser}
            />
          </div>
        )}

        {adminTab === 'support' && (
          <>
            <div className="pf-subnav-panel">
              <SettingsTabHeader
                icon={LifeBuoy}
                title="Support tickets"
                mobileTitle="Support"
                subtitle="User feedback and help requests · support@pocketfi.in"
              />

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4 font-mono mb-5">
                <div className={`${mobileCard()} flex items-center justify-between`}>
                  <div>
                    <p className="text-[10px] pf-text-muted uppercase font-bold">Registered users</p>
                    <p className="text-xl font-bold pf-text mt-1">{users.length || 0}</p>
                  </div>
                  <Users className="w-5 h-5 text-ai" />
                </div>
                <div className={`${mobileCard()} flex items-center justify-between`}>
                  <div>
                    <p className="text-[10px] pf-text-muted uppercase font-bold">Tickets raised</p>
                    <p className="text-xl font-bold text-warning mt-1">{ticketsData.total_tickets || 0}</p>
                  </div>
                  <LifeBuoy className="w-5 h-5 text-warning" />
                </div>
                <div className={`${mobileCard()} flex items-center justify-between`}>
                  <div>
                    <p className="text-[10px] pf-text-muted uppercase font-bold">Open queries</p>
                    <p className="text-xl font-bold text-danger mt-1">{ticketsData.open_tickets || 0}</p>
                  </div>
                  <MessageSquare className="w-5 h-5 text-danger" />
                </div>
                <div className={`${mobileCard()} flex items-center justify-between`}>
                  <div>
                    <p className="text-[10px] pf-text-muted uppercase font-bold">Replied</p>
                    <p className="text-xl font-bold text-success mt-1">{ticketsData.replied_tickets || 0}</p>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-success" />
                </div>
              </div>

              {health ? (
                <div className={`${mobileCard()} mb-5 flex items-center gap-3 text-xs`}>
                  <Activity className="w-5 h-5 text-brand shrink-0" />
                  <div>
                    <p className="font-bold pf-text">System health</p>
                    <p className="pf-text-muted mt-0.5">
                      Status {health.status || 'ok'}
                      {health.database ? ` · DB ${health.database}` : ''}
                    </p>
                  </div>
                </div>
              ) : null}

              {ticketsData.tickets.length === 0 ? (
                <p className="text-xs pf-text-muted font-mono py-6 text-center">No user support tickets raised yet.</p>
              ) : (
                <>
                  <div className="lg:hidden space-y-2">
                    {ticketsData.tickets.map((t: any) => (
                      <div key={t.id} className={`${mobileCard()} space-y-2`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold pf-text truncate">{t.subject}</p>
                            <p className="text-[10px] pf-text-muted font-mono truncate">{t.user_email}</p>
                          </div>
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                              t.status === 'replied'
                                ? 'bg-success-muted border border-success-border text-success'
                                : 'bg-danger-muted border border-danger-border text-danger'
                            }`}
                          >
                            {t.status === 'replied' ? 'Replied' : 'Open'}
                          </span>
                        </div>
                        <p className="text-[11px] pf-text-secondary line-clamp-2">{t.message}</p>
                        <button
                          type="button"
                          onClick={() => setSelectedTicket(t)}
                          className="w-full rounded-xl bg-warning-muted border border-warning-border text-warning font-bold text-xs py-2.5 touch-manipulation min-h-[44px] flex items-center justify-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {t.status === 'replied' ? 'Update reply' : 'Reply'}
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="hidden lg:block overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-border-subtle pf-text-muted uppercase font-mono">
                        <tr>
                          <th className="pb-3">User & email</th>
                          <th className="pb-3">Category</th>
                          <th className="pb-3">Subject & query</th>
                          <th className="pb-3">Status</th>
                          <th className="pb-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 font-sans">
                        {ticketsData.tickets.map((t: any) => (
                          <tr key={t.id} className="hover:bg-surface-muted">
                            <td className="py-3 font-bold pf-text">
                              <div>{t.user_name || 'User'}</div>
                              <div className="text-[10px] pf-text-muted font-mono">{t.user_email}</div>
                            </td>
                            <td className="py-3">
                              <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-mono text-brand">
                                {t.category || 'General'}
                              </span>
                            </td>
                            <td className="py-3 max-w-xs">
                              <div className="font-bold text-warning">{t.subject}</div>
                              <div className="text-[11px] pf-text-secondary truncate">{t.message}</div>
                              {t.admin_response ? (
                                <div className="mt-1 text-[10px] text-success font-mono bg-success-muted p-1.5 rounded border border-success-border">
                                  <strong>Admin reply:</strong> {t.admin_response}
                                </div>
                              ) : null}
                            </td>
                            <td className="py-3 font-mono">
                              {t.status === 'replied' ? (
                                <span className="px-2 py-0.5 rounded bg-success-muted border border-success-border text-success text-[10px]">
                                  Replied
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-danger-muted border border-danger-border text-danger text-[10px]">
                                  Open
                                </span>
                              )}
                            </td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setSelectedTicket(t)}
                                className="px-3 py-1.5 rounded-lg bg-warning-muted border border-warning-border text-warning hover:bg-amber-500 hover:text-black font-bold text-xs transition-all flex items-center gap-1.5 ml-auto"
                              >
                                <Send className="w-3.5 h-3.5" />
                                <span>{t.status === 'replied' ? 'Update reply' : 'Reply email'}</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            {selectedTicket ? (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
                <div className="w-full max-w-lg p-6 rounded-2xl bg-[#1c1c1e] border border-warning-border shadow-2xl space-y-4">
                  <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                    <div className="flex items-center gap-2">
                      <Mail className="w-5 h-5 text-warning" />
                      <h3 className="font-bold pf-text text-sm">Reply to {selectedTicket.user_email}</h3>
                    </div>
                    <button type="button" onClick={() => setSelectedTicket(null)} className="pf-text-muted hover:pf-text">
                      ✕
                    </button>
                  </div>

                  <div className="p-3 rounded-xl bg-surface-muted border border-border-subtle text-xs space-y-1">
                    <p className="font-bold text-warning">Subject: {selectedTicket.subject}</p>
                    <p className="pf-text-muted">User query: &quot;{selectedTicket.message}&quot;</p>
                  </div>

                  {replySuccessMsg ? (
                    <div className="p-3 rounded-xl bg-success-muted border border-success-border text-success text-xs font-mono">
                      {replySuccessMsg}
                    </div>
                  ) : null}

                  <form onSubmit={handleSendTicketReply} className="space-y-4">
                    <div>
                      <label className="block text-xs pf-text-muted mb-1 font-mono">Admin reply *</label>
                      <textarea
                        required
                        rows={4}
                        value={replyMessage}
                        onChange={(e) => setReplyMessage(e.target.value)}
                        placeholder="Type your response to the user…"
                        className="w-full p-3 rounded-xl bg-surface-muted border border-border-subtle pf-text text-xs placeholder:pf-text-muted focus:outline-none focus:border-amber-400 font-sans"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setSelectedTicket(null)}
                        className="px-4 py-2 rounded-xl bg-white/10 pf-text text-xs font-bold hover:bg-white/20"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={replying}
                        className="px-4 py-2 rounded-xl bg-amber-500 text-black font-bold text-xs hover:bg-amber-400 transition-all shadow-lg flex items-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{replying ? 'Sending…' : 'Send reply'}</span>
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            ) : null}
          </>
        )}
    </SubnavShellLayout>

      {showResetModal && selectedUser ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-md p-6 rounded-2xl bg-[#1c1c1e] border border-danger-border shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-danger">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-bold pf-text text-base">Reset all user data</h3>
            </div>

            <p className="text-xs pf-text-muted leading-relaxed">
              This will permanently delete all ledger entries, accounts, assets, liabilities, goals, budgets, and notifications for{' '}
              <strong className="pf-text">{selectedUser.name}</strong> ({selectedUser.email}). Profile login is kept.
            </p>

            {errorMsg ? (
              <div className="p-3 rounded-xl bg-danger-muted border border-danger-border text-danger text-xs font-mono">
                {errorMsg}
              </div>
            ) : null}

            {successMsg ? (
              <div className="p-3 rounded-xl bg-success-muted border border-success-border text-success text-xs font-mono flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{successMsg}</span>
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="px-4 py-2 rounded-xl bg-white/10 pf-text text-xs font-bold hover:bg-white/20"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmResetData}
                disabled={resetting}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-500 transition-all shadow-lg flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{resetting ? 'Resetting…' : 'Confirm reset'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {loading ? (
        <p className="sr-only">Loading admin data…</p>
      ) : null}
    </>
  )
}
