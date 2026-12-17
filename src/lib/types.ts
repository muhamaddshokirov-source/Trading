export type Experience = 'boshlangich' | 'orta' | 'ilgor'
export type Goal = 'mushak' | 'kuch' | 'umumiy' | 'chidamlilik' | 'harakat' | 'saqlash'
export interface Profile {
  fullName: string; age: number; height: number; weight: number; gender: string;
  activity: string; experience: Experience; goal: Goal; bodyDesc: string;
  limitations: string; medical: string; diet: string; allergies: string;
  location: 'zal' | 'uy'; equipment: string[]; daysPerWeek: number; minutes: number;
  preferredTime: string; trainingDays: string[]; aspirationalWeight: string;
}
export interface Exercise {
  id: string; uz: string; en: string; muscle: string; muscleUz: string;
  equipment: string[]; difficulty: 'Oson' | 'O\'rta' | 'Qiyin'; image: string; video?: string; videoUrl?: string;
  desc: string; steps: string[]; mistakes: string[]; safety: string; muscles: string[];
}
export interface PlanExercise { exerciseId: string; sets: number; reps: string; rest: number; note: string; reason?: string; unit?: 'reps' | 'seconds' | 'perSide' }
export interface PlanWarmup { exerciseId: string; duration: string; note: string }
export interface PlanDay { id: string; day: string; title: string; focus: string; exercises: PlanExercise[]; warmup?: PlanWarmup }
export interface WorkoutPlan { id: string; createdAt: string; days: PlanDay[]; analysis: string[]; focus: string; recovery: string; progression: string; isMinor: boolean; sessionDuration?: string; guidance?: string[] }
export interface Meal { id: string; type: string; title: string; foods: string[]; portion: string; protein: string; image: string; alternatives: string[] }
export interface NutritionPlan { meals: Meal[]; hydration: string; note: string }
export interface LogEntry { id: string; date: string; planDayId: string; exerciseId: string; weight: string; reps: string; done: boolean }
export interface ProgressRecord { id: string; date: string; weight: number; height: number; note: string }
export interface ChatMsg { role: 'user' | 'ai'; text: string }
export interface AppUser { id?: string; name: string; email: string }
export interface State {
  user: AppUser | null; profile: Profile | null; plan: WorkoutPlan | null;
  nutrition: NutritionPlan | null; logs: LogEntry[]; progress: ProgressRecord[];
  chat: ChatMsg[]; onboarded: boolean;
}
export const GOALS: Record<Goal, string> = { mushak: 'Mushak yig\'ish', kuch: 'Kuch oshirish', umumiy: 'Umumiy jismoniy tayyorgarlik', chidamlilik: 'Chidamlilikni oshirish', harakat: 'Harakatchanlik (mobility)', saqlash: 'Jismoniy holatni saqlash' }
export const DAYS_UZ = ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba']
