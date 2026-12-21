import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { friendlyError } from '../../lib/errors'
import Sheet from '../Sheet'
import { effectiveStatus } from './labels'

const DAYS = [1, 3, 7, 30]
const ACTIONS = {
  warning: ['Warn', 'They’ll see your note in a banner and must tap “I understand”.'],
  suspend: ['Suspend', 'Ends their random chat. They can’t match or send messages until it’s over.'],
  ban: ['Ban', 'Permanent. Ends their random chat and stops them matching or sending messages.'],
  restore: ['Restore', 'Lifts the suspension or ban straight away.'],
}

function actionsFor(status) {
  if (status === 'banned') return ['restore']
  if (status === 'suspended') return ['suspend', 'ban', 'restore']
  return ['warning', 'suspend', 'ban']
}

function dayLabel(value) {
  return `${value} ${value === 1 ? 'day' : 'days'}`
}

function ModerateForm({ user, reportId, onDone }) {
  const choices = actionsFor(effectiveStatus(user))
  const [action, setAction] = useState(choices[0])
  const [days, setDays] = useState(1)
  const [note, setNote] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    const trimmed = note.trim()
    if (trimmed.length < 3) {
      setError('Add a note of at least 3 characters.')
      return
    }
    setPending(true)
    setError('')
    const { error: rpcError } = await supabase.rpc('admin_moderate_user', {
      p_target: user.id,
      p_action: action,
      p_reason: trimmed,
      p_days: action === 'suspend' ? days : null,
      p_report: reportId ?? null,
    })
    if (rpcError) {
      setError(friendlyError(rpcError))
      setPending(false)
      return
    }
    onDone()
  }

  return (
    <form className="sheet-scroll sheet-form" onSubmit={handleSubmit}>
      <fieldset className="option-list">
        <legend className="field-label">Action</legend>
        {choices.map((value) => (
          <label key={value} className="option option-stacked">
            <input
              type="radio"
              name="moderate-action"
              value={value}
              checked={action === value}
              onChange={() => setAction(value)}
            />
            <span className="option-text">
              <strong>{ACTIONS[value][0]}</strong>
              <span>{ACTIONS[value][1]}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {action === 'suspend' && (
        <fieldset className="option-list">
          <legend className="field-label">How long?</legend>
          <div className="day-options">
            {DAYS.map((value) => (
              <button
                key={value}
                type="button"
                className={`chip ${days === value ? 'chip-selected' : ''}`}
                aria-pressed={days === value}
                onClick={() => setDays(value)}
              >
                {dayLabel(value)}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <label className="field">
        <span className="field-row">
          <span className="field-label">{action === 'warning' ? 'Message to the user' : 'Reason'}</span>
          <span className="field-hint">{note.length}/500</span>
        </span>
        <textarea
          className="input textarea"
          maxLength={500}
          placeholder={action === 'warning' ? 'They will see exactly this text.' : 'Briefly explain why. Saved in the log.'}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <button
        type="submit"
        className={`btn btn-block ${action === 'ban' ? 'btn-danger' : 'btn-primary'}`}
        disabled={pending}
      >
        {pending && <span className="spinner" aria-hidden="true" />}
        {ACTIONS[action][0]}
        {action === 'suspend' ? ` for ${dayLabel(days)}` : ''}
      </button>
    </form>
  )
}

export function ModerateSheet({ open, onClose, user, reportId, onDone }) {
  return (
    <Sheet open={open} onClose={onClose} title={`Take action on ${user?.username ?? 'this user'}`}>
      {user && <ModerateForm user={user} reportId={reportId} onDone={onDone} />}
    </Sheet>
  )
}

function DismissForm({ reportId, onDone }) {
  const [note, setNote] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    const trimmed = note.trim()
    if (trimmed.length < 3) {
      setError('Add a note of at least 3 characters.')
      return
    }
    setPending(true)
    setError('')
    const { error: rpcError } = await supabase.rpc('admin_dismiss_report', { p_report: reportId, p_note: trimmed })
    if (rpcError) {
      setError(friendlyError(rpcError))
      setPending(false)
      return
    }
    onDone()
  }

  return (
    <form className="sheet-scroll sheet-form" onSubmit={handleSubmit}>
      <p className="muted">Nobody gets warned or restricted. The report moves to Resolved.</p>
      <label className="field">
        <span className="field-row">
          <span className="field-label">Why are you dismissing it?</span>
          <span className="field-hint">{note.length}/500</span>
        </span>
        <textarea
          className="input textarea"
          maxLength={500}
          placeholder="e.g. Friendly banter, nothing against the rules."
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      <button type="submit" className="btn btn-primary btn-block" disabled={pending}>
        {pending && <span className="spinner" aria-hidden="true" />}
        Dismiss report
      </button>
    </form>
  )
}

export function DismissSheet({ open, onClose, reportId, onDone }) {
  return (
    <Sheet open={open} onClose={onClose} title="Dismiss report">
      <DismissForm reportId={reportId} onDone={onDone} />
    </Sheet>
  )
}