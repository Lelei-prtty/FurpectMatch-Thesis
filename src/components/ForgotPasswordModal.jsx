// Put this file in src/components/ForgotPasswordModal.jsx (same folder as TermsModal.jsx).
// Shared by the guardian and provider login pages.
import { useEffect, useState } from 'react'
import { requestPasswordReset, validateEmail } from '../Data/Accounts.jsx'

const RESEND_SECONDS = 60 // matches Supabase's own limit of one reset email per minute

export default function ForgotPasswordModal({ role = 'guardian', onClose }) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return undefined
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const send = async (event) => {
    event?.preventDefault()
    if (submitting || cooldown > 0) return
    const emailError = validateEmail(email)
    if (emailError) {
      setError(emailError)
      return
    }
    setError('')
    setSubmitting(true)
    const result = await requestPasswordReset(email)
    setSubmitting(false)
    if (!result.ok) {
      setError(result.errors?.email || result.message || 'Something went wrong. Please try again.')
      return
    }
    setSent(true)
    setCooldown(RESEND_SECONDS)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="forgot-title"
        className="w-full max-w-md rounded-[28px] bg-white p-8 shadow-2xl ring-1 ring-black/5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.25em] text-[#683B0D]">
              {role === 'provider' ? 'Provider access' : 'Guardian access'}
            </p>
            <h2 id="forgot-title" className="mt-3 text-2xl font-semibold text-[#683B0D]">Reset your password</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xl leading-none text-[#989797] hover:text-[#683B0D]"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {sent ? (
          <>
            <div role="status" className="mt-4 rounded-3xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
              If an account exists for <strong>{email.trim()}</strong>, we sent a link to reset the password.
              It may take a minute, and it can land in your spam folder.
            </div>
            <button
              type="button"
              onClick={send}
              disabled={submitting || cooldown > 0}
              className="mt-4 w-full text-sm font-semibold text-[#683B0D] hover:text-[#CEA74E] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {cooldown > 0 ? `Send again in ${cooldown}s` : submitting ? 'Sending…' : 'Send the link again'}
            </button>
            {error && <p role="alert" className="mt-2 text-center text-xs font-medium text-red-600">{error}</p>}
            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full rounded-full bg-[#683B0D] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#CEA74E]"
            >
              Back to log in
            </button>
          </>
        ) : (
          <form onSubmit={send} noValidate>
            <p className="mt-4 text-sm leading-6 text-[#989797]">
              Enter the email you registered with and we'll send you a link to choose a new password.
            </p>
            <label htmlFor="forgot-email" className="mt-5 block text-sm font-semibold text-[#683B0D]">Email</label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(event) => { setEmail(event.target.value); if (error) setError('') }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'forgot-email-error' : undefined}
              placeholder="you@example.com"
              className={`mt-2 w-full rounded-3xl border bg-white px-4 py-3 text-sm text-[#683B0D] outline-none focus:ring-2 ${
                error
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                  : 'border-[#CACACA] focus:border-[#CEA74E] focus:ring-[#CEA74E]/40'
              }`}
            />
            {error && (
              <p id="forgot-email-error" role="alert" className="mt-2 text-xs font-medium text-red-600">{error}</p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="mt-6 w-full rounded-full bg-[#683B0D] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#CEA74E] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Sending…' : 'Send reset link'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="mt-3 w-full text-sm font-semibold text-[#989797] hover:text-[#683B0D]"
            >
              Back to log in
            </button>
          </form>
        )}
      </div>
    </div>
  )
}