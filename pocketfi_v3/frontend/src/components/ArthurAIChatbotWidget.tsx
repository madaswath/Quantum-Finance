import React, { useState, useEffect, useRef } from 'react'
import { Bot, Send, Sparkles, User, X, Lock } from 'lucide-react'
import { chatArthurAI, fetchCurrentProfile } from '../services/api'
import { ThemePreset } from '../types'
import { cn } from '../utils/cn'
import { FormattedMarkdown } from './FormattedMarkdown'
import { ArthurStructuredMessage } from './arthur/ArthurStructuredMessage'
import { ArthurProposalReview, type ArthurProposal } from '../domains/arthur'
import { usePremiumAccess } from '../core/billing/usePremiumAccess'
import { openUpgradeModal } from './billing/BillingShell'
import { OPEN_ARTHUR_EVENT } from '../utils/arthurEvents'

interface Message {
  id: string
  sender: 'user' | 'arthur'
  text: string
  timestamp: string
  proposals?: ArthurProposal[]
}

const ARTHUR_DISCLAIMER =
  'Disclaimer: Arthur AI provides general financial education based on your profile only. This is not legal, tax, or investment advice.'

const WELCOME_MESSAGE =
  'Hello! I am Arthur, your AI financial assistant powered by Groq. I can answer questions using **your** PocketFi profile — income, budgets, goals, accounts, and spending. How can I help today?'

