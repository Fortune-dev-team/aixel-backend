import { jest } from '@jest/globals';
import { Queue, QueueEvents, Worker } from 'bullmq';
import { randomUUID } from 'node:crypto';

import { AiAssessmentProcessor } from './ai-assessement.processor';
import { AiAssessmentService } from './ai-assessement.service';

describe('AI Assessment BullMQ Integration', () => {
  const redisUrl = new URL(process.env.REDIS_URL || 'redis://localhost:6379');

  const connection = {
    host: redisUrl.hostname,
    port: Number(redisUrl.port || 6379),
    username: redisUrl.username || undefined,
    password: redisUrl.password || undefined,
    db: redisUrl.pathname.length > 1 ? Number(redisUrl.pathname.slice(1)) : 0,
    tls: redisUrl.protocol === 'rediss:' ? {} : undefined,
    maxRetriesPerRequest: null,
  };

  it('retries grading 3 times and marks failure only on final attempt', async () => {
    const queueName = `ai-assessment-test-${randomUUID()}`;

    const queue = new Queue(queueName, { connection });
    const queueEvents = new QueueEvents(queueName, { connection });

    const processAttemptGrading = jest
      .fn<() => Promise<void>>()
      .mockRejectedValue(new Error('Simulated grading failure'));

    const markAttemptGradingFailed = jest
      .fn<() => Promise<void>>()
      .mockResolvedValue(undefined);

    const service = {
      processAttemptGrading,
      markAttemptGradingFailed,
    } as unknown as AiAssessmentService;

    const processor = new AiAssessmentProcessor(service);

    const worker = new Worker(queueName, (job) => processor.process(job), {
      connection,
    });

    try {
      await queueEvents.waitUntilReady();
      await worker.waitUntilReady();

      const job = await queue.add(
        'grade-attempt',
        { attemptId: randomUUID() },
        {
          attempts: 3,
          backoff: { type: 'exponential', delay: 20 },
          removeOnFail: false,
        },
      );

      await expect(job.waitUntilFinished(queueEvents, 10000)).rejects.toThrow(
        'Simulated grading failure',
      );

      expect(processAttemptGrading).toHaveBeenCalledTimes(3);
      expect(markAttemptGradingFailed).toHaveBeenCalledTimes(1);

      expect(await job.getState()).toBe('failed');
    } finally {
      await worker.close();
      await queueEvents.close();
      await queue.obliterate({ force: true });
      await queue.close();
    }
  });
});
