import { useState } from 'react'

export default function AsyncButton({ onClick, children, pendingLabel, className = 'btn btn-secondary' }) {
  const [pending, setPending] = useState(false)

  async function handleClick() {
    setPending(true)
    try {
      await onClick()
    } finally {
      setPending(false)
    }
  }

  return (
    <button type="button" className={className} onClick={handleClick} disabled={pending}>
      {pending && <span className="spinner" aria-hidden="true" />}
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  )
}