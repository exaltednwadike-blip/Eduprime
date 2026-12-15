# EduPrime

A study app for students: Study Hub practice, timed CBT exams and mock exams, flashcards with spaced repetition, progress tracking, leaderboards, badges, study groups, and an admin panel for managing content.

Built with Next.js 16 (App Router), React 19, Tailwind CSS 4 and Supabase (Postgres, Auth, Realtime, Storage).

## Getting started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` with your Supabase project keys:

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
   ```

3. Apply the database migrations in `supabase/migrations/` (Supabase dashboard → SQL Editor → paste the file → Run), in filename order.

4. Run the dev server and open http://localhost:3000:

   ```bash
   npm run dev
   ```

## Accounts

- Email and password sign-up creates the account straight away (Supabase: Authentication > Sign In / Providers > Email > "Confirm email" is off), so no confirmation email is sent.
- Google sign-in returns to `/dashboard`, where the page finishes signing in.
- "Forgot password" sends a reset email through Supabase.

## Admins

A user is an admin when their email is in the `admins` table. Admins get the `/admin` panel and are the only users allowed to change subjects, categories, topics, questions and flashcards (enforced by row-level security).

## Project layout

| Path | What it is |
| --- | --- |
| `app/dashboard/*` | Student app: home, Study Hub, CBT, review, flashcards, groups, people, leaderboard, progress, profile |
| `app/admin/*` | Admin panel: analytics, content management, bulk upload, question reports |
| `lib/progress.ts` | Saving attempts, exam results, streaks, daily goals, activity and badges |
| `lib/srs.ts` | Spaced-repetition scheduling (SM-2) for questions and flashcards |
| `proxy.ts` | Server-side guard: redirects signed-out users away from `/dashboard`, `/admin`, `/onboarding` |
| `supabase/migrations/` | Database policies, tables and functions |
| `public/sw.js` | Offline support (installable app) |

## Scripts

- `npm run dev`: development server
- `npm run build`: production build
- `npm run lint`: ESLint
