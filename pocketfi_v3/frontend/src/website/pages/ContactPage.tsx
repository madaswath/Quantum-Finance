import React, { useState } from 'react'
import { submitPublicContact } from '../../services/api'
import type { NavigateFn } from '../../routing/navigation'
import { PublicHero, PublicSection } from '../components/PublicUi'
import { siteEmail } from '../siteContext'

const CATEGORIES = ['Account', 'Billing', 'Technical issue', 'Data & Privacy', 'Feedback', 'Other'] as const

export const ContactPage: React.FC<{ navigate: NavigateFn }> = () => {
  const supportEmail = siteEmail('support')
  const billingEmail = siteEmail('billing')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [category, setCategory] = useState<string>('Account')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setSuccess('')
    setError('')
    try {
      const res = await submitPublicContact({ name, email, category, subject, message })
      setSuccess(res.message || 'Thanks. Your message has been received.')
      setName('')
      setEmail('')
      setSubject('')
      setMessage('')
      setCategory('Account')
    } catch (err: any) {
      setError(err.response?.data?.detail || 'We couldn\'t submit your request. Please try again or contact support directly.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <PublicHero title="We're here to help." subtitle="Reach our team for support, billing, privacy, or product feedback." />

      <PublicSection title="Contact channels">
        <div className="grid gap-4 md:grid-cols-2 max-w-3xl">
          <div className="rounded-xl border border-white/10 p-5">
            <h3 className="font-bold">General support</h3>
            <a href={`mailto:${supportEmail}`} className="mt-2 inline-block text-emerald-400 font-semibold">
              {supportEmail}
            </a>
          </div>
          <div className="rounded-xl border border-white/10 p-5">
            <h3 className="font-bold">Billing support</h3>
            <a href={`mailto:${billingEmail}`} className="mt-2 inline-block text-emerald-400 font-semibold">
              {billingEmail}
            </a>
          </div>
        </div>
      </PublicSection>

      <PublicSection title="Send a message">
        <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
          <label className="block text-sm">
            <span className="text-slate-300">Name</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm" />
          </label>
          <label className="block text-sm">
            <span className="text-slate-300">Email</span>
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm" />
          </label>
          <label className="block text-sm">
            <span className="text-slate-300">Category</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm">
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="text-slate-300">Subject</span>
            <input required value={subject} onChange={(e) => setSubject(e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm" />
          </label>
          <label className="block text-sm">
            <span className="text-slate-300">Message</span>
            <textarea required rows={5} value={message} onChange={(e) => setMessage(e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm" />
          </label>
          {success && <p className="text-sm text-emerald-400">{success}</p>}
          {error && <p className="text-sm text-rose-400">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-[#052e1a] disabled:opacity-60"
          >
            {loading ? 'Sending…' : 'Send Message'}
          </button>
        </form>
      </PublicSection>
    </>
  )
}
