import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Activity, Apple, BarChart3, Bot, CalendarDays, Check, ChevronRight, Dumbbell, Flame, Heart, Home, Library, LogOut, Play, RefreshCw, Search, Sparkles, Target, Timer, TrendingUp, User, UtensilsCrossed, Weight, X, Zap, Brain, ShieldAlert, Clock, Repeat, ArrowRight, Plus, Trash2, Send, BookOpen, Trophy, Droplets, PlayCircle, Video, ExternalLink, CheckCircle2, CalendarCheck2, ChevronDown, MoreHorizontal } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, CartesianGrid } from 'recharts'
import type { State, Profile, Exercise, LogEntry, ProgressRecord, ChatMsg, AppUser } from './lib/types'
import { GOALS, DAYS_UZ } from './lib/types'
import { EXERCISES, MUSCLES } from './data/exercises'
import { generatePlan, generateNutrition, chatbotReply, tryServerAI, validateWorkoutPlan, validateNutritionPlan, usesBeginnerAbaTemplate } from './lib/ai'
import { supabase, isSupabase, loadCloudState, saveCloudState } from './lib/supabase'

const KEY = 'fitgen_state_v1'
const emptyProfile: Profile = { fullName:'', age:18, height:175, weight:70, gender:'', activity:'orta', experience:'boshlangich', goal:'mushak', bodyDesc:'', limitations:'', medical:'', diet:'', allergies:'', location:'zal', equipment:['gantel','shtanga','mashina','blok','yugurish','skamya'], daysPerWeek:3, minutes:60, preferredTime:'18:00-20:00', trainingDays:[], aspirationalWeight:'' }
const demoProfile: Profile = { ...emptyProfile, fullName:'Demo Foydalanuvchi', age:16, height:176, weight:62, gender:'erkak', experience:'boshlangich', goal:'mushak', bodyDesc:'Ozib ketgan (slim)', location:'zal', equipment:['gantel','shtanga','mashina','blok','yugurish','skamya'], daysPerWeek:3, minutes:90, preferredTime:'20:00-22:00', trainingDays:['Dushanba','Chorshanba','Juma'], aspirationalWeight:'75-80 kg' }
const EQ = [{id:'gantel',uz:'Gantellar'},{id:'shtanga',uz:'Shtanga'},{id:'mashina',uz:'Mashinalar'},{id:'blok',uz:'Blok (cable)'},{id:'yugurish',uz:'Yugurish yo\'lagi'},{id:'skamya',uz:'Skamya'},{id:'turnik',uz:'Turnik'},{id:'tana',uz:'Tana vazni'}]
const equipmentName = (id: string) => EQ.find(item => item.id === id)?.uz || id

function openExerciseVideo(exercise: Exercise, setVideoExercise: (value: Exercise | null) => void) {
  const watchUrl = exercise.videoUrl ? youtubeWatchUrl(exercise.videoUrl) : null
  const isTouchDevice = typeof window !== 'undefined' && (window.innerWidth <= 767 || navigator.maxTouchPoints > 0)
  // Mobile webviews often block YouTube's embedded player. Open the normal mobile watch page
  // directly from the tap instead of leaving users with a blank iframe.
  if (isTouchDevice && watchUrl) {
    window.location.assign(watchUrl)
    return
  }
  setVideoExercise(exercise)
}

function emptyState(): State { return { user:null, profile:null, plan:null, nutrition:null, logs:[], progress:[], chat:[{role:'ai',text:'Salom! Men FitGen AI murabbiyingizman. Mashq texnikasi, bugungi reja, ovqatlanish haqida so\'rang.'}], onboarded:false } }
function load(): State {
  try {
    const stored = localStorage.getItem(KEY)
    if (stored) {
      const restored = { ...emptyState(), ...JSON.parse(stored) } as State
      if (restored.profile && restored.plan && usesBeginnerAbaTemplate(restored.profile) && !restored.plan.sessionDuration) {
        restored.plan = generatePlan(restored.profile)
      }
      return restored
    }
  } catch { /* malformed or unavailable local storage */ }
  return emptyState()
}
function save(s: State) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* storage may be disabled */ } }
function localDate(date = new Date()) { return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10) }
function mondayOf(date = new Date()) { const d = new Date(date); const offset = (d.getDay() + 6) % 7; d.setDate(d.getDate() - offset); return localDate(d) }
const exById = (id: string) => EXERCISES.find(e => e.id === id) || EXERCISES[0]

