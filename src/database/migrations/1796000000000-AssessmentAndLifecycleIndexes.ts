import { MigrationInterface, QueryRunner } from 'typeorm';

export class AssessmentAndLifecycleIndexes1796000000000 implements MigrationInterface {
  name = 'AssessmentAndLifecycleIndexes1796000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM goal_level_progress
          GROUP BY goal_id, level_id HAVING COUNT(*) > 1
        ) THEN
          RAISE EXCEPTION 'Duplicate goal_level_progress rows must be reconciled before migration';
        END IF;
        IF EXISTS (
          SELECT 1 FROM attempt_answers
          GROUP BY attempt_id, question_id HAVING COUNT(*) > 1
        ) THEN
          RAISE EXCEPTION 'Duplicate attempt_answers rows must be reconciled before migration';
        END IF;
        IF EXISTS (
          SELECT 1 FROM attribute_refresh_requests
          WHERE status = 'SUBMITTED'
          GROUP BY member_attribute_id HAVING COUNT(*) > 1
        ) THEN
          RAISE EXCEPTION 'Duplicate submitted renewals must be reconciled before migration';
        END IF;
      END $$;
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_goal_level_progress_goal_level
      ON goal_level_progress (goal_id, level_id)
      WHERE goal_id IS NOT NULL AND level_id IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_attempt_answers_attempt_question
      ON attempt_answers (attempt_id, question_id)
      WHERE attempt_id IS NOT NULL AND question_id IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_refresh_requests_submitted_attribute
      ON attribute_refresh_requests (member_attribute_id)
      WHERE status = 'SUBMITTED' AND member_attribute_id IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_level_attempts_user_status
      ON level_attempts (user_id, status, started_at DESC)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_level_attempts_progress_number
      ON level_attempts (goal_level_progress_id, attempt_number DESC)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_attempt_answers_attempt_question
      ON attempt_answers (attempt_id, question_id)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_goal_level_progress_goal_level
      ON goal_level_progress (goal_id, level_id)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_member_attributes_evaluation
      ON member_attributes (interview_evaluation_id)
      WHERE interview_evaluation_id IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_notifications_user_created
      ON notifications (user_id, created_at DESC)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_refresh_requests_attribute_status
      ON attribute_refresh_requests (member_attribute_id, status)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS uq_refresh_requests_submitted_attribute');
    await queryRunner.query('DROP INDEX IF EXISTS uq_attempt_answers_attempt_question');
    await queryRunner.query('DROP INDEX IF EXISTS uq_goal_level_progress_goal_level');
    await queryRunner.query('DROP INDEX IF EXISTS idx_refresh_requests_attribute_status');
    await queryRunner.query('DROP INDEX IF EXISTS idx_notifications_user_created');
    await queryRunner.query('DROP INDEX IF EXISTS idx_member_attributes_evaluation');
    await queryRunner.query('DROP INDEX IF EXISTS idx_goal_level_progress_goal_level');
    await queryRunner.query('DROP INDEX IF EXISTS idx_attempt_answers_attempt_question');
    await queryRunner.query('DROP INDEX IF EXISTS idx_level_attempts_progress_number');
    await queryRunner.query('DROP INDEX IF EXISTS idx_level_attempts_user_status');
  }
}
