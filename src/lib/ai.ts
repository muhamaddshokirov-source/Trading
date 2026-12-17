import type { Profile, WorkoutPlan, PlanDay, NutritionPlan, Exercise, ProgressRecord, LogEntry } from './types'
import { GOALS } from './types'
import { EXERCISES } from '../data/exercises'

const equipmentUz: Record<string, string> = { gantel:'gantel', shtanga:'shtanga', mashina:'mashina', blok:'blok trenajyori', yugurish:'yugurish yo‘lagi', skamya:'skamya', turnik:'turnik', tana:'tana vazni' }
const pick = (arr: Exercise[], count: number, used: Set<string>) => {
  const out: Exercise[] = []
  for (const exercise of arr) {
    if (!used.has(exercise.id)) {
      out.push(exercise)
      used.add(exercise.id)
      if (out.length >= count) break
    }
  }
  return out
}

function availableExercises(muscle: string, equipment: string[], beginner: boolean) {
  const matching = EXERCISES.filter(exercise => {
    if (exercise.muscle !== muscle) return false
    if (beginner && exercise.difficulty === 'Qiyin') return false
    // An exercise that needs two pieces of equipment is only offered when both are selected.
    return exercise.equipment.every(item => item === 'tana' || equipment.includes(item))
  })
  return beginner ? matching.sort((a, b) => (a.difficulty === 'Oson' ? 0 : 1) - (b.difficulty === 'Oson' ? 0 : 1)) : matching
}

export function usesBeginnerAbaTemplate(profile: Profile): boolean {
  const requiredEquipment = ['yugurish', 'mashina', 'blok', 'gantel', 'skamya']
  const availableEquipment = Array.isArray(profile.equipment) ? profile.equipment : []
  return (profile.age < 18 || profile.experience === 'boshlangich') &&
    profile.daysPerWeek === 3 && profile.location === 'zal' &&
    requiredEquipment.every(item => availableEquipment.includes(item))
}

