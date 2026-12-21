import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/auth'
import { AppContext } from '../context/app'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/errors'
import AsyncButton from './AsyncButton'
import InterestSheet from './InterestSheet'

const POLL_MS = 2000

function WarningBanner({ message, onAcknowledge }) {
  const [error, setError] = useState('')

  async function handleAcknowledge() {
    setError('')
    const failure = await onAcknowledge()
    if (failure) setError(failure)
  }

  return (
    <div className="banner" role="alert">
      <div className="banner-text">
        <strong>You’ve received a warning from the moderation team.</strong>
        <span>{message}</span>
        {error && <span className="banner-error">{error}</span>}
      </div>
      <AsyncButton className="btn btn-cream btn-sm" pendingLabel="Saving" onClick={handleAcknowledge}>
        I understand
      </AsyncButton>
    </div>
  )
}

function WaitingBar({ match, onCancel, onRetry, onAddInterests }) {
  if (match.status === 'error') {
    return (
      <div className="waiting-bar waiting-bar-error" role="alert">
        <span className="waiting-pulse" aria-hidden="true" />
        <div className="waiting-text">
          <strong>Matching stopped</strong>
          <span>{match.error}</span>
        </div>
        <div className="waiting-actions">
          <button type="button" className="waiting-btn" onClick={onRetry}>
            Retry
          </button>
          <button type="button" className="waiting-btn" onClick={onCancel}>
            Dismiss
          </button>
        </div>
      </div>
    )
  }

  const count = match.waitingCount
  let detail = 'Joining the queue…'
  if (count === 0) detail = 'No one else with your interests is waiting yet'
  else if (count > 0) detail = `${count} more ${count === 1 ? 'person' : 'people'} waiting`

  return (
    <div className="waiting-bar" role="status" aria-live="polite">
      <span className="waiting-pulse" aria-hidden="true" />
      <div className="waiting-text">
        <strong>{match.longWait ? 'Still looking…' : 'Finding someone…'}</strong>
        <span>{match.longWait ? 'Adding more interests can help.' : detail}</span>
      </div>
      <div className="waiting-actions">
        {match.longWait && (
          <button type="button" className="waiting-btn" onClick={onAddInterests}>
            Add interests
          </button>
        )}
        <button type="button" className="waiting-btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}

export default function AppShell() {
  const { account, refreshAccount } = useAuth()
  const navigate = useNavigate()
  const [match, setMatch] = useState({ status: 'idle' })
  const [interestsOpen, setInterestsOpen] = useState(() => account.interest_count === 0)
  const startedAt = useRef(0)
  const needsInterests = account.interest_count === 0

  const startMatching = useCallback(() => {
    if (needsInterests) {
      setInterestsOpen(true)
      return
    }
    startedAt.current = Date.now()
    setMatch({ status: 'searching', waitingCount: null, longWait: false })
  }, [needsInterests])

  const cancelMatching = useCallback(async () => {
    setMatch({ status: 'idle' })
    await supabase.rpc('leave_queue')
    refreshAccount()
  }, [refreshAccount])

  const openInterests = useCallback(() => setInterestsOpen(true), [])

  useEffect(() => {
    if (match.status !== 'searching') return undefined
    let active = true
    let timer

    async function poll() {
      const { data, error } = await supabase.rpc('queue_poll')
      if (!active) return
      if (error) {
        setMatch({ status: 'error', error: friendlyError(error) })
        if (error.message?.includes('account_restricted')) refreshAccount()
        if (error.message?.includes('interests_required')) setInterestsOpen(true)
        return
      }
      if (data.chat_id) {
        setMatch({ status: 'idle' })
        navigate(`/chat/${data.chat_id}`)
        return
      }
      setMatch({
        status: 'searching',
        waitingCount: data.waiting_count,
        longWait: Date.now() - startedAt.current >= data.threshold_seconds * 1000,
      })
      timer = setTimeout(poll, POLL_MS)
    }

    poll()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [match.status, navigate, refreshAccount])

  async function acknowledgeWarning() {
    const { error } = await supabase.rpc('acknowledge_warning')
    if (error) return friendlyError(error)
    await refreshAccount()
    return ''
  }

  const value = useMemo(
    () => ({ match, startMatching, cancelMatching, openInterests }),
    [match, startMatching, cancelMatching, openInterests],
  )

  return (
    <AppContext.Provider value={value}>
      {account.pending_warning && (
        <WarningBanner message={account.pending_warning} onAcknowledge={acknowledgeWarning} />
      )}
      {match.status !== 'idle' && (
        <WaitingBar match={match} onCancel={cancelMatching} onRetry={startMatching} onAddInterests={openInterests} />
      )}
      <Outlet />
      <InterestSheet open={interestsOpen} onClose={() => setInterestsOpen(false)} onSaved={refreshAccount} />
    </AppContext.Provider>
  )
}