import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { AiGenerationService, AI_GENERATION_QUEUE } from './ai-generation.service';

@Processor(AI_GENERATION_QUEUE)
export class AiGenerationProcessor extends WorkerHost {
    constructor(private readonly generation: AiGenerationService) { super(); }
    async process(job: Job): Promise<void> {
        if (job.name !== 'generate') throw new Error(`Unsupported AI generation job: ${job.name}`);
        await this.generation.processGeneration(job.data);
    }
}
