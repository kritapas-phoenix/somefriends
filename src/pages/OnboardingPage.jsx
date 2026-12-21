import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/auth'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/errors'
import { usernameProblem } from '../lib/username'
import AsyncButton from '../components/AsyncButton'
import Wordmark from '../components/Wordmark'

export default function OnboardingPage() {
  const { account, refreshAccount, signOut } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState(account.username ?? '')
  const [confirmAge, setConfirmAge] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (account.onboarded) return <Navigate to="/" replace />

  const trimmed = name.trim()
  const length = [...trimmed].length

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    const problem = usernameProblem(trimmed)
    if (problem) {
      setError(problem)
      return
    }
    if (!confirmAge) {
      setError('You must confirm you are 18 or older.')
      return
    }
    setSubmitting(true)
    const { error: rpcError } = await supabase.rpc('complete_onboarding', {
      p_username: trimmed,
      p_confirm_age: true,
    })
    if (rpcError) {
      setError(friendlyError(rpcError))
      setSubmitting(false)
      return
    }
    await refreshAccount()
    navigate('/', { replace: true })
  }

  return (
    <div className="auth rise">
      <header className="auth-top auth-top-row">
        <Wordmark />
        <AsyncButton className="btn btn-ghost btn-sm" pendingLabel="Signing out" onClick={signOut}>
          Sign out
        </AsyncButton>
      </header>

      <div className="auth-intro">
        <h1 className="display auth-title">
          Pick a <em>username</em>
        </h1>
        <p className="muted">This is the only thing your chat partners see. Use a nickname, not your real name.</p>
      </div>

      <form id="onboard-form" className="auth-form" onSubmit={handleSubmit}>
        <label className="field">
          <span className="field-row">
            <span className="field-label">Username</span>
            <span className={`field-hint ${length > 24 ? 'text-danger' : ''}`}>{length}/24</span>
          </span>
          <input
            className="input"
            required
            autoCapitalize="none"
            spellCheck={false}
            maxLength={40}
            placeholder="e.g. nightowl"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>

        <label className="check">
          <input type="checkbox" checked={confirmAge} onChange={(event) => setConfirmAge(event.target.checked)} />
          <span>I confirm I am 18 or older and will keep conversations respectful.</span>
        </label>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
      </form>

      <div className="auth-actions">
        <button type="submit" form="onboard-form" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting && <span className="spinner" aria-hidden="true" />}
          Continue
        </button>
      </div>
    </div>
  )
}