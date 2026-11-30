import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAiLearningContentAndKnowledgeMetadata1770000000000 implements MigrationInterface {
    name = 'AddAiLearningContentAndKnowledgeMetadata1770000000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('CREATE EXTENSION IF NOT EXISTS vector');

        await queryRunner.query(`
        ALTER TABLE knowledge_sources
            ADD COLUMN IF NOT EXISTS ingestion_status varchar(30),
            ADD COLUMN IF NOT EXISTS link_status varchar(30),
            ADD COLUMN IF NOT EXISTS file_key text,
            ADD COLUMN IF NOT EXISTS file_mime varchar(120),
            ADD COLUMN IF NOT EXISTS uploaded_by uuid,
            ADD COLUMN IF NOT EXISTS verified_at timestamptz,
            ADD COLUMN IF NOT EXISTS verified_by uuid,
            ADD COLUMN IF NOT EXISTS source_type varchar(40),
            ADD COLUMN IF NOT EXISTS origin varchar(255),
            ADD COLUMN IF NOT EXISTS url text,
            ADD COLUMN IF NOT EXISTS language varchar(20),
            ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
            ADD COLUMN IF NOT EXISTS ingestion_error text
        `);

        await queryRunner.query(`
        UPDATE knowledge_sources
        SET ingestion_status = CASE
            WHEN status IN ('QUEUED', 'PROCESSING', 'READY', 'FAILED', 'ARCHIVED') THEN status
            WHEN ingestion_status IS NULL THEN 'QUEUED'
            ELSE ingestion_status
        END,
        status = CASE
            WHEN status IN ('ACTIVE', 'INACTIVE', 'PENDING') THEN status
            ELSE 'PENDING'
        END,
        file_key = COALESCE(file_key, storage_key),
        file_mime = COALESCE(file_mime, mime_type),
        uploaded_by = COALESCE(uploaded_by, created_by),
        ingestion_error = COALESCE(ingestion_error, error_message)
        `);

        await queryRunner.query(`
        ALTER TABLE knowledge_sources
            ALTER COLUMN ingestion_status SET DEFAULT 'QUEUED',
            ALTER COLUMN ingestion_status SET NOT NULL,
            ALTER COLUMN status SET DEFAULT 'PENDING'
        `);

        await queryRunner.query(`
        ALTER TABLE knowledge_sources
        DROP CONSTRAINT IF EXISTS knowledge_sources_status_check
        `);
        await queryRunner.query(`
        ALTER TABLE knowledge_sources
        ADD CONSTRAINT knowledge_sources_admin_status_check
        CHECK (status IN ('PENDING', 'ACTIVE', 'INACTIVE', 'ARCHIVED'))
        `);
        await queryRunner.query(`
        ALTER TABLE knowledge_sources
        ADD CONSTRAINT knowledge_sources_ingestion_status_check
        CHECK (ingestion_status IN ('QUEUED', 'PROCESSING', 'READY', 'FAILED', 'ARCHIVED'))
        `);
        await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS idx_knowledge_sources_rag_scope
        ON knowledge_sources (attribute_id, level_id, status, ingestion_status)
        `);

        await queryRunner.query(`
        ALTER TABLE knowledge_chunks
            ADD COLUMN IF NOT EXISTS attribute_id uuid,
            ADD COLUMN IF NOT EXISTS level_id uuid,
            ADD COLUMN IF NOT EXISTS token_count integer,
            ADD COLUMN IF NOT EXISTS embedding_model varchar(160),
            ADD COLUMN IF NOT EXISTS metadata jsonb
        `);
        await queryRunner.query(`
        UPDATE knowledge_chunks kc
        SET attribute_id = ks.attribute_id,
            level_id = ks.level_id
        FROM knowledge_sources ks
        WHERE kc.source_id = ks.id
            AND (kc.attribute_id IS NULL OR kc.level_id IS NULL)
        `);
        await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_scope
        ON knowledge_chunks (attribute_id, level_id)
        `);

        await queryRunner.query(`
        CREATE TABLE IF NOT EXISTS ai_generation_runs (
            id uuid PRIMARY KEY,
            purpose varchar(60),
            requested_by uuid,
            attribute_id uuid,
            level_id uuid,
            provider varchar(40),
            model varchar(160),
            prompt_version varchar(40),
            prompt_hash varchar(64),
            input_tokens integer,
            output_tokens integer,
            latency_ms integer,
            status varchar(30) DEFAULT 'QUEUED',
            error_message text,
            created_at timestamptz NOT NULL DEFAULT now()
        )
        `);
        await queryRunner.query(`
        ALTER TABLE ai_generation_runs
            ADD COLUMN IF NOT EXISTS purpose varchar(60),
            ADD COLUMN IF NOT EXISTS requested_by uuid,
            ADD COLUMN IF NOT EXISTS attribute_id uuid,
            ADD COLUMN IF NOT EXISTS level_id uuid,
            ADD COLUMN IF NOT EXISTS provider varchar(40),
            ADD COLUMN IF NOT EXISTS model varchar(160),
            ADD COLUMN IF NOT EXISTS prompt_version varchar(40),
            ADD COLUMN IF NOT EXISTS prompt_hash varchar(64),
            ADD COLUMN IF NOT EXISTS input_tokens integer,
            ADD COLUMN IF NOT EXISTS output_tokens integer,
            ADD COLUMN IF NOT EXISTS latency_ms integer,
            ADD COLUMN IF NOT EXISTS status varchar(30) DEFAULT 'QUEUED',
            ADD COLUMN IF NOT EXISTS error_message text,
            ADD COLUMN IF NOT EXISTS output_json jsonb,
            ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now()
        `);
        await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS idx_ai_generation_runs_status_created
        ON ai_generation_runs (status, created_at DESC)
        `);

        await queryRunner.query(`
        CREATE TABLE IF NOT EXISTS ai_generation_run_chunks (
            id uuid PRIMARY KEY,
            run_id uuid REFERENCES ai_generation_runs(id) ON DELETE SET NULL,
            chunk_id uuid REFERENCES knowledge_chunks(id) ON DELETE SET NULL,
            similarity numeric(8,6),
            rank integer NOT NULL DEFAULT 0
        )
        `);
        await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS idx_ai_generation_run_chunks_run
        ON ai_generation_run_chunks (run_id, rank)
        `);

        await queryRunner.query(`
        CREATE TABLE IF NOT EXISTS course_materials (
            id uuid PRIMARY KEY,
            level_id uuid,
            title varchar(255),
            summary_md text,
            status varchar(30) DEFAULT 'DRAFT',
            origin varchar(30) DEFAULT 'AI',
            version integer DEFAULT 1,
            generation_run_id uuid REFERENCES ai_generation_runs(id) ON DELETE SET NULL,
            approved_by uuid,
            approved_at timestamptz,
            created_by uuid,
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now()
        )
        `);
        await queryRunner.query(`
        ALTER TABLE course_materials
            ADD COLUMN IF NOT EXISTS level_id uuid,
            ADD COLUMN IF NOT EXISTS title varchar(255),
            ADD COLUMN IF NOT EXISTS summary_md text,
            ADD COLUMN IF NOT EXISTS status varchar(30) DEFAULT 'DRAFT',
            ADD COLUMN IF NOT EXISTS origin varchar(30) DEFAULT 'AI',
            ADD COLUMN IF NOT EXISTS version integer DEFAULT 1,
            ADD COLUMN IF NOT EXISTS generation_run_id uuid,
            ADD COLUMN IF NOT EXISTS approved_by uuid,
            ADD COLUMN IF NOT EXISTS approved_at timestamptz,
            ADD COLUMN IF NOT EXISTS created_by uuid,
            ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now(),
            ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now()
        `);

        await queryRunner.query(`
        CREATE TABLE IF NOT EXISTS course_material_sources (
            id uuid PRIMARY KEY,
            material_id uuid REFERENCES course_materials(id) ON DELETE SET NULL,
            source_id uuid REFERENCES knowledge_sources(id) ON DELETE SET NULL,
            chunk_id uuid REFERENCES knowledge_chunks(id) ON DELETE SET NULL,
            citation_note text
        )
        `);
        await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS idx_course_material_sources_material
        ON course_material_sources (material_id)
        `);

        await queryRunner.query(`
        CREATE TABLE IF NOT EXISTS questions (
            id uuid PRIMARY KEY,
            attribute_id uuid,
            level_id uuid,
            purpose varchar(80),
            question_type varchar(40),
            stem text,
            context_md text,
            difficulty varchar(30),
            rubric_id uuid,
            origin varchar(30) DEFAULT 'AI',
            status varchar(30) DEFAULT 'DRAFT',
            generation_run_id uuid REFERENCES ai_generation_runs(id) ON DELETE SET NULL,
            created_by uuid,
            created_at timestamptz NOT NULL DEFAULT now()
        )
        `);
        await queryRunner.query(`
        ALTER TABLE questions
            ADD COLUMN IF NOT EXISTS attribute_id uuid,
            ADD COLUMN IF NOT EXISTS level_id uuid,
            ADD COLUMN IF NOT EXISTS purpose varchar(80),
            ADD COLUMN IF NOT EXISTS question_type varchar(40),
            ADD COLUMN IF NOT EXISTS stem text,
            ADD COLUMN IF NOT EXISTS context_md text,
            ADD COLUMN IF NOT EXISTS difficulty varchar(30),
            ADD COLUMN IF NOT EXISTS rubric_id uuid,
            ADD COLUMN IF NOT EXISTS origin varchar(30) DEFAULT 'AI',
            ADD COLUMN IF NOT EXISTS status varchar(30) DEFAULT 'DRAFT',
            ADD COLUMN IF NOT EXISTS generation_run_id uuid,
            ADD COLUMN IF NOT EXISTS created_by uuid,
            ADD COLUMN IF NOT EXISTS answer_key text,
            ADD COLUMN IF NOT EXISTS explanation text,
            ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now()
        `);

        await queryRunner.query(`
        CREATE TABLE IF NOT EXISTS question_options (
            id uuid PRIMARY KEY,
            question_id uuid REFERENCES questions(id) ON DELETE SET NULL,
            label varchar(20),
            option_text text,
            is_correct boolean DEFAULT false,
            score_value numeric(8,2),
            rationale text,
            sort_order integer NOT NULL DEFAULT 0
        )
        `);
        await queryRunner.query(`
        CREATE TABLE IF NOT EXISTS question_chunks (
            id uuid PRIMARY KEY,
            question_id uuid REFERENCES questions(id) ON DELETE SET NULL,
            chunk_id uuid REFERENCES knowledge_chunks(id) ON DELETE SET NULL
        )
        `);

        await queryRunner.query(`
        CREATE TABLE IF NOT EXISTS rubrics (
            id uuid PRIMARY KEY,
            attribute_id uuid,
            level_id uuid,
            rubric_type varchar(40),
            name varchar(255),
            version integer DEFAULT 1,
            status varchar(30) DEFAULT 'DRAFT',
            origin varchar(30) DEFAULT 'AI',
            generation_run_id uuid REFERENCES ai_generation_runs(id) ON DELETE SET NULL,
            scale_max integer NOT NULL DEFAULT 4,
            approved_by uuid,
            approved_at timestamptz,
            created_by uuid,
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now()
        )
        `);
        await queryRunner.query(`
        ALTER TABLE rubrics
            ADD COLUMN IF NOT EXISTS attribute_id uuid,
            ADD COLUMN IF NOT EXISTS level_id uuid,
            ADD COLUMN IF NOT EXISTS rubric_type varchar(40),
            ADD COLUMN IF NOT EXISTS name varchar(255),
            ADD COLUMN IF NOT EXISTS version integer DEFAULT 1,
            ADD COLUMN IF NOT EXISTS status varchar(30) DEFAULT 'DRAFT',
            ADD COLUMN IF NOT EXISTS origin varchar(30) DEFAULT 'AI',
            ADD COLUMN IF NOT EXISTS generation_run_id uuid,
            ADD COLUMN IF NOT EXISTS scale_max integer DEFAULT 4,
            ADD COLUMN IF NOT EXISTS approved_by uuid,
            ADD COLUMN IF NOT EXISTS approved_at timestamptz,
            ADD COLUMN IF NOT EXISTS created_by uuid,
            ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now(),
            ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now()
        `);

        await queryRunner.query(`
        CREATE TABLE IF NOT EXISTS rubric_criteria (
            id uuid PRIMARY KEY,
            rubric_id uuid REFERENCES rubrics(id) ON DELETE SET NULL,
            name varchar(255),
            description text,
            weight numeric(8,4) DEFAULT 1,
            sort_order integer NOT NULL DEFAULT 0
        )
        `);
        await queryRunner.query(`
        CREATE TABLE IF NOT EXISTS rubric_descriptors (
            id uuid PRIMARY KEY,
            criterion_id uuid REFERENCES rubric_criteria(id) ON DELETE SET NULL,
            score integer,
            label varchar(80),
            descriptor text
        )
        `);

        await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS idx_course_materials_level_status
        ON course_materials (level_id, status)
        `);
        await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS idx_questions_scope_status
        ON questions (attribute_id, level_id, status)
        `);
        await queryRunner.query(`
        CREATE INDEX IF NOT EXISTS idx_rubrics_scope_status
        ON rubrics (attribute_id, level_id, status)
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS idx_rubrics_scope_status`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_questions_scope_status`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_course_materials_level_status`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_ai_generation_runs_status_created`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_knowledge_chunks_scope`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_knowledge_sources_rag_scope`);
    }
}
