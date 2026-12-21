import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { friendlyError } from '../../lib/errors'
import Avatar from '../Avatar'
import { SearchIcon } from '../Icons'
import StatusBadge from './StatusBadge'
import UserDetail from './UserDetail'

export default function UsersTab({ selectedId, onSelect, onChanged }) {
  const [query, setQuery] = useState('')
  const [term, setTerm] = useState('')
  const [state, setState] = useState({ status: 'loading', items: [] })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const timer = setTimeout(() => setTerm(query.trim()), 300)
    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    let active = true
    supabase.rpc('admin_search_users', { p_query: term }).then(({ data, error }) => {
      if (!active) return
      setState(
        error ? { status: 'error', error: friendlyError(error), items: [] } : { status: 'ready', items: data ?? [] },
      )
    })
    return () => {
      active = false
    }
  }, [term, reloadKey])

  if (selectedId) {
    return (
      <UserDetail
        userId={selectedId}
        onBack={() => onSelect(null)}
        onChanged={() => {
          onChanged()
          setReloadKey((key) => key + 1)
        }}
      />
    )
  }

  return (
    <>
      <label className="search">
        <SearchIcon />
        <input
          className="input"
          type="search"
          placeholder="Search username or email"
          aria-label="Search users"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>

      {state.status === 'loading' && (
        <div className="sheet-center">
          <span className="spinner spinner-lg" aria-label="Loading users" />
        </div>
      )}
      {state.status === 'error' && <p className="admin-empty text-danger">{state.error}</p>}
      {state.status === 'ready' && state.items.length === 0 && (
        <p className="admin-empty">{term ? `No users match “${term}”.` : 'No users yet.'}</p>
      )}
      {state.status === 'ready' && !term && state.items.length > 0 && (
        <p className="small muted">Newest users first. Search to find someone specific.</p>
      )}

      {state.items.length > 0 && (
        <ul className="admin-list">
          {state.items.map((item) => (
            <li key={item.id}>
              <button type="button" className="admin-row admin-user-row" onClick={() => onSelect(item.id)}>
                <Avatar name={item.username} size={40} />
                <span className="admin-person-text">
                  <strong>{item.username ?? 'No username yet'}</strong>
                  <span>{item.email}</span>
                </span>
                <span className="admin-badges">
                  <StatusBadge user={item} />
                  {item.reports_against > 0 && (
                    <span className="badge badge-neutral">
                      {item.reports_against} report{item.reports_against === 1 ? '' : 's'}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}