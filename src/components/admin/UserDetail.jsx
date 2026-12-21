import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { friendlyError } from '../../lib/errors'
import { formatDate } from '../../lib/format'
import Avatar from '../Avatar'
import { BackIcon } from '../Icons'
import ActionEntry from './ActionEntry'
import StatusBadge from './StatusBadge'
import { ModerateSheet } from './ModerateSheet'
import { OUTCOME_LABELS, REASON_LABELS, effectiveStatus, formatDateTime } from './labels'

export default function UserDetail({ userId, onBack, onChanged }) {
  const [state, setState] = useState({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const [sheetOpen, setSheetOpen] = useState(false)

  useEffect(() => {
    let active = true
    supabase.rpc('admin_get_user', { p_user: userId }).then(({ data, error }) => {
      if (!active) return
      setState(error ? { status: 'error', error: friendlyError(error) } : { status: 'ready', user: data })
    })
    return () => {
      active = false
    }
  }, [userId, reloadKey])

  function handleDone() {
    setSheetOpen(false)
    setReloadKey((key) => key + 1)
    onChanged()
  }

  const back = (
    <button type="button" className="btn btn-ghost btn-sm admin-back" onClick={onBack}>
      <BackIcon />
      All users
    </button>
  )

  if (state.status === 'loading') {
    return (
      <>
        {back}
        <div className="sheet-center">
          <span className="spinner spinner-lg" aria-label="Loading user" />
        </div>
      </>
    )
  }

  if (state.status === 'error') {
    return (
      <>
        {back}
        <p className="admin-empty text-danger">{state.error}</p>
      </>
    )
  }

  const { user } = state
  let lockedReason = ''
  if (user.is_me) lockedReason = 'This is your account.'
  else if (user.role === 'admin') lockedReason = 'Admins can’t take action on other admins.'

  return (
    <>
      {back}
      <div className="admin-columns">
        <div className="admin-stack">
          <section className="admin-card admin-person">
            <Avatar name={user.username} size={64} />
            <span className="admin-person-text">
              <strong className="admin-user-name">{user.username ?? 'No username yet'}</strong>
              <span>{user.email}</span>
              <span>Joined {formatDate(user.created_at)}</span>
              <span className="admin-badges">
                <StatusBadge user={user} />
              </span>
            </span>
          </section>

          {user.status_reason && effectiveStatus(user) !== 'active' && (
            <div className="alert alert-info">
              <strong>Reason:</strong> {user.status_reason}
            </div>
          )}
          {user.pending_warning && (
            <div className="alert alert-info">
              <strong>Warning not read yet:</strong> {user.pending_warning}
            </div>
          )}

          <section className="admin-card">
            <h3>Take action</h3>
            {lockedReason ? (
              <p className="small muted">{lockedReason}</p>
            ) : (
              <button type="button" className="btn btn-primary btn-block" onClick={() => setSheetOpen(true)}>
                Warn, suspend, ban or restore
              </button>
            )}
          </section>

          <section className="admin-card">
            <h3>Reports against them</h3>
            <p className="small muted">
              They have sent {user.reports_filed} report{user.reports_filed === 1 ? '' : 's'} themselves.
            </p>
            {user.reports_against.length === 0 ? (
              <p className="admin-empty">No reports against this user.</p>
            ) : (
              <ul className="admin-list">
                {user.reports_against.map((report) => (
                  <li key={report.id} className="admin-history">
                    <span className="admin-row-top">
                      <strong>{REASON_LABELS[report.reason] ?? report.reason}</strong>
                      <span className="small muted">{formatDateTime(report.created_at)}</span>
                    </span>
                    <span className="admin-row-meta">
                      <span className={`badge ${report.status === 'resolved' ? 'badge-neutral' : 'badge-suspended'}`}>
                        {report.status === 'resolved'
                          ? (OUTCOME_LABELS[report.outcome] ?? 'Resolved')
                          : 'Open'}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="admin-card">
          <h3>Action history</h3>
          {user.actions.length === 0 ? (
            <p className="admin-empty">No actions taken yet.</p>
          ) : (
            <ul className="admin-list">
              {user.actions.map((action) => (
                <ActionEntry key={action.id} action={action} />
              ))}
            </ul>
          )}
        </section>
      </div>

      <ModerateSheet open={sheetOpen} onClose={() => setSheetOpen(false)} user={user} reportId={null} onDone={handleDone} />
    </>
  )
}