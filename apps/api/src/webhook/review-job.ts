import { z } from 'zod';

const ACTIONS = ['opened', 'synchronize', 'reopened', 'ready_for_review'] as const;

/** Only the fields we need from the pull_request webhook payload. */
const PullRequestEventSchema = z.object({
  action: z.string(),
  installation: z.object({ id: z.number() }),
  repository: z.object({ id: z.number(), name: z.string(), owner: z.object({ login: z.string() }) }),
  pull_request: z.object({
    number: z.number(),
    draft: z.boolean().default(false),
    head: z.object({ sha: z.string() }),
  }),
});

export interface ReviewJobData {
  deliveryId: string;
  installationId: number;
  repoId: number;
  owner: string;
  repo: string;
  prNumber: number;
  headSha: string;
}

export type BuildResult = { kind: 'job'; jobId: string; data: ReviewJobData } | { kind: 'skip'; reason: string };

/** Pure function -> easy to unit test. Decides whether an event becomes a review job. */
export function buildReviewJob(event: string, deliveryId: string, payload: unknown): BuildResult {
  if (event !== 'pull_request') return { kind: 'skip', reason: `event ${event} ignored` };
  const parsed = PullRequestEventSchema.safeParse(payload);
  if (!parsed.success) return { kind: 'skip', reason: 'unexpected payload shape' };
  const p = parsed.data;
  if (!(ACTIONS as readonly string[]).includes(p.action)) return { kind: 'skip', reason: `action ${p.action} ignored` };
  if (p.pull_request.draft) return { kind: 'skip', reason: 'draft PR' };

  // Idempotency key: same repo + PR + commit => same job, whether GitHub redelivers or not.
  const jobId = `pr_${p.repository.id}_${p.pull_request.number}_${p.pull_request.head.sha}`;
  return {
    kind: 'job',
    jobId,
    data: {
      deliveryId,
      installationId: p.installation.id,
      repoId: p.repository.id,
      owner: p.repository.owner.login,
      repo: p.repository.name,
      prNumber: p.pull_request.number,
      headSha: p.pull_request.head.sha,
    },
  };
}
