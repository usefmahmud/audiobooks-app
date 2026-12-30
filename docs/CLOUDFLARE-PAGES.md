# Cloudflare Pages deployment

Target: replace Vercel production with Cloudflare Pages (stable `*.pages.dev` URL, plus optional custom domain later).

## One-time setup (needs Cloudflare account access)

1. Authenticate Wrangler:
   ```bash
   npx wrangler login
   ```
   On a headless server use an API token instead:
   ```bash
   echo 'CLOUDFLARE_API_TOKEN=...' > ~/.hermes/secrets/cloudflare.env
   echo 'CLOUDFLARE_ACCOUNT_ID=...' >> ~/.hermes/secrets/cloudflare.env
   chmod 600 ~/.hermes/secrets/cloudflare.env
   ```
   The token needs **Cloudflare Pages: Edit** and **Account Settings: Read** (or an equivalent Pages deploy token).

2. Create the Pages project once:
   ```bash
   cd ~/stacks/audiobooks-app
   npx wrangler pages project create asdaa-books --production-branch main
   ```

3. Build and deploy:
   ```bash
   npm ci
   npm run build
   npx wrangler pages deploy dist --project-name asdaa-books --branch main
   ```

The first deploy prints the stable URL (`https://asdaa-books.pages.dev` unless taken). `public/_redirects` is copied into `dist` and gives SPA fallback (`/* /index.html 200`).

## Env vars

For a Git-connected Cloudflare Pages project set these in Pages → Settings → Environment variables (production + preview):

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_UMAMI_SRC`
- `VITE_UMAMI_WEBSITE_ID`
- `VITE_VAPID_PUBLIC_KEY`

Build command: `npm run build`; output directory: `dist`; Node version: 24.

## After first deploy

- Add `https://<project>.pages.dev/**` to Supabase Auth → URL Configuration → Redirect URLs and set Site URL if switching domain.
- Update the Umami website domain to the new Pages URL.
- Verify `/`, `/collections`, `/explore`, `/library`, `/account`, `/books/<slug>` and refresh on a deep link (SPA fallback).
- Keep Vercel as a fallback until the Cloudflare URL is verified.

## Current status

Waiting for Cloudflare account auth/token. No secrets are stored in git.
