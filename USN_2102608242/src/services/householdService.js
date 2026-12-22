import { supabase } from './supabaseClient'

export async function resolveHouseholdId(preferredHouseholdId) {
  if (!supabase) return null
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  if (!user) return null
  let query = supabase.from('household_members').select('household_id').eq('user_id', user.id).limit(1)
  if (preferredHouseholdId) query = query.eq('household_id', preferredHouseholdId)
  const { data, error } = await query.maybeSingle()
  if (error) throw error
  return data?.household_id || null
}

export async function ensureHouseholdId(preferredHouseholdId, householdName = 'My SmartBasket') {
  // A configured household id is only a preference. Never let a stale id
  // prevent the signed-in user from using their own household.
  const existingId = await resolveHouseholdId()
  if (existingId) return existingId
  if (!supabase) return null
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  if (!user) return null
  const { data, error } = await supabase.from('households').insert({ name: householdName, created_by: user.id }).select('id').single()
  if (error) throw error
  const { error: membershipError } = await supabase.from('household_members').insert({ household_id: data.id, user_id: user.id, role: 'owner' })
  if (membershipError && membershipError.code !== '23505') throw membershipError
  return data.id
}
