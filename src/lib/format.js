const MEDIA_LABELS = { image: 'Photo', audio: 'Audio clip' }

export function parseTime(value) {
  if (!value) return new Date(Number.NaN)
  return new Date(String(value).replace(/(\.\d{3})\d+/, '$1'))
}

export function formatChatTime(value) {
  if (!value) return ''
  const date = parseTime(value)
  const now = new Date()
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  }
  if (now - date < 6 * 86400000) return date.toLocaleDateString(undefined, { weekday: 'short' })
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

export function formatMessageTime(value) {
  return parseTime(value).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

export function formatJoined(value) {
  return parseTime(value).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
}

export function messagePreview(chat) {
  if (chat.blocked_by_me) return 'Blocked'
  if (chat.status === 'closed') return 'Chat ended'
  if (!chat.last_message_type) return 'No messages yet'
  const body = MEDIA_LABELS[chat.last_message_type] ?? chat.last_message_text
  return chat.last_message_mine ? `You: ${body}` : body
}

export function formatDate(value) {
  return parseTime(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}