// Secure server-side AI chat endpoint. Set OPENAI_API_KEY in Vercel env.
// If the model is unavailable, the browser falls back to its local Uzbek assistant.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' })
  const body = req.body || {}
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1200) : ''
  if (!message) return res.status(400).json({ error: 'message_required' })
  const key = process.env.OPENAI_API_KEY
  if (!key) return res.status(503).json({ error: 'ai_unavailable' })

  const profile = body.profile && typeof body.profile === 'object' ? body.profile : {}
  const age = Number(profile.age)
  const minor = Number.isFinite(age) && age < 18
  const planDays = Array.isArray(body.plan?.days) ? body.plan.days.slice(0, 6).map(day => ({
    day: String(day.day || '').slice(0, 40), title: String(day.title || '').slice(0, 80),
    focus: String(day.focus || '').slice(0, 180),
    exercises: Array.isArray(day.exercises) ? day.exercises.slice(0, 8).map(ex => String(ex.exerciseId || '').slice(0, 40)) : [],
  })) : []
  const progress = Array.isArray(body.progress) ? body.progress.slice(-8).map(record => ({
    date: String(record.date || '').slice(0, 10), weight: Number(record.weight) || null,
    height: Number(record.height) || null,
  })) : []
  const recentLogs = Array.isArray(body.logs) ? body.logs.filter(log => log && log.done).slice(-30).map(log => ({
    date: String(log.date || '').slice(0, 10), exerciseId: String(log.exerciseId || '').slice(0, 40),
    weight: String(log.weight || '').slice(0, 16), reps: String(log.reps || '').slice(0, 16),
  })) : []
  const context = {
    profile: {
      age: Number.isFinite(age) ? age : null,
      experience: String(profile.experience || '').slice(0, 30), goal: String(profile.goal || '').slice(0, 40),
      activity: String(profile.activity || '').slice(0, 30), daysPerWeek: Number(profile.daysPerWeek) || null,
      minutes: Number(profile.minutes) || null, equipment: Array.isArray(profile.equipment) ? profile.equipment.slice(0, 10) : [],
    },
    planDays, progress, recentLogs,
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: `Sen FitGen AI fitness yordamchisisan. Har doim tabiiy o‘zbek tilida qisqa va aniq javob ber. Foydalanuvchi profili, joriy haftalik reja va berilgan progress yozuvlaridan foydalan. Progress so‘ralganda faqat yozuvlardagi kuzatuvlarni tavsifla, tibbiy ma’no yuklama va vaznni yagona mezon qilma. Tibbiy tashxis qo‘yma, jarohatni davolash bo‘yicha ko‘rsatma bermagin va xavfli yuklama tavsiya qilma. O‘tkir og‘riq yoki noodatiy alomatda mashqni to‘xtatib, kattalar/mutaxassisga murojaat qilishni ayt. ${minor ? 'Foydalanuvchi 18 yoshga to‘lmagan: sog‘lom rivojlanish va texnikani ustuvor qil; agressiv vazn maqsadi, kaloriya defitsiti, qat’iy dieta, qo‘shimcha yoki performance-enhancing vosita tavsiya qilma; ovqatdagi katta o‘zgarishda ota-ona/vasiy ishtirokini tavsiya qil.' : 'Aniq og‘irlik buyurma; boshqarish oson qarshilikdan boshlash va zarur bo‘lsa murabbiy bilan tekshirishni ayt.'}` },
          { role: 'user', content: `Foydalanuvchi konteksti: ${JSON.stringify(context)}\nSavol: ${message}` },
        ],
        max_tokens: 600,
      }),
    })
    if (!response.ok) return res.status(502).json({ error: 'ai_provider_error' })
    const result = await response.json()
    const reply = result.choices?.[0]?.message?.content
    if (typeof reply !== 'string' || !reply.trim()) return res.status(502).json({ error: 'empty_reply' })
    return res.status(200).json({ reply: reply.trim().slice(0, 4000) })
  } catch {
    return res.status(502).json({ error: 'ai_unavailable' })
  }
}
