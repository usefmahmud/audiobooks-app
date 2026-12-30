# Web Push notifications

## What is in place

- `push_subscriptions` table with per-user RLS (`supabase/migrations/202612300006_push_subscriptions.sql`).
- Service worker `public/sw.js` handles `push` and `notificationclick` (opens/focuses the target URL).
- Library shows a «إشعارات الجديد» toggle (`PushToggle`) that requests permission, subscribes with VAPID and stores the subscription in Supabase.
- `scripts/send-push.mjs` sends a notification to all stored subscriptions and removes expired endpoints (404/410).

## Required env / secrets

Server-side (stored in `~/.hermes/secrets/audiobooks-webpush.env`, not in git):

- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT` (`mailto:...`)

Plus `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from `~/.hermes/secrets/audiobooks-supabase.env`.

Client-side: `VITE_VAPID_PUBLIC_KEY` in Vercel (production + preview) and `.env` for local dev.

## Send a notification

```bash
cd ~/stacks/audiobooks-app
set -a; . ~/.hermes/secrets/audiobooks-supabase.env; . ~/.hermes/secrets/audiobooks-webpush.env; set +a
node scripts/send-push.mjs --title "فصل جديد" --body "نزل فصل جديد في أصداء" --url /books/al-raheeq-al-makhtoom
```

## Notes

- Push requires HTTPS (production or localhost), a secure context, and the user's permission.
- iOS Safari requires the PWA to be installed to the Home Screen before Web Push works.
- Listening reminders (C2) are not scheduled yet; they should reuse `scripts/send-push.mjs` plus a daily cron selecting inactive `progress` rows.


## Per-user dynamic preferences (added)

- `/account` now has user-level settings stored in `notification_preferences`:
  - «إصدارات جديدة» on/off.
  - «تذكير كمّل كتابك» on/off + after how many days (1/3/7/14).
  - «ساعات الهدوء» on/off with start/end times.
- `notification_log` records each sent notification per user/kind/dedupe key so a reminder for the same paused chapter is not repeated.
- `scripts/send-reminders.mjs` reads each user’s preferences, latest unfinished progress, Cairo quiet hours and the log, then sends a personalized reminder with the book/chapter name. Preview with `--dry-run`.
- No broadcast is automatic: admins can still send a one-off with `scripts/send-push.mjs`; scheduled reminders should be run by a cron only after the preferences above are reviewed.
