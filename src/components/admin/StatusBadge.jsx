import { formatDate } from '../../lib/format'
import { effectiveStatus } from './labels'

const LABELS = { active: 'Active', suspended: 'Suspended', banned: 'Banned' }

export default function StatusBadge({ user }) {
  const status = effectiveStatus(user)
  return (
    <>
      {user.role === 'admin' && <span className="badge badge-admin">Admin</span>}
      <span className={`badge badge-${status}`}>
        {status === 'suspended' && user.suspended_until
          ? `Suspended until ${formatDate(user.suspended_until)}`
          : LABELS[status]}
      </span>
    </>
  )
}