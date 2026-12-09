# CLAUDE.md

## Context
Portfolio project for Software Engineer applications. Owner knows Java/Spring Boot and Python, is LEARNING TypeScript/NestJS/Next.js with this project. 8-week plan; one milestone per week (see README Status).

## Learning mode (important)
- Do not write a whole feature at once. For core logic (queue, worker, chunking, caching, idempotency), first explain the approach and let the owner write it; then review the code.
- Boilerplate/config (Docker, tsconfig, CI yaml) can be written directly.
- When introducing a NestJS/TS concept, compare it with the Spring Boot / Java equivalent in one line.
- After each feature, propose 2-3 interview questions on it.

## Conventions
- pnpm workspaces + Turborepo. Apps: `apps/api` (NestJS + BullMQ worker), later `apps/web` (Next.js).
- TypeScript strict. Validate external input (webhooks, env, LLM output) with zod.
- Keep business decisions in pure functions (easy to test with vitest), NestJS classes thin.
- Secrets only via env. Never commit `.env` or `*.pem`.
- Commands: `pnpm build`, `pnpm test`, `pnpm infra:up`.

## Scope guard
Out of scope for 8 weeks: microservices split, Kafka, Kubernetes, GitLab support, billing.
