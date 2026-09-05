import React, { useState, useEffect } from 'react'
import { GlassCard } from '../components/GlassCard'
import { Bot, Send, Sparkles, User, ShieldCheck } from 'lucide-react'
import { chatArthurAI, fetchCurrentProfile } from '../services/api'
import { FormattedMarkdown } from '../components/FormattedMarkdown'
import { ThemePreset } from '../types'

interface Message {
  sender: 'user' | 'arthur'
  text: string
}

const ARTHUR_DISCLAIMER =
  'Disclaimer: Arthur AI uses Groq and answers using your PocketFi profile only. This is not legal, tax, or investment advice.'

export const ArthurAIPage: React.FC<{ theme?: ThemePreset }> = ({ theme = 'dark' }) => {
  const [profile, setProfile] = useState<any>(null)
  const [messages, setMessages] = useState<Message[]>([
    {
      sender: 'arthur',
      text:
        'Hello! I am Arthur, your AI financial assistant. Ask me about your budgets, goals, net worth, or spending — I only use your logged-in profile data.',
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

    const userText = prompt
    setMessages((prev) => [...prev, { sender: 'user', text: userText }])
    setPrompt('')
    setSending(true)

    try {
      const res = await chatArthurAI(userText)
      setMessages((prev) => [...prev, { sender: 'arthur', text: res.response || res.reply || '' }])
    } catch (err) {
      const detail = (err as any)?.response?.data?.detail || 'Arthur AI is temporarily unavailable.'
      setMessages((prev) => [...prev, { sender: 'arthur', text: `${detail}\n\n${ARTHUR_DISCLAIMER}` }])
    } finally {
      setSending(false)
    }
  }

  const displayName = profile?.name || 'your profile'
  const monthlyInflow = profile?.monthly_take_home || 0

  return (
    <div className="mobile-page space-y-4 lg:space-y-6">
      <GlassCard elevated className="bg-gradient-to-r from-purple-500/10 via-cyan-500/10 to-transparent border-purple-500/20">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-purple-500/20 border border-purple-500/30 text-purple-400">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Arthur AI Advisor</h2>
            <p className="text-xs text-[#86868b]">
              Groq-powered · Context: {displayName}
              {monthlyInflow ? ` · ₹${Number(monthlyInflow).toLocaleString('en-IN')}/mo inflow` : ''}
            </p>
          </div>
        </div>
      </GlassCard>

      <GlassCard className="border-cyan-500/20 bg-cyan-500/5">
        <div className="flex items-start gap-2 text-xs text-[#86868b]">
          <ShieldCheck className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
          <p>{ARTHUR_DISCLAIMER}</p>
        </div>
      </GlassCard>

      <GlassCard className="h-[450px] flex flex-col justify-between">
        <div className="overflow-y-auto space-y-4 p-2 pr-4 flex-1">
          {messages.map((m, i) => (
            <div
              key={i}
              className={`flex items-start gap-3 ${m.sender === 'user' ? 'flex-row-reverse' : ''}`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${
                  m.sender === 'user' ? 'bg-cyan-500 text-black' : 'bg-purple-600 text-white'
                }`}
              >
                {m.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              <div
                className={`p-3.5 rounded-2xl max-w-[80%] text-xs leading-relaxed ${
                  m.sender === 'user'
                    ? 'bg-cyan-500/20 border border-cyan-500/30 text-white'
                    : 'bg-white/[0.04] border border-white/10 text-slate-200'
                }`}
              >
                <FormattedMarkdown content={m.text} />
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-purple-300 font-mono italic">
              <Sparkles className="w-4 h-4 animate-spin" />
              <span>Arthur is reviewing your profile via Groq...</span>
            </div>
          )}
        </div>

        <form onSubmit={handleSend} className="mt-4 flex gap-2 border-t border-white/10 pt-4">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask Arthur about your budgets, goals, or investments..."
            className="flex-1 p-3 rounded-xl bg-white/[0.06] border border-white/10 text-xs text-white placeholder-[#86868b] focus:outline-none focus:border-cyanAccent"
          />
          <button
            type="submit"
            disabled={sending || !prompt.trim()}
            className="px-5 py-3 rounded-xl bg-cyanAccent hover:bg-cyan-300 text-black font-bold text-xs transition-all flex items-center gap-2"
          >
            <Send className="w-4 h-4" />
            <span>Send</span>
          </button>
        </form>
      </GlassCard>
    </div>
  )
}
