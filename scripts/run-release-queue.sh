#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
set -a
. /home/usefmahmud/.hermes/secrets/audiobooks-supabase.env
. /home/usefmahmud/.hermes/secrets/audiobooks-webpush.env
set +a
exec node scripts/process-release-queue.mjs "$@"
