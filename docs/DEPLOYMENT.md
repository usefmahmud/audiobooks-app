# Deployment flow

Two environments, one branch each:

| Branch | Environment | URL | Cloudflare Pages project |
| --- | --- | --- | --- |
| `dev` | Staging — review & E2E | https://asdaa-staging.pages.dev | `asdaa-staging` |
| `main` | Production | https://asdaa-books.pages.dev | `asdaa-books` |

## Daily flow

1. Create feature branches from `dev`.
2. Open PRs into `dev` and merge small commits.
3. Every push to `dev` builds and deploys staging, then runs `npm run e2e` against https://asdaa-staging.pages.dev automatically.
4. Review and test staging manually (https://asdaa-staging.pages.dev). Staging has analytics disabled so test traffic does not pollute Umami.
5. When a batch is ready, open one release PR: `dev` → `main`. Use a squash merge.
6. Merging that PR to `main` deploys production once. CI (`verify` + RLS checks) runs on every PR and push.

## Commands

```bash
# work on the next change
git fetch origin
git checkout -B feat/my-change origin/dev

# after merging to dev, watch staging deploy + E2E
gh run list --workflow deploy-cloudflare.yml --limit 5

# release the current staging batch (do NOT delete the dev branch)
gh pr create --base main --head dev --title "release: ..." --body "..."
gh pr merge <pr-number> --squash
```

> لا تستخدم `--delete-branch` مع PR من `dev` إلى `main`؛ لأن ده يحذف فرع `dev` نفسه. لو اتحذف بالغلط: `git branch -f dev origin/main && git push origin dev:dev`.

## Rollback

- Cloudflare Pages keeps previous deployments: open the Pages project (`asdaa-books` or `asdaa-staging`) → Deployments → Rollback to a previous deployment.
- Or revert the release on GitHub and merge the revert PR to `main`.

## Notes

- Staging currently uses the same Supabase project as production (same auth and catalog data). E2E uses the dedicated `listener@audiobooks-demo.com` demo account, not real users. If staging gets destructive features, move it to a separate Supabase project first.
- Never put secrets in the repository; the workflow reads them on the self-hosted runner from `~/.hermes/secrets/`.
