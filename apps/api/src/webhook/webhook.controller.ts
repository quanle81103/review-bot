import { Controller, Headers, HttpCode, Inject, Logger, Post, Req, UnauthorizedException } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { Queue } from 'bullmq';
import { ENV, Env } from '../config/env';
import { REVIEW_QUEUE } from '../queue/queue.module';
import { verifySignature } from './signature';
import { buildReviewJob } from './review-job';

@Controller('webhooks')
export class WebhookController {
  private readonly logger = new Logger(WebhookController.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(REVIEW_QUEUE) private readonly queue: Queue,
  ) {}

  @Post('github')
  @HttpCode(202) // ack fast: GitHub expects a response within ~10s, the review runs async
  async github(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-hub-signature-256') signature: string | undefined,
    @Headers('x-github-event') event: string | undefined,
    @Headers('x-github-delivery') deliveryId: string | undefined,
  ) {
    const raw = req.rawBody;
    if (!raw || !verifySignature(raw, signature, this.env.GITHUB_WEBHOOK_SECRET)) {
      throw new UnauthorizedException('invalid signature');
    }

    const result = buildReviewJob(event ?? '', deliveryId ?? 'unknown', req.body);
    if (result.kind === 'skip') {
      this.logger.debug(`delivery=${deliveryId} skipped: ${result.reason}`);
      return {status: 'skipped', reason: result.reason };
    }

    // move this pr into queue attempts: 3
    await this.queue.add('review-pr', result.data, {
      jobId: result.jobId,
      attempts: 3,
      backoff: { type: 'exponential', delay: 5_000 },
      removeOnComplete: 1_000,
      removeOnFail: 5_000,
    });
    // log 
    this.logger.log(`delivery=${deliveryId} queued job=${result.jobId}`);
    return { status: 'queued', jobId: result.jobId };
  }
}
