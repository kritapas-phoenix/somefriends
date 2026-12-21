import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { useAuth } from '../context/auth'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/errors'
import { formatDate, formatJoined } from '../lib/format'
import AsyncButton from './AsyncButton'
import Avatar from './Avatar'
import Sheet from './Sheet'

function BlockedList() {
  const [state, setState] = useState({ status: 'loading', items: [] })
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    supabase.rpc('get_my_blocks').then(({ data, error: rpcError }) => {
      if (!active) return
      setState(
        rpcError
          ? { status: 'error', error: friendlyError(rpcError), items: [] }
          : { status: 'ready', items: data ?? [] },
      )
    })
    return () => {
      active = false
    }
  }, [])

  async function unblock(id) {
    setError('')
    const { error: rpcError } = await supabase.rpc('unblock_user', { p_block: id })
    if (rpcError) {
      setError(friendlyError(rpcError))
      return
    }
    setState((current) => ({ ...current, items: current.items.filter((item) => item.id !== id) }))
  }

  return (
    <section className="profile-section">
      <div className="picker-head">
        <h4>Blocked accounts</h4>
        {state.status === 'ready' && <span className="small muted">{state.items.length}</span>}
      </div>

      {state.status === 'loading' && <span className="skeleton skeleton-line" style={{ width: '60%' }} />}
      {state.status === 'error' && <p className="small text-danger">{state.error}</p>}
      {state.status === 'ready' && state.items.length === 0 && (
        <p className="picker-empty">You haven’t blocked anyone.</p>
      )}

      {state.items.length > 0 && (
        <ul className="blocked-list">
          {state.items.map((item) => (
            <li key={item.id} className="blocked-row">
              <Avatar name={item.display_name} size={36} />
              <span className="blocked-row-text">
                <strong>{item.display_name ?? 'Someone from a random chat'}</strong>
                <span>Blocked {formatDate(item.blocked_at)}</span>
              </span>
              <AsyncButton className="btn btn-secondary btn-sm" pendingLabel="Unblocking" onClick={() => unblock(item.id)}>
                Unblock
              </AsyncButton>
            </li>
          ))}
        </ul>
      )}

      {error && <p className="small text-danger">{error}</p>}
    </section>
  )
}

function ProfileDetails({ onEditInterests }) {
  const { account, session, signOut } = useAuth()
  const [interests, setInterests] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    supabase.rpc('get_interests_overview').then(({ data, error: rpcError }) => {
      if (!active) return
      if (rpcError) setError(friendlyError(rpcError))
      else setInterests(data.filter((item) => item.selected).map((item) => item.name))
    })
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="sheet-scroll">
      <div className="profile-hero">
        <Avatar name={account.username} size={80} />
        <h3 className="profile-name">{account.username}</h3>
        <p className="muted small">Joined {formatJoined(session.user.created_at)}</p>
      </div>

      <dl className="info-list">
        <div>
          <dt>Email</dt>
          <dd>
            {session.user.email}
            <span className="info-note">Only you can see this</span>
          </dd>
        </div>
        <div>
          <dt>Private chat partners see</dt>
          <dd>Your username, join date and interests</dd>
        </div>
      </dl>

      <section className="profile-section">
        <div className="picker-head">
          <h4>Interests</h4>
          <button type="button" className="text-link" onClick={onEditInterests}>
            Edit
          </button>
        </div>
        {error && <p className="small text-danger">{error}</p>}
        {!error && interests === null && (
          <div className="chip-grid" aria-busy="true">
            {[72, 96, 64].map((width) => (
              <span key={width} className="skeleton skeleton-chip" style={{ width }} />
            ))}
          </div>
        )}
        {interests?.length === 0 && <p className="picker-empty">No interests yet.</p>}
        {interests?.length > 0 && (
          <div className="chip-grid">
            {interests.map((name) => (
              <span key={name} className="chip chip-static">
                {name}
              </span>
            ))}
          </div>
        )}
      </section>

        {account.role === 'admin' && (
          <Link to="/admin" className="btn btn-cream btn-block admin-entry">
            Open admin dashboard
          </Link>
        )}


      <BlockedList />

      <AsyncButton className="btn btn-secondary btn-block" pendingLabel="Signing out" onClick={signOut}>
        Sign out
      </AsyncButton>
    </div>
  )
}

export default function ProfileSheet({ open, onClose, onEditInterests }) {
  return (
    <Sheet open={open} onClose={onClose} title="Your profile">
      <ProfileDetails onEditInterests={onEditInterests} />
    </Sheet>
  )
}