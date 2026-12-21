import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/errors'
import { GoogleIcon } from './Icons'

export default function GoogleButton({ disabled, onError }) {
  const [pending, setPending] = useState(false)

  async function handleClick() {
    onError('')
    setPending(true)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) {
      onError(friendlyError(error))
      setPending(false)
    }
  }

  return (
    <button type="button" className="btn btn-secondary btn-block" onClick={handleClick} disabled={disabled || pending}>
      {pending ? <span className="spinner" aria-hidden="true" /> : <GoogleIcon />}
      Continue with Google
    </button>
  )
}