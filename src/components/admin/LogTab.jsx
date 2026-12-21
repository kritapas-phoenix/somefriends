import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { friendlyError } from '../../lib/errors'
import AsyncButton from '../AsyncButton'
import ActionEntry from './ActionEntry'

const PAGE_SIZE = 50

function fetchActions(before) {
  return supabase.rpc('admin_list_actions', { p_before: before ?? null })
}

export default function LogTab({ onOpenUser }) {
  const [items, setItems] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [hasMore, setHasMore] = useState(false)

  const apply = useCallback((before, { data, error: rpcError }) => {
    if (rpcError) {
      setError(friendlyError(rpcError))
      setStatus('error')
      return
    }
    setItems((prev) => (before ? [...prev, ...data] : data))
    setHasMore(data.length === PAGE_SIZE)
    setStatus('ready')
  }, [])

  useEffect(() => {
    let active = true
    fetchActions(null).then((result) => {
      if (active) apply(null, result)
    })
    return () => {
      active = false
    }
  }, [apply])

  function loadMore() {
    const before = items[items.length - 1].created_at
    return fetchActions(before).then((result) => apply(before, result))
  }

  if (status === 'loading') {
    return (
      <div className="sheet-center">
        <span className="spinner spinner-lg" aria-label="Loading log" />
      </div>
    )
  }

  return (
    <>
      {status === 'error' && <p className="admin-empty text-danger">{error}</p>}
      {status === 'ready' && items.length === 0 && <p className="admin-empty">No actions yet.</p>}

      {items.length > 0 && (
        <ul className="admin-list admin-card">
          {items.map((action) => (
            <ActionEntry
              key={action.id}
              action={action}
              target={
                <button type="button" className="text-link" onClick={() => onOpenUser(action.target_id)}>
                  {action.target_name ?? 'Unknown user'}
                </button>
              }
            />
          ))}
        </ul>
      )}

      {hasMore && (
        <AsyncButton className="btn btn-secondary btn-block" pendingLabel="Loading" onClick={loadMore}>
          Load more
        </AsyncButton>
      )}
    </>
  )
}