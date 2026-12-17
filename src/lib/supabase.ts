import { createClient } from '@supabase/supabase-js'
import type { AppUser, ChatMsg, LogEntry, NutritionPlan, Profile, ProgressRecord, State, WorkoutPlan } from './types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const supabase = url && key ? createClient(url, key) : null
export const isSupabase = !!supabase

const check = async (request: PromiseLike<{ error: { message: string } | null }>) => {
  const { error } = await request
  if (error) throw new Error(error.message)
}

function rowData<T>(row: { data?: unknown } | null | undefined): T | null {
  return row?.data ? row.data as T : null
}

export async function loadCloudState(user: AppUser): Promise<Partial<State>> {
  if (!supabase || !user.id) return {}
  const uid = user.id
  const [userRes, profileRes, planRes, nutritionRes, logsRes, progressRes] = await Promise.all([
    supabase.from('users').select('full_name,email').eq('id', uid).maybeSingle(),
    supabase.from('user_profiles').select('data').eq('id', uid).maybeSingle(),
    supabase.from('workout_plans').select('data').eq('user_id', uid).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('nutrition_plans').select('data').eq('user_id', uid).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('workout_logs').select('data,plan_day_id,exercise_id,weight_used,reps_done,done,log_date,id').eq('user_id', uid).order('log_date', { ascending: true }),
    supabase.from('progress_records').select('data,weight_kg,height_cm,note,record_date,id').eq('user_id', uid).order('record_date', { ascending: true }),
  ])
  const firstError = [userRes, profileRes, planRes, nutritionRes, logsRes, progressRes].find(result => result.error)?.error
  if (firstError) throw new Error(firstError.message)

  const profile = rowData<Profile>(profileRes.data)
  const plan = rowData<WorkoutPlan>(planRes.data)
  const nutrition = rowData<NutritionPlan>(nutritionRes.data)
  const logs: LogEntry[] = (logsRes.data || []).map(row => rowData<LogEntry>(row) || ({
    id: row.id, date: row.log_date, planDayId: row.plan_day_id, exerciseId: row.exercise_id,
    weight: row.weight_used || '', reps: row.reps_done || '', done: !!row.done,
  }))
  const progress: ProgressRecord[] = (progressRes.data || []).map(row => rowData<ProgressRecord>(row) || ({
    id: row.id, date: row.record_date, weight: Number(row.weight_kg), height: Number(row.height_cm), note: row.note || '',
  }))
  const dbUser = userRes.data as { full_name?: string | null; email?: string | null } | null
  const resolvedUser: AppUser = {
    ...user,
    name: dbUser?.full_name || user.name,
    email: dbUser?.email || user.email,
  }
  return {
    user: resolvedUser,
    profile,
    plan,
    nutrition,
    logs,
    progress,
    chat: [{ role: 'ai', text: 'Salom! Men FitGen AI murabbiyingizman. Mashq texnikasi, bugungi reja, ovqatlanish haqida so\'rang.' } as ChatMsg],
    onboarded: !!profile && !!plan && !!nutrition,
  }
}

export async function saveCloudState(user: AppUser, state: State): Promise<void> {
  if (!supabase || !user.id) return
  const uid = user.id
  await check(supabase.from('users').upsert({ id: uid, full_name: state.profile?.fullName || user.name, email: user.email, updated_at: new Date().toISOString() }))

  if (state.profile) {
    const p = state.profile
    await check(supabase.from('user_profiles').upsert({
      id: uid, full_name: p.fullName || null, age: p.age, height_cm: p.height, weight_kg: p.weight,
      gender: p.gender || null, activity_level: p.activity, experience: p.experience, goal: p.goal,
      body_desc: p.bodyDesc || null, limitations: p.limitations || null, medical: p.medical || null,
      diet: p.diet || null, allergies: p.allergies || null, location: p.location,
      equipment: p.equipment, days_per_week: p.daysPerWeek, minutes: p.minutes,
      preferred_time: p.preferredTime || null, training_days: p.trainingDays,
      aspirational_weight: p.aspirationalWeight || null, data: p, updated_at: new Date().toISOString(),
    }))
    await check(supabase.from('fitness_goals').upsert({ user_id: uid, goal: p.goal, data: { goal: p.goal, activity: p.activity, experience: p.experience } }, { onConflict: 'user_id' }))
  }

  if (state.plan) {
    const plan = state.plan
    await check(supabase.from('workout_plans').upsert({ id: plan.id, user_id: uid, data: plan, created_at: plan.createdAt }))
    if (plan.days.length) {
      await check(supabase.from('workout_days').upsert(plan.days.map((day, index) => ({
        id: `${plan.id}:${day.id}`, user_id: uid, plan_id: plan.id, day_order: index,
        day_name: day.day, title: day.title, data: day,
      }))))
    }
  }

  if (state.nutrition) {
    const id = `nutrition-${state.plan?.id || 'current'}`
    await check(supabase.from('nutrition_plans').upsert({ id, user_id: uid, data: state.nutrition }))
  }
  if (state.logs.length) {
    await check(supabase.from('workout_logs').upsert(state.logs.map(log => ({
      id: log.id, user_id: uid, plan_day_id: log.planDayId, exercise_id: log.exerciseId,
      weight_used: log.weight || null, reps_done: log.reps || null, done: log.done,
      log_date: log.date, data: log,
    }))))
  }
  if (state.progress.length) {
    await check(supabase.from('progress_records').upsert(state.progress.map(record => ({
      id: record.id, user_id: uid, weight_kg: record.weight, height_cm: record.height,
      note: record.note, record_date: record.date, data: record,
    }))))
  }
  // Keep deletions from the progress history reflected in the user's cloud account.
  const { data: storedProgress, error: progressError } = await supabase.from('progress_records').select('id').eq('user_id', uid)
  if (progressError) throw new Error(progressError.message)
  const keep = new Set(state.progress.map(record => record.id))
  const staleIds = (storedProgress || []).map(row => row.id as string).filter(id => !keep.has(id))
  if (staleIds.length) await check(supabase.from('progress_records').delete().eq('user_id', uid).in('id', staleIds))
}
