import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { isSupabaseConfigured, supabase } from '../services/supabaseClient'

const AuthContext = createContext(null)

function readableAuthError(error) {
  const message = error?.message || 'Something went wrong. Please try again.'
  if (/invalid login credentials/i.test(message)) return 'Email or password is incorrect.'
  if (/user already registered/i.test(message)) return 'An account with this email already exists.'
  if (/password should be at least/i.test(message)) return 'Your password does not meet the minimum length requirement.'
  if (/email not confirmed/i.test(message)) return 'Please confirm your email address before signing in.'
  return message
}

async function getProfile(userId) {
  if (!supabase || !userId) return null
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (error) throw error
  return data
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  const refreshProfile = async (userId = user?.id) => {
    if (!isSupabaseConfigured || !userId) return null
    const nextProfile = await getProfile(userId)
    setProfile(nextProfile)
    return nextProfile
  }

  useEffect(() => {
    if (!isSupabaseConfigured) { setLoading(false); return undefined }
    let mounted = true
    supabase.auth.getSession().then(async ({ data: { session: currentSession } }) => {
      if (!mounted) return
      setSession(currentSession); setUser(currentSession?.user ?? null)
      if (currentSession?.user) await refreshProfile(currentSession.user.id)
      if (mounted) setLoading(false)
    }).catch(() => { if (mounted) setLoading(false) })
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession); setUser(nextSession?.user ?? null)
      if (nextSession?.user) await refreshProfile(nextSession.user.id); else setProfile(null)
      setLoading(false)
    })
    return () => { mounted = false; subscription.unsubscribe() }
  }, [])

  const signUp = async ({ email, password, fullName }) => {
    if (!supabase) throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.')
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName }, emailRedirectTo: `${window.location.origin}/login` } })
    if (error) throw new Error(readableAuthError(error)); return data
  }
  const signIn = async ({ email, password }) => {
    if (!supabase) throw new Error('Supabase is not configured. Add your environment variables before signing in.')
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw new Error(readableAuthError(error)); return data
  }
  const signOut = async () => { if (!supabase) return; const { error } = await supabase.auth.signOut(); if (error) throw new Error(readableAuthError(error)) }
  const sendPasswordReset = async email => { if (!supabase) throw new Error('Supabase is not configured.'); const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` }); if (error) throw new Error(readableAuthError(error)) }
  const updatePassword = async password => { if (!supabase) throw new Error('Supabase is not configured.'); const { error } = await supabase.auth.updateUser({ password }); if (error) throw new Error(readableAuthError(error)) }
  const updateProfile = async updates => { if (!supabase || !user) throw new Error('You must be signed in to update your profile.'); const { data, error } = await supabase.from('profiles').update(updates).eq('id', user.id).select().single(); if (error) throw new Error(error.message); setProfile(data); return data }

  const value = useMemo(() => ({ session, user, profile, loading, isSupabaseConfigured, signUp, signIn, signOut, sendPasswordReset, updatePassword, updateProfile, refreshProfile }), [session, user, profile, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
export const useAuth = () => useContext(AuthContext)
