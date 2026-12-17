# FITGEN AI — Your Body. Your Goals. Your AI Coach.

FitGen AI is a responsive Uzbek-language fitness planner built with React, TypeScript, Tailwind CSS, Supabase, Recharts, and Lucide. It works in **demo mode without credentials** and can optionally use Supabase for authenticated cloud data and a server-side LLM for personalized explanations/chat.

## What’s included

- Uzbek Latin UI, clean white-and-lime fitness dashboard, phone-first layout with safe-area spacing, thumb-sized controls, and a five-item bottom bar with secondary sections in a quick menu
- Email registration/sign-in and five-step onboarding
- Editable profile: age, height, weight, optional gender, activity, experience, goals, limitations, preferences, equipment, available days and time
- Safe weekly workout planner with technique, sets/reps/rest, completion logging, exercise replacement, regeneration and history; the 3-day beginner gym profile uses the supplied Monday A / Wednesday B / Friday A template
- Searchable 38-exercise library with male-athlete visuals, technique steps, safety notes and a video lesson for every movement (9 local clips + 29 YouTube embeds)
- Practical nutrition examples using familiar Uzbek foods, flexible portions, alternatives and hydration reminders
- Progress dashboard with weight/height records, notes, weekly/monthly summaries and Recharts visualizations
- Uzbek AI assistant that uses the current profile/plan; local rule-based fallback always works
- Optional secure `/api/generate` and `/api/chat` Vercel functions. AI output is validated; the curated exercise schedule remains the fallback.
- Optional Supabase user-specific persistence protected by Row Level Security

## Quick start — demo mode

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). Click **Demo profil** to explore immediately, or create a local demo account. Demo data is stored in this browser’s `localStorage`.

```bash
npm run build       # production build
npm run preview     # preview the built app
```

## Environment variables

Copy `.env.example` to `.env` for local Vite builds:

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
```

- `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are optional. The anon key is intended for browser use; RLS policies protect account data. If either is blank, FitGen runs in local demo mode.
- `OPENAI_API_KEY` is **server-only**. Never add a `VITE_` prefix or expose it in frontend code. Configure it in Vercel project environment variables for the serverless API functions.
- `OPENAI_MODEL` is optional; the endpoint defaults to `gpt-4o-mini`.
- In a regular Vite dev server, `/api/*` is not hosted, so the app intentionally falls back to its local Uzbek AI engine. The Vercel deployment runs those endpoints server-side.

## Supabase setup

1. Create a Supabase project and enable the Email provider under **Authentication → Providers**.
2. Run `supabase/schema.sql` in the project’s SQL Editor. It creates `users`, `user_profiles`, `fitness_goals`, `workout_plans`, `workout_days`, `exercises`, `workout_logs`, `nutrition_plans`, and `progress_records`, with RLS policies for private user data.
3. Copy the project URL and anon key into `.env` (or Vercel environment settings).
4. For email-confirmation projects, users must confirm the address before they can sign in. Supabase sessions load the profile and synchronize changes to the user’s own rows.

## Deployment

A GitHub Pages workflow (`.github/workflows/pages.yml`) is included for a permanent **static demo** at the repository project path. The public URL is [muhamaddshokirov-source.github.io/Trading](https://muhamaddshokirov-source.github.io/Trading/). It builds with the `/Trading/` base URL and uses the local Uzbek AI fallback; GitHub Pages does not run the `/api/*` serverless functions. Demo data stays in that browser’s `localStorage`. Enable **Settings → Pages → Build and deployment → GitHub Actions** before the first publish.

Vercel is the supported full-stack deployment target:

1. Import the repository into Vercel.
2. Add the Supabase variables and, optionally, `OPENAI_API_KEY` / `OPENAI_MODEL` in project settings.
3. Deploy. Vercel serves the Vite app and the `api/` serverless functions from the same origin.

## Exercise media and attribution

All 38 exercise entries use local male-athlete visuals: 26 entries use photo posters (some related variations share a suitable photo) and 12 movements use original SVG illustrations in `public/exercise-media/`. The photo set combines AI-generated male fitness photos, YMove exercise stills, and a Pexels treadmill photo. Calf Raise, Dead Bug, and Seated Leg Curl use original SVGs instead of image-search candidates whose reuse rights were unclear. The exercise library links a how-to video for every movement. Nine matching MP4 demonstrations are self-hosted; the other 29 are embedded from YouTube watch pages, with an “open on YouTube” fallback if an uploader disables embedding.

The included YMove MP4s and nine posters come from [YMove’s free exercise-video collection](https://github.com/ymove-app/exercise-api/tree/main/free-videos). Its README permits commercial app/site use, requests no attribution (though it is appreciated), and prohibits resale or redistribution as a standalone media library. The app includes a source link beside each locally hosted demo. The treadmill photo is from [Pexels](https://pexels.com/photo/energetic-man-walking-on-treadmill-in-gym-6455853). YouTube videos are not downloaded or rehosted; they remain subject to their creators’ terms, availability, and embed settings.

The remaining SVG illustrations are generated by `npm run media:illustrations` using `scripts/generate-exercise-illustrations.mjs`. Run `npm run media:check` to verify every exercise has a local image and a configured video source. The 3-day beginner gym routine uses Monday A / Wednesday B / Friday A, a separate 5–7-minute treadmill warm-up, two sets per listed exercise, 90-second set rests (within the requested 1–2-minute range), light-start / trainer-form guidance, and a 45–70-minute session range. Wednesday shows only the six specified exercises; no seventh movement is guessed. Meal images remain separate from the exercise media and may use remote image URLs; they are not exercise demonstrations.

## Safety notes

FitGen AI is not medical advice and does not diagnose injuries or health conditions. Workout resistance is user-selected; the app does not prescribe specific lifting weights. If a movement causes pain or a user has a limitation, stop and seek qualified guidance.

For users under 18, the planner prioritizes technique and healthy development: no aggressive weight gain/loss, restrictive diets, calorie deficits, supplements/PEDs, or guaranteed weight/timeline. Qualified instructor supervision is encouraged, and a parent/guardian should be involved in significant dietary changes. Weight is only one possible progress measure, particularly during growth.
