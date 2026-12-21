import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { friendlyError } from '../../lib/errors'
import { parseTime } from '../../lib/format'
import Avatar from '../Avatar'
import MessageBubble from '../MessageBubble'
import { BackIcon } from '../Icons'
import StatusBadge from './StatusBadge'
import { DismissSheet, ModerateSheet } from './ModerateSheet'
import { OUTCOME_LABELS, REASON_LABELS, formatDateTime } from './labels'

const noop = () => {}

function Person({ label, person, onOpenUser }) {
  if (!person) {
    return <p className="small muted">{label}: this account no longer exists.</p>
  }
  return (
    <div className="admin-person">
      <Avatar name={person.username} size={40} />
      <span className="admin-person-text">
        <span>{label}</span>
        <strong>{person.username ?? 'No username yet'}</strong>
        <span className="admin-badges">
          <StatusBadge user={person} />
        </span>
      </span>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpenUser(person.id)}>
        View
      </button>
    </div>
  )
}

export default function ReportDetail({ reportId, onBack, onOpenUser, onChanged }) {
  const [state, setState] = useState({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const [sheet, setSheet] = useState(null)

  useEffect(() => {
    let active = true
    supabase.rpc('admin_get_report', { p_report: reportId }).then(({ data, error }) => {
      if (!active) return
      setState(error ? { status: 'error', error: friendlyError(error) } : { status: 'ready', report: data })
    })
    return () => {
      active = false
    }
  }, [reportId, reloadKey])

  function handleDone() {
    setSheet(null)
    setReloadKey((key) => key + 1)
    onChanged()
  }

  const back = (
    <button type="button" className="btn btn-ghost btn-sm admin-back" onClick={onBack}>
      <BackIcon />
      All reports
    </button>
  )

  if (state.status === 'loading') {
    return (
      <>
        {back}
        <div className="sheet-center">
          <span className="spinner spinner-lg" aria-label="Loading report" />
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

  const { report } = state
  const reported = report.reported
  const reporterId = report.reporter?.id
  const reportAt = parseTime(report.created_at).getTime()
  const open = report.status !== 'resolved'
  const canAct = Boolean(reported) && reported.role !== 'admin'

  const transcript = []
  let markerShown = false
  const marker = (
    <p key="report-marker" className="chat-divider">
      Report sent here
    </p>
  )
  for (const message of report.messages) {
    if (!markerShown && parseTime(message.created_at).getTime() > reportAt) {
      transcript.push(marker)
      markerShown = true
    }
    const mine = message.sender_id === reporterId
    transcript.push(
      <MessageBubble key={message.id} message={message} mine={mine} onRetry={noop} onDiscard={noop} />,
    )
    if (message.hidden_from_recipient) {
      transcript.push(
        <p key={`${message.id}-hidden`} className="admin-hidden-note" style={{ alignSelf: mine ? 'flex-end' : 'flex-start' }}>
          Sent while blocked. The other person never saw this.
        </p>,
      )
    }
  }
  if (!markerShown && report.messages.length > 0) transcript.push(marker)

  return (
    <>
      {back}
      <div className="admin-columns">
        <div className="admin-stack">
          <section className="admin-card">
            <div className="admin-row-top">
              <h3>{REASON_LABELS[report.reason] ?? report.reason}</h3>
              <span className={`badge ${open ? 'badge-suspended' : 'badge-neutral'}`}>
                {open ? 'Open' : (OUTCOME_LABELS[report.outcome] ?? 'Resolved')}
              </span>
            </div>
            <p className="small muted">Reported {formatDateTime(report.created_at)}</p>
            {report.description ? (
              <p className="admin-quote">{report.description}</p>
            ) : (
              <p className="small muted">No details given.</p>
            )}
          </section>

          <section className="admin-card">
            <h3>People</h3>
            <Person
              label={`Reported · ${reported?.reports_against ?? 0} report${reported?.reports_against === 1 ? '' : 's'} in total`}
              person={reported}
              onOpenUser={onOpenUser}
            />
            <Person label="Reporter" person={report.reporter} onOpenUser={onOpenUser} />
          </section>

          {open ? (
            <section className="admin-card">
              <h3>Decision</h3>
              {!canAct && <p className="small muted">You can only dismiss this report.</p>}
              <div className="admin-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setSheet('dismiss')}>
                  Dismiss
                </button>
                {canAct && (
                  <button type="button" className="btn btn-primary" onClick={() => setSheet('act')}>
                    Take action
                  </button>
                )}
              </div>
            </section>
          ) : (
            <section className="admin-card">
              <h3>Resolved</h3>
              <dl className="info-list">
                <div>
                  <dt>Outcome</dt>
                  <dd>{OUTCOME_LABELS[report.outcome] ?? report.outcome ?? 'Resolved'}</dd>
                </div>
                <div>
                  <dt>By</dt>
                  <dd>
                    {report.handled_by_name ?? 'Unknown'} · {formatDateTime(report.updated_at)}
                  </dd>
                </div>
                {report.admin_notes && (
                  <div>
                    <dt>Note</dt>
                    <dd>{report.admin_notes}</dd>
                  </div>
                )}
              </dl>
            </section>
          )}
        </div>

        <section className="admin-card">
          <h3>Chat</h3>
          <p className="small muted">
            Right: {report.reporter?.username ?? 'reporter'} (reporter). Left: {reported?.username ?? 'reported'}{' '}
            (reported). Up to 80 messages, ending 5 minutes after the report.
          </p>
          <div className="admin-transcript">
            {report.messages.length === 0 ? <p className="small muted">No messages in this chat.</p> : transcript}
          </div>
        </section>
      </div>

      <ModerateSheet
        open={sheet === 'act'}
        onClose={() => setSheet(null)}
        user={reported}
        reportId={report.id}
        onDone={handleDone}
      />
      <DismissSheet open={sheet === 'dismiss'} onClose={() => setSheet(null)} reportId={report.id} onDone={handleDone} />
    </>
  )
}