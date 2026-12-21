import { ACTION_LABELS, formatDateTime } from './labels'

const TONES = {
  warning: 'suspended',
  suspend: 'suspended',
  ban: 'banned',
  restore: 'active',
  report_status_change: 'neutral',
}

export default function ActionEntry({ action, target }) {
  const days = action.metadata?.days
  const suffix = action.action_type === 'suspend' && days ? ` · ${days} ${days === 1 ? 'day' : 'days'}` : ''

  return (
    <li className="admin-history">
      <span className="admin-row-top">
        <span className="admin-row-meta">
          <span className={`badge badge-${TONES[action.action_type] ?? 'neutral'}`}>
            {ACTION_LABELS[action.action_type] ?? action.action_type}
            {suffix}
          </span>
          {target}
        </span>
        <time className="small muted" dateTime={action.created_at}>
          {formatDateTime(action.created_at)}
        </time>
      </span>
      {action.reason && <span className="admin-row-text admin-row-text-full">{action.reason}</span>}
      <span className="small muted">by {action.admin_name ?? 'a deleted admin'}</span>
    </li>
  )
}