export default function App() {
  const [state, setState] = useState<State>(load)
  const [view, setView] = useState<'landing'|'auth'|'onboard'|'app'>('landing')
  const [tab, setTab] = useState<'dash'|'workout'|'library'|'nutrition'|'progress'|'chat'|'profile'>('dash')
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [cloudReady, setCloudReady] = useState(!supabase)
  const [syncNotice, setSyncNotice] = useState('')
  const stateRef = useRef(state)
  const cloudSequence = useRef(0)

  useEffect(() => { stateRef.current = state; save(state) }, [state])

  useEffect(() => {
    if (!mobileMoreOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMobileMoreOpen(false) }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [mobileMoreOpen])

  async function activateUser(user: AppUser) {
    const sequence = ++cloudSequence.current
    setCloudReady(false)
    setSyncNotice('')
    setState(previous => ({ ...(previous.user?.id === user.id ? previous : emptyState()), user }))
    setTab('dash')
    setMobileMoreOpen(false)
    try {
      const remote = await loadCloudState(user)
      if (sequence !== cloudSequence.current) return
      const remoteProfile = remote.profile
      const remotePlan = remote.plan
      const migratedPlan = remoteProfile && remotePlan && usesBeginnerAbaTemplate(remoteProfile) && !remotePlan.sessionDuration
        ? generatePlan(remoteProfile)
        : remotePlan || null
      setState(previous => ({ ...previous, ...remote, plan: migratedPlan, user: remote.user || user }))
    } catch (error) {
      if (sequence === cloudSequence.current) setSyncNotice(`Bulut ma’lumotlari yuklanmadi: ${error instanceof Error ? error.message : 'ulanish xatosi'}`)
    } finally {
      if (sequence === cloudSequence.current) setCloudReady(true)
    }
  }

  useEffect(() => {
    if (!supabase) return
    let mounted = true
    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return
      if (error) setSyncNotice(`Supabase sessiyasi yuklanmadi: ${error.message}`)
      const authUser = data.session?.user
      if (authUser) {
        void activateUser({ id: authUser.id, name: authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || 'FitGen foydalanuvchi', email: authUser.email || '' })
      } else {
        if (stateRef.current.user?.id) setState(emptyState())
        setCloudReady(true)
      }
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT') {
        ++cloudSequence.current
        setCloudReady(true)
        setState(emptyState())
        setTab('dash')
        setSyncNotice('')
      }
    })
    return () => { mounted = false; subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (state.user) setView(state.onboarded ? 'app' : 'onboard')
    else setView('landing')
  }, [state.user, state.onboarded])

  useEffect(() => {
    if (!supabase || !cloudReady || !state.user?.id) return
    const snapshot = state
    const user = state.user
    const timer = window.setTimeout(() => {
      void saveCloudState(user, snapshot).then(() => setSyncNotice('')).catch(error => {
        setSyncNotice(`Bulutga saqlanmadi: ${error instanceof Error ? error.message : 'ulanish xatosi'}`)
      })
    }, 450)
    return () => window.clearTimeout(timer)
  }, [state, cloudReady])

  const update = (patch: Partial<State>) => setState(current => ({ ...current, ...patch }))

  async function handleAuth(name: string, email: string, pass: string, mode: 'signup'|'login'): Promise<string | null> {
    const normalizedEmail = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return 'To‘g‘ri email manzilini kiriting.'
    if (pass.length < (supabase ? 6 : 4)) return supabase ? 'Parol kamida 6 belgidan iborat bo‘lsin.' : 'Parol kamida 4 belgidan iborat bo‘lsin.'
    if (supabase) {
      const result = mode === 'signup'
        ? await supabase.auth.signUp({ email: normalizedEmail, password: pass, options: { data: { full_name: name.trim() } } })
        : await supabase.auth.signInWithPassword({ email: normalizedEmail, password: pass })
      if (result.error) return result.error.message
      if (!result.data.session) return 'Hisob yaratildi. Kirishni yakunlash uchun emailingizdagi tasdiqlash havolasini oching.'
      const authUser = result.data.session.user
      await activateUser({ id: authUser.id, name: name.trim() || authUser.user_metadata?.full_name || normalizedEmail.split('@')[0], email: authUser.email || normalizedEmail })
      return null
    }
    update({ user: { name: name.trim() || normalizedEmail.split('@')[0], email: normalizedEmail } })
    return null
  }

  async function generate(profile: Profile) {
    setGenerating(true)
    try {
      const localPlan = generatePlan(profile)
      const localNutrition = generateNutrition(profile)
      const server = await tryServerAI('/api/generate', { profile, plan: localPlan, nutrition: localNutrition })
      const plan = usesBeginnerAbaTemplate(profile)
        ? localPlan
        : validateWorkoutPlan(server?.plan) ? server.plan : localPlan
      const nutrition = validateNutritionPlan(server?.nutrition) ? server.nutrition : localNutrition
      update({ profile, plan, nutrition, onboarded: true })
      setTab('dash')
    } finally {
      setGenerating(false)
    }
  }

  const logout = async () => {
    ++cloudSequence.current
    if (supabase) await supabase.auth.signOut()
    setState(emptyState())
    setView('landing')
    setTab('dash')
    setSyncNotice('')
  }

  if (view === 'landing') return <Landing onStart={() => setView('auth')} onDemo={() => { const plan = generatePlan(demoProfile); update({ user:{name:'Demo Foydalanuvchi',email:'demo@fitgen.ai'}, profile:demoProfile, plan, nutrition:generateNutrition(demoProfile), onboarded:true }); setTab('dash') }} />
  if (view === 'auth') return <Auth onAuth={handleAuth} onBack={() => setView('landing')} />
  if (view === 'onboard' || (view === 'app' && (!state.profile || !state.plan || !state.nutrition))) return <Onboard initial={state.profile || { ...emptyProfile, fullName: state.user?.name || '' }} generating={generating} onGenerate={generate} onDemo={() => generate(demoProfile)} onLogout={logout} />

  const p = state.profile!, plan = state.plan!, nut = state.nutrition!
  const weekStart = mondayOf()
  const planDayIds = new Set(plan.days.map(day => day.id))
  const doneCount = state.logs.filter(log => log.done && log.date >= weekStart && planDayIds.has(log.planDayId)).length
  const totalSlots = plan.days.reduce((sum, day) => sum + day.exercises.length, 0)
  const pct = totalSlots ? Math.min(100, Math.round(doneCount / totalSlots * 100)) : 0
  const todayName = new Date().toLocaleDateString('uz-UZ', { weekday: 'long' }).toLowerCase()
  const todayPlan = plan.days.find(day => day.day.toLowerCase() === todayName) || plan.days[0]
  const todayIsWorkout = plan.days.some(day => day.day.toLowerCase() === todayName)
  const todayIndex = DAYS_UZ.findIndex(day => day.toLowerCase() === todayName)
  const nextPlan = todayIsWorkout
    ? plan.days[(plan.days.indexOf(todayPlan) + 1) % plan.days.length]
    : plan.days.find(day => DAYS_UZ.indexOf(day.day) > todayIndex) || plan.days[0]

  const pageNames = { dash:'Umumiy ko‘rinish', workout:'Mashg‘ulot rejasi', library:'Mashqlar kutubxonasi', nutrition:'Ovqatlanish', progress:'Natijalar', chat:'AI murabbiy', profile:'Profil va sozlamalar' }
  const navItems = [
    { id:'dash' as const, icon:Home, label:'Bosh sahifa' },
    { id:'workout' as const, icon:Dumbbell, label:'Mashg‘ulotlar' },
    { id:'library' as const, icon:Library, label:'Mashqlar' },
    { id:'nutrition' as const, icon:UtensilsCrossed, label:'Ovqatlanish' },
    { id:'progress' as const, icon:BarChart3, label:'Progress' },
    { id:'chat' as const, icon:Bot, label:'AI murabbiy' },
    { id:'profile' as const, icon:User, label:'Profil' },
  ]
  const mobilePrimaryIds = ['dash', 'workout', 'library', 'nutrition']
  const mobilePrimaryItems = navItems.filter(item => mobilePrimaryIds.includes(item.id))
  const mobileMoreItems = navItems.filter(item => !mobilePrimaryIds.includes(item.id))
  const mobileMoreCurrent = mobileMoreItems.find(item => item.id === tab)
  const mobileShortLabels: Record<string, string> = { dash:'Asosiy', workout:'Reja', library:'Mashqlar', nutrition:'Taom' }
  const Nav = ({ id, icon: Icon, label }: { id: typeof tab; icon: any; label: string }) => (
    <button onClick={() => { setTab(id); setMobileMoreOpen(false) }} aria-current={tab === id ? 'page' : undefined} className={`nav-link group flex items-center gap-3 px-3.5 py-3 rounded-xl w-full text-left text-sm font-semibold transition ${tab === id ? 'nav-link-active' : 'text-white/50 hover:bg-white/[.045] hover:text-white/85'}`}><Icon size={18} className={tab === id ? 'text-lime-300' : 'text-white/40 group-hover:text-white/75'} /><span>{label}</span>{tab === id && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-lime-300" />}</button>
  )

  return (
    <div className="app-shell light-theme min-h-screen">
      <div className="flex min-h-screen">
        <aside className="app-sidebar hidden lg:flex flex-col w-[258px] shrink-0 sticky top-0 h-screen px-4 py-5 border-r border-white/[.065]">
          <button onClick={() => setTab('dash')} className="flex items-center gap-3 px-2 pb-7 text-left" aria-label="FitGen AI bosh sahifa">
            <div className="brand-mark grid place-items-center w-10 h-10 rounded-[14px] text-black"><Zap size={21} fill="currentColor" /></div>
            <div><div className="font-black text-[15px] tracking-[.16em]">FITGEN <span className="text-lime-300">AI</span></div><div className="text-[10px] text-white/35 tracking-[.11em] uppercase mt-0.5">Personal training system</div></div>
          </button>
          <div className="px-3 mb-2 text-[10px] uppercase tracking-[.2em] text-white/30 font-bold">Ish maydoni</div>
          <nav className="space-y-1">{navItems.map(item => <Nav key={item.id} id={item.id} icon={item.icon} label={item.label} />)}</nav>
          <div className="mt-7 px-3 mb-2 text-[10px] uppercase tracking-[.2em] text-white/30 font-bold">Haftalik maqsad</div>
          <div className="sidebar-goal rounded-2xl p-4">
            <div className="flex items-center justify-between"><span className="text-xs text-white/55">Reja bajarilishi</span><Activity size={15} className="text-lime-300" /></div>
            <div className="flex items-end gap-1.5 mt-3"><b className="text-[30px] leading-none font-black text-white">{pct}</b><span className="text-sm text-white/45 pb-0.5">%</span><span className="ml-auto text-[10px] text-white/40">{doneCount}/{totalSlots} mashq</span></div>
            <div className="progress-track mt-3"><div className="progress-fill" style={{width:`${pct}%`}} /></div>
          </div>
          <div className="mt-auto border-t border-white/[.07] pt-4 flex items-center gap-2">
            <button onClick={() => setTab('profile')} className="profile-mini flex min-w-0 flex-1 items-center gap-3 p-2 rounded-2xl text-left hover:bg-white/[.04]">
              <div className="avatar-chip grid place-items-center w-10 h-10 rounded-full text-sm font-extrabold shrink-0">{(p.fullName || state.user?.name || 'F').trim().charAt(0).toUpperCase()}</div>
              <div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">{p.fullName || state.user?.name || 'Sportchi'}</div><div className="text-[10px] text-white/40 mt-0.5">{p.age < 18 ? 'Yosh sportchi' : 'FitGen a’zosi'} · {p.experience === 'boshlangich' ? 'Boshlovchi' : 'Faol sportchi'}</div></div>
            </button>
            <button type="button" onClick={() => void logout()} aria-label="Chiqish" title="Chiqish" className="rounded-xl text-white/35 hover:bg-white/[.05] hover:text-white p-2"><LogOut size={16} /></button>
          </div>
        </aside>
        <div className="flex-1 min-w-0">
          <header className="app-topbar sticky top-0 z-30 flex items-center justify-between gap-4 px-4 md:px-8 py-3.5 border-b border-white/[.065] backdrop-blur-xl">
            <div className="flex items-center gap-3 min-w-0">
              <div className="brand-mark lg:hidden grid place-items-center w-9 h-9 rounded-xl text-black shrink-0"><Zap size={18} fill="currentColor" /></div>
              <div className="min-w-0"><div className="text-[10px] text-white/35 uppercase tracking-[.18em] hidden sm:block">FITGEN AI <span className="mx-1.5 text-lime-300/60">/</span> {pageNames[tab]}</div><div className="text-sm md:text-[15px] font-bold truncate">{pageNames[tab]}</div></div>
            </div>
            <div className="flex items-center gap-3 md:gap-5">
              <div className="hidden sm:flex items-center gap-2 text-xs text-white/45"><CalendarDays size={15} className="text-lime-300/80" />{new Date().toLocaleDateString('uz-UZ',{weekday:'short',day:'numeric',month:'short'})}</div>
              <div className="hidden md:flex items-center gap-2 rounded-full border border-white/[.08] bg-white/[.03] px-3 py-2 text-[11px] text-white/45"><span className={`w-1.5 h-1.5 rounded-full ${syncNotice ? 'bg-amber-300' : 'bg-lime-300'}`} />{isSupabase && state.user?.id ? (syncNotice ? 'Sinxronlash tekshiruvi' : 'Bulutga ulangan') : 'Shaxsiy demo rejim'}</div>
              <button onClick={() => { setTab('profile'); setMobileMoreOpen(false) }} className="avatar-chip grid place-items-center w-11 h-11 rounded-full text-xs font-extrabold shrink-0" aria-label="Profil">{(p.fullName || state.user?.name || 'F').trim().charAt(0).toUpperCase()}</button>
            </div>
          </header>
          <main className="app-main mx-auto w-full max-w-[1440px] px-4 py-5 md:px-8 md:py-8 pb-28 lg:pb-10">
            {syncNotice && state.user?.id && <div className="mb-5 flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[.07] px-4 py-3 text-xs text-amber-100"><ShieldAlert size={15} className="mt-0.5 shrink-0" />{syncNotice}</div>}
            {tab === 'dash' && <Dashboard p={p} plan={plan} nut={nut} pct={pct} done={doneCount} total={totalSlots} todayPlan={todayPlan} todayIsWorkout={todayIsWorkout} nextPlan={nextPlan} go={setTab} progress={state.progress} />}
            {tab === 'workout' && <Workout plan={plan} profile={p} setPlan={(nextPlan: typeof plan) => update({ plan: nextPlan })} logs={state.logs} setLogs={(logs: LogEntry[]) => update({ logs })} onRegen={() => generate(p)} generating={generating} />}
            {tab === 'library' && <LibraryView />}
            {tab === 'nutrition' && <NutritionView nut={nut} onReplace={(id: string, alternative: string) => update({ nutrition: { ...nut, meals: nut.meals.map(meal => meal.id === id ? { ...meal, title: alternative, foods: [alternative] } : meal) } })} />}
            {tab === 'progress' && <ProgressView p={p} progress={state.progress} setProgress={(progress: ProgressRecord[]) => update({ progress })} onMeasurementUpdate={(weight: number, height: number) => { const nextProfile = { ...p, weight, height }; const freshPlan = generatePlan(nextProfile); update({ profile: nextProfile, plan: { ...plan, analysis: freshPlan.analysis } }) }} pct={pct} done={doneCount} total={totalSlots} logs={state.logs} />}
            {tab === 'chat' && <ChatView msgs={state.chat} setMsgs={(messages: ChatMsg[]) => update({ chat: messages })} p={p} plan={plan} progress={state.progress} logs={state.logs} />}
            {tab === 'profile' && <ProfileView p={p} onSave={(nextProfile: Profile) => {
              const planningFields: (keyof Profile)[] = ['age','activity','experience','goal','location','equipment','daysPerWeek','minutes','preferredTime','trainingDays','limitations','medical']
              const planChanged = planningFields.some(key => JSON.stringify(nextProfile[key]) !== JSON.stringify(p[key]))
              const freshPlan = generatePlan(nextProfile)
              const savedPlan = planChanged ? freshPlan : { ...plan, analysis: freshPlan.analysis, focus: freshPlan.focus, recovery: freshPlan.recovery, progression: freshPlan.progression, isMinor: freshPlan.isMinor }
              update({ profile: nextProfile, plan: savedPlan, nutrition: generateNutrition(nextProfile) })
            }} onRegen={(nextProfile: Profile) => generate(nextProfile)} generating={generating} />}
          </main>
        </div>
      </div>
      <nav className="mobile-nav lg:hidden fixed bottom-0 inset-x-0 z-50 flex items-center justify-around px-1 py-2 backdrop-blur-xl" aria-label="Asosiy menyu">
        {mobilePrimaryItems.map(item => <button key={item.id} type="button" onClick={() => { setTab(item.id); setMobileMoreOpen(false) }} aria-current={tab === item.id ? 'page' : undefined} aria-label={item.label} title={item.label} className={`mobile-nav-item flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl ${tab===item.id?'text-lime-300':'text-white/45'}`}><item.icon size={21} strokeWidth={2.1} /><span className="mobile-nav-label">{mobileShortLabels[item.id]}</span></button>)}
        <button type="button" onClick={() => setMobileMoreOpen(open => !open)} aria-label={mobileMoreCurrent ? `Ko‘proq, joriy bo‘lim: ${mobileMoreCurrent.label}` : 'Qo‘shimcha bo‘limlar'} aria-haspopup="dialog" aria-controls="mobile-more-menu" aria-expanded={mobileMoreOpen} title="Qo‘shimcha bo‘limlar" className={`mobile-nav-item flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl ${mobileMoreOpen || mobileMoreCurrent ? 'text-lime-300' : 'text-white/45'}`}><MoreHorizontal size={22} strokeWidth={2.1} /><span className="mobile-nav-label">Ko‘proq</span></button>
      </nav>
      {mobileMoreOpen && <div className="mobile-more-layer lg:hidden">
        <button type="button" className="mobile-more-backdrop" aria-label="Qo‘shimcha menyuni yopish" onClick={() => setMobileMoreOpen(false)} />
        <section id="mobile-more-menu" className="mobile-more-sheet" role="dialog" aria-modal="true" aria-label="Qo‘shimcha bo‘limlar">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div><p className="eyebrow">FITGEN AI</p><h2 className="text-lg font-extrabold mt-1">Qo‘shimcha bo‘limlar</h2></div>
            <button type="button" className="mobile-more-close" onClick={() => setMobileMoreOpen(false)} aria-label="Yopish"><X size={19}/></button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {mobileMoreItems.map(item => <button key={item.id} type="button" onClick={() => { setTab(item.id); setMobileMoreOpen(false) }} aria-current={tab === item.id ? 'page' : undefined} className={`mobile-more-item ${tab === item.id ? 'mobile-more-item-active' : ''}`}><item.icon size={21}/><span>{item.label}</span></button>)}
          </div>
          <div className="mobile-more-divider" />
          <button type="button" className="mobile-more-logout" onClick={() => { setMobileMoreOpen(false); void logout() }}><LogOut size={17}/><span>Hisobdan chiqish</span></button>
        </section>
      </div>}
    </div>
  )
}

