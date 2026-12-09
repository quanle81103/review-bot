import { Module } from '@nestjs/common';
import { QueueModule } from './queue/queue.module';
import { WebhookModule } from './webhook/webhook.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [QueueModule, WebhookModule],
  controllers: [HealthController],
})
export class AppModule {}
