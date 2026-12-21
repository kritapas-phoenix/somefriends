import { parseTime } from '../../lib/format'

export const REASON_LABELS = {
  harassment: 'Harassment or bullying',
  inappropriate_content: 'Inappropriate content',
  spam: 'Spam',
  scam: 'Scam or fraud',
  threat: 'Threats or violence',
  other: 'Something else',
}

export const ACTION_LABELS = {
  warning: 'Warned',
  suspend: 'Suspended',
  ban: 'Banned',
  restore: 'Restored',
  report_status_change: 'Report dismissed',
}

export const OUTCOME_LABELS = {
  dismissed: 'Dismissed',
  warning: 'Warned',
  suspend: 'Suspended',
  ban: 'Banned',
  restore: 'Restored',
}

export function formatDateTime(value) {
  return parseTime(value).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function effectiveStatus(user) {
  if (user.status === 'suspended' && user.suspended_until && parseTime(user.suspended_until) <= new Date()) {
    return 'active'
  }
  return user.status
}