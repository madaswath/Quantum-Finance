import React, { useState } from 'react'
import { submitPublicContact } from '../../services/api'
import type { NavigateFn } from '../../routing/navigation'
import { PublicHero, PublicSection } from '../components/PublicUi'
import { PUBLIC_SUPPORT_EMAIL } from '../siteContext'
import { publicCalcButton, publicInputBlock } from '../publicPageClasses'

const CATEGORIES = ['Account', 'Billing', 'Technical issue', 'Data & Privacy', 'Feedback', 'Other'] as const

export const ContactPage: React.FC<{ navigate: NavigateFn }> = () => {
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
      setError(err.response?.data?.detail || 'We could not submit your request. Email support@pocketfi.in instead.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <PublicHero
        title="We're here to help."
        subtitle="Account, billing, privacy, and product questions all go to one address."
      />

      <PublicSection title="Write to us" subtitle="We reply from the same mailbox.">
        <div className="grid gap-12 lg:grid-cols-[16rem_1fr] lg:items-start">
          <aside>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] pf-text-muted">Mailing address</p>
            <a href={`mailto:${PUBLIC_SUPPORT_EMAIL}`} className="mt-3 block text-2xl font-semibold leading-tight text-brand hover:underline sm:text-3xl">
              {PUBLIC_SUPPORT_EMAIL}
            </a>
            <p className="mt-4 text-sm leading-relaxed pf-text-secondary">
              Support and billing use this address. Include the email on your PocketFi account.
            </p>
          </aside>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="font-medium pf-text-secondary">Name</span>
                <input required value={name} onChange={(e) => setName(e.target.value)} className={publicInputBlock} autoComplete="name" />
              </label>
              <label className="block text-sm">
                <span className="font-medium pf-text-secondary">Email</span>
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={publicInputBlock} autoComplete="email" />
              </label>
            </div>
            <label className="block text-sm">
              <span className="font-medium pf-text-secondary">What is this about?</span>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={publicInputBlock}>
                {CATEGORIES.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="font-medium pf-text-secondary">Subject</span>
              <input required value={subject} onChange={(e) => setSubject(e.target.value)} className={publicInputBlock} />
            </label>
            <label className="block text-sm">
              <span className="font-medium pf-text-secondary">Message</span>
              <textarea required rows={5} value={message} onChange={(e) => setMessage(e.target.value)} className={publicInputBlock} />
            </label>
            {success && <p className="text-sm text-success" role="status">{success}</p>}
            {error && <p className="text-sm text-danger" role="alert">{error}</p>}
            <button type="submit" disabled={loading} className={publicCalcButton}>
              {loading ? 'Sending…' : 'Send message'}
            </button>
          </form>
        </div>
      </PublicSection>
    </>
  )
}
