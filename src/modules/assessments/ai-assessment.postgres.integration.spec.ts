
import 'dotenv/config';
import { jest } from '@jest/globals';
import { DataSource } from 'typeorm';
import { Queue } from 'bullmq';
import { randomUUID } from 'node:crypto';

import { AiAssessmentService } from './ai-assessement.service';
import { AiProviderService } from '../../ai/providers/ai-provider.service';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';

jest.setTimeout(30_000);

describe('AiAssessmentService PostgreSQL integration', () => {
  let dataSource: DataSource;
  let queue: Queue;
  let service: AiAssessmentService;

  const userId = randomUUID();
  const attemptId = randomUUID();

  beforeAll(async () => {
    // Gunakan DATABASE_URL yang sudah ada, tetapi arahkan ke database test.
    const databaseUrl = process.env.DATABASE_URL;

    if (!databaseUrl) {
      throw new Error('DATABASE_URL belum tersedia');
    }

    const testUrl = new URL(databaseUrl);
    testUrl.pathname = '/aixel_test_db';

    dataSource = new DataSource({
      type: 'postgres',
      url: testUrl.toString(),
      synchronize: false,
      entities: [],
    });

    await dataSource.initialize();

    // Pengaman: jangan pernah menjalankan test pada database development.
    const [database] = await dataSource.query(
      'SELECT current_database() AS name',
    );

    if (database.name !== 'aixel_test_db') {
      throw new Error(`Database tidak aman untuk test: ${database.name}`);
    }

    const redisUrl = new URL(
      process.env.REDIS_URL ?? 'redis://127.0.0.1:6379',
    );

    queue = new Queue(`postgres-test-${randomUUID()}`, {
      connection: {
        host: redisUrl.hostname,
        port: Number(redisUrl.port || 6379),
        ...(redisUrl.password
          ? { password: decodeURIComponent(redisUrl.password) }
          : {}),
        ...(redisUrl.username
          ? { username: decodeURIComponent(redisUrl.username) }
          : {}),
        ...(redisUrl.protocol === 'rediss:' ? { tls: {} } : {}),
        maxRetriesPerRequest: null,
      },
    });

    await queue.waitUntilReady();

    service = new AiAssessmentService(
      dataSource,
      {} as AiProviderService,
      queue,
    );
  });

  beforeEach(async () => {
    await dataSource.query(
      `INSERT INTO users (id, email) VALUES ($1, $2)`,
      [userId, `test-${userId}@example.com`],
    );

    await dataSource.query(
      `INSERT INTO level_attempts (id, user_id, status)
       VALUES ($1, $2, 'SUBMITTED')`,
      [attemptId, userId],
    );
  });

  afterEach(async () => {
    jest.restoreAllMocks();

    await dataSource.query(
      'DELETE FROM level_attempts WHERE id = $1',
      [attemptId],
    );

    await dataSource.query(
      'DELETE FROM users WHERE id = $1',
      [userId],
    );
  });

  afterAll(async () => {
    if (queue) await queue.close();
    if (dataSource?.isInitialized) await dataSource.destroy();
  });

  it('restores SUBMITTED status when queue.add fails', async () => {
    jest.spyOn(queue, 'add').mockRejectedValue(
      new Error('Simulated Redis enqueue failure'),
    );

    const user = { id: userId } as AuthenticatedUser;

    await expect(
      service.enqueueAttemptGrading(attemptId, user),
    ).rejects.toThrow('Simulated Redis enqueue failure');

    const [attempt] = await dataSource.query(
      'SELECT status FROM level_attempts WHERE id = $1',
      [attemptId],
    );

    expect(attempt.status).toBe('SUBMITTED');
  });
});
