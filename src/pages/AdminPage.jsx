import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/errors'
import { BackIcon } from '../components/Icons'
import ReportsTab from '../components/admin/ReportsTab'
import UsersTab from '../components/admin/UsersTab'
import LogTab from '../components/admin/LogTab'

const TABS = [
  ['reports', 'Reports'],
  ['users', 'Users'],
  ['log', 'Log'],
]

const STATS = [
  ['open_reports', 'Open reports'],
  ['users', 'Users'],
  ['suspended', 'Suspended'],
  ['banned', 'Banned'],
]

export default function AdminPage() {
  const [tab, setTab] = useState('reports')
  const [userId, setUserId] = useState(null)
  const [overview, setOverview] = useState(null)
  const [overviewError, setOverviewError] = useState('')

  const applyOverview = useCallback(({ data, error }) => {
    if (error) {
      setOverviewError(friendlyError(error))
      return
    }
    setOverviewError('')
    setOverview(data)
  }, [])

  const loadOverview = useCallback(() => supabase.rpc('admin_overview').then(applyOverview), [applyOverview])

  useEffect(() => {
    let active = true
    supabase.rpc('admin_overview').then((result) => {
      if (active) applyOverview(result)
    })
    return () => {
      active = false
    }
  }, [applyOverview])

  function openUser(id) {
    setUserId(id)
    setTab('users')
  }

  function changeTab(value) {
    setUserId(null)
    setTab(value)
  }

  return (
    <div className="admin">
      <header className="admin-header">
        <Link to="/" className="icon-btn" aria-label="Back to home">
          <BackIcon />
        </Link>
        <div className="admin-title">
          <strong>Admin</strong>
          <span>somefriends moderation</span>
        </div>
      </header>

      <div className="admin-stats">
        {STATS.map(([key, label]) => (
          <div key={key} className="admin-stat">
            <strong>{overview ? overview[key] : '–'}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
      {overviewError && <p className="admin-pad small text-danger">{overviewError}</p>}

      <nav className="admin-tabs" aria-label="Admin sections">
        {TABS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className="admin-tab"
            aria-current={tab === value ? 'page' : undefined}
            onClick={() => changeTab(value)}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="admin-main">
        {tab === 'reports' && <ReportsTab onOpenUser={openUser} onChanged={loadOverview} />}
        {tab === 'users' && <UsersTab selectedId={userId} onSelect={setUserId} onChanged={loadOverview} />}
        {tab === 'log' && <LogTab onOpenUser={openUser} />}
      </main>
    </div>
  )
}