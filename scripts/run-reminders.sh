#!/usr/bin/env bash
# Hourly dynamic reminder runner. Loads server secrets and runs send-reminders.mjs.
set -euo pipefail
cd "$(dirname "$0")/.."
set -a
. /home/usefmahmud/.hermes/secrets/audiobooks-supabase.env
. /home/usefmahmud/.hermes/secrets/audiobooks-webpush.env
set +a
exec node scripts/send-reminders.mjs "$@"
