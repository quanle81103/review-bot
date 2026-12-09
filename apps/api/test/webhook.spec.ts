import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { verifySignature } from '../src/webhook/signature';
import { buildReviewJob } from '../src/webhook/review-job';

const secret = 'test-secret-123';
const sign = (body: Buffer) => 'sha256=' + createHmac('sha256', secret).update(body).digest('hex');

const payload = {
  action: 'opened',
  installation: { id: 1 },
  repository: { id: 42, name: 'demo', owner: { login: 'quaan' } },
  pull_request: { number: 7, draft: false, head: { sha: 'abc123' } },
};

describe('verifySignature', () => {
  const body = Buffer.from(JSON.stringify(payload));
  it('accepts a valid signature', () => expect(verifySignature(body, sign(body), secret)).toBe(true));
  it('rejects a tampered body', () => expect(verifySignature(Buffer.from('{}'), sign(body), secret)).toBe(false));
  it('rejects a missing header', () => expect(verifySignature(body, undefined, secret)).toBe(false));
});

describe('buildReviewJob', () => {
  it('builds an idempotent job id from repo, PR and sha', () => {
    const r = buildReviewJob('pull_request', 'd1', payload);
    expect(r).toMatchObject({ kind: 'job', jobId: 'pr_42_7_abc123' });
    // redelivery with a different delivery id -> same job id
    expect(buildReviewJob('pull_request', 'd2', payload)).toMatchObject({ jobId: 'pr_42_7_abc123' });
  });
  it('skips other events, closed PRs and drafts', () => {
    expect(buildReviewJob('push', 'd', payload).kind).toBe('skip');
    expect(buildReviewJob('pull_request', 'd', { ...payload, action: 'closed' }).kind).toBe('skip');
    expect(
      buildReviewJob('pull_request', 'd', { ...payload, pull_request: { ...payload.pull_request, draft: true } }).kind,
    ).toBe('skip');
  });
});
