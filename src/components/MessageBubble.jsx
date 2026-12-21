import { useEffect, useState } from 'react'
import { getMediaUrl } from '../lib/media'
import { formatMessageTime } from '../lib/format'

function MediaContent({ message }) {
  const [state, setState] = useState(() => (message.previewUrl ? { url: message.previewUrl } : { url: null }))

  useEffect(() => {
    if (message.previewUrl || !message.media_path) return undefined
    let active = true
    getMediaUrl(message.media_path)
      .then((url) => active && setState({ url }))
      .catch(() => active && setState({ error: true }))
    return () => {
      active = false
    }
  }, [message.media_path, message.previewUrl])

  if (state.error) return <span className="media-placeholder">Couldn’t load this file</span>
  if (!state.url) return <span className="media-placeholder">Loading…</span>

  if (message.type === 'image') {
    return (
      <a className="bubble-image" href={state.url} target="_blank" rel="noreferrer">
        <img src={state.url} alt="Shared photo" loading="lazy" />
      </a>
    )
  }
  return (
    <div className="bubble-audio">
      <audio controls preload="metadata" src={state.url} />
    </div>
  )
}

export default function MessageBubble({ message, mine, onRetry, onDiscard }) {
  const failed = message.status === 'failed'

  return (
    <div className={`msg ${mine ? 'msg-mine' : 'msg-theirs'} ${failed ? 'msg-failed' : ''}`}>
      <div className="bubble">
        {message.type === 'text' ? <p className="bubble-text">{message.content}</p> : <MediaContent message={message} />}
      </div>
      <div className="msg-meta">
        {message.status === 'sending' && <span>Sending…</span>}
        {failed && (
          <>
            <span className="text-danger">{message.error || 'Not sent'}</span>
            <button type="button" className="text-link" onClick={() => onRetry(message)}>
              Retry
            </button>
            <button type="button" className="text-link" onClick={() => onDiscard(message)}>
              Delete
            </button>
          </>
        )}
        {!message.local && <time dateTime={message.created_at}>{formatMessageTime(message.created_at)}</time>}
      </div>
    </div>
  )
}