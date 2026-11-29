import { jest } from '@jest/globals';
import { BadRequestException, ConflictException } from '@nestjs/common';

import { AiAssessmentService } from './ai-assessement.service';

describe('AiAssessmentService enqueueAttemptGrading', () => {
  const attemptId = 'attempt-test-001';
  const user = { id: 'user-test-001' } as any;

  let service: AiAssessmentService;
  type AsyncMock = jest.Mock<(...args: unknown[]) => Promise<unknown>>;

  let dataSource: { query: AsyncMock };

  let queue: {
    getJob: AsyncMock;
    add: AsyncMock;
  };

  beforeEach(() => {
    dataSource = {
      query: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    };

    queue = {
      getJob: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
      add: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    };

    service = Object.assign(Object.create(AiAssessmentService.prototype), {
      dataSource,
      queue,
    }) as AiAssessmentService;
  });

  it('removes failed job and enqueues a new grading job', async () => {
    const oldJob = {
      getState: jest.fn<() => Promise<string>>().mockResolvedValue('failed'),
      remove: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
    };

    queue.getJob.mockResolvedValue(oldJob);

    dataSource.query
      .mockResolvedValueOnce([
        {
          id: attemptId,
          user_id: user.id,
          status: 'GRADING_FAILED',
        },
      ])
      .mockResolvedValueOnce([{ id: attemptId }]);

    queue.add.mockResolvedValue({ id: `grade-${attemptId}` });

    const result = await service.enqueueAttemptGrading(attemptId, user);

    expect(oldJob.remove).toHaveBeenCalledTimes(1);

    expect(queue.add).toHaveBeenCalledWith(
      'grade-attempt',
      {
        attemptId,
        requestedBy: user.id,
      },
      expect.objectContaining({
        jobId: `grade-${attemptId}`,
        attempts: 3,
      }),
    );

    expect(result).toEqual({
      attemptId,
      jobId: `grade-${attemptId}`,
      status: 'GRADING',
    });
  });

  it('rejects an attempt that is already being processed', async () => {
    const activeJob = {
      getState: jest.fn<() => Promise<string>>().mockResolvedValue('active'),
    };

    queue.getJob.mockResolvedValue(activeJob);

    dataSource.query.mockResolvedValueOnce([
      {
        id: attemptId,
        user_id: user.id,
        status: 'GRADING',
      },
    ]);

    await expect(
      service.enqueueAttemptGrading(attemptId, user),
    ).rejects.toThrow(ConflictException);

    expect(queue.add).not.toHaveBeenCalled();
  });

  it('rejects an attempt with a completed grading job', async () => {
    const completedJob = {
      getState: jest.fn<() => Promise<string>>().mockResolvedValue('completed'),
    };

    queue.getJob.mockResolvedValue(completedJob);

    dataSource.query.mockResolvedValueOnce([
      {
        id: attemptId,
        user_id: user.id,
        status: 'GRADING',
      },
    ]);

    await expect(
      service.enqueueAttemptGrading(attemptId, user),
    ).rejects.toThrow(ConflictException);

    expect(queue.add).not.toHaveBeenCalled();
  });

  it('rejects an attempt that is not submitted or grading failed', async () => {
    queue.getJob.mockResolvedValue(null);

    dataSource.query.mockResolvedValueOnce([
      {
        id: attemptId,
        user_id: user.id,
        status: 'IN_PROGRESS',
      },
    ]);

    await expect(
      service.enqueueAttemptGrading(attemptId, user),
    ).rejects.toThrow(BadRequestException);

    expect(queue.add).not.toHaveBeenCalled();
  });

  it('restores previous attempt status when queue.add fails', async () => {
    queue.getJob.mockResolvedValue(null);

    dataSource.query
      .mockResolvedValueOnce([
        {
          id: attemptId,
          user_id: user.id,
          status: 'GRADING_FAILED',
        },
      ])
      .mockResolvedValueOnce([{ id: attemptId }])
      .mockResolvedValueOnce([]);

    queue.add.mockRejectedValue(new Error('Redis unavailable'));

    await expect(
      service.enqueueAttemptGrading(attemptId, user),
    ).rejects.toThrow('Redis unavailable');

    expect(dataSource.query).toHaveBeenCalledTimes(3);

    expect(dataSource.query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('UPDATE level_attempts SET status = $2'),
      [attemptId, 'GRADING_FAILED'],
    );
  });
});
