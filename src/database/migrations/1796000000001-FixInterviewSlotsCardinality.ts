import { MigrationInterface, QueryRunner } from 'typeorm';

export class FixInterviewSlotsCardinality1796000000001 implements MigrationInterface {
  name = 'FixInterviewSlotsCardinality1796000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // A single interview may contain multiple proposed slots.
    // The legacy Prisma migration created this unique index directly, so
    // dropping unique constraints from pg_constraint is not sufficient.
    await queryRunner.query(
      'DROP INDEX IF EXISTS "interview_slots_interview_id_key"',
    );
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // Intentionally do not restore the unique index: multiple valid slots may
    // already exist, and recreating it would fail or destroy valid scheduling.
  }
}
