import { Global, Inject, Module, OnApplicationShutdown } from '@nestjs/common';
import { Queue } from 'bullmq';
import { ENV, Env, loadEnv } from '../config/env';

export const REVIEW_QUEUE = Symbol('REVIEW_QUEUE');
export const REVIEW_QUEUE_NAME = 'review';

@Global()
@Module({
  providers: [
    { provide: ENV, useFactory: () => loadEnv() },
    {
      provide: REVIEW_QUEUE,
      inject: [ENV],
      useFactory: (env: Env) =>
        new Queue(REVIEW_QUEUE_NAME, { connection: { host: env.REDIS_HOST, port: env.REDIS_PORT } }),
    },
  ],
  exports: [ENV, REVIEW_QUEUE],
})
export class QueueModule implements OnApplicationShutdown {
  constructor(@Inject(REVIEW_QUEUE) private readonly queue: Queue) {}

  async onApplicationShutdown(): Promise<void> {
    await this.queue.close();
  }
}
