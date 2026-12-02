// The page the emailed reset link opens (route: /reset-password).
// Put it at the same folder depth as your login pages (e.g. src/Pages/Auth/ResetPassword.jsx),
// or change the ../../Data import below to match where you put it.
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  endSession,
  getCurrentUser,
  getPasswordChecks,
  initAuth,
  resetPassword,
  subscribeToUser,
  validateConfirmPassword,
  validatePassword,
} from '../../Data/Accounts.jsx'

const inputClass = (hasError, extra = '') =>
  `mt-2 w-full rounded-3xl border bg-white px-4 py-3 text-sm text-[#683B0D] outline-none focus:ring-2 ${extra} ${
    hasError
      ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
      : 'border-[#CACACA] focus:border-[#CEA74E] focus:ring-[#CEA74E]/40'
  }`

function Shell({ children }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#CACACA]/20 via-white to-[#CACACA]/20 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md rounded-[32px] bg-white p-8 shadow-2xl ring-1 ring-black/5 sm:p-10">
        {children}
      </div>
    </div>
  )
}

export default function ResetPassword() {
  const navigate = useNavigate()
  const [ready, setReady] = useState(false)
  const [user, setUser] = useState(getCurrentUser())
  // Supabase puts error details in the address when the link is expired or already used.
  const [linkError] = useState(() => /error(_code)?=/.test(window.location.hash))

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitAttempted, setSubmitAttempted] = useState(false)
  const [serverErrors, setServerErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    const stop = subscribeToUser((next) => { if (active) setUser(next) })
    initAuth().then(() => {
      if (!active) return
      setUser(getCurrentUser())
      setReady(true)
    })
    return () => {
      active = false
      stop()
    }
  }, [])

  if (!ready) {
    return (
      <Shell>
        <p className="text-sm text-[#989797]">Checking your reset link…</p>
      </Shell>
    )
  }

  if (!user || linkError) {
    return (
      <Shell>
        <p className="text-sm uppercase tracking-[0.25em] text-[#683B0D]">Reset password</p>
        <h1 className="mt-4 text-2xl font-semibold text-[#683B0D]">This link isn't valid anymore</h1>
        <p className="mt-3 text-sm leading-6 text-[#989797]">
          Reset links expire after a while and only work once. Go back to log in and choose
          “Forgot password?” to get a new one.
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <Link to="/guardian/login" className="rounded-full bg-[#683B0D] px-6 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#CEA74E]">
            Guardian log in
          </Link>
          <Link to="/provider/login" className="rounded-full border border-[#683B0D] px-6 py-3 text-center text-sm font-semibold text-[#683B0D] transition hover:border-[#CEA74E] hover:text-[#CEA74E]">
            Provider log in
          </Link>
        </div>
      </Shell>
    )
  }

  const context = { email: user.email, fullName: user.fullName }
  const checks = getPasswordChecks(password, context)
  const errors = {
    newPassword: validatePassword(password, context),
    confirmPassword: validateConfirmPassword(password, confirmPassword),
  }
  const shown = (field) => serverErrors[field] || (submitAttempted ? errors[field] : '')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitAttempted(true)
    setFormError('')
    const firstInvalid = ['newPassword', 'confirmPassword'].find((field) => errors[field])
    if (firstInvalid) {
      document.getElementById(`reset-${firstInvalid}`)?.focus()
      return
    }

    setSubmitting(true)
    const result = await resetPassword(password)
    setSubmitting(false)

    if (!result.ok) {
      setServerErrors(result.errors || {})
      if (!result.errors) setFormError(result.message || 'Something went wrong. Please try again.')
      return
    }

    // Sign out, then ask them to log in with the new password.
    endSession()
    navigate(`/${result.role}/login`, {
      replace: true,
      state: { notice: 'Your password was updated. Log in with your new password.' },
    })
  }

  return (
    <Shell>
      <p className="text-sm uppercase tracking-[0.25em] text-[#683B0D]">Reset password</p>
      <h1 className="mt-4 text-2xl font-semibold text-[#683B0D]">Choose a new password</h1>
      <p className="mt-3 text-sm text-[#989797]">
        For <strong className="text-[#683B0D]">{user.email}</strong>
      </p>

      <form className="mt-6 space-y-5" onSubmit={handleSubmit} noValidate>
        {formError && (
          <div role="alert" className="rounded-3xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {formError}
          </div>
        )}

        <div>
          <label htmlFor="reset-newPassword" className="block text-sm font-semibold text-[#683B0D]">New password</label>
          <div className="relative">
            <input
              id="reset-newPassword"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(event) => { setPassword(event.target.value); setServerErrors({}); setFormError('') }}
              aria-invalid={Boolean(shown('newPassword'))}
              aria-describedby="reset-password-rules"
              placeholder="Create a new password"
              className={inputClass(shown('newPassword'), 'pr-16')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#989797] hover:text-[#683B0D]"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          <ul id="reset-password-rules" className="mt-3 grid gap-1 text-xs sm:grid-cols-2">
            {checks.map((check) => (
              <li key={check.id} className={check.ok ? 'text-green-700' : 'text-[#989797]'}>
                <span aria-hidden="true">{check.ok ? '✓' : '○'}</span> {check.label}
              </li>
            ))}
          </ul>
          {shown('newPassword') && (
            <p role="alert" className="mt-2 text-xs font-medium text-red-600">{shown('newPassword')}</p>
          )}
        </div>

        <div>
          <label htmlFor="reset-confirmPassword" className="block text-sm font-semibold text-[#683B0D]">Confirm new password</label>
          <input
            id="reset-confirmPassword"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => { setConfirmPassword(event.target.value); setFormError('') }}
            aria-invalid={Boolean(shown('confirmPassword'))}
            placeholder="Re-enter password"
            className={inputClass(shown('confirmPassword'))}
          />
          {shown('confirmPassword') && (
            <p role="alert" className="mt-2 text-xs font-medium text-red-600">{shown('confirmPassword')}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-[#683B0D] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#CEA74E] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Saving…' : 'Save new password'}
        </button>
      </form>
    </Shell>
  )
}