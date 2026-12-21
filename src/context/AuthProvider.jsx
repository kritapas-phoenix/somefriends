import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { AuthContext } from './auth'

export default function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined)
  const [account, setAccount] = useState(null)
  const [accountError, setAccountError] = useState(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user?.id

  const refreshAccount = useCallback(async () => {
    if (!userId) {
      setAccount(null)
      setAccountError(null)
      return null
    }
    const { data, error } = await supabase.rpc('get_my_account')
    if (error) {
      setAccountError(error)
      return null
    }
    setAccountError(null)
    setAccount(data)
    return data
  }, [userId])

  useEffect(() => {
    refreshAccount()
  }, [refreshAccount])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    setAccount(null)
    setAccountError(null)
  }, [])

  const ready =
    session !== undefined && (!session || account?.id === session.user.id || Boolean(accountError))

  const value = useMemo(
    () => ({ session, account, accountError, ready, refreshAccount, signOut }),
    [session, account, accountError, ready, refreshAccount, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}