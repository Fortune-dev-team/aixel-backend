import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { CreateQuestionDto } from './dto/create-question.dto';

@Injectable()
export class QuestionBankService {
  constructor(private readonly dataSource: DataSource) {}

  async list(levelId: string, includeDrafts = false) {
    const rows = await this.dataSource.query(
      `SELECT q.id, q.attribute_id, q.level_id, q.purpose, q.question_type,
              q.stem, q.context_md, q.difficulty, q.rubric_id, q.status,
              q.created_at,
              COALESCE(json_agg(json_build_object(
                'id', qo.id, 'label', qo.label, 'optionText', qo.option_text,
                'scoreValue', qo.score_value, 'sortOrder', qo.sort_order
              ) ORDER BY qo.sort_order) FILTER (WHERE qo.id IS NOT NULL), '[]') AS options
        FROM questions q
        LEFT JOIN question_options qo ON qo.question_id = q.id
        WHERE q.level_id = $1 AND ($2::boolean = true OR q.status = 'APPROVED')
        GROUP BY q.id ORDER BY q.created_at DESC`,
      [levelId, includeDrafts],
    );
    return { total: rows.length, data: rows };
  }

  async create(dto: CreateQuestionDto, userId: string) {
    return this.dataSource.transaction(async (manager) => {
      if (!dto.purpose) throw new BadRequestException('purpose wajib diisi');
      if (!dto.questionType) throw new BadRequestException('questionType wajib diisi');

      const isPretest = ['PRETEST_SELF', 'PRETEST_SJT'].includes(dto.purpose);
      if (isPretest && dto.levelId) {
        throw new BadRequestException('Soal pretest tidak boleh terikat pada level');
      }
      if (!isPretest && !dto.levelId) {
        throw new BadRequestException('levelId wajib untuk soal assessment level');
      }
      if (dto.levelId) {
        const [level] = await manager.query(
          `SELECT id, attribute_id FROM attribute_levels WHERE id = $1`,
          [dto.levelId],
        );
        if (!level || level.attribute_id !== dto.attributeId) {
          throw new BadRequestException('Level tidak sesuai dengan atribut');
        }
      }
      if (!isPretest) {
        if (!dto.rubricId) throw new BadRequestException('rubricId wajib untuk soal assessment level');
        const [rubric] = await manager.query(
          `SELECT id FROM rubrics WHERE id = $1 AND level_id = $2 AND status = 'APPROVED'`,
          [dto.rubricId!, dto.levelId!],
        );
        if (!rubric) throw new BadRequestException('Rubrik tidak ditemukan atau belum approved');
      }
      if (['MULTIPLE_CHOICE', 'SJT'].includes(dto.questionType) && (!dto.options || dto.options.length < 2)) {
        throw new BadRequestException('Soal pilihan harus memiliki minimal dua opsi');
      }
      if (dto.questionType === 'MULTIPLE_CHOICE' &&
          dto.options!.filter((option) => option.isCorrect === true).length !== 1) {
        throw new BadRequestException('Soal pilihan ganda harus memiliki tepat satu jawaban benar');
      }
      if (isPretest && dto.purpose === 'PRETEST_SELF' && dto.questionType !== 'LIKERT') {
        throw new BadRequestException('PRETEST_SELF harus menggunakan tipe LIKERT');
      }
      if (isPretest && dto.purpose === 'PRETEST_SJT' && dto.questionType !== 'SJT') {
        throw new BadRequestException('PRETEST_SJT harus menggunakan tipe SJT');
      }
      const id = randomUUID();
      await manager.query(
        `INSERT INTO questions
          (id, attribute_id, level_id, purpose, question_type, stem, context_md,
            difficulty, rubric_id, origin, status, created_by, created_at)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'ADMIN','DRAFT',$10,NOW())`,
          [id, dto.attributeId, dto.levelId ?? null, dto.purpose, dto.questionType,
          dto.stem.trim(), dto.contextMd ?? null, dto.difficulty ?? 'MEDIUM',
          dto.rubricId ?? null, userId],
      );
      await manager.query(
        `INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, after_data, created_at)
        VALUES ($1, $2, 'QUESTION_CREATED', 'questions', $3, $4::jsonb, NOW())`,
        [randomUUID(), userId, id, JSON.stringify({ levelId: dto.levelId, purpose: dto.purpose, questionType: dto.questionType })],
      );
      for (let index = 0; index < (dto.options ?? []).length; index += 1) {
        const option = dto.options![index];
        await manager.query(
          `INSERT INTO question_options
            (id, question_id, label, option_text, is_correct, score_value, rationale, sort_order)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [randomUUID(), id, option.label ?? String.fromCharCode(65 + index),
           option.optionText, option.isCorrect ?? false, option.scoreValue ?? 0, option.rationale ?? null, index],
        );
      }
      return { id, status: 'DRAFT' };
    });
  }

  async setStatus(questionId: string, status: 'APPROVED' | 'RETIRED', adminId: string) {
    return this.dataSource.transaction(async (manager) => {
      const rows = await manager.query(
        `SELECT id, question_type FROM questions WHERE id = $1 FOR UPDATE`,
        [questionId],
      );
      if (!rows[0]) throw new NotFoundException('Question tidak ditemukan');
      if (status === 'APPROVED' && ['MULTIPLE_CHOICE', 'SJT'].includes(rows[0].question_type)) {
        const [counts] = await manager.query(
          `SELECT COUNT(*)::int AS total,
                  COUNT(*) FILTER (WHERE is_correct = true)::int AS correct
           FROM question_options WHERE question_id = $1`,
          [questionId],
        );
        if (Number(counts.total) < 2 || (rows[0].question_type === 'MULTIPLE_CHOICE' && Number(counts.correct) !== 1)) {
          throw new ConflictException('Soal pilihan harus memiliki minimal dua opsi dan pilihan ganda tepat satu jawaban benar');
        }
      }
      await manager.query(`UPDATE questions SET status = $2 WHERE id = $1`, [questionId, status]);
      await manager.query(
        `INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, after_data, created_at)
         VALUES ($1, $2, $3, 'questions', $4, $5::jsonb, NOW())`,
        [randomUUID(), adminId, status === 'APPROVED' ? 'QUESTION_APPROVED' : 'QUESTION_RETIRED', questionId, JSON.stringify({ status })],
      );
      return { id: questionId, status, updatedBy: adminId };
    });
  }
}
