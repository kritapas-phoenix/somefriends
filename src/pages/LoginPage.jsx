import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/errors'
import Wordmark from '../components/Wordmark'
import GoogleButton from '../components/GoogleButton'

async function signIn(identifier, password) {
  if (identifier.includes('@')) {
    return supabase.auth.signInWithPassword({ email: identifier, password })
  }
  const { data, error } = await supabase.functions.invoke('username-login', {
    body: { username: identifier, password },
  })
  if (error) return { error }
  if (data?.error) return { error: new Error(data.error) }
  return supabase.auth.setSession({ access_token: data.access_token, refresh_token: data.refresh_token })
}

export default function LoginPage() {
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    const { error: authError } = await signIn(identifier.trim(), password)
    if (authError) {
      setError(friendlyError(authError))
      setSubmitting(false)
    }
  }

  return (
    <div className="auth rise">
      <header className="auth-top">
        <Wordmark />
      </header>

      <div className="auth-intro">
        <h1 className="display auth-title">Log in</h1>
        <p className="muted">Pick up where you left off.</p>
      </div>

      <form id="login-form" className="auth-form" onSubmit={handleSubmit}>
        <label className="field">
          <span className="field-label">Username or email</span>
          <input
            className="input"
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
          />
        </label>

        <label className="field">
          <span className="field-label">Password</span>
          <input
            className="input"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <p className="auth-switch">
          New here?{' '}
          <Link to="/register" className="text-link">
            Register here
          </Link>
        </p>
      </form>

      <div className="auth-actions">
        <button type="submit" form="login-form" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting && <span className="spinner" aria-hidden="true" />}
          Log in
        </button>
        <div className="divider">or</div>
        <GoogleButton disabled={submitting} onError={setError} />
      </div>
    </div>
  )
}