# review-bot

AI code review bot (GitHub App): PR webhook -> queue -> worker -> LLM -> inline review comments.

## Status
- [x] Week 1: monorepo, infra (Postgres, Redis), webhook HMAC verify, idempotent enqueue, health check
- [ ] Week 2: worker fetches diff, calls LLM, posts summary comment

## Run locally
```bash
pnpm install
cp .env.example .env        # set GITHUB_WEBHOOK_SECRET
pnpm infra:up               # postgres + redis
pnpm --filter @review-bot/api dev
curl localhost:3000/health
pnpm test
```

## Receive real webhooks (local)
1. Create a GitHub App: Settings -> Developer settings -> GitHub Apps.
   Permissions: Pull requests (R/W), Contents (R), Metadata (R). Event: Pull request.
2. Create a channel at https://smee.io, use it as the webhook URL, set the same secret as `.env`.
3. `npx smee-client --url https://smee.io/<id> --target http://localhost:3000/webhooks/github`
4. Install the App on a test repo and open a PR -> log shows `queued job=pr_<repo>_<pr>_<sha>`.

## Design decisions (so far)
| Decision | Why |
|---|---|
| Return 202 and process async | GitHub expects a response within ~10s; an LLM review takes 20-60s |
| `jobId = pr_{repoId}_{pr}_{sha}` | Webhooks are at-least-once; redeliveries and duplicates collapse into one job |
| Hand-written HMAC + `timingSafeEqual` | Avoids timing attacks; raw body required (`rawBody: true`) |
| Env validated with zod at boot | Fail fast on misconfiguration |
