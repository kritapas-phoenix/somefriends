import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/errors'
import { formatJoined } from '../lib/format'
import Avatar from './Avatar'
import Sheet from './Sheet'

const REASONS = [
  ['harassment', 'Harassment or bullying'],
  ['inappropriate_content', 'Inappropriate content'],
  ['spam', 'Spam'],
  ['scam', 'Scam or fraud'],
  ['threat', 'Threats or violence'],
  ['other', 'Something else'],
]

export function ChatMenuSheet({ open, onClose, onSelect, canViewProfile, blockedByMe }) {
  return (
    <Sheet open={open} onClose={onClose} title="Options">
      <div className="sheet-scroll">
        <div className="menu-list">
          {canViewProfile && (
            <button type="button" className="menu-item" onClick={() => onSelect('partner')}>
              View profile
              <span>Their username, join date and interests</span>
            </button>
          )}
          <button type="button" className="menu-item" onClick={() => onSelect('report')}>
            Report
            <span>Our team reviews every report. They won’t know it was you.</span>
          </button>
          {blockedByMe ? (
            <button type="button" className="menu-item" onClick={() => onSelect('unblock')}>
              Unblock
              <span>Their new messages will reach you again. They won’t be told.</span>
            </button>
          ) : (
            <button type="button" className="menu-item menu-item-danger" onClick={() => onSelect('block')}>
              Block
              <span>They won’t be told. You can unblock them any time.</span>
            </button>
          )}
        </div>
      </div>
    </Sheet>
  )
}

function ReportForm({ chatId, onClose }) {
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    if (!reason) {
      setError('Choose a reason.')
      return
    }
    setStatus('sending')
    setError('')
    const { error: rpcError } = await supabase.rpc('report_user_in_chat', {
      p_chat: chatId,
      p_reason: reason,
      p_description: details.trim() || null,
    })
    if (rpcError) {
      setError(friendlyError(rpcError))
      setStatus('idle')
      return
    }
    setStatus('sent')
  }

  if (status === 'sent') {
    return (
      <div className="sheet-center">
        <p className="empty-title">Thanks for telling us</p>
        <p className="muted small">
          Our moderation team will review this chat. The other person won’t know you reported them.
        </p>
        <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
          Done
        </button>
      </div>
    )
  }

  return (
    <form className="sheet-scroll sheet-form" onSubmit={handleSubmit}>
      <fieldset className="option-list">
        <legend className="field-label">What’s wrong?</legend>
        {REASONS.map(([value, label]) => (
          <label key={value} className="option">
            <input
              type="radio"
              name="report-reason"
              value={value}
              checked={reason === value}
              onChange={() => setReason(value)}
            />
            {label}
          </label>
        ))}
      </fieldset>

      <label className="field">
        <span className="field-row">
          <span className="field-label">Details (optional)</span>
          <span className="field-hint">{details.length}/1000</span>
        </span>
        <textarea
          className="input textarea"
          maxLength={1000}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
        />
      </label>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <button type="submit" className="btn btn-primary btn-block" disabled={status === 'sending'}>
        {status === 'sending' && <span className="spinner" aria-hidden="true" />}
        Send report
      </button>
    </form>
  )
}

export function ReportSheet({ open, onClose, chatId }) {
  return (
    <Sheet open={open} onClose={onClose} title="Report">
      <ReportForm chatId={chatId} onClose={onClose} />
    </Sheet>
  )
}

function BlockConfirm({ name, isPrivate, onConfirm, onClose }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function handleBlock() {
    setPending(true)
    setError('')
    const failure = await onConfirm()
    if (failure) {
      setError(failure)
      setPending(false)
    }
  }

  return (
    <div className="sheet-scroll sheet-form">
      <p className="muted">
        {isPrivate
          ? `${name ?? 'They'} won’t be told. Their chat will look normal to them, but their messages won’t reach you.`
          : 'This chat ends right away. To them, it looks the same as when someone taps Next person.'}{' '}
        You won’t be matched again, and you can unblock them any time.
      </p>
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      <div className="sheet-actions">
        <button type="button" className="btn btn-danger btn-block" onClick={handleBlock} disabled={pending}>
          {pending && <span className="spinner" aria-hidden="true" />}
          Block
        </button>
        <button type="button" className="btn btn-ghost btn-block" onClick={onClose} disabled={pending}>
          Cancel
        </button>
      </div>
    </div>
  )
}

export function BlockSheet({ open, onClose, name, isPrivate, onConfirm }) {
  return (
    <Sheet open={open} onClose={onClose} title={name ? `Block ${name}?` : 'Block this person?'}>
      <BlockConfirm name={name} isPrivate={isPrivate} onConfirm={onConfirm} onClose={onClose} />
    </Sheet>
  )
}

function PartnerDetails({ chatId }) {
  const [state, setState] = useState({ status: 'loading' })

  useEffect(() => {
    let active = true
    supabase.rpc('get_chat_partner_profile', { p_chat: chatId }).then(({ data, error }) => {
      if (!active) return
      setState(error ? { status: 'error', error: friendlyError(error) } : { status: 'ready', profile: data })
    })
    return () => {
      active = false
    }
  }, [chatId])

  if (state.status === 'loading') {
    return (
      <div className="sheet-center">
        <span className="spinner spinner-lg" aria-label="Loading profile" />
      </div>
    )
  }
  if (state.status === 'error') {
    return (
      <div className="sheet-center">
        <p className="muted small">{state.error}</p>
      </div>
    )
  }

  const { profile } = state

  if (!profile.available) {
    return (
      <div className="sheet-scroll">
        <div className="profile-hero">
          <Avatar name={profile.username} size={80} />
          <h3 className="profile-name">{profile.username}</h3>
          <p className="muted small">This profile isn’t available right now.</p>
        </div>
      </div>
    )
  }

  const shared = new Set(profile.shared_interests)
  const others = profile.interests.filter((name) => !shared.has(name))

  return (
    <div className="sheet-scroll">
      <div className="profile-hero">
        <Avatar name={profile.username} size={80} />
        <h3 className="profile-name">{profile.username}</h3>
        <p className="muted small">Joined {formatJoined(profile.joined_at)}</p>
      </div>
      {shared.size > 0 && (
        <section className="profile-section">
          <h4 className="field-label">You both like</h4>
          <div className="chip-grid">
            {profile.shared_interests.map((name) => (
              <span key={name} className="chip chip-static chip-shared">
                {name}
              </span>
            ))}
          </div>
        </section>
      )}
      {others.length > 0 && (
        <section className="profile-section">
          <h4 className="field-label">{shared.size > 0 ? 'Also into' : 'Interests'}</h4>
          <div className="chip-grid">
            {others.map((name) => (
              <span key={name} className="chip chip-static">
                {name}
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export function PartnerSheet({ open, onClose, chatId }) {
  return (
    <Sheet open={open} onClose={onClose} title="Profile">
      <PartnerDetails chatId={chatId} />
    </Sheet>
  )
}