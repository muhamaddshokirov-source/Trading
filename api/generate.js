// Optional secure server-side LLM personalization endpoint (Vercel serverless).
// The exercise schedule is built from the curated local library; the LLM can only
// enrich the explanation. Every received plan is validated before it is returned.
const EXERCISE_IDS = new Set([
  'pushup', 'bench', 'dbpress', 'cablefly', 'pullup', 'lat', 'row', 'deadlift',
  'shoulder', 'lateral', 'curl', 'triceps', 'squat', 'goblet', 'lunge',
  'legpress', 'calf', 'plank', 'crunch', 'legraise', 'russian', 'stretch',
  'cardio', 'incline', 'facepull', 'hammer', 'dip', 'hipthrust', 'bodysquat', 'reverseLunge',
  'superman', 'pikepushup', 'diamondpushup', 'chinup', 'chestpress', 'seatedrow', 'legcurl', 'deadbug',
])
const isObject = value => value && typeof value === 'object' && !Array.isArray(value)
const safeText = (value, max = 500) => typeof value === 'string' ? value.trim().slice(0, max) : ''

function validateProfile(profile) {
  return isObject(profile) && Number.isInteger(Number(profile.age)) && Number(profile.age) >= 10 && Number(profile.age) <= 110 &&
    Number(profile.height) > 0 && Number(profile.height) <= 260 && Number(profile.weight) > 0 && Number(profile.weight) <= 500 &&
    Number.isInteger(Number(profile.daysPerWeek)) && Number(profile.daysPerWeek) >= 2 && Number(profile.daysPerWeek) <= 6
}
function validatePlan(plan, profile) {
  if (!isObject(plan) || typeof plan.id !== 'string' || !Array.isArray(plan.days) ||
      plan.days.length !== Number(profile.daysPerWeek) || plan.days.length < 2 || plan.days.length > 6 ||
      !Array.isArray(plan.analysis) || typeof plan.focus !== 'string' || typeof plan.recovery !== 'string' || typeof plan.progression !== 'string') return false
  return plan.days.every(day => isObject(day) && typeof day.id === 'string' && typeof day.day === 'string' &&
    Array.isArray(day.exercises) && day.exercises.length > 0 && day.exercises.length <= 8 &&
    day.exercises.every(ex => isObject(ex) && EXERCISE_IDS.has(ex.exerciseId) &&
      Number.isInteger(ex.sets) && ex.sets >= 1 && ex.sets <= 5 &&
      typeof ex.reps === 'string' && /^\d{1,2}(?:-\d{1,2})?$/.test(ex.reps) &&
      Number.isInteger(ex.rest) && ex.rest >= 30 && ex.rest <= 180 && typeof ex.note === 'string'))
}
function validateNutrition(nutrition) {
  return isObject(nutrition) && Array.isArray(nutrition.meals) && nutrition.meals.length === 5 &&
    nutrition.meals.every(meal => isObject(meal) && typeof meal.id === 'string' &&
      typeof meal.title === 'string' && Array.isArray(meal.foods) && Array.isArray(meal.alternatives))
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' })
  const { profile, plan: basePlan, nutrition: baseNutrition } = req.body || {}
  if (!validateProfile(profile) || !validatePlan(basePlan, profile) || !validateNutrition(baseNutrition)) {
    return res.status(400).json({ error: 'invalid_plan_input' })
  }
  const key = process.env.OPENAI_API_KEY
  if (!key) return res.status(503).json({ error: 'ai_unavailable' })

  try {
    const payload = {
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: 'FitGen AI uchun tabiiy o‘zbek tilida qisqa, aniq, xavfsiz tushuntirish yoz. Faqat JSON qaytar: {"analysis":["..."],"focus":"...","recovery":"...","progression":"...","nutritionNote":"..."}. Mashqlar, set/takror sonlari va menyuni o‘zgartirma; ular ilova tomonidan tekshirilgan. Tibbiy tashxis, kaloriya hisobi, vazn/timeline kafolati, qo‘shimcha yoki dori tavsiya qilma. 18 yoshgacha foydalanuvchida sog‘lom rivojlanish, texnika, murabbiy nazorati va ovqat o‘zgarishlarida ota-ona/vasiy ishtirokini ta’kidla. Cheklovlar bo‘lsa, ularni tashxis qilma; mutaxassis bilan tekshirishni ayt.',
        },
        {
          role: 'user',
          content: JSON.stringify({
            profile: {
              age: profile.age, height: profile.height, weight: profile.weight,
              experience: profile.experience, goal: profile.goal, activity: profile.activity,
              daysPerWeek: profile.daysPerWeek, minutes: profile.minutes,
              equipment: profile.equipment, location: profile.location,
            },
            schedule: basePlan.days.map(day => ({ day: day.day, title: day.title, focus: day.focus,
              exercises: day.exercises.map(ex => ex.exerciseId) })),
          }),
        },
      ],
      max_tokens: 700,
    }
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify(payload),
    })
    if (!response.ok) return res.status(502).json({ error: 'ai_provider_error' })
    const result = await response.json()
    const text = result.choices?.[0]?.message?.content || '{}'
    const generated = JSON.parse(text)
    const minor = Number(profile.age) < 18
    const unsafeMinorAdvice = minor && /kalori|defitsit|ozdir|vaznni oshir|tez vazn|supplement|qo‘shimcha|qo'shimcha|kafolat|kg\s*(hafta|oy)/i.test(JSON.stringify(generated))
    const analysisLines = Array.isArray(generated.analysis)
      ? generated.analysis.map(line => safeText(line, 280)).filter(Boolean).slice(0, 4)
      : []
    const plan = unsafeMinorAdvice ? basePlan : {
      ...basePlan,
      analysis: [...new Set([...basePlan.analysis.slice(0, 2), ...analysisLines, ...basePlan.analysis.slice(-2)])].slice(0, 8),
      focus: safeText(generated.focus, 400) || basePlan.focus,
      recovery: safeText(generated.recovery, 500) || basePlan.recovery,
      progression: safeText(generated.progression, 500) || basePlan.progression,
    }
    const nutrition = unsafeMinorAdvice ? baseNutrition : {
      ...baseNutrition,
      note: safeText(generated.nutritionNote, 700) || baseNutrition.note,
    }
    if (!validatePlan(plan, profile) || !validateNutrition(nutrition)) {
      return res.status(422).json({ error: 'invalid_ai_output' })
    }
    return res.status(200).json({ plan, nutrition })
  } catch {
    return res.status(502).json({ error: 'ai_unavailable' })
  }
}
