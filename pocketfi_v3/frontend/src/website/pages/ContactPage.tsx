import React, { useState } from 'react'
import { submitPublicContact } from '../../services/api'
import type { NavigateFn } from '../../routing/navigation'
import { PublicHero, PublicSection } from '../components/PublicUi'
import { siteEmail } from '../siteContext'
import { publicCalcButton, publicInputBlock, publicInsetCard } from '../publicPageClasses'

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
          <div className={publicInsetCard}>
            <h3 className="font-semibold pf-text">General support</h3>
            <a href={`mailto:${supportEmail}`} className="mt-2 inline-block text-brand font-medium hover:text-brand-hover">
              {supportEmail}
            </a>
          </div>
          <div className={publicInsetCard}>
            <h3 className="font-semibold pf-text">Billing support</h3>
            <a href={`mailto:${billingEmail}`} className="mt-2 inline-block text-brand font-medium hover:text-brand-hover">
              {billingEmail}
            </a>
          </div>
        </div>
      </PublicSection>

      <PublicSection title="Send a message">
        <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
          <label className="block text-sm">
            <span className="pf-text-secondary">Name</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} className={publicInputBlock} />
          </label>
          <label className="block text-sm">
            <span className="pf-text-secondary">Email</span>
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={publicInputBlock} />
          </label>
          <label className="block text-sm">
            <span className="pf-text-secondary">Category</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={publicInputBlock}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="pf-text-secondary">Subject</span>
            <input required value={subject} onChange={(e) => setSubject(e.target.value)} className={publicInputBlock} />
          </label>
          <label className="block text-sm">
            <span className="pf-text-secondary">Message</span>
            <textarea required rows={5} value={message} onChange={(e) => setMessage(e.target.value)} className={publicInputBlock} />
          </label>
          {success && <p className="text-sm text-success">{success}</p>}
          {error && <p className="text-sm text-danger">{error}</p>}
          <button type="submit" disabled={loading} className={publicCalcButton}>
            {loading ? 'Sending…' : 'Send Message'}
          </button>
        </form>
      </PublicSection>
    </>
  )
}
