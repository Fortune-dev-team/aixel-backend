import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';

import {
  AI_ASSESSMENT_QUEUE,
  AiAssessmentService,
} from './ai-assessement.service';

@Processor(AI_ASSESSMENT_QUEUE)
export class AiAssessmentProcessor extends WorkerHost {
  constructor(private readonly assessment: AiAssessmentService) {
    super();
  }

  async process(
    job: Job<{
      attemptId?: string;
      answerId?: string;
      runs?: number;
      adminId?: string;
    }>,
  ): Promise<unknown> {
    if (job.name === 'grade-attempt' && job.data.attemptId) {
      try {
        return await this.assessment.processAttemptGrading(job.data.attemptId);
      } catch (error) {
        const maxAttempts = job.opts.attempts ?? 1;
        const isFinalAttempt = job.attemptsMade + 1 >= maxAttempts;

        if (isFinalAttempt) {
          try {
            await this.assessment.markAttemptGradingFailed(
                job.data.attemptId
            );
          } catch (statusError) {
            console.error(
                'Failed to update assessment status to GRADING_FAILED',
                statusError,
            );
          }
        }

        throw error;
      }
    }

    if (
      job.name === 'consistency-check' &&
      job.data.answerId &&
      job.data.adminId
    ) {
      return this.assessment.processConsistencyCheck({
        answerId: job.data.answerId,
        runs: job.data.runs ?? 3,
        adminId: job.data.adminId,
      });
    }

    throw new Error(`Unsupported AI assessment job: ${job.name}`);
  }
}
