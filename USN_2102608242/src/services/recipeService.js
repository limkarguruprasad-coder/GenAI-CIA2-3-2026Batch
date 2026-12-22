import { supabase } from './supabaseClient'

function requireSupabase() { if (!supabase) throw new Error('Supabase is not configured. Add your environment variables first.') }
const cleanIngredient = ingredient => {
  if (!ingredient || typeof ingredient !== 'object' || !String(ingredient.name || '').trim()) return null
  const quantity = Number(ingredient.quantity)
  return { name: String(ingredient.name).slice(0, 120), quantity: Number.isFinite(quantity) && quantity >= 0 ? quantity : 0, unit: String(ingredient.unit || 'serving').slice(0, 30), available: ingredient.available !== false, alternative: ingredient.alternative ? String(ingredient.alternative).slice(0, 160) : null }
}
const cleanRecipe = recipe => ({
  title: String(recipe.title || 'Untitled recipe').slice(0, 120),
  description: String(recipe.description || recipe.reason || '').slice(0, 500),
  ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients.map(cleanIngredient).filter(Boolean) : [],
  instructions: Array.isArray(recipe.instructions) ? recipe.instructions.join('\n') : String(recipe.instructions || ''),
  prep_time_mins: Math.max(0, Math.round(Number(recipe.prep_time_mins || recipe.prep_time || 0))),
  servings: Math.max(1, Math.round(Number(recipe.servings || 2))),
  estimated_cost: Number.isFinite(Number(recipe.estimated_cost)) && Number(recipe.estimated_cost) >= 0 ? Number(recipe.estimated_cost) : null,
  is_ai_generated: true,
  tags: Array.isArray(recipe.tags) ? recipe.tags.slice(0, 8).map(String) : [],
})

export async function recommendRecipes(question, householdId) {
  requireSupabase()
  const { data, error } = await supabase.functions.invoke('grocery-assistant', { body: { question, mode: 'recipes', household_id: householdId } })
  if (error) throw error
  if (!data?.recipes || !Array.isArray(data.recipes)) throw new Error('The AI service returned no structured recipes.')
  return { ...data, recipes: data.recipes.map(cleanRecipe) }
}

export async function fetchSavedRecipes(householdId) {
  requireSupabase()
  const { data, error } = await supabase.from('saved_recipes').select('*').eq('household_id', householdId).order('created_at', { ascending: false })
  if (error) throw error
  return data || []
}

export async function saveRecipe(householdId, recipe) {
  requireSupabase()
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  const { data, error } = await supabase.from('saved_recipes').insert({ household_id: householdId, created_by: user.id, ...cleanRecipe(recipe) }).select('*').single()
  if (error) throw error
  return data
}

export async function deleteSavedRecipe(id) {
  requireSupabase()
  const { error } = await supabase.from('saved_recipes').delete().eq('id', id)
  if (error) throw error
}
