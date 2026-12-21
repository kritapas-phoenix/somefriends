import { useRef, useState } from 'react'
import { AttachIcon, SendIcon } from './Icons'

export default function Composer({ onSendText, onSendFile, accept, maxLength }) {
  const [text, setText] = useState('')
  const fileRef = useRef(null)
  const trimmed = text.trim()

  function submit(event) {
    event?.preventDefault()
    if (!trimmed) return
    onSendText(trimmed)
    setText('')
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submit()
    }
  }

  function handleFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) onSendFile(file)
  }

  return (
    <form className="composer" onSubmit={submit}>
      <button
        type="button"
        className="composer-icon"
        onClick={() => fileRef.current.click()}
        aria-label="Send a photo or audio file"
      >
        <AttachIcon />
      </button>
      <input ref={fileRef} type="file" accept={accept} hidden onChange={handleFile} />
      <textarea
        className="composer-input"
        rows={1}
        placeholder="Message"
        aria-label="Message"
        maxLength={maxLength}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
      />
      <button type="submit" className="composer-send" disabled={!trimmed} aria-label="Send">
        <SendIcon />
      </button>
    </form>
  )
}