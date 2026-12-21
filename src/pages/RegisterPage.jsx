import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/errors'
import { usernameProblem } from '../lib/username'
import Wordmark from '../components/Wordmark'
import GoogleButton from '../components/GoogleButton'

export default function RegisterPage() {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmAge, setConfirmAge] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const nameLength = [...username.trim()].length

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setNotice('')

    const name = username.trim()
    const problem = usernameProblem(name)
    if (problem) {
      setError(problem)
      return
    }
    if (!confirmAge) {
      setError('You must confirm you are 18 or older.')
      return
    }

    setSubmitting(true)
    const { data: available, error: checkError } = await supabase.rpc('username_available', { p_username: name })
    if (checkError || !available) {
      setError(checkError ? friendlyError(checkError) : 'That username is already taken.')
      setSubmitting(false)
      return
    }

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { username: name, age_confirmed: true },
      },
    })
    setSubmitting(false)

    if (signUpError) {
      setError(friendlyError(signUpError))
      return
    }
    if (!data.session) {
      setNotice(`We sent a confirmation link to ${email.trim()}. Open it to finish creating your account.`)
      setPassword('')
    }
  }

  return (
    <div className="auth rise">
      <header className="auth-top">
        <Wordmark />
      </header>

      <div className="auth-intro">
        <h1 className="display auth-title">Register</h1>
        <p className="muted">Your username is the only thing strangers see.</p>
      </div>

      <form id="register-form" className="auth-form" onSubmit={handleSubmit}>
        <label className="field">
          <span className="field-row">
            <span className="field-label">Username</span>
            <span className={`field-hint ${nameLength > 24 ? 'text-danger' : ''}`}>{nameLength}/24</span>
          </span>
          <input
            className="input"
            required
            autoComplete="nickname"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={40}
            placeholder="e.g. nightowl"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </label>

        <label className="field">
          <span className="field-label">Email</span>
          <input
            className="input"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>

        <label className="field">
          <span className="field-label">Password</span>
          <input
            className="input"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <span className="field-hint">At least 8 characters.</span>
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
        {notice && (
          <div className="alert alert-success" role="status">
            {notice}
          </div>
        )}

        <p className="auth-switch">
          Already have an account?{' '}
          <Link to="/login" className="text-link">
            Log in
          </Link>
        </p>
      </form>

      <div className="auth-actions">
        <button type="submit" form="register-form" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting && <span className="spinner" aria-hidden="true" />}
          Register
        </button>
        <div className="divider">or</div>
        <GoogleButton disabled={submitting} onError={setError} />
      </div>
    </div>
  )
}