import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import { Queue } from 'bullmq';
import { REVIEW_QUEUE } from '../queue/queue.module';

@Controller('health')
export class HealthController {
  constructor(@Inject(REVIEW_QUEUE) private readonly queue: Queue) {}

  @Get()
  async check() {
    try {
      // getJobCounts round-trips to Redis, so it doubles as a liveness check
      const queue = await this.queue.getJobCounts('waiting', 'active', 'failed');
      return { status: 'ok', redis: 'up', queue };
    } catch {
      throw new ServiceUnavailableException({ status: 'degraded', redis: 'down' });
    }
  }
}
