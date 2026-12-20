# Moving the BeyondX backend from Railway to Vercel

Branch `claude/vercel-migration` adds a Vercel entry point. **Railway keeps working unchanged** (`server.js` still runs there) until you switch it off, so there is no downtime.

## What changed
- `app.js` — the Express app, split out of `server.js` (no `listen`).
- `server.js` — now just starts `app.js` on a port (Railway / local).
- `api/index.js` — Vercel entry point; runs `ensureSchema` once per warm instance.
- `vercel.json` — sends every path to the function, 60s max duration, daily cron.
- `GET /api/cron/reminders` — runs the worker SMS reminders. Needs `CRON_SECRET`.
- `utils/reminders.js` — morning reminder window widened from 07:00–07:30 to 07:00–10:00 (Vercel's free daily cron can fire anywhere in its hour). Still one SMS per task.
- `lib/prisma.js` — one DB connection per instance on Vercel.

## Cutover steps
1. **Vercel → Add New Project →** import `jamesjnr1/beyondx-backend`. Framework: Other. Branch: `claude/vercel-migration` first (preview), `main` after merging.
2. **Environment variables** (copy from Railway → Variables):
   `ADMIN_PASSWORD`, `ARKESEL_API_KEY`, `ARKESEL_SENDER_ID`, `DATABASE_URL`, `JWT_SECRET`, `NOTIFY_EMAIL`, `NOTIFY_EMAIL_PASS`, `RESEND_API_KEY`
   plus a new one: `CRON_SECRET` (any long random string).
   - Code also reads `ARKESEL_SENDER`, `ADMIN_PHONE`, `METRIC_CLIENT_ID` and a few tuning vars — copy them too if they exist on Railway.
3. **`DATABASE_URL` must be Supabase's pooled string** (Connect → Transaction pooler, port **6543**), not the direct 5432 one. Serverless opens many short connections.
4. **Region:** Project Settings → Functions → pick the region closest to your Supabase project.
5. Deploy, then test the preview URL: `/` should return `{"status":"BeyondX API is running"}`; log in as a worker and an employer; open the admin console.
6. **Reminders — free option:** create a free job at cron-job.org, `GET https://<backend-url>/api/cron/reminders`, every 5 minutes, header `Authorization: Bearer <CRON_SECRET>`. On Vercel Pro the built-in cron in vercel.json runs every 5 minutes, so no external pinger is needed. (On the free Hobby plan crons run once a day; use cron-job.org instead.)
7. **Domain:** add `api.beyondxco.com` to this Vercel project (and the CNAME it asks for). Then change the frontend once, to that domain, and you never have to change it again if you move hosts.
8. **Frontend:** replace `https://beyondx-backend-production-1a08.up.railway.app` with the new URL in: `src/lib/api.ts`, `src/lib/track.ts`, `src/components/auth/AuthModals.tsx` (2 places), `public/admin.html` (2 places), `public/market-day.html`, `api/admin-verify-payment.js`. Redeploy the frontend.
9. Watch for a day. Then pause the Railway service, and delete it a week later.

## Free-plan limits to know
- Vercel Hobby is for non-commercial use; if BeyondX starts charging employers, Pro ($20/mo) is the compliant plan.
- Hobby functions are capped at 60s and request bodies at 4.5 MB.
