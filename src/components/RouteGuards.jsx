import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/auth'
import { friendlyError } from '../lib/errors'
import AsyncButton from './AsyncButton'

export function Loader({ label = 'Loading' }) {
  return (
    <div className="screen-center" role="status" aria-live="polite">
      <span className="spinner spinner-lg" aria-hidden="true" />
      <span className="muted small">{label}</span>
    </div>
  )
}

function StatusScreen({ eyebrow, title, children, actions }) {
  return (
    <div className="screen-center">
      <div className="card status-card rise">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="display status-title">{title}</h1>
        <div className="muted">{children}</div>
        <div className="status-actions">{actions}</div>
      </div>
    </div>
  )
}

function RestrictedScreen({ account, onRecheck, onSignOut }) {
  const banned = account.status === 'banned'
  const until = account.suspended_until
    ? new Date(account.suspended_until).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : null

  return (
    <StatusScreen
      eyebrow={banned ? 'Account banned' : 'Account suspended'}
      title={banned ? 'This account has been banned.' : 'Your account is on pause.'}
      actions={
        <>
          {!banned && (
            <AsyncButton className="btn btn-secondary" pendingLabel="Checking" onClick={onRecheck}>
              Check again
            </AsyncButton>
          )}
          <AsyncButton className="btn btn-ghost" pendingLabel="Signing out" onClick={onSignOut}>
            Sign out
          </AsyncButton>
        </>
      }
    >
      {!banned && until && <p>You can use somefriends again after <strong>{until}</strong>.</p>}
      {account.status_reason && <p className="small">Reason: {account.status_reason}</p>}
    </StatusScreen>
  )
}

export function PublicOnly() {
  const { ready, session } = useAuth()
  const location = useLocation()
  if (!ready) return <Loader />
  if (session) return <Navigate to={location.state?.from ?? '/'} replace />
  return <Outlet />
}

export function RequireAuth() {
  const { ready, session, account, accountError, refreshAccount, signOut } = useAuth()
  const location = useLocation()

  if (!ready) return <Loader />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />

  if (accountError) {
    return (
      <StatusScreen
        title="We couldn't load your account."
        actions={
          <>
            <AsyncButton className="btn btn-primary" pendingLabel="Retrying" onClick={refreshAccount}>
              Try again
            </AsyncButton>
            <AsyncButton className="btn btn-ghost" onClick={signOut}>
              Sign out
            </AsyncButton>
          </>
        }
      >
        <p>{friendlyError(accountError)}</p>
      </StatusScreen>
    )
  }

  if (account.status !== 'active') {
    return <RestrictedScreen account={account} onRecheck={refreshAccount} onSignOut={signOut} />
  }

  return <Outlet />
}

export function RequireOnboarded() {
  const { account } = useAuth()
  if (!account.onboarded) return <Navigate to="/welcome" replace />
  return <Outlet />
}