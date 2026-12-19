# Kasrat: gym log & workout summary

*Kasrat* is Hindi for "exercise". The app was called FitTrack until December 2026 (renamed because FitTrack is another company's trademark); the repo, the `fittrack` app id and the `fit*` Firestore collections keep the old name, and fittrack.killerkc12.in redirects to kasrat.killerkc12.in.

A personal gym tracker you install on your phone as a PWA. Part of the killerkc12.in family: live at
**https://kasrat.killerkc12.in**, signed in with the shared killerkc12.in account.

- **Today**: shows the next workout in your rotation, asks *"Working out today?"*, and lets you log each set in a tap.
  Weight and reps are pre-filled from last time. You can add any exercise from the library to today's workout.
- **Skip moves it to tomorrow**: the rotation only advances when you train (or acknowledge a rest day).
- **How to do it / Form check**: step-by-step instructions and a checklist for every exercise in the plan.
- **Progress**: per-exercise charts for best weight, estimated 1RM, volume and reps, plus **body weight** with a 7-day average.
- **Weekly report**: workouts done vs skipped, sets, volume, best set vs last week, personal bests.
- **Exercise library**: the plan's exercises, more to swap in for each muscle group, and your own.
- **Import your Google Sheet log** (More → Import): the Sheet's Log tab as CSV.
- **Works offline**: Firestore keeps a copy on the phone; sets logged without signal sync when you're back online.

Stack: React + Vite (`vite-plugin-pwa`), Firebase Auth (shared sign-in via auth.killerkc12.in) and Firestore,
in the shared `killerkc12-build` Firebase project. Hosted on Vercel as a static site.

## Layout

```
src/plan.js         the 7-day split (exercises, sets x reps, how-to, form checks)
src/lib/fit.js      all the workout logic as plain functions: rotation, today, progress, weekly report,
                    body weight, Sheet import (unit-tested in fit.test.js)
src/lib/library.js  the exercise library
src/store.js        live copy of the user's data (Firestore listeners)
src/api.js          what the pages call: reads from the store, writes to Firestore
src/pages/          Today, History, Weekly, Progress, Library, Settings
firestore.rules     the shared database rules (same file in fintrack-pro, masterytech and taskboard)
```

Data (each document has `userId`): `fitSessions` (date, dayOrder, status, notes, extras), `fitSets`
(sessionId, date, exerciseName, setNumber, weightKg, reps), `fitWeights`, `fitExercises` (your own), and `fitState`
(one per user: `nextDayOrder`).

## Develop

```bash
npm install
npm run dev     # http://localhost:5173 (sign-in needs the deployed auth server, so use the landing page or tests)
npm test        # logic tests
npm run build
```

## Change the plan

Each user's plan is stored in their `fitState` document (field `plan`) and edited in the app
(**Settings → Edit your plan**) or by asking Claude. The app and the Claude connector both read that same copy,
so there's nothing to keep in sync. `src/plan.js` is only the starting plan, saved to a new user's account the
first time they open Kasrat (and used again by **Reset to the starting plan**). Logged sets keep the exercise
name, so renaming or removing an exercise doesn't lose history.

The Claude connector has its own copy of the workout logic (`src/lib/fit.js`, plus `src/plan.js` as the starting
plan). Only after changing those files, run `scripts/sync-fittrack.sh ../fittrack` in the auth.killerkc12.in repo.

## Claude connector

Claude can read and log your workouts through an MCP server on auth.killerkc12.in:
`https://auth.killerkc12.in/mcp/fittrack`. In Claude: **Settings → Connectors → Add custom connector**,
paste that URL, then **Connect** and approve the Kasrat consent screen. Then say things like
"what's today's workout?" or "bench 40 kg × 10, 10, 8" and Claude logs the sets; they appear here at once.
Its tokens only work for Kasrat, not FinTrack. See that repo's README for the tools and details.

## Not yet

Morning push reminders: the free Firebase plan has no server to send them. They can come later from a daily
Vercel cron on auth.killerkc12.in (the service worker already handles push).

The first version (Dec 2026) ran on Node/Express + PostgreSQL/Prisma; it moved to Firebase to match the other apps.
