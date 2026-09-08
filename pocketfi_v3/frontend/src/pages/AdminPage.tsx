import React, { useState, useEffect } from 'react'
import { GlassCard } from '../components/GlassCard'
import { AdminBillingPanel } from '../components/admin/AdminBillingPanel'
import { ShieldCheck, Users, Activity, Database, RotateCcw, AlertTriangle, CheckCircle2, LifeBuoy, Mail, Send, MessageSquare, Trash2, Banknote } from 'lucide-react'
import { fetchAdminUsers, fetchSystemHealth, resetUserDataAdmin, fetchAdminTickets, replySupportTicket, deleteAdminUser } from '../services/api'
import { UserProfile, SystemHealth } from '../types'
import { MobileChipBar, mobileCard } from '../components/mobile/mobileLayout'

export const AdminPage: React.FC = () => {
  const [adminTab, setAdminTab] = useState<'support' | 'users' | 'billing'>('billing')
  const [users, setUsers] = useState<UserProfile[]>([])
  const [health, setHealth] = useState<SystemHealth | null>(null)
  const [loading, setLoading] = useState(true)

  // Support Tickets State
  const [ticketsData, setTicketsData] = useState<{ total_tickets: number; open_tickets: number; replied_tickets: number; tickets: any[] }>({
    total_tickets: 0,
    open_tickets: 0,
    replied_tickets: 0,
    tickets: []
  })

  // Selected Ticket for Reply
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null)
  const [replyMessage, setReplyMessage] = useState('')
  const [replying, setReplying] = useState(false)
  const [replySuccessMsg, setReplySuccessMsg] = useState('')

  // Reset Modal State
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
        fetchAdminTickets().catch(() => ({ total_tickets: 0, open_tickets: 0, replied_tickets: 0, tickets: [] }))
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

  return (
    <div className="mobile-page space-y-4 lg:space-y-6 font-sans">
      {/* Header Banner */}
      <GlassCard elevated className="bg-gradient-to-r from-ai-muted via-brand/10 to-transparent border-ai-border">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-ai-muted border border-ai-border text-ai">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold pf-text">Admin</h2>
            <p className="text-xs pf-text-muted hidden lg:block">User Management, Billing & Revenue, Support Tickets & System Health</p>
          </div>
        </div>
      </GlassCard>

      <MobileChipBar
        items={[
          { id: 'billing', label: 'Billing', active: adminTab === 'billing', onClick: () => setAdminTab('billing') },
          { id: 'support', label: 'Support', active: adminTab === 'support', onClick: () => setAdminTab('support') },
          { id: 'users', label: 'Users', active: adminTab === 'users', onClick: () => setAdminTab('users') },
        ]}
      />

      <div className="hidden lg:flex flex-wrap gap-2">
        {[
          { id: 'billing' as const, label: 'Billing & P&L', icon: Banknote },
          { id: 'support' as const, label: 'Support Tickets', icon: LifeBuoy },
          { id: 'users' as const, label: 'Users & Reset', icon: Users },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setAdminTab(id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              adminTab === id
                ? 'bg-ai-muted border border-ai-border text-ai border border-ai-border'
                : 'bg-surface-muted pf-text-muted border border-border-subtle hover:pf-text'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {adminTab === 'billing' && <AdminBillingPanel />}

      {adminTab === 'support' && (
        <>

      {/* System Health & Ticket Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-6 font-mono">
        <GlassCard className="p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] pf-text-muted uppercase font-bold">Total Registered Users</p>
            <p className="text-xl font-bold pf-text mt-1">{users.length || 1}</p>
          </div>
          <Users className="w-6 h-6 text-ai" />
        </GlassCard>

        <GlassCard className="p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] pf-text-muted uppercase font-bold">Support Tickets Raised</p>
            <p className="text-xl font-bold text-warning mt-1">{ticketsData.total_tickets || 0}</p>
          </div>
          <LifeBuoy className="w-6 h-6 text-warning" />
        </GlassCard>

        <GlassCard className="p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] pf-text-muted uppercase font-bold">Open User Queries</p>
            <p className="text-xl font-bold text-danger mt-1">{ticketsData.open_tickets || 0}</p>
          </div>
          <MessageSquare className="w-6 h-6 text-danger" />
        </GlassCard>

        <GlassCard className="p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] pf-text-muted uppercase font-bold">Replied Tickets</p>
            <p className="text-xl font-bold text-success mt-1">{ticketsData.replied_tickets || 0}</p>
          </div>
          <CheckCircle2 className="w-6 h-6 text-success" />
        </GlassCard>
      </div>

      {/* USER SUPPORT TICKETS & FEEDBACK MANAGEMENT SECTION */}
      <GlassCard elevated>
        <div className="flex items-center justify-between border-b border-border-subtle pb-4 mb-4">
          <div className="flex items-center gap-2">
            <LifeBuoy className="w-5 h-5 text-warning" />
            <h3 className="text-base font-bold pf-text">Support</h3>
          </div>
          <span className="text-xs font-mono pf-text-muted hidden sm:inline">support@pocketfi.in</span>
        </div>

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
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded ${t.status === 'replied' ? 'bg-success-muted border border-success-border text-success' : 'bg-danger-muted border border-danger-border text-danger'}`}>
                    {t.status === 'replied' ? 'Replied' : 'Open'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 line-clamp-2">{t.message}</p>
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
                  <th className="pb-3">User & Email</th>
                  <th className="pb-3">Category</th>
                  <th className="pb-3">Subject & Query</th>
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
                      <div className="text-[11px] text-slate-300 truncate">{t.message}</div>
                      {t.admin_response && (
                        <div className="mt-1 text-[10px] text-success font-mono bg-success-muted p-1.5 rounded border border-success-border">
                          <strong>Admin Reply:</strong> {t.admin_response}
                        </div>
                      )}
                    </td>
                    <td className="py-3 font-mono">
                      {t.status === 'replied' ? (
                        <span className="px-2 py-0.5 rounded bg-success-muted border border-success-border text-success text-[10px] border border-success-border">
                          Replied
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-danger-muted border border-danger-border text-danger text-[10px] border border-danger-border">
                          Open
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => setSelectedTicket(t)}
                        className="px-3 py-1.5 rounded-lg bg-warning-muted border border-warning-border text-warning hover:bg-amber-500 hover:text-black font-bold text-xs transition-all flex items-center gap-1.5 ml-auto"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{t.status === 'replied' ? 'Update Reply' : 'Reply Email'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </GlassCard>

      {/* ADMIN TICKET REPLY MODAL */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-lg p-6 rounded-2xl bg-[#1c1c1e] border border-warning-border shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-warning" />
                <h3 className="font-bold pf-text text-sm">Reply to User Ticket ({selectedTicket.user_email})</h3>
              </div>
              <button onClick={() => setSelectedTicket(null)} className="pf-text-muted hover:pf-text">✕</button>
            </div>

            <div className="p-3 rounded-xl bg-surface-muted border border-border-subtle text-xs space-y-1">
              <p className="font-bold text-warning">Subject: {selectedTicket.subject}</p>
              <p className="pf-text-muted">User Query: "{selectedTicket.message}"</p>
            </div>

            {replySuccessMsg && (
              <div className="p-3 rounded-xl bg-success-muted border border-success-border text-success text-xs font-mono">
                {replySuccessMsg}
              </div>
            )}

            <form onSubmit={handleSendTicketReply} className="space-y-4">
              <div>
                <label className="block text-xs pf-text-muted mb-1 font-mono">Admin Reply Message *</label>
                <textarea
                  required
                  rows={4}
                  value={replyMessage}
                  onChange={(e) => setReplyMessage(e.target.value)}
                  placeholder="Type your response to the user... (This will be sent via email from support@pocketfi.in and added to in-app notifications)"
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
                  <span>{replying ? 'Sending Email...' : 'Send Email Reply & Notify User'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

        </>
      )}

      {adminTab === 'users' && (
        <>
      {/* USER MANAGEMENT & DATA RESET LIST */}
      <GlassCard elevated>
        <div className="border-b border-border-subtle pb-4 mb-4">
          <h3 className="text-base font-bold pf-text">Users</h3>
        </div>

        <div className="lg:hidden space-y-2">
          {users.map((u) => (
            <div key={u.id} className={`${mobileCard()} space-y-2`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold pf-text truncate">{u.name}</p>
                  <p className="text-[10px] pf-text-muted font-mono truncate">{u.email}</p>
                </div>
                {u.is_admin ? (
                  <span className="px-2 py-0.5 rounded bg-ai-muted border border-ai-border text-ai text-[10px] border border-ai-border">Admin</span>
                ) : (
                  <span className="px-2 py-0.5 rounded bg-white/10 text-slate-300 text-[10px]">User</span>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenResetModal(u)}
                  className="flex-1 rounded-xl bg-warning-muted text-warning border border-warning-border py-2.5 text-xs font-bold touch-manipulation min-h-[44px] flex items-center justify-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!u.user_id) return
                    if (window.confirm(`Permanently delete user '${u.name}'?`)) {
                      try {
                        await deleteAdminUser(u.user_id)
                        await loadAdminData()
                      } catch (err: any) {
                        alert(err.response?.data?.detail || 'Failed to delete user.')
                      }
                    }
                  }}
                  className="flex-1 rounded-xl bg-danger-muted text-danger border border-danger-border py-2.5 text-xs font-bold touch-manipulation min-h-[44px] flex items-center justify-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-subtle pf-text-muted uppercase font-mono">
              <tr>
                <th className="pb-3">User Name & ID</th>
                <th className="pb-3">Email Address</th>
                <th className="pb-3">Role</th>
                <th className="pb-3 text-right">Compact Action Icon</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-sans">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 font-bold pf-text">
                    <div>{u.name}</div>
                    <div className="text-[10px] pf-text-muted font-mono truncate max-w-[180px]">{u.user_id}</div>
                  </td>
                  <td className="py-3 font-mono text-slate-300">{u.email}</td>
                  <td className="py-3 font-mono">
                    {u.is_admin ? (
                      <span className="px-2 py-0.5 rounded bg-ai-muted border border-ai-border text-ai text-[10px] border border-ai-border">
                        Admin
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-white/10 text-slate-300 text-[10px]">
                        User
                      </span>
                    )}
                  </td>
                  <td className="py-3 text-right flex items-center justify-end gap-2">
                    <button
                      onClick={() => handleOpenResetModal(u)}
                      className="p-2 rounded-xl bg-warning-muted text-warning hover:bg-amber-500 hover:text-black transition-all border border-warning-border inline-flex items-center justify-center"
                      title="Reset User Ledger & Holdings"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                    <button
                      onClick={async () => {
                        if (!u.user_id) return
                        if (window.confirm(`Are you sure you want to PERMANENTLY DELETE user '${u.name}' and all associated database records?`)) {
                          try {
                            await deleteAdminUser(u.user_id)
                            await loadAdminData()
                          } catch (err: any) {
                            alert(err.response?.data?.detail || 'Failed to delete user.')
                          }
                        }
                      }}
                      className="p-2 rounded-xl bg-danger-muted text-danger hover:bg-rose-500 hover:text-white transition-all border border-danger-border inline-flex items-center justify-center"
                      title="Permanently Delete User Profile & Data"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* RESET USER DATA MODAL */}
      {showResetModal && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-md p-6 rounded-2xl bg-[#1c1c1e] border border-danger-border shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-danger">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-bold pf-text text-base">Reset All User Data</h3>
            </div>

            <p className="text-xs pf-text-muted leading-relaxed">
              This will permanently delete all ledger entries, accounts, assets, liabilities, goals, budgets, and notifications for{' '}
              <strong className="pf-text">{selectedUser.name}</strong> ({selectedUser.email}).
              Profile login is kept, but onboarding and salary settings will be cleared.
            </p>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-danger-muted border border-danger-border border border-danger-border text-danger text-xs font-mono">
                {errorMsg}
              </div>
            )}

            {successMsg && (
              <div className="p-3 rounded-xl bg-success-muted border border-success-border text-success text-xs font-mono flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowResetModal(false)}
                className="px-4 py-2 rounded-xl bg-white/10 pf-text text-xs font-bold hover:bg-white/20"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmResetData}
                disabled={resetting}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-500 transition-all shadow-lg flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{resetting ? 'Resetting Data...' : 'Confirm Reset Data'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  )
}
