# FitTrack

A personal gym tracker you install on your phone as a PWA.

- **Today**: shows the next workout in your rotation, asks *"Working out today?"*, and lets you log each set in a tap. Weight and reps are pre-filled from last time.
- **Skip moves it to tomorrow**: the rotation only advances when you train (or finish a rest day), so nothing is lost.
- **How to do it / Form check**: step-by-step instructions and a checklist for every exercise.
- **Progress**: per-exercise charts for best weight, estimated 1RM, volume and reps.
- **Weekly report**: workouts done vs skipped, sets, volume, best set vs last week, personal bests.
- **Morning reminder**: web push at a time you choose.
- **Works offline**: the app shell is cached, and sets logged without signal sync when you're back online.

Stack: React + Vite (`vite-plugin-pwa`), Node.js + Express, PostgreSQL + Prisma.

## Project layout

```
client/   React PWA (Vite). src/pages: Today, History, Progress, Weekly, Settings. src/sw.js: service worker
server/   Express API. prisma/schema.prisma, prisma/plan.js (the 7-day split), prisma/seed.js
          scripts/import-log-csv.js: import sets from the Sheet "Log" tab exported as CSV
```

## Getting started

Requires Node.js 20.6+ and Docker (for Postgres), or any Postgres 14+.

```bash
npm install
npm run db:up                         # start Postgres in Docker
cp server/.env.example server/.env    # adjust DATABASE_URL if needed
npm run db:migrate                    # create tables (name the first migration "init")
npm run db:seed                       # load the 7-day plan
npm run dev:server                    # API on http://localhost:4000
npm run dev:client                    # app on http://localhost:5173
```

On Windows PowerShell, run the server and client in two terminals instead of `npm run dev`.

### Morning push reminders

```bash
npx web-push generate-vapid-keys
```

Put the keys in `server/.env` (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`) and set `REMINDER_CRON` (default `30 5 * * *`, in `TZ`). Then open **Settings → Enable reminders** on your phone.

Push needs HTTPS (localhost is fine for testing). On iPhone it only works after **Share → Add to Home Screen** (iOS 16.4+).

### Import your existing log

Export the Sheet's **Log** tab as CSV, then:

```bash
cd server
node --env-file=.env scripts/import-log-csv.js ~/Downloads/Log.csv
```

### Change the plan

Edit `server/prisma/plan.js` and re-run `npm run db:seed`. Logged sets are kept (each set stores the exercise name).

## Production

`npm run build` builds the PWA into `client/dist`; the Express server serves it, so one Node process plus Postgres is enough. Put it behind HTTPS (e.g. `fittrack.killerkc12.in`).

## API

| Method | Path | |
| --- | --- | --- |
| GET | `/api/today` | next (or in-progress) workout, with last sets per exercise |
| POST | `/api/today/start` | start today's workout; advances the rotation |
| POST | `/api/today/skip` | skip today; the same workout stays next |
| PUT | `/api/state/next` | `{ order }` point the rotation at a day |
| GET | `/api/days` | the plan |
| GET | `/api/sessions?from&to` | sessions with their sets |
| GET | `/api/sessions/:id` | one session |
| POST | `/api/sessions/:id/sets` | `{ exerciseName, plannedExerciseId?, weightKg, reps, notes? }` |
| DELETE | `/api/sets/:id` | remove a set |
| GET | `/api/exercises` | exercises that have logged sets |
| GET | `/api/exercises/history?name=` | per-session best set, e1RM, volume |
| GET | `/api/reports/weekly?start=YYYY-MM-DD` | Monday–Sunday report |
| GET | `/api/push/public-key` · POST `/api/push/subscribe` · POST `/api/push/test` | push |

## Not in v1

Auth / multiple users, editing the plan in the app, nutrition, social. Single-user by design for now. Don't expose the API publicly without adding auth.