/* ---------- LANDING ---------- */
function Landing({ onStart, onDemo }: { onStart: () => void; onDemo: () => void }) {
  const scrollToFeatures = () => document.getElementById('fitgen-features')?.scrollIntoView({behavior:'smooth',block:'start'})
  return (
    <div className="landing-shell light-theme min-h-screen overflow-hidden">
      <div className="landing-glow landing-glow-one"/><div className="landing-glow landing-glow-two"/>
      <header className="landing-nav relative z-10 mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-5 py-5 md:px-8">
        <button onClick={()=>window.scrollTo({top:0,behavior:'smooth'})} className="flex items-center gap-3 text-left" aria-label="FitGen AI yuqoriga">
          <div className="brand-mark grid place-items-center w-10 h-10 rounded-[14px] text-black"><Zap size={21} fill="currentColor"/></div><div><b className="text-sm tracking-[.17em]">FITGEN <span className="text-lime-300">AI</span></b><div className="text-[9px] uppercase tracking-[.14em] text-white/35 mt-0.5">Training, with intention</div></div>
        </button>
        <nav className="hidden md:flex items-center gap-7 text-xs text-white/50"><button onClick={scrollToFeatures} className="hover:text-white">Imkoniyatlar</button><button onClick={onDemo} className="hover:text-white">Demo profil</button><button onClick={onStart} className="hover:text-white">Kirish</button></nav>
        <button onClick={onStart} className="btn btn-volt !rounded-xl !px-4 !py-2.5 text-xs">Boshlash <ArrowRight size={15}/></button>
      </header>
      <main>
        <section className="landing-hero relative z-10 mx-auto grid max-w-[1320px] items-center gap-10 px-5 pb-14 pt-8 md:grid-cols-[1.03fr_.97fr] md:px-8 md:pb-20 md:pt-12">
          <div className="fadeUp">
            <span className="landing-kicker"><span className="pulse-dot"/> SHAXSIY MASHG‘ULOT TIZIMI</span>
            <h1 className="mt-6 max-w-[680px] text-[46px] leading-[.98] tracking-[-.055em] font-black sm:text-6xl lg:text-[74px]">Kuchli odatlar.<br/><span className="text-lime-300">Sizga mos reja.</span></h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-white/55 md:text-lg">Mashq, tiklanish va kundalik kuzatuvni bir joyda boshqaring. FitGen AI — maqsadingizga mos, o‘zbek tilidagi shaxsiy fitness yordamchisi.</p>
            <div className="mt-8 flex flex-wrap gap-3"><button onClick={onStart} className="btn btn-volt !rounded-xl !px-6 !py-3.5"><Sparkles size={17}/> Shaxsiy rejamni yarat <ArrowRight size={16}/></button><button onClick={onDemo} className="btn btn-ghost !rounded-xl !px-5 !py-3.5"><PlayCircle size={17} className="text-lime-300"/> Demo ko‘rish</button></div>
            <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-white/40"><span className="flex items-center gap-2"><CheckCircle2 size={14} className="text-lime-300"/> 34 ta mashq</span><span className="flex items-center gap-2"><CheckCircle2 size={14} className="text-lime-300"/> Erkak sportchi namunalari</span><span className="flex items-center gap-2"><CheckCircle2 size={14} className="text-lime-300"/> Video dars havolalari</span></div>
          </div>
          <div className="landing-visual relative fadeUp">
            <div className="landing-photo-wrap"><img src={`${import.meta.env.BASE_URL}exercise-media/posters/deadlift.jpg`} alt="Erkak sportchi deadlift texnikasini namoyish etmoqda" className="landing-photo"/><div className="landing-photo-shade"/><span className="landing-photo-label"><span className="h-1.5 w-1.5 rounded-full bg-lime-300"/> TEXNIKA BIRINCHI O‘RINDA</span></div>
            <div className="floating-plan-card"><div className="flex items-start justify-between gap-3"><div><span className="eyebrow">HAFTALIK RITM</span><div className="mt-1 text-xl font-black">3 kun <span className="text-white/35 font-medium text-sm">/ hafta</span></div></div><span className="float-icon"><Activity size={18}/></span></div><div className="mini-week mt-4">{['Du','Se','Ch','Pa','Ju','Sh','Ya'].map((day,i)=><div key={day} className={i===0||i===2||i===4?'mini-week-active':''}>{day}</div>)}</div><div className="mt-3 flex items-center gap-2 text-[10px] text-white/45"><CheckCircle2 size={13} className="text-lime-300"/> Reja shaxsiy ma’lumotlardan moslanadi</div></div>
            <div className="landing-counter"><span className="text-xs text-white/50">Mashqlar kutubxonasi</span><b>{EXERCISES.length}<span className="text-lime-300">+</span></b></div>
          </div>
        </section>
        <section id="fitgen-features" className="relative z-10 mx-auto max-w-[1320px] scroll-mt-24 px-5 py-10 md:px-8 md:py-14">
          <div className="flex flex-wrap items-end justify-between gap-4 border-t border-white/[.08] pt-8"><div><p className="eyebrow">BIR TIZIMDA</p><h2 className="mt-2 text-3xl md:text-4xl font-black tracking-[-.04em]">Mashg‘ulotdan natijagacha.</h2></div><p className="max-w-md text-sm text-white/45">Reja va progress birga ishlaydi — har bir mashqni tushunib, o‘zingizga mos ritmda davom eting.</p></div>
          <div className="mt-7 grid md:grid-cols-3 gap-3">{[
            [Dumbbell,'Shaxsiy mashg‘ulot','Tajriba, mavjud jihoz va haftalik vaqtingizdan kelib chiqqan reja.'],
            [Video,'Har bir mashq uchun video dars','Barcha mashqlar texnika qadamlari va bevosita video ko‘rsatmasi bilan.'],
            [BarChart3,'Aniq kuzatuv','Mashqlar, yozuvlar va o‘lchovlar bo‘yicha interaktiv tarix.'],
          ].map(([Icon,title,description]:any)=><article key={title} className="feature-card"><span className="feature-icon"><Icon size={20}/></span><h3 className="mt-5 font-extrabold text-lg">{title}</h3><p className="mt-2 text-sm leading-relaxed text-white/45">{description}</p></article>)}</div>
          <div className="landing-cta mt-8 flex flex-col md:flex-row md:items-center justify-between gap-5 rounded-[24px] p-6 md:p-8"><div><p className="eyebrow">YOUR BODY. YOUR GOALS. YOUR AI COACH.</p><h2 className="mt-2 text-2xl md:text-3xl font-black">Rejani o‘zingizdan boshlang.</h2></div><button onClick={onStart} className="btn btn-volt !rounded-xl !px-5 !py-3.5">Profilni to‘ldirish <ArrowRight size={16}/></button></div>
        </section>
      </main>
      <footer className="relative z-10 mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 border-t border-white/[.07] px-5 py-6 text-[10px] text-white/30 md:px-8"><span>FITGEN AI © 2026 · Your Body. Your Goals. Your AI Coach.</span><span>Sog‘lom rivojlanish va texnika ustuvor.</span></footer>
    </div>
  )
}

