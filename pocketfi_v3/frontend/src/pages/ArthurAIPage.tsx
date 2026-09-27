import React, { useState, useEffect, useCallback } from 'react'
import { Bot, Send, Sparkles, User } from 'lucide-react'
import { chatArthurAI, fetchCurrentProfile } from '../services/api'
import { ThemePreset } from '../types'
import { ArthurQuotaMeter } from '../components/arthur/ArthurQuotaMeter'
import { ArthurStructuredMessage } from '../components/arthur/ArthurStructuredMessage'
import { ArthurMessageProposals } from '../components/arthur/ArthurMessageProposals'
import { usePremiumAccess } from '../core/billing/usePremiumAccess'
import { openUpgradeModal } from '../components/billing/BillingShell'
import { ARTHUR_QUICK_PROMPTS, buildArthurWelcomeText } from '../utils/arthurChat'

interface Message {
  id: string
  sender: 'user' | 'arthur'
  text: string
  proposals?: unknown[]
}

const ARTHUR_FOOTER_NOTE =
  'Guardrail: Arthur provides educational guidance from your PocketFi profile only — not legal, tax, or investment advice. Arthur does not execute transactions without your confirmation.'

export const ArthurAIPage: React.FC<{ theme?: ThemePreset }> = () => {
  const { isPremium, billing } = usePremiumAccess()
  const arthurMeter = (billing.entitlements?.meters as Record<string, { used?: number; limit?: number | null }> | undefined)?.arthur_ai
  const arthurLocked = !isPremium && arthurMeter?.limit != null && (arthurMeter.used ?? 0) >= arthurMeter.limit

  const [messages, setMessages] = useState<Message[]>([
    { id: 'welcome', sender: 'arthur', text: buildArthurWelcomeText(null) },
  ])
  const [prompt, setPrompt] = useState('')
  const [sending, setSending] = useState(false)
  const [hiddenPrompts, setHiddenPrompts] = useState<Set<string>>(new Set())

  const loadWelcome = useCallback(() => {
    fetchCurrentProfile()
      .then((prof) => {
        const text = buildArthurWelcomeText(prof)
        setMessages((prev) => {
          if (prev.length === 0) return [{ id: 'welcome', sender: 'arthur', text }]
          if (prev[0]?.id === 'welcome' && prev[0]?.sender === 'arthur') {
            return [{ ...prev[0], text }, ...prev.slice(1)]
          }
          return prev
        })
      })
      .catch(() => null)
  }, [])

  useEffect(() => {
    loadWelcome()
  }, [loadWelcome])

  const settleProposalsForMessage = (messageId: string) => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === messageId
          ? {
              ...msg,
              text: `${msg.text}\n\nDone — your change has been applied.`,
              proposals: [],
            }
          : msg,
      ),
    )
  }

  const sendText = async (userText: string) => {
    if (!userText.trim() || sending) return
    if (arthurLocked) {
      openUpgradeModal()
      return
    }

    setHiddenPrompts((prev) => new Set(prev).add(userText.trim()))
    const userId = Date.now().toString()
    setMessages((prev) => [...prev, { id: userId, sender: 'user', text: userText }])
    setPrompt('')
    setSending(true)

    try {
      const res = await chatArthurAI(userText)
      setMessages((prev) => [
        ...prev,
        {
          id: `${userId}-reply`,
          sender: 'arthur',
          text: res.response || res.reply || '',
          proposals: Array.isArray(res.proposals) ? res.proposals : [],
        },
      ])
    } catch (err) {
      const detail = (err as any)?.response?.data?.detail || 'Arthur AI is temporarily unavailable.'
      setMessages((prev) => [...prev, { id: `${userId}-err`, sender: 'arthur', text: detail }])
    } finally {
      setSending(false)
    }
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    await sendText(prompt)
  }

  const visibleQuickPrompts = ARTHUR_QUICK_PROMPTS.filter((qp) => !hiddenPrompts.has(qp))

  return (
    <div className="mobile-page space-y-4 lg:space-y-6 lg:pb-6">
      <div className="flex items-center gap-2">
        <div className="p-2 rounded-xl bg-ai-muted border border-ai-border text-ai">
          <Bot className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-lg font-extrabold pf-text">Arthur AI</h1>
          <p className="text-[11px] pf-text-muted">Financial assistant — your profile data only</p>
        </div>
      </div>

      <ArthurQuotaMeter />

      <div className="pf-surface-card rounded-2xl border border-border-subtle min-h-[420px] flex flex-col">
        <div className="overflow-y-auto space-y-4 p-4 flex-1">
          {messages.map((m) => (
            <div key={m.id} className={`flex items-start gap-3 ${m.sender === 'user' ? 'flex-row-reverse' : ''}`}>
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
                {m.sender === 'arthur' && m.proposals && m.proposals.length > 0 ? (
                  <ArthurMessageProposals
                    proposals={m.proposals}
                    messageId={m.id}
                    onProposalSettled={settleProposalsForMessage}
                  />
                ) : null}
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

        {visibleQuickPrompts.length > 0 && (
          <div className="border-t border-border-subtle px-3 py-2 flex flex-wrap gap-1.5">
            {visibleQuickPrompts.map((qp) => (
              <button
                key={qp}
                type="button"
                disabled={arthurLocked || sending}
                onClick={() => sendText(qp)}
                className="rounded-full border border-border-subtle px-2.5 py-1 text-[10px] font-semibold pf-text hover:bg-surface-muted disabled:opacity-40"
              >
                {qp}
              </button>
            ))}
          </div>
        )}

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

        <div className="border-t border-border-subtle px-4 py-3 bg-surface-muted/50">
          <p className="text-[11px] leading-relaxed pf-text-muted">{ARTHUR_FOOTER_NOTE}</p>
        </div>
      </div>
    </div>
  )
}
