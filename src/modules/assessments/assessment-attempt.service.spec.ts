import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { jest } from '@jest/globals';
import { AssessmentAttemptService } from './assessment-attempt.service';

describe('AssessmentAttemptService answer autosave', () => {
  type QueryResult = Record<string, any>;

  const queryMock =
    jest.fn<(sql: string, parameters?: any[]) => Promise<QueryResult[]>>();

  const transactionMock =
    jest.fn<(callback: (manager: any) => Promise<any>) => Promise<any>>();

  const dataSource = {
    query: queryMock,
    transaction: transactionMock,
  };

  const aiAssessment = {
    enqueueAttemptGrading:
      jest.fn<(attemptId: string, user: any) => Promise<any>>(),
  };

  const service = new AssessmentAttemptService(
    dataSource as never,
    aiAssessment as never,
  );

  const user = { id: 'user-id' } as never;

  beforeEach(() => {
    jest.clearAllMocks();

    transactionMock.mockImplementation(async (callback) =>
      callback(dataSource),
    );
  });

  it('rejects changes after submission without writing an answer', async () => {
    dataSource.query.mockResolvedValueOnce([
      { id: 'attempt-id', status: 'SUBMITTED' },
    ]);

    await expect(
      service.saveAnswer(
        'attempt-id',
        'question-id',
        { answerText: 'answer' },
        user,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(dataSource.query).toHaveBeenCalledTimes(1);
  });

  it('hides attempts owned by another user', async () => {
    dataSource.query.mockResolvedValueOnce([]);

    await expect(
      service.saveAnswer(
        'attempt-id',
        'question-id',
        { answerText: 'answer' },
        user,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(dataSource.query).toHaveBeenCalledTimes(1);
  });

  it('validates option ownership before saving a selected option', async () => {
    dataSource.query
      .mockResolvedValueOnce([{ id: 'attempt-id', status: 'IN_PROGRESS' }])
      .mockResolvedValueOnce([]);

    await expect(
      service.saveAnswer(
        'attempt-id',
        'question-id',
        { selectedOptionId: 'foreign-option-id' },
        user,
      ),
    ).rejects.toThrow('Pilihan jawaban tidak valid');

    expect(dataSource.query).toHaveBeenCalledTimes(2);
  });

  it('saves an answer only for the active attempt question', async () => {
    dataSource.query
      .mockResolvedValueOnce([{ id: 'attempt-id', status: 'IN_PROGRESS' }])
      .mockResolvedValueOnce([{ id: 'option-id' }])
      .mockResolvedValueOnce([
        {
          question_id: 'question-id',
          answered_at: new Date(),
        },
      ]);

    await expect(
      service.saveAnswer(
        'attempt-id',
        'question-id',
        { selectedOptionId: 'option-id' },
        user,
      ),
    ).resolves.toMatchObject({
      question_id: 'question-id',
    });

    expect(dataSource.query).toHaveBeenCalledTimes(3);
  });

  it('rejects null answerText', async () => {
    dataSource.query.mockResolvedValueOnce([
      { id: 'attempt-id', status: 'IN_PROGRESS' },
    ]);

    await expect(
      service.saveAnswer(
        'attempt-id',
        'question-id',
        { answerText: null },
        user,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(dataSource.query).toHaveBeenCalledTimes(1);
  });

  it('rejects null selectedOptionId', async () => {
    dataSource.query.mockResolvedValueOnce([
      { id: 'attempt-id', status: 'IN_PROGRESS' },
    ]);

    await expect(
      service.saveAnswer(
        'attempt-id',
        'question-id',
        { selectedOptionId: null },
        user,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(dataSource.query).toHaveBeenCalledTimes(1);
  });

  it('does not allow starting a level while an earlier level is incomplete', async () => {
    dataSource.query
      .mockResolvedValueOnce([
        {
          id: 'progress-id',
          status: 'UNLOCKED',
          passed_at: null,
          goal_id: 'goal-id',
          level_number: 2,
          attribute_id: 'attribute-id',
        },
      ])
      .mockResolvedValueOnce([{ count: 1 }]);

    await expect(
      service.createAttempt('goal-id', 'level-2-id', user),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(dataSource.query).toHaveBeenCalledTimes(2);
  });
});