/* ---------- AUTH ---------- */
function Auth({ onAuth, onBack }: { onAuth: (name: string, email: string, pass: string, mode: 'signup'|'login') => Promise<string | null>; onBack: () => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [mode, setMode] = useState<'signup'|'login'>('signup')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const submit = async () => {
    setLoading(true)
    setMessage('')
    try {
      const result = await onAuth(name, email, pass, mode)
      if (result) setMessage(result)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Kirish amalga oshmadi. Qayta urinib ko‘ring.')
    } finally {
      setLoading(false)
    }
  }
  return (
    <div className="light-theme min-h-screen grid place-items-center p-5 bg-[#f5f7f4] text-slate-900">
      <div className="card p-8 w-full max-w-md fadeUp">
        <button onClick={onBack} className="text-white/50 text-sm mb-4">← Orqaga</button>
        <div className="w-12 h-12 rounded-2xl bg-lime-400 grid place-items-center text-black mb-4"><Zap /></div>
        <h1 className="text-2xl font-black">{mode === 'signup' ? 'Hisob yarating' : 'Hisobingizga kiring'}</h1>
        <p className="text-white/50 text-sm mt-1">{isSupabase ? 'Shaxsiy ma’lumotlaringiz Supabase’da himoyalanadi.' : 'Demo rejim: ma’lumotlar faqat shu brauzerda saqlanadi.'}</p>
        <div className="flex gap-2 mt-5 rounded-2xl bg-white/5 p-1">
          {(['signup','login'] as const).map(item => <button key={item} onClick={() => { setMode(item); setMessage('') }} className={`flex-1 rounded-xl py-2 text-sm font-semibold ${mode === item ? 'bg-lime-400 text-black' : 'text-white/60'}`}>{item === 'signup' ? 'Ro‘yxatdan o‘tish' : 'Kirish'}</button>)}
        </div>
        <div className="space-y-3 mt-5">
          {mode === 'signup' && <input className="input" placeholder="Ism (ixtiyoriy)" value={name} onChange={event => setName(event.target.value)} />}
          <input className="input" type="email" autoComplete="email" placeholder="Email" value={email} onChange={event => setEmail(event.target.value)} />
          <input className="input" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder={isSupabase ? 'Parol (kamida 6 belgi)' : 'Parol (kamida 4 belgi)'} value={pass} onChange={event => setPass(event.target.value)} onKeyDown={event => event.key === 'Enter' && void submit()} />
        </div>
        {message && <p role="status" className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">{message}</p>}
        <button disabled={loading} onClick={() => void submit()} className="btn btn-volt w-full mt-5 disabled:opacity-50">{loading ? 'Tekshirilmoqda...' : mode === 'signup' ? 'Hisob yaratish' : 'Kirish'}</button>
        {!isSupabase && <p className="text-xs text-white/30 mt-4 text-center">Supabase sozlanmaganda demo hisob avtomatik yaratiladi. Istalgan email va parol ishlaydi.</p>}
      </div>
    </div>
  )
}

/* ---------- ONBOARDING ---------- */
function Onboard({ initial, generating, onGenerate, onDemo, onLogout }: any) {
  const [p, setP] = useState<Profile>(initial); const [step, setStep] = useState(0)
  const set = (k: keyof Profile, v: any) => setP((s: Profile) => ({ ...s, [k]: v }))
  const toggleEq = (id: string) => set('equipment', p.equipment.includes(id) ? p.equipment.filter(x => x !== id) : [...p.equipment, id])
  const steps = ['Shaxsiy ma\'lumot', 'Maqsadlar', 'Zal va jihozlar', 'Salomatlik', 'Tasdiqlash']
  const valid = step === 0 ? p.age >= 10 && p.age <= 90 && p.height >= 80 && p.height <= 250 && p.weight >= 20 && p.weight <= 300 : step === 2 ? p.trainingDays.length === 0 || p.trainingDays.length === p.daysPerWeek : true
  return (
    <div className="light-theme min-h-screen bg-[#f5f7f4] text-slate-900 p-4 md:p-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-6"><div className="flex items-center gap-2"><div className="w-9 h-9 rounded-xl bg-lime-400 grid place-items-center text-black"><Zap size={20} /></div><b>FITGEN AI</b></div><button onClick={onLogout} className="text-white/50 text-sm">Chiqish</button></div>
        <div className="flex gap-2 mb-6">{steps.map((s, i) => <div key={s} className={`flex-1 h-2 rounded-full ${i <= step ? 'bg-lime-400' : 'bg-white/10'}`} />)}</div>
        <h1 className="text-3xl font-black">{steps[step]}</h1>
        <div className="card p-6 mt-5 fadeUp">
          {step === 0 && <div className="grid md:grid-cols-2 gap-4">
            <input className="input" placeholder="To'liq ism" value={p.fullName} onChange={e => set('fullName', e.target.value)} />
            <input className="input" type="number" placeholder="Yosh" value={p.age} onChange={e => set('age', +e.target.value)} />
            <input className="input" type="number" placeholder="Bo'y (sm)" value={p.height} onChange={e => set('height', +e.target.value)} />
            <input className="input" type="number" placeholder="Vazn (kg)" value={p.weight} onChange={e => set('weight', +e.target.value)} />
            <select className="input" value={p.gender} onChange={e => set('gender', e.target.value)}><option value="">Jinsi (ixtiyoriy)</option><option value="erkak">Erkak</option><option value="ayol">Ayol</option></select>
            <select className="input" value={p.activity} onChange={e => set('activity', e.target.value)}><option value="past">Past faollik</option><option value="orta">O'rta faollik</option><option value="yuqori">Yuqori faollik</option></select>
            <select className="input md:col-span-2" value={p.experience} onChange={e => set('experience', e.target.value)}><option value="boshlangich">Boshlang'ich (yangi)</option><option value="orta">O'rta tajriba</option><option value="ilgor">Ilg'or</option></select>
          </div>}
          {step === 1 && <div className="space-y-3">
            <div className="grid md:grid-cols-2 gap-3">{(Object.keys(GOALS) as (keyof typeof GOALS)[]).map(g => <button key={g} onClick={() => set('goal', g)} className={`p-4 rounded-2xl border text-left font-semibold ${p.goal === g ? 'bg-lime-400 text-black border-lime-400' : 'bg-white/5 border-white/10'}`}>{GOALS[g]}</button>)}</div>
            <textarea className="input" placeholder="Tana tuzilishi tavsifi (ixtiyoriy, masalan: ozib ketgan)" value={p.bodyDesc} onChange={e => set('bodyDesc', e.target.value)} />
            <input className="input" placeholder="Uzoq muddatli vazn orzusi (ixtiyoriy, masalan: 75-80 kg)" value={p.aspirationalWeight} onChange={e => set('aspirationalWeight', e.target.value)} />
          </div>}
          {step === 2 && <div className="space-y-4">
            <div className="flex gap-3">{(['zal','uy'] as const).map(l => <button key={l} onClick={() => set('location', l)} className={`flex-1 p-4 rounded-2xl border font-bold ${p.location === l ? 'bg-lime-400 text-black' : 'bg-white/5 border-white/10'}`}>{l === 'zal' ? 'Zalda' : 'Uyda'}</button>)}</div>
            <div className="flex flex-wrap gap-2">{EQ.map(e => <button key={e.id} onClick={() => toggleEq(e.id)} className={`chip ${p.equipment.includes(e.id) ? 'bg-lime-400 text-black border-lime-400' : 'bg-white/5 border-white/15 text-white/70'}`}>{e.uz}</button>)}</div>
            <div className="grid md:grid-cols-3 gap-3">
              <select className="input" value={p.daysPerWeek} onChange={e => { const days = +e.target.value; setP(current => ({ ...current, daysPerWeek: days, trainingDays: current.trainingDays.slice(0, days) })) }}>{[2,3,4,5,6].map(n => <option key={n} value={n}>{n} kun/hafta</option>)}</select>
              <select className="input" value={p.minutes} onChange={e => set('minutes', +e.target.value)}>{[30,45,60,90,120].map(n => <option key={n} value={n}>{n} daqiqa</option>)}</select>
              <input className="input" placeholder="Afzal vaqt (masalan: 20:00-22:00)" value={p.preferredTime} onChange={e => set('preferredTime', e.target.value)} />
            </div>
            <div><p className="text-xs text-white/45 mb-2">Hafta kunlarini xohlasangiz tanlang. Aniq kun tanlanmasa, standart jadval qo‘llanadi.</p><div className="flex flex-wrap gap-2">{DAYS_UZ.map(d => { const selected = p.trainingDays.includes(d); const blocked = !selected && p.trainingDays.length >= p.daysPerWeek; return <button key={d} disabled={blocked} onClick={() => set('trainingDays', selected ? p.trainingDays.filter(x => x !== d) : [...p.trainingDays, d])} className={`chip ${selected ? 'bg-lime-400 text-black border-lime-400' : 'bg-white/5 border-white/15 text-white/70'} disabled:opacity-30`}>{d}</button> })}</div>{p.trainingDays.length > 0 && p.trainingDays.length !== p.daysPerWeek && <p className="text-xs text-amber-300 mt-2">{p.daysPerWeek} kunlik reja uchun {p.daysPerWeek} ta kunni tanlang yoki barchasini bekor qiling.</p>}</div>
          </div>}
          {step === 3 && <div className="space-y-3">
            <textarea className="input" placeholder="Jismoniy cheklovlar / jarohatlar (ixtiyoriy)" value={p.limitations} onChange={e => set('limitations', e.target.value)} />
            <textarea className="input" placeholder="Tibbiy cheklovlar (ixtiyoriy)" value={p.medical} onChange={e => set('medical', e.target.value)} />
            <textarea className="input" placeholder="Ovqatlanish afzalliklari (ixtiyoriy)" value={p.diet} onChange={e => set('diet', e.target.value)} />
            <textarea className="input" placeholder="Allergiyalar (ixtiyoriy)" value={p.allergies} onChange={e => set('allergies', e.target.value)} />
            {p.age < 18 && <div className="flex gap-2 p-4 rounded-2xl bg-amber-400/10 border border-amber-400/30 text-amber-200 text-sm"><ShieldAlert size={20} className="shrink-0" />18 yoshgacha: sog'lom rivojlanish, murabbiy nazorati va ota-ona ishtiroki tavsiya etiladi. Qat'iy dieta va qo'shimchalar tavsiya etilmaydi.</div>}
          </div>}
          {step === 4 && <div className="space-y-2 text-sm">
            {[['Ism', p.fullName || '—'], ['Yosh / Bo\'y / Vazn', `${p.age} / ${p.height} sm / ${p.weight} kg`], ['Tajriba', p.experience], ['Maqsad', GOALS[p.goal as keyof typeof GOALS]], ['Joy', p.location === 'zal' ? 'Zal' : 'Uy'], ['Jihoz', p.equipment.map(equipmentName).join(', ') || 'Tana vazni'], ['Jadval', `${p.daysPerWeek} kun, ${p.minutes} daqiqa`]].map(([k, v]) => <div key={k} className="flex justify-between border-b border-white/5 py-2"><span className="text-white/50">{k}</span><b>{v}</b></div>)}
            <p className="text-white/40 text-xs pt-2">AI tahlili profil asosida reja va ovqatlanish dasturini yaratadi. Tibbiy xulosa chiqarilmaydi.</p>
          </div>}
        </div>
        <div className="flex gap-3 mt-5">
          {step > 0 && <button onClick={() => setStep(step - 1)} className="btn btn-ghost">Orqaga</button>}
          <button onClick={onDemo} className="btn btn-ghost">Demo profil</button>
          {step < 4 ? <button disabled={!valid} onClick={() => setStep(step + 1)} className="btn btn-volt flex-1 disabled:opacity-40">Keyingi <ChevronRight size={18} /></button>
            : <button disabled={generating} onClick={() => onGenerate(p)} className="btn btn-volt flex-1 text-lg">{generating ? 'AI tahlil qilmoqda...' : <><Sparkles /> AI Planimni yarat</>}</button>}
        </div>
      </div>
    </div>
  )
}

/* ---------- DASHBOARD ---------- */
function Dashboard({ p, plan, nut, pct, done, total, todayPlan, todayIsWorkout, nextPlan, go, progress }: any) {
  const [videoExercise, setVideoExercise] = useState<Exercise | null>(null)
  const featuredPlan = todayIsWorkout ? todayPlan : nextPlan
  const featuredExercise = exById(featuredPlan.exercises[0]?.exerciseId)
  const chartData = progress.length ? [...progress].slice(-8).map((record: ProgressRecord) => ({ sana: record.date.slice(5), vazn: record.weight })) : []
  const today = new Date().toLocaleDateString('uz-UZ', { weekday:'long' })
  const date = new Date().toLocaleDateString('uz-UZ',{day:'numeric',month:'long',year:'numeric'})
  const week = DAYS_UZ.map((day, index) => ({ day, plan:plan.days.find((item: any) => item.day === day), index }))
  const mealPreview = nut.meals.slice(0, 3)
  return (
    <div className="space-y-6 fadeUp">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="eyebrow">{date} <span className="text-lime-300/70">·</span> {today}</p><h1 className="page-title mt-2">Salom, {p.fullName || 'Sportchi'}.</h1><p className="text-sm text-white/45 mt-2">Bugun tanangizga foydali bir qadam qo‘ying.</p></div>
        <button onClick={() => go('chat')} className="btn btn-ghost !rounded-xl !px-4 !py-2.5 text-sm"><Bot size={17} className="text-lime-300"/> Murabbiyga savol</button>
      </div>

      <section className="dashboard-hero relative overflow-hidden rounded-[26px] min-h-[330px] md:min-h-[360px] border border-white/[.09]">
        <img src={featuredExercise.image} className="absolute inset-0 h-full w-full object-cover object-center opacity-70" alt={`Erkak sportchi: ${featuredExercise.uz}`} />
        <div className="absolute inset-0 bg-gradient-to-r from-[#090d0a] via-[#09100c]/85 to-[#09100c]/15" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#080a0c]/75 via-transparent to-[#080a0c]/10" />
        <div className="relative z-10 flex min-h-[330px] md:min-h-[360px] flex-col justify-between p-5 md:p-8 lg:p-10">
          <div className="flex items-center justify-between gap-3"><span className="hero-pill"><span className="h-1.5 w-1.5 rounded-full bg-lime-300" />{todayIsWorkout ? 'BUGUNGI MASHG‘ULOT' : 'KEYINGI MASHG‘ULOT'}</span><span className="hidden sm:inline-flex rounded-full border border-white/15 bg-black/25 px-3 py-1.5 text-[11px] text-white/70 backdrop-blur">{p.preferredTime || 'Mashg‘ulot vaqti moslashuvchan'}</span></div>
          <div className="max-w-[620px]">
            <p className="text-[11px] uppercase tracking-[.2em] font-bold text-lime-200/80">{featuredPlan.day} <span className="mx-1.5 text-white/35">/</span> {featuredPlan.focus}</p>
            <h2 className="mt-3 text-3xl md:text-[42px] leading-[1.04] tracking-[-.035em] font-black">{featuredPlan.title}</h2>
            <p className="mt-3 max-w-lg text-sm md:text-base text-white/65">{todayIsWorkout ? 'Rejangizdagi mashqlarni o‘z sur’atingizda bajaring. Avval texnika, keyin muntazamlik.' : `Bugun tiklanish kuni. Keyingi mashg‘ulot ${featuredPlan.day} kuni — tayyorgarlikni xotirjam rejalashtiring.`}</p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button onClick={() => go('workout')} className="btn btn-volt !rounded-xl !px-5 !py-3 text-sm"><Dumbbell size={17}/>{todayIsWorkout ? 'Mashg‘ulotni ochish' : 'Rejani ko‘rish'}<ArrowRight size={16}/></button>
              <button onClick={() => openExerciseVideo(featuredExercise, setVideoExercise)} className="btn !rounded-xl !border !border-white/20 !bg-black/25 !px-4 !py-3 text-sm text-white backdrop-blur hover:!bg-black/45"><PlayCircle size={17} className="text-lime-300"/> Video dars</button>
              <span className="ml-1 text-[11px] text-white/45">{featuredPlan.exercises.length} mashq <span className="mx-1">·</span> {plan.sessionDuration || `${p.minutes} daqiqa`}</span>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <MetricCard icon={CalendarCheck2} label="Mashg‘ulot / hafta" value={String(plan.days.length)} note="siz tanlagan jadval" />
        <MetricCard icon={CheckCircle2} label="Bajarilgan mashqlar" value={`${done}/${total}`} note="joriy haftada" />
        <MetricCard icon={Activity} label="Reja bajarilishi" value={`${pct}%`} note="haftalik progress" accent />
        <MetricCard icon={Target} label="Asosiy maqsad" value={GOALS[p.goal as keyof typeof GOALS]} note={p.experience === 'boshlangich' ? 'Boshlang‘ich daraja' : p.experience} />
      </div>

      <div className="grid xl:grid-cols-[1.12fr_.88fr] gap-4">
        <section className="surface-card p-5 md:p-6">
          <div className="flex items-start justify-between gap-3"><div><p className="eyebrow">Haftalik reja</p><h3 className="section-title mt-1">Ritm va tiklanish</h3></div><button onClick={() => go('workout')} className="icon-link">To‘liq reja <ArrowRight size={15}/></button></div>
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mt-5">{week.map(({day,plan:dayPlan,index}:any) => <div key={day} className={`weekday-tile ${dayPlan ? 'weekday-tile-active' : ''} ${day.toLowerCase() === today.toLowerCase() ? 'weekday-tile-today' : ''}`}><span>{['Du','Se','Ch','Pa','Ju','Sh','Ya'][index]}</span><div className={`weekday-dot ${dayPlan ? 'weekday-dot-active' : ''}`}>{dayPlan ? <Dumbbell size={14}/> : <span>·</span>}</div><small>{dayPlan ? dayPlan.title.replace('To‘liq tana','Full body').slice(0,13) : 'Dam'}</small></div>)}</div>
          <div className="mt-5 flex items-center gap-3 rounded-2xl bg-white/[.025] border border-white/[.06] p-4">
            <div className="grid place-items-center w-10 h-10 rounded-xl bg-lime-300/[.1] text-lime-200"><Clock size={19}/></div><div className="flex-1 min-w-0"><div className="text-sm font-bold">Tiklanish ham rejaning bir qismi</div><div className="text-xs text-white/45 mt-1">{plan.recovery}</div></div>
          </div>
        </section>
        <section className="surface-card p-5 md:p-6">
          <div className="flex items-start justify-between gap-3"><div><p className="eyebrow">O‘lchovlar</p><h3 className="section-title mt-1">Shaxsiy kuzatuv</h3></div><button onClick={() => go('progress')} className="icon-link">Tarix <ArrowRight size={15}/></button></div>
          <div className="mt-4 flex flex-wrap gap-2"><span className="metric-chip"><Weight size={14}/> {p.weight} kg</span><span className="metric-chip"><TrendingUp size={14}/> {p.height} sm</span><span className="metric-chip text-white/45">Vazn yagona mezon emas</span></div>
          <div className="h-36 mt-3">{chartData.length > 1 ? <ResponsiveContainer><LineChart data={chartData}><CartesianGrid stroke="#e4eae4" vertical={false}/><XAxis dataKey="sana" stroke="#87948a" fontSize={10} tickLine={false} axisLine={false}/><YAxis stroke="#87948a" fontSize={10} tickLine={false} axisLine={false} width={32}/><Tooltip contentStyle={{background:'#ffffff',border:'1px solid #dfe6df',borderRadius:14,color:'#17221a'}}/><Line type="monotone" dataKey="vazn" stroke="#6f9e2d" strokeWidth={3} dot={{fill:'#6f9e2d',r:3}} activeDot={{r:5}}/></LineChart></ResponsiveContainer> : <button onClick={() => go('progress')} className="empty-chart w-full h-full rounded-2xl flex flex-col items-center justify-center gap-2 text-sm text-white/45"><BarChart3 size={23} className="text-lime-300/65"/>{chartData.length ? 'Yana o‘lchov qo‘shsangiz trend ko‘rinadi.' : 'Birinchi o‘lchovni qo‘shish'}<span className="text-[11px] text-lime-200/70">Progress bo‘limiga o‘tish <ArrowRight size={13} className="inline"/></span></button>}</div>
        </section>
      </div>

      <div className="grid xl:grid-cols-[1.12fr_.88fr] gap-4">
        <section className="surface-card p-5 md:p-6">
          <div className="flex items-center justify-between gap-3"><div><p className="eyebrow">Shaxsiy tahlil</p><h3 className="section-title mt-1">AI murabbiy tavsiyasi</h3></div><span className="ai-chip"><Sparkles size={13}/> FITGEN AI</span></div>
          <div className="mt-4 space-y-3">{plan.analysis.slice(0,3).map((item:string,index:number)=><div key={index} className="analysis-row"><span className="analysis-index">0{index+1}</span><p className="text-sm leading-relaxed text-white/70">{item}</p></div>)}</div>
          {plan.isMinor && <p className="mt-4 text-xs leading-relaxed text-amber-100/75 bg-amber-300/[.06] border border-amber-200/10 rounded-xl p-3"><ShieldAlert size={14} className="inline mr-1.5 text-amber-200"/>O‘sish davrida texnika va sog‘lom rivojlanish ustuvor; murabbiy hamda ota-ona/vasiy yordami tavsiya etiladi.</p>}
        </section>
        <section className="surface-card p-5 md:p-6">
          <div className="flex items-center justify-between gap-2"><div><p className="eyebrow">Muvozanatli kun</p><h3 className="section-title mt-1">Ovqatlanish g‘oyasi</h3></div><button onClick={() => go('nutrition')} className="icon-link">Menyu <ArrowRight size={15}/></button></div>
          <div className="mt-4 space-y-2">{mealPreview.map((meal:any,index:number)=><div key={meal.id} className="meal-row"><div className="meal-time">0{index+1}</div><div className="min-w-0 flex-1"><div className="text-xs text-lime-200/75">{meal.type}</div><div className="font-semibold text-sm mt-0.5 truncate">{meal.title}</div><div className="text-[11px] text-white/40 mt-0.5 truncate">{meal.foods.slice(0,3).join(' · ')}</div></div><ChevronRight size={15} className="text-white/30"/></div>)}</div>
          <p className="mt-4 text-[11px] leading-relaxed text-white/40">{p.age < 18 ? 'O‘sish davrida yetarli ovqatlaning; qat’iy cheklovlar tavsiya etilmaydi.' : 'Taom va porsiyalarni o‘zingizga moslang. Bu umumiy g‘oyalar, tibbiy ko‘rsatma emas.'}</p>
        </section>
      </div>
      {videoExercise && <ExerciseVideoDialog exercise={videoExercise} onClose={() => setVideoExercise(null)} />}
    </div>
  )
}

function MetricCard({ icon:Icon, label, value, note, accent=false }: any) {
  return <div className={`metric-card ${accent ? 'metric-card-accent' : ''}`}><div className="flex items-center justify-between gap-2"><span className="text-[11px] sm:text-xs text-white/45">{label}</span><Icon size={16} className={accent ? 'text-lime-200' : 'text-white/35'}/></div><div className="mt-3 text-[20px] sm:text-2xl font-black tracking-tight truncate">{value}</div><div className="text-[10px] sm:text-[11px] text-white/35 mt-1 truncate">{note}</div></div>
}

/* ---------- WORKOUT ---------- */
function Workout({ plan, profile, setPlan, logs, setLogs, onRegen, generating }: any) {
  const [open, setOpen] = useState<string | null>(null)
  const [replaceFor, setReplaceFor] = useState<any>(null)
  const [videoExercise, setVideoExercise] = useState<Exercise | null>(null)
  const today = localDate()
  const isDone = (dayId: string, exerciseId: string) => logs.some((log: LogEntry) => log.planDayId === dayId && log.exerciseId === exerciseId && log.date === today && log.done)
  const toggle = (dayId: string, exerciseId: string) => {
    const existing = logs.find((log: LogEntry) => log.planDayId === dayId && log.exerciseId === exerciseId && log.date === today)
    if (existing) setLogs(logs.map((log: LogEntry) => log.id === existing.id ? { ...log, done: !log.done } : log))
    else setLogs([...logs, { id: `${Date.now()}-${Math.random()}`, date:today, planDayId:dayId, exerciseId, weight:'', reps:'', done:true }])
  }
  const setField = (dayId: string, exerciseId: string, key: string, value: string) => {
    const existing = logs.find((log: LogEntry) => log.planDayId === dayId && log.exerciseId === exerciseId && log.date === today)
    if (existing) setLogs(logs.map((log: LogEntry) => log.id === existing.id ? { ...log, [key]: value } : log))
    else setLogs([...logs, { id: `${Date.now()}-${Math.random()}`, date:today, planDayId:dayId, exerciseId, weight:'', reps:'', done:false, [key]:value }])
  }
  const replace = (dayId: string, oldId: string, newId: string) => {
    setPlan({ ...plan, days: plan.days.map((day: any) => day.id === dayId ? { ...day, exercises: day.exercises.map((exercise: any) => exercise.exerciseId === oldId ? { ...exercise, exerciseId:newId } : exercise) } : day) })
    setReplaceFor(null)
  }
  const recentLogs: LogEntry[] = [...logs].filter((log: LogEntry) => log.done).sort((a: LogEntry,b: LogEntry) => b.date.localeCompare(a.date)).slice(0,10)
  const replacementOptions: Exercise[] = replaceFor ? EXERCISES.filter((exercise: Exercise) => exercise.muscle === replaceFor.muscle && exercise.id !== replaceFor.oldId && exercise.equipment.every(item => item === 'tana' || profile.equipment.includes(item)) && (!(profile.age < 18 || profile.experience === 'boshlangich') || exercise.difficulty !== 'Qiyin')) : []
  return (
    <div className="space-y-5 fadeUp">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">AI tomonidan moslangan</p><h1 className="page-title mt-1">Mashg‘ulot rejasi</h1><p className="text-sm text-white/45 mt-2">{plan.sessionDuration ? 'Siz yuborgan boshlang‘ich A/B/A jadvali va mashqlar.' : 'Tanlangan jihoz, tajriba va vaqtingizga mos haftalik reja.'}</p></div><button onClick={onRegen} disabled={generating} className="btn btn-ghost !rounded-xl !px-4 !py-2.5 text-sm disabled:opacity-50"><RefreshCw size={16}/>{generating ? 'Tahlil qilinmoqda...' : 'Rejani yangilash'}</button></div>
      <section className="surface-card p-5 md:p-6 flex flex-col md:flex-row md:items-center gap-4"><div className="grid place-items-center w-12 h-12 shrink-0 rounded-2xl bg-lime-300/[.1] text-lime-200"><Brain size={22}/></div><div className="flex-1"><p className="text-xs uppercase tracking-[.15em] text-lime-200/75 font-bold">FitGen yondashuvi</p><p className="text-sm text-white/75 mt-1 leading-relaxed">{plan.focus}</p><div className="flex flex-wrap gap-2 mt-3"><span className="metric-chip text-[10px]"><Clock size={13}/> {plan.sessionDuration || `${profile.minutes} daqiqa`}</span><span className="metric-chip text-[10px]"><CalendarDays size={13}/> {plan.days.length} kun/hafta</span><span className="metric-chip text-[10px]"><Activity size={13}/> {profile.experience === 'boshlangich' ? 'Boshlang‘ich daraja' : profile.experience}</span></div>{plan.guidance?.length > 0 && <ul className="plan-guidance">{plan.guidance.map((item: string, index: number) => <li key={index}><CheckCircle2 size={14}/><span>{item}</span></li>)}</ul>}</div><button onClick={() => setOpen(open === 'plan' ? null : 'plan')} className="btn btn-ghost !rounded-xl !px-4 !py-2.5 text-xs">{open === 'plan' ? 'Tavsiyani yopish' : 'Tiklanish va progressiya'}</button></section>
      {open === 'plan' && <div className="grid md:grid-cols-2 gap-3"><div className="surface-card p-4"><div className="font-bold text-sm text-lime-200">Xavfsiz progressiya</div><p className="text-xs text-white/55 mt-2 leading-relaxed">{plan.progression}</p></div><div className="surface-card p-4"><div className="font-bold text-sm text-lime-200">Tiklanish</div><p className="text-xs text-white/55 mt-2 leading-relaxed">{plan.recovery}</p></div></div>}
      {plan.days.map((day: any, dayIndex: number) => {
        const completed = day.exercises.filter((exercise: any) => isDone(day.id,exercise.exerciseId)).length
        return <section key={day.id} className="surface-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 p-5 md:px-6 border-b border-white/[.06]">
            <div className="flex items-center gap-3"><span className="day-index">0{dayIndex+1}</span><div><p className="eyebrow">{day.day} <span className="text-white/25">·</span> {day.focus}</p><h2 className="text-lg md:text-xl font-extrabold mt-1">{day.title}</h2></div></div>
            <div className="flex items-center gap-3"><span className="text-xs text-white/45">{completed}/{day.exercises.length} bajarildi</span><div className="day-progress"><div style={{width:`${day.exercises.length ? completed/day.exercises.length*100 : 0}%`}}/></div></div>
          </div>
          {day.warmup && <div className="workout-warmup">
            <button className="workout-warmup-image" onClick={() => openExerciseVideo(exById(day.warmup.exerciseId), setVideoExercise)} aria-label={`${exById(day.warmup.exerciseId).uz} video darsi`}><img src={exById(day.warmup.exerciseId).image} alt={`Erkak sportchi: ${exById(day.warmup.exerciseId).uz}`} loading="lazy"/></button>
            <div className="min-w-0 flex-1"><p className="eyebrow">QIZISH · {day.warmup.duration}</p><h3 className="mt-1 font-extrabold">{exById(day.warmup.exerciseId).uz}</h3><p className="mt-1 text-xs text-white/55">{day.warmup.note}</p></div>
            <button onClick={() => openExerciseVideo(exById(day.warmup.exerciseId), setVideoExercise)} className="btn btn-ghost !rounded-xl !px-3.5 !py-2 text-xs"><Play size={14}/> Video dars</button>
          </div>}
          <div className="divide-y divide-white/[.055]">{day.exercises.map((prescription: any, index: number) => {
            const exercise = exById(prescription.exerciseId)
            const done = isDone(day.id,exercise.id)
            const log = logs.find((item: LogEntry) => item.planDayId === day.id && item.exerciseId === exercise.id && item.date === today)
            const expanded = open === `${day.id}:${exercise.id}`
            return <article key={`${day.id}:${exercise.id}`} className={`workout-exercise ${done ? 'workout-exercise-done' : ''}`}>
              <div className="workout-exercise-row flex items-start gap-3 p-3 sm:gap-4 sm:p-4 md:p-5">
                <button className="exercise-image-button relative w-[92px] h-[92px] sm:w-[148px] sm:h-[130px] shrink-0 overflow-hidden rounded-2xl" onClick={() => openExerciseVideo(exercise, setVideoExercise)} aria-label={`${exercise.uz} video darsi`}>
                  <img src={exercise.image} className="h-full w-full object-cover" alt={`Erkak sportchi: ${exercise.uz}`} loading="lazy"/>
                  <span className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent"/><span className="exercise-video-label absolute bottom-2.5 left-2.5 flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur"><PlayCircle size={13} className="text-lime-300"/>Video dars</span>
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-extrabold text-base">{exercise.uz}</h3><span className="text-xs text-white/40">{exercise.en}</span></div><div className="flex flex-wrap gap-1.5 mt-2"><span className="exercise-tag">{exercise.muscleUz}</span><span className="exercise-tag">{exercise.difficulty}</span><span className="exercise-tag">{exercise.equipment.map(equipmentName).join(', ')}</span></div></div><span className="hidden sm:grid place-items-center shrink-0 w-8 h-8 rounded-full border border-white/[.08] text-xs text-white/40">{index+1}</span></div>
                  <p className="text-sm text-white/48 mt-3 leading-relaxed">{exercise.desc}</p>
                  {prescription.reason && <p className="text-xs text-lime-100/55 mt-1.5">Nega tanlandi: {prescription.reason}</p>}
                  {prescription.note && <p className="exercise-prescription-note">{prescription.note}</p>}
                  <div className="flex flex-wrap gap-2 mt-3">{[[`${prescription.sets} set`,Dumbbell],[prescription.unit === 'seconds' ? `${prescription.reps} soniya ushlash` : prescription.unit === 'perSide' ? `${prescription.reps} har tomonga` : `${prescription.reps} takror`,Repeat],[`${prescription.rest}s dam`,Clock]].map(([text,Icon]:any)=><span key={text} className="prescription-chip"><Icon size={12}/>{text}</span>)}</div>
                  <div className="flex flex-wrap gap-2 mt-4">
                    <button onClick={() => toggle(day.id,exercise.id)} className={`btn !rounded-xl !px-3.5 !py-2 text-xs ${done ? 'bg-lime-300 text-[#0b100c]' : 'btn-ghost'}`}>{done ? <><Check size={14}/> Bajarildi</> : <><CheckCircle2 size={14}/> Bajarildi</>}</button>
                    <button onClick={() => openExerciseVideo(exercise, setVideoExercise)} className="btn btn-ghost !rounded-xl !px-3.5 !py-2 text-xs"><Play size={14} className="text-lime-300"/> Video</button>
                    <button onClick={() => setOpen(expanded ? null : `${day.id}:${exercise.id}`)} className="btn btn-ghost !rounded-xl !px-3.5 !py-2 text-xs"><BookOpen size={14}/>{expanded ? 'Yopish' : 'Texnika'}</button>
                    <button onClick={() => setReplaceFor({dayId:day.id,oldId:exercise.id,muscle:exercise.muscle})} className="btn btn-ghost !rounded-xl !px-3.5 !py-2 text-xs"><RefreshCw size={14}/> Almashtirish</button>
                  </div>
                  {done && <div className="flex flex-wrap gap-2 mt-3"><label className="sr-only" htmlFor={`weight-${day.id}-${exercise.id}`}>Ishlatilgan vazn kilogrammda</label><input id={`weight-${day.id}-${exercise.id}`} className="input !w-36 !rounded-xl !py-2 text-xs" type="number" min="0" step="0.5" inputMode="decimal" placeholder="Vazn (ixtiyoriy, kg)" value={log?.weight || ''} onChange={event => setField(day.id,exercise.id,'weight',event.target.value)} /><label className="sr-only" htmlFor={`reps-${day.id}-${exercise.id}`}>Bajarilgan takror</label><input id={`reps-${day.id}-${exercise.id}`} className="input !w-32 !rounded-xl !py-2 text-xs" type="number" min="0" step="1" inputMode="numeric" placeholder="Takror (ixtiyoriy)" value={log?.reps || ''} onChange={event => setField(day.id,exercise.id,'reps',event.target.value)} /><span className="self-center text-[10px] text-white/35">Faqat kuzatuv uchun — aniq vazn buyurilmaydi.</span></div>}
                </div>
              </div>
              {expanded && <div className="exercise-details grid md:grid-cols-3 gap-3 mx-4 md:mx-5 mb-5 rounded-2xl border border-white/[.07] bg-black/15 p-4 text-sm"><div><b className="text-lime-200">Bajarish qadamlari</b><ol className="list-decimal ml-4 mt-2 space-y-1.5 text-white/65">{exercise.steps.map((step:string,i:number)=><li key={i}>{step}</li>)}</ol></div><div><b className="text-rose-200">Ko‘p uchraydigan xatolar</b><ul className="list-disc ml-4 mt-2 space-y-1.5 text-white/60">{exercise.mistakes.map((mistake:string,i:number)=><li key={i}>{mistake}</li>)}</ul></div><div><b className="text-amber-200">Xavfsizlik</b><p className="mt-2 text-white/60 leading-relaxed">{exercise.safety}</p><p className="mt-3 text-xs text-white/40">Mushaklar: {exercise.muscles.join(', ')}</p></div></div>}
            </article>
          })}</div>
        </section>
      })}
      <section className="surface-card p-5 md:p-6"><div className="flex items-center gap-2"><Clock size={17} className="text-lime-300"/><h2 className="font-extrabold">Mashq tarixidan</h2></div>{recentLogs.length ? <div className="mt-4 grid md:grid-cols-2 gap-2">{recentLogs.map(log=><div key={log.id} className="history-row"><CheckCircle2 size={16} className="text-lime-300 shrink-0"/><span className="flex-1 text-sm truncate">{exById(log.exerciseId).uz}</span><span className="text-[11px] text-white/40">{log.date}</span>{log.weight&&<span className="text-[11px] text-white/50">{log.weight} kg · {log.reps||'—'}</span>}</div>)}</div>:<div className="empty-state mt-4">Birinchi mashqni bajarganingizdan so‘ng tarix shu yerda ko‘rinadi.</div>}</section>

      {replaceFor && <div className="dialog-backdrop" onClick={() => setReplaceFor(null)}><div className="dialog-card max-w-lg" onClick={event => event.stopPropagation()}><div className="flex items-start justify-between gap-3"><div><p className="eyebrow">Bir xil mushak guruhi</p><h3 className="section-title mt-1">Mashqni almashtirish</h3></div><button onClick={() => setReplaceFor(null)} className="icon-close" aria-label="Yopish"><X size={18}/></button></div><div className="mt-4 space-y-2">{replacementOptions.map(exercise=><button key={exercise.id} onClick={() => replace(replaceFor.dayId,replaceFor.oldId,exercise.id)} className="replace-option"><img src={exercise.image} className="w-16 h-16 rounded-xl object-cover" alt={`Erkak sportchi: ${exercise.uz}`}/><span className="min-w-0 flex-1 text-left"><b className="block truncate">{exercise.uz}</b><span className="text-xs text-white/45">{exercise.en} · {exercise.difficulty}</span></span><ChevronRight size={16} className="text-white/35"/></button>)}{replacementOptions.length===0&&<div className="empty-state">Tanlangan jihozlar va xavfsizlik sozlamalari uchun boshqa mos mashq topilmadi.</div>}</div></div></div>}
      {videoExercise && <ExerciseVideoDialog exercise={videoExercise} onClose={() => setVideoExercise(null)}/>}
    </div>
  )
}

/* ---------- LIBRARY ---------- */
function LibraryView() {
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState('all')
  const [difficulty, setDifficulty] = useState('all')
  const [selected, setSelected] = useState<Exercise | null>(null)
  const [videoExercise, setVideoExercise] = useState<Exercise | null>(null)
  const filtered = EXERCISES.filter(exercise =>
    (muscle === 'all' || exercise.muscle === muscle) &&
    (difficulty === 'all' || exercise.difficulty === difficulty) &&
    (exercise.uz.toLowerCase().includes(query.toLowerCase()) || exercise.en.toLowerCase().includes(query.toLowerCase()) || exercise.equipment.some(item => equipmentName(item).toLowerCase().includes(query.toLowerCase()))),
  )
  return (
    <div className="space-y-5 fadeUp">
      <div><p className="eyebrow">MASHQLAR KATALOGI</p><h1 className="page-title mt-1">Erkak sportchilar uchun mashqlar</h1><p className="text-sm text-white/45 mt-2">Har bir mashqda erkak sportchi tasviri, texnika qadamlari va video dars havolasi mavjud.</p></div>
      <section className="surface-card p-4 md:p-5">
        <div className="grid md:grid-cols-[1fr_200px] gap-3"><label className="search-field"><Search size={17} className="text-white/40 shrink-0"/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Mashq, mushak yoki jihoz qidirish..." aria-label="Mashq qidirish"/><kbd>⌘ K</kbd></label><select className="input !rounded-xl" value={difficulty} onChange={event=>setDifficulty(event.target.value)}><option value="all">Barcha darajalar</option><option value="Oson">Oson</option><option value="O‘rta">O‘rta</option><option value="Qiyin">Qiyin</option></select></div>
        <div className="flex gap-2 overflow-x-auto pb-1 mt-4">{MUSCLES.map(item=><button key={item.id} onClick={()=>setMuscle(item.id)} className={`filter-pill whitespace-nowrap ${muscle===item.id?'filter-pill-active':''}`}>{item.uz}</button>)}</div>
      </section>
      <div className="flex items-center justify-between gap-3"><p className="text-xs text-white/40">{filtered.length} ta mashq · {EXERCISES.filter(exercise=>exercise.video || exercise.videoUrl).length} ta video dars</p><span className="male-only-label"><CheckCircle2 size={13}/> Erkak sportchi tasvirlari</span></div>
      {filtered.length ? <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{filtered.map(exercise=><article key={exercise.id} className="library-card group">
        <div className="relative overflow-hidden">
          <button onClick={()=>setSelected(exercise)} className="block w-full text-left" aria-label={`${exercise.uz} haqida batafsil`}><img src={exercise.image} className="library-image transition duration-500 group-hover:scale-[1.025]" alt={`Erkak sportchi: ${exercise.uz}`} loading="lazy"/></button>
          <div className="absolute left-3 top-3 flex gap-1.5"><span className="exercise-tag exercise-tag-dark">{exercise.muscleUz}</span><span className="exercise-tag exercise-tag-dark">{exercise.difficulty}</span></div>
          <button onClick={()=>openExerciseVideo(exercise, setVideoExercise)} className="exercise-video-button absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full border border-white/20 bg-[#080a09]/80 px-3 py-2 text-[11px] font-bold text-white backdrop-blur hover:border-lime-300/60 hover:text-lime-200"><PlayCircle size={15} className="text-lime-300"/>{exercise.video || exercise.videoUrl ? 'Video dars' : 'Video qidirish'}</button>
        </div>
        <div className="p-4"><button onClick={()=>setSelected(exercise)} className="text-left"><h3 className="font-extrabold text-base hover:text-lime-200">{exercise.uz}</h3><p className="text-xs text-white/40 mt-1">{exercise.en}</p></button><p className="text-xs text-white/45 mt-3 line-clamp-2">{exercise.desc}</p><div className="flex items-center justify-between mt-4 gap-2"><span className="text-[10px] text-white/35 truncate">{exercise.equipment.map(equipmentName).join(' · ')}</span><button onClick={()=>setSelected(exercise)} className="icon-link shrink-0">Tafsilot <ArrowRight size={14}/></button></div></div>
      </article>)}</div> : <div className="empty-state py-12"><Search size={24} className="mx-auto mb-2 text-white/30"/>Mos mashq topilmadi. Boshqa qidiruv so‘zini kiriting.</div>}

      {selected && <div className="dialog-backdrop" onClick={()=>setSelected(null)}><div className="dialog-card max-w-3xl overflow-hidden !p-0" role="dialog" aria-modal="true" aria-label={selected.uz} onClick={event=>event.stopPropagation()}>
        <div className="exercise-dialog-hero relative"><img src={selected.image} className="h-56 w-full object-cover" alt={`Erkak sportchi: ${selected.uz}`}/><div className="absolute inset-0 bg-gradient-to-t from-[#111714] via-transparent to-transparent"/><button onClick={()=>setSelected(null)} className="icon-close absolute right-4 top-4" aria-label="Yopish"><X size={18}/></button><div className="absolute left-5 bottom-4"><p className="eyebrow">{selected.muscleUz} · {selected.difficulty}</p><h2 className="text-2xl font-black mt-1">{selected.uz}</h2><p className="text-sm text-white/55">{selected.en}</p></div></div>
        <div className="p-5 md:p-6"><p className="text-sm text-white/65">{selected.desc}</p><div className="grid md:grid-cols-2 gap-3 mt-5"><div className="detail-panel"><b className="text-lime-200">Texnika qadamlari</b><ol className="list-decimal ml-4 mt-2 space-y-1.5 text-sm text-white/65">{selected.steps.map((step,index)=><li key={index}>{step}</li>)}</ol></div><div className="space-y-3"><div className="detail-panel"><b className="text-rose-200">Ko‘p uchraydigan xatolar</b><ul className="list-disc ml-4 mt-2 space-y-1 text-sm text-white/60">{selected.mistakes.map((mistake,index)=><li key={index}>{mistake}</li>)}</ul></div><div className="detail-panel"><b className="text-amber-200">Xavfsizlik</b><p className="text-sm text-white/60 mt-2">{selected.safety}</p><p className="text-xs text-white/40 mt-2">Mushaklar: {selected.muscles.join(', ')}</p></div></div></div><div className="mt-4 flex flex-wrap items-center gap-3"><span className="text-xs text-white/40">Jihoz: {selected.equipment.map(equipmentName).join(', ')}</span><button onClick={()=>openExerciseVideo(selected, setVideoExercise)} className="btn btn-volt !rounded-xl !px-4 !py-2.5 text-xs"><PlayCircle size={15}/> Video darsni ochish</button></div></div>
      </div></div>}
      {videoExercise && <ExerciseVideoDialog exercise={videoExercise} onClose={()=>setVideoExercise(null)}/>}
    </div>
  )
}

function youtubeVideoId(videoUrl: string): string | null {
  try {
    const url = new URL(videoUrl)
    const host = url.hostname.replace(/^www\./, '').toLowerCase()
    if (host !== 'youtube.com' && host !== 'm.youtube.com' && host !== 'youtu.be') return null
    const id = host === 'youtu.be' ? url.pathname.split('/').filter(Boolean)[0] : url.searchParams.get('v')
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null
  } catch {
    return null
  }
}

function youtubeEmbedUrl(videoUrl: string): string | null {
  const id = youtubeVideoId(videoUrl)
  return id ? `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1&playsinline=1` : null
}

function youtubeWatchUrl(videoUrl: string): string | null {
  const id = youtubeVideoId(videoUrl)
  return id ? `https://m.youtube.com/watch?v=${id}` : null
}

function ExerciseVideoDialog({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) {
  const [mediaError, setMediaError] = useState(false)
  useEffect(() => {
    setMediaError(false)
  }, [exercise.id])
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [onClose])
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${exercise.en} proper form exercise tutorial`)}`
  const embedUrl = exercise.videoUrl ? youtubeEmbedUrl(exercise.videoUrl) : null
  const fallbackUrl = exercise.videoUrl || searchUrl
  return createPortal(<div className="light-theme"><div className="dialog-backdrop" onClick={onClose}><section className="dialog-card max-w-3xl" role="dialog" aria-modal="true" aria-label={`${exercise.uz} video darsi`} onClick={event=>event.stopPropagation()}>
    <div className="flex items-start justify-between gap-3"><div><p className="eyebrow">MASHQ TEXNIKASI · VIDEO DARSI</p><h2 className="section-title mt-1">{exercise.uz}</h2><p className="text-xs text-white/40 mt-1">{exercise.en} · {exercise.muscleUz}</p></div><button onClick={onClose} className="icon-close" aria-label="Yopish"><X size={18}/></button></div>
    <div className="video-stage mt-4">{exercise.video && !mediaError ? <video key={exercise.video} className="h-full w-full bg-black object-contain" controls playsInline preload="metadata" poster={exercise.image} onError={() => setMediaError(true)}><source src={exercise.video} type="video/mp4"/>Brauzeringiz videoni ocholmadi.</video> : !mediaError && embedUrl ? <iframe className="h-full w-full" src={embedUrl} title={`${exercise.en} exercise technique video`} loading="eager" referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen/> : <div className="video-fallback relative h-full w-full"><img src={exercise.image} className="h-full w-full object-cover opacity-80" alt={`Erkak sportchi: ${exercise.uz}`}/><div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/45 p-5 text-center"><div className="grid place-items-center w-14 h-14 rounded-full border border-lime-200/40 bg-lime-300/15 text-lime-200"><Video size={23}/></div><div><p className="font-extrabold">Video ichki oynada ochilmadi</p><p className="text-xs text-white/55 mt-1 max-w-md">YouTube’da ochish tugmasini bosing yoki boshqa ko‘rsatma qidiring.</p></div></div></div>}</div>
    <a href={fallbackUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost w-full sm:w-auto mt-3 !rounded-xl !px-4 !py-3 text-sm justify-center"><ExternalLink size={16}/>{exercise.videoUrl ? 'YouTube’da ochish' : 'YouTube’da muqobil video qidirish'}</a>
    <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div className="text-xs text-white/45"><b className="text-white/75">Eslatma:</b> harakatni avval yengil, boshqariladigan qarshilikda o‘rganing. Og‘riq bo‘lsa to‘xtang.</div>{exercise.video && <p className="text-[10px] text-white/30">Video: YMove. <a className="underline hover:text-white/65" href="https://github.com/ymove-app/exercise-api/tree/main/free-videos" target="_blank" rel="noopener noreferrer">Manba va litsenziya</a></p>}</div>
  </section></div></div>, document.body)
}

/* ---------- NUTRITION ---------- */
function NutritionView({ nut, onReplace }: any) {
  const alternateCount = nut.meals.reduce((total: number, meal: any) => total + meal.alternatives.length, 0)
  return (
    <div className="space-y-5 fadeUp">
      <div><p className="eyebrow">KUNLIK MUVOZANAT</p><h1 className="page-title mt-1">Ovqatlanish rejasi</h1><p className="text-sm text-white/45 mt-2">Moslashuvchan taom g‘oyalari — porsiyani o‘zingizga, ochlik va kun tartibingizga qarab tanlang.</p></div>
      <div className="grid grid-cols-2 xl:grid-cols-3 gap-3"><MetricCard icon={UtensilsCrossed} label="Taom g‘oyalari" value={nut.meals.length} note="kun davomida"/><MetricCard icon={Apple} label="Muqobil tanlovlar" value={alternateCount} note="taomni almashtirish mumkin"/><MetricCard icon={Heart} label="Yondashuv" value="Moslashuvchan" note="qat’iy cheklovlarsiz" accent/></div>
      <section className="hydration-banner"><span className="hydration-icon"><Droplets size={22}/></span><div className="flex-1"><p className="eyebrow">SUV ICHISH ESLATMASI</p><p className="mt-1 text-sm leading-relaxed text-white/70">{nut.hydration}</p></div><span className="hydration-tag">KUNLIK ODAT</span></section>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">{nut.meals.map((meal: any,index: number) => <article key={meal.id} className="nutrition-card">
        <div className="nutrition-photo"><img src={meal.image} className="h-full w-full object-cover" alt="" loading="lazy"/><div className="nutrition-photo-shade"/><span className="nutrition-meal-type">0{index+1} · {meal.type}</span></div>
        <div className="p-4 md:p-5"><h2 className="text-lg font-extrabold tracking-tight">{meal.title}</h2><div className="flex flex-wrap gap-2 mt-3"><span className="metric-chip !text-[10px]"><UtensilsCrossed size={12}/> {meal.portion}</span><span className="metric-chip !text-[10px]"><Heart size={12}/> {meal.protein}</span></div>
          <ul className="mt-4 space-y-2">{meal.foods.map((food: string,foodIndex: number)=><li key={foodIndex} className="nutrition-food"><CheckCircle2 size={14} className="text-lime-300 shrink-0"/><span>{food}</span></li>)}</ul>
          <div className="mt-4 border-t border-white/[.07] pt-4"><p className="text-[10px] uppercase font-extrabold tracking-[.12em] text-white/35">Muqobil variantlar</p><div className="flex flex-wrap gap-1.5 mt-2">{meal.alternatives.map((alternative: string)=><button key={alternative} onClick={()=>onReplace(meal.id,alternative)} className="filter-pill !py-1.5 !px-2.5">{alternative}</button>)}</div></div>
        </div>
      </article>)}</div>
      <div className="nutrition-note"><ShieldAlert size={17} className="text-amber-200 shrink-0"/><p className="text-sm leading-relaxed text-white/55">{nut.note} Bu misollar umumiy yo‘l-yo‘riq; allergiya, tibbiy holat yoki individual ehtiyoj bo‘lsa, malakali mutaxassis bilan maslahatlashing.</p></div>
    </div>
  )
}

/* ---------- PROGRESS ---------- */
function ProgressView({ p, progress, setProgress, onMeasurementUpdate, pct, done, total, logs }: any) {
  const [weight, setWeight] = useState(p.weight)
  const [height, setHeight] = useState(p.height)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [period, setPeriod] = useState<'week'|'month'>('week')
  const data = progress.map((record: ProgressRecord) => ({ sana: record.date.slice(5), vazn: record.weight }))
  const today = localDate()
  const weekData = useMemo(() => {
    const counts: Record<string, number> = {}
    logs.filter((log: LogEntry) => log.done && log.date >= mondayOf()).forEach((log: LogEntry) => { counts[log.date] = (counts[log.date] || 0) + 1 })
    return Object.entries(counts).slice(-7).map(([date, count]) => ({ sana: date.slice(5), mashq: count }))
  }, [logs])
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - (period === 'week' ? 6 : 29))
  const reportLogs: LogEntry[] = logs.filter((log: LogEntry) => log.done && log.date >= localDate(cutoffDate) && log.date <= today)
  const reportDays = new Set(reportLogs.map(log => log.date)).size
  const recentWorkouts: LogEntry[] = [...logs].filter((log: LogEntry) => log.done).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10)
  const add = () => {
    if (!Number.isFinite(+weight) || +weight < 20 || +weight > 500 || !Number.isFinite(+height) || +height < 80 || +height > 250) {
      setError('Bo‘y va vazn qiymatini tekshiring.')
      return
    }
    const next = [...progress, { id: `${Date.now()}-${Math.random()}`, date: today, weight: +weight, height: +height, note: note.trim() }]
    setProgress(next)
    onMeasurementUpdate(+weight, +height)
    setNote('')
    setError('')
  }
  return (
    <div className="space-y-5 fadeUp">
      <div><p className="eyebrow">WEEKLY REPORT</p><h1 className="page-title mt-1">Progress kuzatuvi</h1><p className="text-sm text-white/45 mt-2">Kuch, odat va shaxsiy o‘lchovlaringizni vaqt bo‘yicha kuzating.</p></div>
      <div className="grid md:grid-cols-3 gap-4">{[['Haftalik bajarilish', pct + '%'], ['Bajarilgan mashq', done + '/' + total], ['O‘lchov yozuvlari', progress.length]].map(([label, value]) => <div key={label} className="surface-card p-5 md:p-6"><div className="text-3xl font-black text-lime-200">{value}</div><div className="text-xs text-white/50">{label}</div></div>)}</div>
      <div className="surface-card p-5 md:p-6"><h3 className="font-black">Yangi o‘lchov qo‘shish</h3><div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-3"><label className="text-xs text-white/50">Vazn (kg)<input className="input mt-1" type="number" min="20" max="500" step="0.1" value={weight} onChange={event => setWeight(+event.target.value)} /></label><label className="text-xs text-white/50">Bo‘y (sm)<input className="input mt-1" type="number" min="80" max="250" value={height} onChange={event => setHeight(+event.target.value)} /></label><label className="text-xs text-white/50 lg:col-span-1">Izoh<input className="input mt-1" placeholder="Ixtiyoriy qayd" value={note} onChange={event => setNote(event.target.value)} /></label><button onClick={add} className="btn btn-volt self-end"><Plus size={18} /> Qo‘shish</button></div>{error && <p className="text-sm text-red-300 mt-2">{error}</p>}<p className="text-xs text-white/40 mt-3">Vazn — yagona progress ko‘rsatkichi emas. Bo‘y o‘zgarishi va vaznni kuzatishda ayniqsa o‘smirlar ota-ona/vasiy bilan maslahatlashsin.</p></div>
      <div className="grid md:grid-cols-2 gap-4">
        <div className="surface-card p-5 md:p-6"><h3 className="font-black">Vazn dinamikasi</h3><div className="h-56 mt-3">{data.length ? <ResponsiveContainer><LineChart data={data}><CartesianGrid stroke="#e4eae4" /><XAxis dataKey="sana" stroke="#87948a" fontSize={11} /><YAxis stroke="#87948a" fontSize={11} domain={['dataMin - 2','dataMax + 2']} /><Tooltip contentStyle={{background:'#ffffff',border:'1px solid #dfe6df',borderRadius:12,color:'#17221a'}} /><Line type="monotone" dataKey="vazn" stroke="#6f9e2d" strokeWidth={3} /></LineChart></ResponsiveContainer> : <p className="text-white/40 text-sm">Hali yozuv yo‘q — birinchi o‘lchovni qo‘shing.</p>}</div></div>
        <div className="surface-card p-5 md:p-6"><h3 className="font-black">Haftalik mashg‘ulotlar</h3><div className="h-56 mt-3">{weekData.length ? <ResponsiveContainer><BarChart data={weekData}><CartesianGrid stroke="#e4eae4" /><XAxis dataKey="sana" stroke="#87948a" fontSize={11} /><YAxis stroke="#87948a" fontSize={11} /><Tooltip contentStyle={{background:'#ffffff',border:'1px solid #dfe6df',borderRadius:12,color:'#17221a'}} /><Bar dataKey="mashq" fill="#6f9e2d" radius={[8,8,0,0]} /></BarChart></ResponsiveContainer> : <p className="text-white/40 text-sm">Mashqlarni bajaring — grafik shu yerda chiqadi.</p>}</div></div>
      </div>
      <div className="surface-card p-5 md:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-black">Hisobot</h3><div className="flex gap-2">{(['week','month'] as const).map(item => <button key={item} onClick={() => setPeriod(item)} className={`chip ${period === item ? 'bg-lime-400 text-black border-lime-400' : 'bg-white/5 border-white/15 text-white/60'}`}>{item === 'week' ? '7 kun' : '30 kun'}</button>)}</div></div><div className="grid sm:grid-cols-3 gap-3 mt-4"><div className="report-metric"><div className="text-2xl font-black text-lime-200">{reportDays}</div><div className="text-xs text-white/50">Faol mashg‘ulot kuni</div></div><div className="report-metric"><div className="text-2xl font-black text-lime-200">{reportLogs.length}</div><div className="text-xs text-white/50">Bajarilgan mashq</div></div><div className="report-metric"><div className="text-2xl font-black text-lime-200">{period === 'week' ? pct : Math.min(100, Math.round(reportLogs.length / Math.max(1, total * 4) * 100))}%</div><div className="text-xs text-white/50">{period === 'week' ? 'Joriy reja bajarilishi' : '30 kunlik taxminiy bajarilish'}</div></div></div></div>
      <div className="surface-card p-5 md:p-6"><h3 className="font-black mb-3">O‘lchovlar tarixi</h3>{progress.length === 0 ? <p className="text-white/40 text-sm">Yozuvlar hali yo‘q.</p> : <div className="space-y-2">{[...progress].reverse().map((record: ProgressRecord) => <div key={record.id} className="history-row"><span className="font-bold">{record.weight} kg</span><span className="text-white/40 text-sm">{record.height} sm · {record.date}</span><span className="text-white/60 text-sm flex-1">{record.note}</span><button onClick={() => setProgress(progress.filter((item: ProgressRecord) => item.id !== record.id))} aria-label="O‘lchovni o‘chirish" className="text-white/40 hover:text-red-400"><Trash2 size={16} /></button></div>)}</div>}</div>
      <div className="surface-card p-5 md:p-6"><h3 className="font-black mb-3">Oldingi mashqlar</h3>{recentWorkouts.length === 0 ? <p className="text-white/40 text-sm">Mashqlarni bajarganingizdan keyin tarix shu yerda ko‘rinadi.</p> : <div className="space-y-2">{recentWorkouts.map(log => <div key={log.id} className="history-row"><Check size={16} className="text-lime-400 shrink-0" /><span className="text-sm font-semibold flex-1">{exById(log.exerciseId).uz}</span><span className="text-xs text-white/40">{log.date}</span>{log.weight && <span className="text-xs text-white/50">{log.weight} kg · {log.reps || '—'} takror</span>}</div>)}</div>}</div>
    </div>
  )
}

/* ---------- CHAT ---------- */
function ChatView({ msgs, setMsgs, p, plan, progress, logs }: any) {
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const send = async () => {
    if (!text.trim() || loading) return
    const question = text.trim()
    setText('')
    const nextMessages = [...msgs, { role:'user' as const, text:question }]
    setMsgs(nextMessages)
    setLoading(true)
    try {
      const server = await tryServerAI('/api/chat', { message:question, profile:p, plan, progress, logs })
      const reply = server?.reply || chatbotReply(question, p, plan, progress, logs)
      setMsgs([...nextMessages, { role:'ai', text:reply }])
    } finally {
      setLoading(false)
    }
  }
  const examples = ['Bugun qanday mashq qilaman?', 'Ko‘krak press texnikasi qanday?', 'Qancha dam olish kerak?', 'Mashqdan keyin nima yeyish kerak?']
  return (
    <div className="space-y-4 fadeUp">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">PERSONAL AI COACH</p><h1 className="page-title mt-1">AI murabbiy</h1><p className="text-sm text-white/45 mt-2">Rejangiz va progress yozuvlaringiz asosida o‘zbekcha savol bering.</p></div><span className="ai-chip"><span className="h-1.5 w-1.5 rounded-full bg-lime-300"/> ONLINE · FITGEN AI</span></div>
      <div className="flex gap-2 overflow-x-auto pb-1">{examples.map(example=><button key={example} onClick={()=>setText(example)} className="filter-pill whitespace-nowrap">{example}</button>)}</div>
      <section className="chat-shell">
        <header className="chat-header"><div className="flex items-center gap-3"><span className="chat-avatar"><Bot size={19}/></span><div><b className="text-sm">FitGen murabbiy</b><p className="text-[10px] text-white/35 mt-0.5">Shaxsiy reja · Xavfsiz texnika</p></div></div><span className="chat-privacy"><ShieldAlert size={13}/> Tibbiy tashxis bermaydi</span></header>
        <div className="chat-window">{msgs.map((message: any,index: number)=><div key={index} className={`chat-message ${message.role==='user'?'chat-message-user':''}`}>
          {message.role==='ai'&&<span className="chat-avatar-small"><Bot size={14}/></span>}
          <div className={`chat-bubble ${message.role==='user'?'chat-bubble-user':'chat-bubble-ai'}`}>{message.text}</div>
        </div>)}{loading&&<div className="chat-message"><span className="chat-avatar-small"><Bot size={14}/></span><div className="chat-bubble chat-bubble-ai flex items-center gap-2"><span className="typing-dots"><i/><i/><i/></span> Murabbiy javob tayyorlamoqda…</div></div>}</div>
        <form className="chat-composer" onSubmit={event=>{event.preventDefault(); void send()}}><input className="input !rounded-xl" placeholder="Savolingizni o‘zbek tilida yozing..." value={text} onChange={event=>setText(event.target.value)} aria-label="Savolingiz"/><button type="submit" disabled={loading||!text.trim()} className="btn btn-volt !rounded-xl !px-4 disabled:opacity-40" aria-label="Yuborish"><Send size={17}/></button></form>
      </section>
      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-white/35"><ShieldAlert size={14} className="shrink-0 mt-0.5"/>AI tibbiy tashxis qo‘ymaydi. Og‘riq yoki sog‘liq bilan bog‘liq savollarda malakali mutaxassisga murojaat qiling.</p>
    </div>
  )
}

/* ---------- PROFILE ---------- */
function ProfileView({ p, onSave, onRegen, generating }: any) {
  const [form, setForm] = useState<Profile>(p)
  const [notice, setNotice] = useState('')
  useEffect(() => setForm(p), [p])
  const set = (key: keyof Profile, value: any) => setForm(current => ({ ...current, [key]: value }))
  const toggleEquipment = (id: string) => set('equipment', form.equipment.includes(id) ? form.equipment.filter(item => item !== id) : [...form.equipment, id])
  const toggleDay = (day: string) => set('trainingDays', form.trainingDays.includes(day) ? form.trainingDays.filter(item => item !== day) : [...form.trainingDays, day])
  const valid = form.age >= 10 && form.age <= 90 && form.height >= 80 && form.height <= 250 && form.weight >= 20 && form.weight <= 300 && (form.trainingDays.length === 0 || form.trainingDays.length === form.daysPerWeek)
  const save = () => {
    if (!valid) { setNotice('Ma’lumotlarni tekshiring. Tanlangan hafta kunlari mashg‘ulotlar soniga teng bo‘lsin.'); return }
    onSave(form)
    setNotice('Profil va ovqatlanish saqlandi. Reja maqsad, yosh yoki jadval o‘zgarsa avtomatik yangilanadi.')
  }
  const regenerate = () => {
    if (!valid) { setNotice('Ma’lumotlarni tekshiring. Tanlangan hafta kunlari mashg‘ulotlar soniga teng bo‘lsin.'); return }
    setNotice('')
    onRegen(form)
  }
  return (
    <div className="space-y-5 fadeUp">
      <div><p className="eyebrow">ACCOUNT SETTINGS</p><h1 className="page-title mt-1">Profil va sozlamalar</h1><p className="text-white/45 text-sm mt-2">Shaxsiy ma’lumot, maqsad va mashg‘ulot tizimini o‘zingizga moslang.</p></div>
      <div className="surface-card p-5 md:p-7 space-y-6">
        <div><h2 className="section-title mb-3">Shaxsiy ma’lumotlar</h2><div className="grid md:grid-cols-2 gap-3">
          <input className="input" value={form.fullName} onChange={event => set('fullName', event.target.value)} placeholder="Ism (ixtiyoriy)" />
          <input className="input" type="number" min="10" max="90" value={form.age} onChange={event => set('age', +event.target.value)} placeholder="Yosh" />
          <input className="input" type="number" min="80" max="250" value={form.height} onChange={event => set('height', +event.target.value)} placeholder="Bo‘y (sm)" />
          <input className="input" type="number" min="20" max="300" step="0.1" value={form.weight} onChange={event => set('weight', +event.target.value)} placeholder="Vazn (kg)" />
          <select className="input" value={form.gender} onChange={event => set('gender', event.target.value)}><option value="">Jinsi (ixtiyoriy)</option><option value="erkak">Erkak</option><option value="ayol">Ayol</option></select>
          <select className="input" value={form.activity} onChange={event => set('activity', event.target.value)}><option value="past">Past faollik</option><option value="orta">O‘rta faollik</option><option value="yuqori">Yuqori faollik</option></select>
        </div></div>
        <div><h2 className="section-title mb-3">Maqsad va tajriba</h2><div className="grid md:grid-cols-2 gap-3">
          <select className="input" value={form.experience} onChange={event => set('experience', event.target.value)}><option value="boshlangich">Boshlang‘ich</option><option value="orta">O‘rta</option><option value="ilgor">Ilg‘or</option></select>
          <select className="input" value={form.goal} onChange={event => set('goal', event.target.value)}>{(Object.keys(GOALS) as (keyof typeof GOALS)[]).map(goal => <option key={goal} value={goal}>{GOALS[goal]}</option>)}</select>
          <textarea className="input md:col-span-2" placeholder="Tana tuzilishi haqida (ixtiyoriy)" value={form.bodyDesc} onChange={event => set('bodyDesc', event.target.value)} />
          <input className="input md:col-span-2" placeholder="Uzoq muddatli vazn orzusi (tibbiy maqsad emas)" value={form.aspirationalWeight} onChange={event => set('aspirationalWeight', event.target.value)} />
        </div></div>
        <div><h2 className="section-title mb-3">Zal va jadval</h2><div className="flex gap-3">{(['zal','uy'] as const).map(place => <button key={place} onClick={() => set('location', place)} className={`flex-1 p-3 rounded-2xl border font-semibold ${form.location === place ? 'bg-lime-400 text-black border-lime-400' : 'bg-white/5 border-white/10'}`}>{place === 'zal' ? 'Zalda' : 'Uyda'}</button>)}</div>
          <div className="flex flex-wrap gap-2 mt-3">{EQ.map(item => <button key={item.id} onClick={() => toggleEquipment(item.id)} className={`chip ${form.equipment.includes(item.id) ? 'bg-lime-400 text-black border-lime-400' : 'bg-white/5 border-white/15 text-white/70'}`}>{item.uz}</button>)}</div>
          <div className="grid md:grid-cols-3 gap-3 mt-3"><select className="input" value={form.daysPerWeek} onChange={event => { const days = +event.target.value; setForm(current => ({ ...current, daysPerWeek: days, trainingDays: current.trainingDays.slice(0, days) })) }}>{[2,3,4,5,6].map(count => <option key={count} value={count}>{count} kun/hafta</option>)}</select><select className="input" value={form.minutes} onChange={event => set('minutes', +event.target.value)}>{[30,45,60,90,120].map(minutes => <option key={minutes} value={minutes}>{minutes} daqiqa</option>)}</select><input className="input" value={form.preferredTime} onChange={event => set('preferredTime', event.target.value)} placeholder="Afzal vaqt" /></div>
          <div className="flex flex-wrap gap-2 mt-3">{DAYS_UZ.map(day => { const selected = form.trainingDays.includes(day); const blocked = !selected && form.trainingDays.length >= form.daysPerWeek; return <button key={day} disabled={blocked} onClick={() => toggleDay(day)} className={`chip ${selected ? 'bg-lime-400 text-black border-lime-400' : 'bg-white/5 border-white/15 text-white/70'} disabled:opacity-30`}>{day}</button> })}</div>
          <p className="text-xs text-white/40 mt-2">Kun tanlanmasa, standart jadval qo‘llanadi. Aks holda tanlangan kunlar soni haftalik mashg‘ulot soniga teng bo‘lsin.</p>
        </div>
        <div><h2 className="section-title mb-3">Cheklov va ovqatlanish</h2><div className="space-y-3"><textarea className="input" value={form.limitations} onChange={event => set('limitations', event.target.value)} placeholder="Jismoniy cheklovlar yoki jarohatlar (ixtiyoriy)" /><textarea className="input" value={form.medical} onChange={event => set('medical', event.target.value)} placeholder="Tibbiy cheklovlar (ixtiyoriy)" /><textarea className="input" value={form.diet} onChange={event => set('diet', event.target.value)} placeholder="Ovqatlanish afzalliklari (ixtiyoriy)" /><textarea className="input" value={form.allergies} onChange={event => set('allergies', event.target.value)} placeholder="Allergiyalar (ixtiyoriy)" /></div></div>
        {form.age < 18 && <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-200"><ShieldAlert size={18} className="inline mr-2" />Voyaga yetmaganlar uchun sog‘lom rivojlanish va texnika ustuvor; ota-ona/vasiy va malakali murabbiy ishtiroki tavsiya etiladi.</div>}
        {notice && <p role="status" className="text-sm text-lime-200">{notice}</p>}
      </div>
      <div className="flex flex-col sm:flex-row gap-3"><button onClick={save} className="btn btn-ghost flex-1">Saqlash</button><button onClick={regenerate} disabled={generating || !valid} className="btn btn-volt flex-1 disabled:opacity-40"><Sparkles size={18} /> {generating ? 'Yaratilmoqda...' : 'AI rejani qayta yaratish'}</button></div>
      <p className="text-xs text-white/35">Profilni saqlash ma’lumotlarni yangilaydi; mashg‘ulot maqsadi yoki jadval o‘zgarganda rejani qayta yarating.</p>
    </div>
  )
}
