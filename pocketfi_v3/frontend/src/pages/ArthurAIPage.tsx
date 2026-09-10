import React, { useState, useEffect } from 'react'
import { Bot, Send, Sparkles, User, ShieldCheck } from 'lucide-react'
import { chatArthurAI, fetchCurrentProfile } from '../services/api'
import { ThemePreset } from '../types'
import { ArthurQuotaMeter } from '../components/arthur/ArthurQuotaMeter'
import { ArthurStructuredMessage } from '../components/arthur/ArthurStructuredMessage'
import { ArthurProposalReview, type ArthurProposal } from '../domains/arthur'
import { usePremiumAccess } from '../core/billing/usePremiumAccess'
import { openUpgradeModal } from '../components/billing/BillingShell'

interface Message {
  sender: 'user' | 'arthur'
  text: string
  proposals?: ArthurProposal[]
}

const ARTHUR_DISCLAIMER =
  'Disclaimer: Arthur AI uses Groq and answers using your PocketFi profile only. This is not legal, tax, or investment advice.'

export const ArthurAIPage: React.FC<{ theme?: ThemePreset }> = () => {
  const { isPremium, billing } = usePremiumAccess()
  const arthurMeter = (billing.entitlements?.meters as Record<string, { used?: number; limit?: number | null }> | undefined)?.arthur_ai
  const arthurLocked = !isPremium && arthurMeter?.limit != null && (arthurMeter.used ?? 0) >= arthurMeter.limit

  const [profile, setProfile] = useState<any>(null)
  const [messages, setMessages] = useState<Message[]>([
    {
      sender: 'arthur',
      text:
        'GUARDRAIL: This is educational guidance based on your profile, not financial advice.\n\nHello! I am Arthur. Ask me about budgets, goals, net worth, or spending — I only use your logged-in profile data.',
    },
  ])
  const [prompt, setPrompt] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    fetchCurrentProfile()
      .then(setProfile)
      .catch(() => null)
  }, [])

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!prompt.trim() || sending) return
    if (arthurLocked) {
      openUpgradeModal()
      return
    }

    const userText = prompt
    setMessages((prev) => [...prev, { sender: 'user', text: userText }])
    setPrompt('')
    setSending(true)

    try {
      const res = await chatArthurAI(userText)
      setMessages((prev) => [
        ...prev,
        {
          sender: 'arthur',
          text: res.response || res.reply || '',
          proposals: Array.isArray(res.proposals) ? res.proposals : [],
        },
      ])
    } catch (err) {
      const detail = (err as any)?.response?.data?.detail || 'Arthur AI is temporarily unavailable.'
      setMessages((prev) => [...prev, { sender: 'arthur', text: `${detail}\n\n${ARTHUR_DISCLAIMER}` }])
    } finally {
      setSending(false)
    }
  }

  const displayName = profile?.name || 'your profile'

  return (
    <div className="mobile-page space-y-4 lg:space-y-6 pb-24 lg:pb-6">
      <div className="pf-arthur-surface rounded-2xl p-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-ai text-ai-fg">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold pf-text">Arthur AI</h2>
            <p className="text-xs pf-text-muted">Profile: {displayName}</p>
          </div>
        </div>
      </div>

      <ArthurQuotaMeter />

      <div className="pf-surface-card rounded-2xl border border-border-subtle p-3">
        <div className="flex items-start gap-2 text-xs pf-text-muted">
          <ShieldCheck className="w-4 h-4 text-brand flex-shrink-0 mt-0.5" />
          <p>{ARTHUR_DISCLAIMER}</p>
        </div>
      </div>

      <div className="pf-surface-card rounded-2xl border border-border-subtle min-h-[420px] flex flex-col">
        <div className="overflow-y-auto space-y-4 p-4 flex-1">
          {messages.map((m, i) => (
            <div key={i} className={`flex items-start gap-3 ${m.sender === 'user' ? 'flex-row-reverse' : ''}`}>
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${
                  m.sender === 'user' ? 'bg-brand text-brand-fg' : 'bg-ai text-ai-fg'
                }`}
              >
                {m.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>
              <div
                className={`p-3.5 rounded-2xl max-w-[85%] text-xs leading-relaxed border ${
                  m.sender === 'user'
                    ? 'bg-brand-bg border-brand-border pf-text'
                    : 'bg-surface-muted border-border-subtle pf-text-secondary'
                }`}
              >
                {m.sender === 'arthur' ? <ArthurStructuredMessage text={m.text} /> : m.text}
                {m.sender === 'arthur' && m.proposals?.map((proposal) => (
                  <ArthurProposalReview
                    key={proposal.proposal_id}
                    proposal={proposal}
                    onApplied={() =>
                      setMessages((prev) =>
                        prev.map((msg, idx) =>
                          idx === i
                            ? {
                                ...msg,
                                text: `${msg.text}\n\nGUARDRAIL: Change confirmed and applied to your ledger.`,
                                proposals: [],
                              }
                            : msg,
                        ),
                      )
                    }
                  />
                ))}
              </div>
            </div>
          ))}
          {sending && (
            <div className="flex items-center gap-2 text-xs text-ai font-mono italic">
              <Sparkles className="w-4 h-4 animate-spin" />
              <span>Arthur is reviewing your profile…</span>
            </div>
          )}
        </div>

        <form onSubmit={handleSend} className="sticky bottom-0 border-t border-border-subtle p-3 bg-surface flex gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask Arthur about your money…"
            className="flex-1 p-3 rounded-xl bg-surface-muted border border-border-subtle text-xs pf-text placeholder:pf-text-muted focus:outline-none focus:border-brand min-h-[44px]"
          />
          <button
            type="submit"
            disabled={sending || !prompt.trim() || arthurLocked}
            className="px-4 py-3 rounded-xl bg-brand text-brand-fg font-bold text-xs min-h-[44px] min-w-[44px] disabled:opacity-50"
            aria-label="Send"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  )
}