export const ArthurAIChatbotWidget: React.FC<{ theme?: ThemePreset }> = ({ theme = 'dark' }) => {
  const isLight = theme === 'light'
  const { isPremium, billing } = usePremiumAccess()
  const arthurMeter = (billing.entitlements?.meters as Record<string, { used?: number; limit?: number | null }> | undefined)?.arthur_ai
  const arthurLocked = !isPremium && arthurMeter?.limit != null && (arthurMeter.used ?? 0) >= arthurMeter.limit
  const [isOpen, setIsOpen] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [sending, setSending] = useState(false)
  const [userProfile, setUserProfile] = useState<any>(null)

  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      sender: 'arthur',
      text: WELCOME_MESSAGE,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ])

  const chatEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetchCurrentProfile()
      .then(prof => setUserProfile(prof))
      .catch(() => null)
  }, [])

  useEffect(() => {
    if (isOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isOpen])

  useEffect(() => {
    const openFromNav = () => setIsOpen(true)
    window.addEventListener(OPEN_ARTHUR_EVENT, openFromNav)
    return () => window.removeEventListener(OPEN_ARTHUR_EVENT, openFromNav)
  }, [])

  const handleSendPrompt = async (textToSend: string) => {
    if (!textToSend.trim() || sending) return
    if (arthurLocked) {
      openUpgradeModal()
      return
    }

    const userMsg: Message = {
      id: Date.now().toString(),
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }

    setMessages(prev => [...prev, userMsg])
    setPrompt('')
    setSending(true)

    try {
      const res = await chatArthurAI(textToSend)
      const replyText = res.response || res.reply || 'Here is your fiduciary recommendation.'

      const arthurMsg: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'arthur',
        text: replyText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        proposals: Array.isArray(res.proposals) ? res.proposals : [],
      }
      setMessages(prev => [...prev, arthurMsg])
    } catch (e) {
      const errMsg =
        (e as any)?.response?.data?.detail ||
        'Arthur AI is temporarily unavailable. Please try again shortly.'
      const fallbackMsg: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'arthur',
        text: `${errMsg}\n\n${ARTHUR_DISCLAIMER}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
      setMessages(prev => [...prev, fallbackMsg])
    } finally {
      setSending(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    handleSendPrompt(prompt)
  }

  const quickPrompts = [
    'Analyze my monthly surplus and investment plan',
    'How close am I to my Standard FIRE target?',
    'Review my budget vs actual spending',
    'Suggest tax-saving optimizations'
  ]

  const monthlyInflow = (userProfile as any)?.monthly_take_home || 350000

  return (
    <div
      className={cn('arthur-chat-root relative font-sans', isLight && 'arthur-chat-root--light')}
      data-theme={theme}
    >
      {isOpen && (
        <div
          className="arthur-chat-panel absolute bottom-full right-0 mb-2.5 w-[calc(100vw-2rem)] max-w-[420px] sm:w-[420px] h-[min(70vh,520px)] rounded-3xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-200 border shadow-2xl z-50"
          role="dialog"
          aria-label="Arthur AI chat"
        >
          <div className="arthur-chat-panel-header p-4 border-b flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="arthur-chat-avatar p-2 rounded-xl border">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="arthur-chat-title font-bold text-sm">Arthur AI Advisor</h3>
                  <span className="arthur-chat-badge px-2 py-0.5 rounded-full text-[9px] font-mono font-bold border">
                    GROQ · YOUR DATA ONLY
                  </span>
                </div>
                <p className="arthur-chat-subtitle text-[11px] font-mono">
                  {(userProfile as any)?.name ? `${(userProfile as any).name} · ` : ''}
                  Inflow ₹{monthlyInflow.toLocaleString('en-IN')}/mo
                  {!isPremium && arthurMeter?.limit != null
                    ? ` · ${arthurMeter.used ?? 0}/${arthurMeter.limit} chats`
                    : ''}
                </p>
              </div>
            </div>

            <button
              onClick={() => setIsOpen(false)}
              className="arthur-chat-close p-1.5 rounded-xl transition-colors"
              aria-label="Close Arthur chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!isPremium && arthurMeter?.limit != null && (
            <div className="px-4 py-2 bg-surface-muted/50 border-b border-border/50 text-[10px]">
              <div className="flex items-center justify-between font-mono mb-1">
                <span className="text-text-muted">Arthur AI Quota</span>
                <span className={`font-semibold ${arthurLocked ? 'text-expense' : ((arthurMeter.used ?? 0) / arthurMeter.limit) >= 0.8 ? 'text-warning' : 'text-brand'}`}>
                  {arthurMeter.used ?? 0} / {arthurMeter.limit} chats used
                </span>
              </div>
              <div className="h-1.5 w-full bg-border rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    arthurLocked
                      ? 'bg-expense'
                      : ((arthurMeter.used ?? 0) / arthurMeter.limit) >= 0.8
                      ? 'bg-warning'
                      : 'bg-brand'
                  }`}
                  style={{ width: `${Math.min(100, Math.round(((arthurMeter.used ?? 0) / arthurMeter.limit) * 100))}%` }}
                />
              </div>
              {!arthurLocked && ((arthurMeter.used ?? 0) / arthurMeter.limit) >= 0.8 && (
                <p className="mt-1 text-warning font-sans">Arthur usage is getting close to the quota limit.</p>
              )}
            </div>
          )}

          <div className="arthur-chat-messages flex-1 overflow-y-auto p-4 space-y-3 font-sans text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex items-start gap-2.5 ${m.sender === 'user' ? 'flex-row-reverse' : ''}`}
              >
                <div
                  className={cn(
                    'arthur-chat-avatar-chip w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 text-xs font-bold',
                    m.sender === 'user' ? 'arthur-chat-avatar-chip--user' : 'arthur-chat-avatar-chip--arthur',
                  )}
                >
                  {m.sender === 'user' ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                </div>

                <div
                  className={cn(
                    'arthur-chat-bubble p-3 rounded-2xl max-w-[82%] leading-relaxed',
                    m.sender === 'user' ? 'arthur-chat-bubble--user rounded-tr-none' : 'arthur-chat-bubble--arthur rounded-tl-none',
                  )}
                >
                  {m.sender === 'arthur' ? <ArthurStructuredMessage text={m.text} /> : <FormattedMarkdown content={m.text} />}
                  {m.sender === 'arthur' &&
                    m.proposals?.map((proposal) => (
                      <ArthurProposalReview
                        key={proposal.proposal_id}
                        proposal={proposal}
                        onApplied={() =>
                          setMessages((prev) =>
                            prev.map((msg) =>
                              msg.id === m.id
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
                  <span className="arthur-chat-time block mt-1 text-[9px] font-mono text-right">
                    {m.timestamp}
                  </span>
                </div>
              </div>
            ))}

            {sending && (
              <div className="arthur-chat-thinking flex items-center gap-2 text-xs font-mono italic p-2">
                <Sparkles className="w-3.5 h-3.5 animate-spin" />
                <span>Arthur is analyzing user profile & financial context...</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <div className="arthur-chat-prompts px-3 py-2 border-t flex flex-wrap gap-1.5 overflow-x-auto">
            {quickPrompts.map((qp, idx) => (
              <button
                key={idx}
                onClick={() => handleSendPrompt(qp)}
                disabled={arthurLocked}
                className="arthur-chat-prompt-chip px-2.5 py-1 rounded-full text-[10px] border transition-all whitespace-nowrap disabled:opacity-40"
              >
                {qp}
              </button>
            ))}
          </div>

          {arthurLocked ? (
            <div className="arthur-chat-input-row p-3 border-t">
              <button
                type="button"
                onClick={() => openUpgradeModal()}
                className="w-full rounded-xl border border-ai-border bg-ai-muted px-3 py-3 text-xs font-bold text-ai flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                Monthly Arthur limit reached — upgrade for 100+ chats
              </button>
            </div>
          ) : (
          <form onSubmit={handleSubmit} className="arthur-chat-input-row p-3 border-t flex gap-2">
            <p className="sr-only">{ARTHUR_DISCLAIMER}</p>
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask Arthur AI about your finances..."
              className="arthur-chat-input flex-1 px-3 py-2 rounded-xl border text-xs focus:outline-none font-sans"
            />
            <button
              type="submit"
              disabled={sending || !prompt.trim()}
              className="arthur-chat-send p-2.5 rounded-xl disabled:opacity-50 font-bold transition-all shadow-lg flex items-center justify-center"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
          )}
        </div>
      )}

      <button
        onClick={() => setIsOpen(!isOpen)}
        title="Chat with Arthur AI Fiduciary Advisor"
        aria-expanded={isOpen}
        aria-label="Open Arthur AI chat"
        className={cn(
          'arthur-chat-fab group p-3.5 rounded-full transition-colors duration-200 flex items-center justify-center border min-h-[56px] min-w-[56px]',
          isOpen && 'arthur-chat-fab--open',
          isLight
            ? isOpen
              ? 'border-violet-400 ring-2 ring-violet-300/60 shadow-[0_8px_24px_-4px_rgba(124,58,237,0.5)]'
              : 'border-white/80 hover:border-brand shadow-[0_8px_28px_-4px_rgba(124,58,237,0.45)]'
            : isOpen
              ? 'bg-purple-600 border-purple-400 ring-2 ring-purple-400/50 shadow-2xl'
              : 'bg-gradient-to-tr from-purple-900 via-cyan-900 to-purple-950 border-ai-border hover:border-brand shadow-2xl',
        )}
      >
        <div className="relative flex items-center justify-center">
          <Bot
            className={cn(
              'arthur-chat-fab-icon w-6 h-6 transition-colors',
              isLight ? 'text-white group-hover:text-cyan-50' : 'text-brand group-hover:pf-text',
            )}
          />
          {!isOpen && (
            <>
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping opacity-75" />
              <span
                className={cn(
                  'absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-500 rounded-full',
                  isLight ? 'ring-2 ring-white' : '',
                )}
              />
            </>
          )}
        </div>
      </button>
    </div>
  )
}