export function generatePlan(profile: Profile): WorkoutPlan {
  const isMinor = profile.age < 18
  const isBeginner = profile.experience === 'boshlangich'
  const safeBeginner = isMinor || isBeginner
  const equipment = profile.equipment.length ? profile.equipment : ['tana']
  const sets = safeBeginner ? 2 : 3
  const reps = profile.goal === 'kuch' && !isMinor ? '6-8' : profile.goal === 'chidamlilik' ? '10-15' : '8-12'
  const rest = profile.goal === 'kuch' && !isMinor ? 120 : 90
  const maxExercises = profile.minutes <= 30 ? 4 : profile.minutes <= 45 ? 5 : 6
  const note = isMinor
    ? 'Texnika va qulay harakatga e’tibor bering; qarshilikni murabbiy bilan tanlang.'
    : 'Boshqarish oson qarshilikdan boshlang; texnika buzilsa to‘xtab, murabbiydan maslahat oling.'

  const daysByCount: Record<number, string[]> = {
    2: ['Dushanba', 'Payshanba'],
    3: ['Dushanba', 'Chorshanba', 'Juma'],
    4: ['Dushanba', 'Seshanba', 'Payshanba', 'Juma'],
    5: ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma'],
    6: ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'],
  }
  const preferredDays = profile.trainingDays.length === profile.daysPerWeek ? profile.trainingDays : []
  const useBeginnerAba = usesBeginnerAbaTemplate(profile)
  const dayNames = useBeginnerAba
    ? ['Dushanba', 'Chorshanba', 'Juma']
    : (preferredDays.length ? preferredDays : (daysByCount[profile.daysPerWeek] || daysByCount[3])).slice(0, profile.daysPerWeek)

  const splits: { title: string; focus: string; muscles: string[] }[] = []
  if (profile.daysPerWeek <= 3) {
    splits.push(
      { title: 'To‘liq tana A', focus: 'Ko‘krak, orqa, oyoq', muscles: ['chest', 'back', 'legs', 'core'] },
      { title: 'To‘liq tana B', focus: 'Yelka, qo‘l, oyoq', muscles: ['shoulders', 'biceps', 'triceps', 'legs', 'core'] },
      { title: 'To‘liq tana C', focus: 'Butun tana', muscles: ['chest', 'back', 'legs', 'shoulders', 'core'] },
    )
  } else if (profile.daysPerWeek === 4) {
    splits.push(
      { title: 'Yuqori tana', focus: 'Ko‘krak, orqa, yelka', muscles: ['chest', 'back', 'shoulders', 'biceps'] },
      { title: 'Pastki tana', focus: 'Oyoq, qorin', muscles: ['legs', 'core', 'triceps'] },
      { title: 'Yuqori tana B', focus: 'Ko‘krak, orqa, qo‘l', muscles: ['chest', 'back', 'biceps', 'triceps'] },
      { title: 'Pastki tana B', focus: 'Oyoq, qorin', muscles: ['legs', 'core'] },
    )
  } else {
    splits.push(
      { title: 'Push (itish)', focus: 'Ko‘krak, yelka, triceps', muscles: ['chest', 'shoulders', 'triceps'] },
      { title: 'Pull (tortish)', focus: 'Orqa, biceps', muscles: ['back', 'biceps', 'core'] },
      { title: 'Oyoq', focus: 'Oyoq, qorin', muscles: ['legs', 'core'] },
      { title: 'Yuqori tana', focus: 'Ko‘krak, orqa, yelka', muscles: ['chest', 'back', 'shoulders'] },
      { title: 'Pastki tana', focus: 'Oyoq, kalça', muscles: ['legs', 'core'] },
      { title: 'To‘liq tana', focus: 'Butun tana', muscles: ['chest', 'back', 'legs', 'core'] },
    )
  }

  const planId = `plan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  const warmup: PlanDay['warmup'] = {
    exerciseId: 'cardio',
    duration: '5–7 daqiqa',
    note: 'Yengil yurish yoki yugurish sur’atida tanani qizdiring; shoshilmasdan boshlang.',
  }
  const twoSet = (
    exerciseId: string,
    reps: string,
    exerciseNote: string,
    unit?: 'reps' | 'seconds' | 'perSide',
  ): PlanDay['exercises'][number] => ({ exerciseId, sets: 2, reps, unit, rest: 90, note: exerciseNote })
  const fixedDays: PlanDay[] = [
    {
      id: `${planId}-d0`, day: 'Dushanba', title: 'Mashg‘ulot A', focus: 'Oyoq · ko‘krak · orqa · qorin', warmup,
      exercises: [
        twoSet('legpress', '10-12', 'Tizzalarni qulflamasdan, harakatni nazorat qiling.'),
        twoSet('chestpress', '10', 'Belni suyanchiqda tuting; yelkani oldinga chiqarmang.'),
        twoSet('lat', '10-12', 'Dastakni ko‘krak yuqorisiga torting, gavdani tebratmang.'),
        twoSet('seatedrow', '10-12', 'Dastakni qorin tomonga torting, gavdani tik tuting.'),
        twoSet('plank', '15-20', 'Belni neytral tutib, nafasni ushlamasdan ushlab turing.', 'seconds'),
      ],
    },
    {
      id: `${planId}-d1`, day: 'Chorshanba', title: 'Mashg‘ulot B', focus: 'Oyoq · ko‘krak · qo‘l · qorin', warmup,
      exercises: [
        twoSet('bodysquat', '10', 'Qulay chuqurlikda cho‘kkalang; tizzalar oyoq uchlari yo‘nalishida.'),
        twoSet('incline', '10', 'Skamyani taxminan 30° ga sozlang; yengil gantellardan boshlang.'),
        twoSet('legcurl', '12', 'Tizzalarni trenajyor o‘qiga moslang; qaytishni sekin bajaring.'),
        twoSet('curl', '10', 'Tirsaklarni gavda yonida tuting, tanani tebratmang.'),
        twoSet('triceps', '10', 'Tirsaklarni gavdaga yaqin, bilaklarni nazoratda tuting.'),
        twoSet('deadbug', '8', 'Har tomonga 8 ta; belni polga yengil bosib, sekin bajaring.', 'perSide'),
      ],
    },
    {
      id: `${planId}-d2`, day: 'Juma', title: 'Mashg‘ulot A', focus: 'Oyoq · ko‘krak · orqa · qorin', warmup,
      exercises: [
        twoSet('legpress', '10-12', 'Tizzalarni qulflamasdan, harakatni nazorat qiling.'),
        twoSet('chestpress', '10', 'Belni suyanchiqda tuting; yelkani oldinga chiqarmang.'),
        twoSet('lat', '10-12', 'Dastakni ko‘krak yuqorisiga torting, gavdani tebratmang.'),
        twoSet('seatedrow', '10-12', 'Dastakni qorin tomonga torting, gavdani tik tuting.'),
        twoSet('plank', '15-20', 'Belni neytral tutib, nafasni ushlamasdan ushlab turing.', 'seconds'),
      ],
    },
  ]
  const days: PlanDay[] = useBeginnerAba ? fixedDays : dayNames.map((day, index) => {
    const split = splits[index % splits.length]
    const used = new Set<string>()
    let selected: Exercise[] = []
    for (const muscle of split.muscles) {
      const count = muscle === 'core' || safeBeginner ? 1 : 2
      selected = selected.concat(pick(availableExercises(muscle, equipment, safeBeginner), count, used))
    }
    if (selected.length < Math.min(4, maxExercises)) {
      const remaining = EXERCISES.filter(exercise =>
        !used.has(exercise.id) &&
        (!safeBeginner || exercise.difficulty !== 'Qiyin') &&
        exercise.equipment.every(item => item === 'tana' || equipment.includes(item)),
      )
      selected = selected.concat(pick(remaining, Math.min(4, maxExercises) - selected.length, used))
    }
    return {
      id: `${planId}-d${index}`,
      day,
      title: split.title,
      focus: split.focus,
      exercises: selected.slice(0, maxExercises).map(exercise => ({ exerciseId: exercise.id, sets, reps, rest, note, reason: `${exercise.muscleUz} mushak guruhini ishlatadi va ${split.focus.toLowerCase()} yo‘nalishiga mos.` })),
    }
  })

  const bodyContext = isMinor
    ? 'Voyaga yetmaganlar uchun BMI yoki vazn toifasi talqin qilinmaydi; bo‘y va vazn faqat profil konteksti sifatida olinadi.'
    : `Bo‘y ${profile.height} sm, vazn ${profile.weight} kg. BMI taxminiy ko‘rsatkich, tibbiy xulosa emas (${(profile.weight / Math.pow(profile.height / 100, 2)).toFixed(1)}).`
  const analysis = [
    `Yosh ${profile.age}; tajriba: ${isBeginner ? 'boshlang‘ich' : profile.experience === 'orta' ? 'o‘rta' : 'ilg‘or'}. ${bodyContext}`,
    `Maqsad: ${GOALS[profile.goal] || profile.goal}. Faollik darajasi: ${profile.activity}; haftada ${dayNames.length} kun, har mashg‘ulotga ${profile.minutes} daqiqa ajratilgan, afzal vaqt: ${profile.preferredTime || 'ko‘rsatilmagan'}.`,
    `Jihozlar: ${equipment.map(item => equipmentUz[item] || item).join(', ')}. Reja tanlangan jihoz va haftalik kunlarga moslashtirildi; mashqlar orasida tiklanish uchun vaqt qoldiring.`,
    useBeginnerAba ? 'Boshlang‘ich A/B/A dasturi: Dushanba A, Chorshanba B va Juma A; har bir kuch mashqi 2 setdan, setlar orasida 90 soniya dam.' : '',
    profile.bodyDesc ? `Tana tuzilishi bo‘yicha tavsif: “${profile.bodyDesc}” — bu foydalanuvchi bergan tavsif, tibbiy xulosa emas.` : '',
    profile.limitations || profile.medical
      ? 'Kiritilgan cheklovlar avtomatik tibbiy baholanmaydi. Mashqlarni boshlashdan oldin malakali mutaxassis bilan mosligini tekshiring; og‘riq yoki noqulaylik bo‘lsa to‘xtating.'
      : 'Cheklov ko‘rsatilmagan. Yangi yoki og‘riqli alomat paydo bo‘lsa, mashqni to‘xtatib mutaxassis bilan maslahatlashing.',
    isMinor
      ? '18 yoshgacha: sog‘lom rivojlanish va texnika ustuvor. Agressiv vazn maqsadi, qat’iy dieta, kaloriya defitsiti va qo‘shimchalar tavsiya etilmaydi; murabbiy va ota-ona/vasiy ishtiroki muhim.'
      : 'Harakatlarni shoshmasdan o‘rganing; og‘irlikni faqat texnika barqaror bo‘lganda va zarur bo‘lsa murabbiy ko‘magida o‘zgartiring.',
    profile.aspirationalWeight ? `${profile.aspirationalWeight} — siz kiritgan uzoq muddatli orzu; bu tibbiy tavsiya yoki kafolatlangan natija emas.` : '',
  ].filter(Boolean)

  return {
    id: planId,
    createdAt: new Date().toISOString(),
    days,
    analysis,
    isMinor,
    sessionDuration: useBeginnerAba ? '45–70 daqiqa' : undefined,
    guidance: useBeginnerAba ? [
      'Har bir set orasida 1–2 daqiqa dam oling.',
      'Yengil vazndan boshlang; og‘riq yoki texnika buzilishi bo‘lsa to‘xtang.',
      'Mashqlarni ilk bor bajarishda murabbiydan texnikani tekshirtiring.',
      'Chorshanba uchun siz sanagan 6 ta mashq kiritildi; yettinchi mashq qo‘shilmadi.',
    ] : undefined,
    focus: useBeginnerAba
      ? 'Dushanba A / Chorshanba B / Juma A. Har mashg‘ulot 45–70 daqiqa; avval yengil yuklama va toza texnika.'
      : `Asosiy e’tibor: ${splits[0].focus}. Avval texnika, keyin muntazamlik va yetarli tiklanish.`,
    recovery: useBeginnerAba
      ? 'Setlar orasida 1–2 daqiqa dam oling. Mashg‘ulotlar orasidagi dam olish kunlarini saqlang; o‘tkir og‘riq bo‘lsa to‘xtating.'
      : isMinor
        ? 'Mashqlar orasida tiklanish kunlarini saqlang; o‘smirlar uchun odatda 8–10 soat uyqu muhim. O‘tkir og‘riq yoki noodatiy holat bo‘lsa mashqni to‘xtating va kattalarga ayting.'
        : 'Tiklanish kunlarini saqlang; odatda 7–9 soat uyqu va muntazam dam olish yordam beradi. O‘tkir og‘riq yoki noodatiy holatda mashqni to‘xtating.',
    progression: useBeginnerAba
      ? 'Harakatlarni yengil vazn bilan o‘rganing. Takrorlarni nazorat bilan bajara olsangizgina qarshilikni oz-ozdan oshiring; yukni murabbiy bilan tanlang.'
      : isMinor
        ? 'Takror yoki qarshilikni faqat texnika oson va barqaror bo‘lganda, malakali murabbiy nazorati bilan o‘zgartiring. Og‘irlik yoki vazn maqsadiga shoshilmang.'
        : 'Takror yoki qarshilikni faqat barcha takrorlar yaxshi texnika bilan oson bajarilganda oz-ozdan oshiring; texnika buzilsa kamaytiring. Aniq og‘irlikni murabbiy bilan tanlang.',
  }
}

const isExcludedByAllergy = (food: string, allergies: string) => {
  const a = allergies.toLowerCase().replace(/[’‘`]/g, "'")
  const f = food.toLowerCase().replace(/[’‘`]/g, "'")
  const groups = [
    { keys: ['sut', 'milk', 'dairy', 'laktoza', 'lactose', 'yogurt', 'qatiq', 'tvorog', 'pishloq', 'cheese'], foods: ['sut', 'milk', 'yogurt', 'qatiq', 'tvorog', 'pishloq', 'cheese'] },
    { keys: ['tuxum', 'egg'], foods: ['tuxum', 'egg'] },
    { keys: ['yong', 'nuts', 'peanut', 'bodom', 'almond', 'pista', 'funduk'], foods: ['yong', 'nuts', 'peanut', 'bodom', 'almond', 'pista', 'funduk'] },
    { keys: ['gluten', 'bugdoy', 'bug\'doy', 'wheat'], foods: ['non', 'bug', 'wheat', 'gluten'] },
    { keys: ['tovuq', 'chicken'], foods: ['tovuq', 'chicken'] },
    { keys: ['mol', 'beef'], foods: ['mol go', 'beef'] },
    { keys: ['baliq', 'fish'], foods: ['baliq', 'fish'] },
  ]
  return groups.some(group => group.keys.some(key => a.includes(key)) && group.foods.some(key => f.includes(key)))
}

export function generateNutrition(profile: Profile): NutritionPlan {
  const isMinor = profile.age < 18
  const diet = profile.diet.toLowerCase().replace(/[’‘`]/g, "'")
  const vegetarian = /vegetarian|vegan|go'sht yemayman|meat-free/.test(diet)
  const vegan = diet.includes('vegan')
  const hasRestrictions = !!(profile.allergies.trim() || profile.diet.trim())
  const meals: NutritionPlan['meals'] = [
    { id: 'm1', type: 'Nonushta', title: 'Tuxum va suli', foods: ['Tuxum', 'Suli yormasi', 'Sut yoki yogurt', 'Meva'], portion: 'To‘yimli, odatiy porsiya', protein: 'Oqsil manbai: tuxum yoki sut mahsuloti', image: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?q=80&w=900&auto=format&fit=crop', alternatives: ['Tvorog va meva', 'Yogurt va suli', 'Tuxum va non'] },
    { id: 'm2', type: 'Ertalabki tamaddi', title: 'Yogurt va meva', foods: ['Yogurt', 'Olma yoki banan', 'Yong‘oq (allergiya bo‘lmasa)'], portion: 'Yengil tamaddi', protein: 'Oqsil manbai: yogurt', image: 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?q=80&w=900&auto=format&fit=crop', alternatives: ['Sut', 'Tvorog', 'Meva va suli'] },
    { id: 'm3', type: 'Tushlik', title: 'Tovuq va guruch', foods: ['Tovuq go‘shti yoki loviya', 'Guruch', 'Sabzavot salati'], portion: 'Muvozanatli, to‘yimli porsiya', protein: 'Oqsil manbai: tovuq yoki loviya', image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?q=80&w=900&auto=format&fit=crop', alternatives: ['Mol go‘shti va kartoshka', 'Osh — odatiy porsiya', 'Loviya va guruch'] },
    { id: 'm4', type: 'Tushdan keyingi tamaddi', title: 'Sut va non', foods: ['Sut yoki yogurt', 'Non yoki meva', 'Pishloq (ixtiyoriy)'], portion: 'Yengil tamaddi', protein: 'Oqsil manbai: sut mahsuloti', image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?q=80&w=900&auto=format&fit=crop', alternatives: ['Yogurt va meva', 'Tvorog', 'Meva va yong‘oq'] },
    { id: 'm5', type: 'Kechki ovqat', title: 'Go‘sht yoki loviya va sabzavot', foods: ['Tovuq, mol go‘shti yoki loviya', 'Sabzavot', 'Kartoshka yoki guruch'], portion: 'Ochlik va to‘qlik hissiga mos', protein: 'Oqsil manbai: go‘sht yoki dukkakli', image: 'https://images.unsplash.com/photo-1540189549336-e6e99c629fe0?q=80&w=900&auto=format&fit=crop', alternatives: ['Tuxum va sabzavot', 'Loviya va guruch', 'Tvorog va non'] },
  ]
  const adaptedMeals = meals.map(meal => {
    let foods = meal.foods.filter(food => !isExcludedByAllergy(food, profile.allergies))
    let alternatives = meal.alternatives.filter(food => !isExcludedByAllergy(food, profile.allergies))
    if (vegetarian) {
      foods = foods.map(food => /tovuq|mol go|go‘sht|go'sht|baliq/i.test(food) ? 'Loviya yoki no‘xat' : food)
      alternatives = alternatives.map(food => /tovuq|mol go|go‘sht|go'sht|baliq/i.test(food) ? 'Loviya va guruch' : food)
    }
    if (vegan) {
      const nonVegan = /tuxum|egg|sut|milk|yogurt|qatiq|tvorog|pishloq|cheese/i
      foods = foods.filter(food => !nonVegan.test(food))
      alternatives = alternatives.filter(food => !nonVegan.test(food))
    }
    if (!foods.length) foods = ['O‘zingizga mos va tarkibi tekshirilgan taom']
    if (!alternatives.length) alternatives = ['O‘zingizga mos, tarkibi tekshirilgan taom']
    const title = isExcludedByAllergy(meal.title, profile.allergies) || (vegetarian && /tovuq|mol go|go‘sht|go'sht|baliq/i.test(meal.title)) || (vegan && /tuxum|yogurt|sut|tvorog/i.test(meal.title))
      ? `Muvozanatli ${meal.type.toLowerCase()}`
      : meal.title
    return { ...meal, title, foods, alternatives }
  })
  return {
    meals: adaptedMeals,
    hydration: 'Suvni kun davomida va mashg‘ulot atrofida muntazam iching; issiq havoda ehtiyoj ortishi mumkin. Chanqoqqa quloq soling, majburan ko‘p suv ichmang.',
    note: isMinor
      ? `O‘sish davrida yetarli va muvozanatli ovqatlanish muhim. Mos bo‘lsa oqsil uchun tuxum, sut mahsuloti yoki dukkaklilar; uglevod uchun guruch, suli, kartoshka, non va mevalar; yog‘ uchun yong‘oq yoki o‘simlik yog‘ini tanlash mumkin. Kaloriya cheklash, majburiy vazn oshirish yoki qo‘shimchalar tavsiya etilmaydi. Muhim o‘zgarishlarni ota-ona/vasiy bilan muhokama qiling.${hasRestrictions ? ' Kiritilgan ovqatlanish afzalligi/allergiya avtomatik xavfsizlik kafolati emas — mahsulot tarkibini tekshiring va zarur bo‘lsa mutaxassis bilan maslahatlashing.' : ''}`
      : `Oqsil manbalari: tuxum, tovuq, mol go‘shti, dukkakli, tvorog va sut mahsulotlari. Uglevodlar: guruch, kartoshka, suli, non, meva va sabzavotlar. Menyu umumiy misol; ehtiyoj va afzalliklarga moslang.${hasRestrictions ? ' Allergiya yoki maxsus parhez kiritilgan: tarkibni qadoqdan tekshiring; avtomatik reja xavfsizlikni kafolatlamaydi.' : ''}`,
  }
}

export function chatbotReply(question: string, profile: Profile | null, plan: WorkoutPlan | null, progress: ProgressRecord[] = [], logs: LogEntry[] = []): string {
  const q = question.toLowerCase()
  const name = profile?.fullName || 'do‘stim'
  const minor = !!profile && profile.age < 18
  if (q.includes('ko‘krak') || q.includes("ko'krak") || q.includes('press') || q.includes('push')) {
    return `${name}, ko‘krak pressi texnikasini avval yengil qarshilikda o‘rganing: yelka pichoqlarini qulay tuting, harakatni nazorat bilan bajaring va og‘riq bo‘lsa to‘xtang. Aniq qarshilikni malakali murabbiy bilan tanlang. Mashqlar bo‘limida batafsil qadamlar bor${minor ? '; 18 yoshgacha murabbiy nazorati muhim' : ''}.`
  }
  if (q.includes('bugun') || q.includes('today')) {
    if (!plan) return 'Hali rejangiz yaratilmagan. Profilni to‘ldirib “AI Planimni yarat” tugmasini bosing — keyin bugungi mashqni aytaman.'
    const today = new Date().toLocaleDateString('uz-UZ', { weekday: 'long' }).toLowerCase()
    const day = plan.days.find(item => item.day.toLowerCase() === today)
    return day
      ? `Bugun (${day.day}) — “${day.title}”: ${day.exercises.length} ta mashq, e’tibor: ${day.focus}. Mashqlar bo‘limida boshlashingiz mumkin.`
      : `Bugun rejangizda mashg‘ulot belgilanmagan. Tiklanishga vaqt ajrating; keyingi mashqni haftalik jadvaldan ko‘ring.`
  }
  if (q.includes('dam olish') || q.includes('rest') || q.includes('qancha')) return 'Mashqlar orasida yetarli dam oling; rejangizdagi harakatlar uchun dam olish oralig‘i ko‘rsatilgan. Nafas tiklanmaguncha keyingi setga shoshilmang. Og‘riq bo‘lsa to‘xtang.'
  if (q.includes('ovqat') || q.includes('yeyish') || q.includes('eat') || q.includes('protein') || q.includes('oqsil')) return minor
    ? 'Mashqdan keyin odatiy muvozanatli ovqat yetarli bo‘ladi: masalan, guruch va tovuq/loviya, tuxum va non, yoki yogurt va meva (allergiya bo‘lmasa). Qat’iy dieta yoki qo‘shimcha kerak emas; muhim o‘zgarishlarni ota-ona/vasiy bilan kelishing.'
    : 'Mashqdan keyin odatiy muvozanatli ovqat tanlang: guruch va tovuq/loviya, tuxum va non, yoki yogurt va meva (afzallik/allergiyangizga mos bo‘lsa). Ovqatlanish bo‘limida misollar bor.'
  if (q.includes('texnika') || q.includes('xato') || q.includes('og‘riq') || q.includes("og'riq") || q.includes('ogriq')) return 'Texnikani avval yengil qarshilikda o‘rganing, belni neytral tuting va harakatni nazorat qiling. O‘tkir og‘riq, bosh aylanishi yoki noodatiy alomat bo‘lsa darhol to‘xtang; jarohat yoki tibbiy savol bo‘lsa kattalar/mutaxassisga murojaat qiling.'
  if (q.includes('o‘zgartir') || q.includes("o'zgartir") || q.includes('modify') || q.includes('almashtir')) return 'Muayyan mashqni almashtirish uchun Mashqlar rejasidagi “Almashtirish” tugmasini bosing. Rejani yangilash uchun Profil bo‘limidan “AI rejani qayta yaratish” ni tanlang.'
  if (q.includes('progress') || q.includes('natija') || q.includes('tahlil') || q.includes('rivojlan')) {
    const cutoff = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const weeklyDone = logs.filter(log => log.done && log.date >= cutoff).length
    const records = [...progress].sort((a, b) => a.date.localeCompare(b.date))
    const latest = records[records.length - 1]
    if (minor) return `Oxirgi 7 kunda ${weeklyDone} ta mashq bajarilgan deb belgilangan${latest ? `; so‘nggi o‘lchov ${latest.date} kuni kiritilgan` : ''}. O‘sish davrida vazn o‘zgarishini talqin qilmayman — muntazamlik, texnika va o‘zingizni qanday his qilishingiz ham muhim. ${plan?.progression || 'Rejangizdagi progressiya qoidalariga amal qiling'}; muhim o‘zgarishlarni ota-ona/vasiy va murabbiy bilan muhokama qiling.`
    const change = records.length > 1 ? ` Kiritilgan o‘lchovlar orasidagi farq: ${(records[records.length - 1].weight - records[0].weight).toFixed(1)} kg (faqat yozuvlar farqi, tibbiy baho emas).` : ''
    return `Oxirgi 7 kunda ${weeklyDone} ta mashq bajarilgan deb belgilangan. ${records.length ? `O‘lchov yozuvlari: ${records.length}.${change}` : 'Hali o‘lchov yozuvi yo‘q.'} ${plan?.progression || 'Muntazamlik va texnikani kuzating.'}`
  }
  if (q.includes('vazn') || q.includes('weight')) return minor
    ? 'O‘sish davrida vazn yagona progress mezoni emas. Kuch, texnika, chidamlilik, uyqu va o‘zingizni qanday his qilishingizni ham kuzating. Agressiv vazn maqsadi qo‘ymang; ota-ona/vasiy va malakali mutaxassis bilan maslahat qiling.'
    : 'Vazn yagona progress mezoni emas. Kuch, texnika, muntazamlik va o‘zingizni qanday his qilishingizni ham kuzating; vazn o‘zgarishi bo‘yicha qat’iy maqsad qo‘yishdan oldin mutaxassis bilan maslahat qiling.'
  if (q.includes('salom') || q.includes('hello')) return `Salom, ${name}! Men FitGen AI murabbiyingizman. Bugungi reja, mashq texnikasi, tiklanish yoki ovqatlanish misollari haqida so‘rashingiz mumkin.`
  return 'Sizga mashq rejasi, texnika, tiklanish yoki muvozanatli ovqatlanish misollari haqida yordam bera olaman. Tibbiy tashxis qo‘ymayman va xavfsiz bo‘lmagan mashq bo‘yicha ko‘rsatma bermayman; shubhali holatda mutaxassisga murojaat qiling.'
}

export function validateWorkoutPlan(value: unknown): value is WorkoutPlan {
  if (!value || typeof value !== 'object') return false
  const plan = value as WorkoutPlan
  if (!Array.isArray(plan.days) || plan.days.length < 2 || plan.days.length > 6) return false
  const allowed = new Set(EXERCISES.map(exercise => exercise.id))
  const validWarmup = (warmup: PlanDay['warmup']) => warmup === undefined || (
    !!warmup && allowed.has(warmup.exerciseId) && typeof warmup.duration === 'string' && typeof warmup.note === 'string'
  )
  return typeof plan.id === 'string' && Array.isArray(plan.analysis) && typeof plan.focus === 'string' &&
    typeof plan.recovery === 'string' && typeof plan.progression === 'string' &&
    (plan.sessionDuration === undefined || typeof plan.sessionDuration === 'string') &&
    (plan.guidance === undefined || (Array.isArray(plan.guidance) && plan.guidance.every(item => typeof item === 'string'))) &&
    plan.days.every(day => typeof day.id === 'string' && typeof day.day === 'string' && Array.isArray(day.exercises) && validWarmup(day.warmup) &&
      day.exercises.length > 0 && day.exercises.length <= 8 && day.exercises.every(exercise =>
        allowed.has(exercise.exerciseId) && Number.isInteger(exercise.sets) && exercise.sets >= 1 && exercise.sets <= 5 &&
        typeof exercise.reps === 'string' && /^\d{1,2}(?:-\d{1,2})?$/.test(exercise.reps) &&
        (exercise.unit === undefined || ['reps', 'seconds', 'perSide'].includes(exercise.unit)) &&
        Number.isInteger(exercise.rest) && exercise.rest >= 30 && exercise.rest <= 180 && typeof exercise.note === 'string'))
}

export function validateNutritionPlan(value: unknown): value is NutritionPlan {
  if (!value || typeof value !== 'object') return false
  const nutrition = value as NutritionPlan
  return Array.isArray(nutrition.meals) && nutrition.meals.length === 5 &&
    nutrition.meals.every(meal => typeof meal.id === 'string' && typeof meal.title === 'string' &&
      Array.isArray(meal.foods) && meal.foods.every(food => typeof food === 'string') &&
      Array.isArray(meal.alternatives) && meal.alternatives.every(food => typeof food === 'string')) &&
    typeof nutrition.hydration === 'string' && typeof nutrition.note === 'string'
}

export async function tryServerAI(path: string, body: unknown): Promise<any | null> {
  if (import.meta.env.VITE_STATIC_DEMO === 'true') return null
  try {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  }
}
