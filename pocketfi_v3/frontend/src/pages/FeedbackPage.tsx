import React, { useEffect, useState } from 'react'
import { CheckCircle2, LifeBuoy, Loader2, MessageSquare, Send } from 'lucide-react'
import { GlassCard } from '../components/GlassCard'
import { createSupportTicket, fetchUserTickets } from '../services/api'
import { PF_FIELD, PF_LABEL, PF_SELECT } from '../utils/formClasses'

const FIELD_CLASS = PF_FIELD
const SELECT_CLASS = PF_SELECT
const LABEL_CLASS = PF_LABEL

export const FeedbackPage: React.FC = () => {
  const [userTickets, setUserTickets] = useState<any[]>([])
  const [ticketSubject, setTicketSubject] = useState('')
  const [ticketCategory, setTicketCategory] = useState('General Inquiry')
  const [ticketMessage, setTicketMessage] = useState('')
  const [submittingTicket, setSubmittingTicket] = useState(false)
  const [ticketSuccessMsg, setTicketSuccessMsg] = useState('')

  const loadTickets = async () => {
    try {
      const tData = await fetchUserTickets()
      setUserTickets(Array.isArray(tData) ? tData : [])
    } catch {
      setUserTickets([])
    }
  }

  useEffect(() => {
    void loadTickets()
  }, [])

  const handleCreateSupportTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmittingTicket(true)
    setTicketSuccessMsg('')
    try {
      const res = await createSupportTicket({
        subject: ticketSubject,
        category: ticketCategory,
        message: ticketMessage,
      })
      setTicketSuccessMsg(
        res.message || 'Support ticket created. Confirmation sent from support@pocketfi.in',
      )
      setTicketSubject('')
      setTicketMessage('')
      await loadTickets()
      setTimeout(() => setTicketSuccessMsg(''), 4000)
    } catch (err) {
      console.error(err)
    } finally {
      setSubmittingTicket(false)
    }
  }

  return (
    <div className="mobile-page max-w-3xl mx-auto pb-8 space-y-4 lg:space-y-6 font-sans">
      <div>
        <h1 className="text-lg font-extrabold pf-text flex items-center gap-2">
          <LifeBuoy className="w-5 h-5 text-brand" />
          Feedback
        </h1>
        <p className="text-xs pf-text-muted mt-0.5">
          Share feedback or open a support ticket — we reply from support@pocketfi.in
        </p>
      </div>

      <GlassCard elevated>
        {ticketSuccessMsg && (
          <div className="mb-4 p-3 rounded-xl bg-success-muted border border-success-border text-success text-xs flex items-center gap-2 font-mono">
            <CheckCircle2 className="w-4 h-4" />
            <span>{ticketSuccessMsg}</span>
          </div>
        )}

        <form onSubmit={handleCreateSupportTicket} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS}>Subject / topic *</label>
              <input
                type="text"
                required
                value={ticketSubject}
                onChange={(e) => setTicketSubject(e.target.value)}
                placeholder="e.g. Issue importing CSV"
                className={FIELD_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Category *</label>
              <select value={ticketCategory} onChange={(e) => setTicketCategory(e.target.value)} className={SELECT_CLASS}>
                <option value="General Inquiry">General Inquiry</option>
                <option value="Bug Report">Bug Report</option>
                <option value="Feature Request">Feature Request</option>
                <option value="Budgeting & FIRE Support">Budgeting & FIRE Support</option>
              </select>
            </div>
          </div>
          <div>
            <label className={LABEL_CLASS}>Message *</label>
            <textarea
              required
              rows={4}
              value={ticketMessage}
              onChange={(e) => setTicketMessage(e.target.value)}
              placeholder="Describe your query..."
              className={`${FIELD_CLASS} p-3 placeholder:pf-text-muted focus:outline-none focus:border-brand`}
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submittingTicket}
              className="px-6 py-2.5 rounded-xl bg-brand text-brand-foreground text-black text-sm font-bold hover:brightness-110 transition-all shadow-lg flex items-center gap-2 disabled:opacity-60"
            >
              {submittingTicket ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>{submittingTicket ? 'Submitting…' : 'Submit'}</span>
            </button>
          </div>
        </form>
      </GlassCard>

      <GlassCard elevated>
        <div className="border-b border-border-subtle pb-3 mb-4">
          <h2 className="text-sm font-bold pf-text uppercase tracking-wider font-mono">Your tickets</h2>
        </div>
        {userTickets.length === 0 ? (
          <p className="text-xs pf-text-muted font-mono py-4 text-center">No support tickets yet.</p>
        ) : (
          <div className="space-y-3">
            {userTickets.map((t) => (
              <div key={t.id} className="p-4 rounded-xl bg-surface-muted border border-border-subtle text-sm space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-brand">{t.subject}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] border ${
                      t.status === 'replied'
                        ? 'bg-success-muted border-success-border text-success'
                        : 'bg-danger-muted border-danger-border text-danger'
                    }`}
                  >
                    {t.status === 'replied' ? 'Replied' : 'Open'}
                  </span>
                </div>
                <p className="pf-text-secondary text-xs">{t.message}</p>
                {t.admin_response && (
                  <div className="p-3 rounded-xl bg-success-muted border border-success-border text-success space-y-1">
                    <p className="font-bold text-[11px] flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5" />
                      Admin reply
                    </p>
                    <p className="pf-text text-xs">{t.admin_response}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  )
}
