
import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddQuestionVersioning1796000000000
  implements MigrationInterface
{
  name = 'AddQuestionVersioning1796000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE questions
      ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1
    `);

    await queryRunner.query(`
      ALTER TABLE questions
      ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now()
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE questions
      DROP COLUMN IF EXISTS updated_at
    `);

    await queryRunner.query(`
      ALTER TABLE questions
      DROP COLUMN IF EXISTS version
    `);
  }
}
