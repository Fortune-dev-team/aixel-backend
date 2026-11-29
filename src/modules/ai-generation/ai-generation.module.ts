import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { AuthModule } from '../auth/auth.module';
import { KnowledgeBaseModule } from '../knowledge-base/knowledge-base.module';
import { AiGenerationController } from './ai-generation.controller';
import { AiGenerationService, AI_GENERATION_QUEUE } from './ai-generation.service';
import { AiGenerationProcessor } from './ai-generation.processor';

@Module({
    imports: [AuthModule, KnowledgeBaseModule, BullModule.registerQueue({ name: AI_GENERATION_QUEUE })],
    controllers: [AiGenerationController],
    providers: [AiGenerationService, AiGenerationProcessor],
    exports: [AiGenerationService],
})
export class AiGenerationModule {}
