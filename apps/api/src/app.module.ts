import { Module } from '@nestjs/common';
import { QueueModule } from './queue/queue.module';
import { WebhookModule } from './webhook/webhook.module';
import { HealthController } from './health/health.controller';
import { ReviewModule } from './review/review.module';

@Module({
  imports: [QueueModule, WebhookModule, ReviewModule],
  controllers: [HealthController],
})
export class AppModule {}
