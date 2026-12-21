import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { friendlyError } from '../../lib/errors'
import ReportDetail from './ReportDetail'
import StatusBadge from './StatusBadge'
import { OUTCOME_LABELS, REASON_LABELS, formatDateTime } from './labels'

export default function ReportsTab({ onOpenUser, onChanged }) {
  const [filter, setFilter] = useState('open')
  const [selected, setSelected] = useState(null)
  const [state, setState] = useState({ status: 'loading', items: [] })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    supabase.rpc('admin_list_reports', { p_open: filter === 'open' }).then(({ data, error }) => {
      if (!active) return
      setState(
        error ? { status: 'error', error: friendlyError(error), items: [] } : { status: 'ready', items: data ?? [] },
      )
    })
    return () => {
      active = false
    }
  }, [filter, reloadKey])

  function changeFilter(value) {
    if (value === filter) return
    setState({ status: 'loading', items: [] })
    setFilter(value)
  }

  if (selected) {
    return (
      <ReportDetail
        reportId={selected}
        onBack={() => setSelected(null)}
        onOpenUser={onOpenUser}
        onChanged={() => {
          onChanged()
          setReloadKey((key) => key + 1)
        }}
      />
    )
  }

  return (
    <>
      <div className="admin-toolbar">
        <div className="segmented">
          <button type="button" aria-pressed={filter === 'open'} onClick={() => changeFilter('open')}>
            Open
          </button>
          <button type="button" aria-pressed={filter === 'resolved'} onClick={() => changeFilter('resolved')}>
            Resolved
          </button>
        </div>
        {state.status === 'ready' && <span className="small muted">{state.items.length} reports</span>}
      </div>

      {state.status === 'loading' && (
        <div className="sheet-center">
          <span className="spinner spinner-lg" aria-label="Loading reports" />
        </div>
      )}
      {state.status === 'error' && <p className="admin-empty text-danger">{state.error}</p>}
      {state.status === 'ready' && state.items.length === 0 && (
        <p className="admin-empty">{filter === 'open' ? 'No open reports. All clear!' : 'No resolved reports yet.'}</p>
      )}

      {state.items.length > 0 && (
        <ul className="admin-list">
          {state.items.map((item) => (
            <li key={item.id}>
              <button type="button" className="admin-row" onClick={() => setSelected(item.id)}>
                <span className="admin-row-top">
                  <span className="admin-row-title">{REASON_LABELS[item.reason] ?? item.reason}</span>
                  <span className="small muted">{formatDateTime(item.created_at)}</span>
                </span>
                <span className="admin-row-meta">
                  <span>
                    <strong>{item.reported_name ?? 'Unknown'}</strong> · reported by {item.reporter_name ?? 'unknown'}
                  </span>
                  <StatusBadge
                    user={{
                      status: item.reported_status,
                      suspended_until: item.reported_suspended_until,
                      role: item.reported_role,
                    }}
                  />
                  {item.reports_against > 1 && <span>{item.reports_against} reports total</span>}
                  {item.outcome && (
                    <span className="badge badge-neutral">{OUTCOME_LABELS[item.outcome] ?? item.outcome}</span>
                  )}
                </span>
                {item.description && <span className="admin-row-text">{item.description}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}