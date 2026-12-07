import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { CreateQuestionDto } from './dto/create-question.dto';
import { GenerateQuestionDto } from './dto/generate-question.dto';
import { KnowledgeBaseService } from '../knowledge-base/knowledge-base.service';
import { AiProviderService } from '../../ai/providers/ai-provider.service';

@Injectable()
export class QuestionBankService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly knowledge: KnowledgeBaseService,
    private readonly ai: AiProviderService,
  ) {}

  /** Generates a transient RAG-backed preview. Persistence only happens via create(). */
  async generatePreview(dto: GenerateQuestionDto) {
    const generated = await this.generateQuestions(dto);
    return {
      questions: generated.questions,
      provider: generated.provider,
      model: generated.model,
    };
  }

  /** Generate questions and persist the validated result in one request. */
  async generateAndSave(dto: GenerateQuestionDto, adminId: string) {
    const generated = await this.generateQuestions(dto);

    const saved = await this.dataSource.transaction(async (manager) => {
      const [rubric] = await manager.query(
        `SELECT id FROM rubrics
         WHERE attribute_id = $1 AND level_id = $2
           AND rubric_type = $3 AND status = 'APPROVED'
         ORDER BY version DESC LIMIT 1`,
        [dto.attributeId, dto.levelId, dto.purpose],
      );
      if (!rubric) {
        throw new BadRequestException('Tidak ada rubrik assessment yang sudah disetujui untuk level ini.');
      }

      const questions = [] as Array<{
        id: string;
        stem: string;
        options: string[];
        correctAnswer: string;
        contextMd: string | null;
        status: 'APPROVED';
      }>;
      for (const question of generated.questions) {
        const id = randomUUID();
        await manager.query(
          `INSERT INTO questions
            (id, attribute_id, level_id, purpose, question_type, stem, context_md,
             difficulty, rubric_id, origin, status, created_by, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,'MEDIUM',$8,'AI_GENERATED','APPROVED',$9,NOW())`,
          [id, dto.attributeId, dto.levelId, dto.purpose, generated.questionType,
            question.stem, question.contextMd, rubric.id, adminId],
        );
        for (let index = 0; index < question.options.length; index += 1) {
          const optionText = question.options[index];
          await manager.query(
            `INSERT INTO question_options
              (id, question_id, label, option_text, is_correct, score_value, sort_order)
             VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [randomUUID(), id, String.fromCharCode(65 + index), optionText,
              optionText === question.correctAnswer, optionText === question.correctAnswer ? '1' : '0', index + 1],
          );
        }
        await manager.query(
          `INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, after_data, created_at)
           VALUES ($1,$2,'QUESTION_AI_GENERATED','questions',$3,$4::jsonb,NOW())`,
          [randomUUID(), adminId, id, JSON.stringify({ levelId: dto.levelId, provider: generated.provider, model: generated.model })],
        );
        questions.push({ ...question, id, status: 'APPROVED' });
      }
      return questions;
    });

    return { questions: saved, provider: generated.provider, model: generated.model };
  }

  private async generateQuestions(dto: GenerateQuestionDto) {
    const [level] = await this.dataSource.query(
      `SELECT al.id, al.attribute_id, al.level_number, al.title AS level_title,
              al.description AS level_description, a.name AS attribute_name
       FROM attribute_levels al JOIN attributes a ON a.id=al.attribute_id
       WHERE al.id=$1`,
      [dto.levelId],
    );
    if (!level || level.attribute_id !== dto.attributeId) {
      throw new BadRequestException('Level tidak sesuai dengan atribut');
    }

    const questionType = Number(level.level_number) === 1 ? 'MULTIPLE_CHOICE' : 'CASE_STUDY';
    const indicators = await this.dataSource.query(
      `SELECT description FROM level_indicators WHERE level_id=$1 ORDER BY sort_order ASC`,
      [dto.levelId],
    ) as Array<{ description: string | null }>;
    // Include competency indicators in the retrieval query so full-text RAG
    // selects instructional evidence, rather than generic chunks in scope.
    const query = [
      level.attribute_name,
      level.level_title,
      level.level_description,
      ...indicators.map((indicator) => indicator.description),
      dto.purpose,
    ].filter((value): value is string => typeof value === 'string' && value.trim().length > 0).join(' ');
    const chunks = await this.knowledge.retrieve({
      attributeId: dto.attributeId,
      levelId: dto.levelId,
      query,
      topK: 8,
    });
    if (!chunks.length) {
      throw new BadRequestException('Tidak ada sumber RAG terverifikasi yang relevan untuk atribut dan level ini.');
    }

    const context = chunks.map((chunk) => `[S${chunk.rank}] ${chunk.content}`).join('\n\n');
    const prompt = [
      'Anda membuat bank soal assessment berbahasa Indonesia untuk AIXEL.',
      'Gunakan HANYA konteks RAG di bawah. Jangan mengarang fakta dari luar konteks.',
      `Buat tepat ${dto.count} soal untuk atribut ${level.attribute_name}, level ${level.level_number}.`,
      questionType === 'MULTIPLE_CHOICE'
        ? 'Setiap soal harus memiliki tepat 3 opsi dan tepat satu jawaban benar.'
        : 'Setiap soal berupa studi kasus/esai yang dapat dinilai menggunakan rubrik.',
      'Kembalikan JSON valid saja tanpa markdown: {"questions":[{"stem":"...","options":["..."],"correctAnswer":"...","contextMd":"ringkasan singkat sumber [S1]"}]}',
      'Untuk CASE_STUDY, options harus berupa [] dan correctAnswer harus berupa "Esai, dinilai AI dengan rubrik".',
      '<RAG_CONTEXT>', context, '</RAG_CONTEXT>',
    ].join('\n');
    const generated = await this.ai.generate(prompt);
    const output = this.parseGeneration(generated.text);
    if (!Array.isArray(output.questions) || output.questions.length !== dto.count) {
      throw new BadRequestException('Respons AI tidak menghasilkan jumlah soal yang diminta.');
    }
    const questions = output.questions.map((item: unknown, index: number) => {
      const question = item as Record<string, unknown>;
      const stem = typeof question.stem === 'string' ? question.stem.trim() : '';
      const options = Array.isArray(question.options)
        ? question.options.filter((option): option is string => typeof option === 'string' && option.trim().length > 0).map((option) => option.trim())
        : [];
      const correctAnswer = typeof question.correctAnswer === 'string' ? question.correctAnswer.trim() : '';
      if (!stem) throw new BadRequestException(`Soal AI ke-${index + 1} tidak valid.`);
      if (questionType === 'MULTIPLE_CHOICE' && (options.length < 2 || !options.includes(correctAnswer))) {
        throw new BadRequestException(`Pilihan atau jawaban soal AI ke-${index + 1} tidak valid.`);
      }
      return { stem, options, correctAnswer: questionType === 'CASE_STUDY' ? 'Esai, dinilai AI dengan rubrik' : correctAnswer, contextMd: typeof question.contextMd === 'string' ? question.contextMd : null };
    });
    return { questions, provider: generated.provider, model: generated.model, questionType };
  }

  private parseGeneration(raw: string): Record<string, unknown> {
    const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start < 0 || end <= start) throw new BadRequestException('AI tidak mengembalikan JSON yang valid.');
    try { return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>; }
    catch { throw new BadRequestException('JSON dari AI tidak valid.'); }
  }

  async list(levelId: string, includeDrafts = false) {
    const rows = await this.dataSource.query(
      `SELECT q.id, q.attribute_id, q.level_id, q.purpose, q.question_type,
              q.stem, q.context_md, q.difficulty, q.rubric_id, q.status,
              q.created_at,
              COALESCE(json_agg(json_build_object(
                'id', qo.id, 'label', qo.label, 'optionText', qo.option_text,
                'scoreValue', qo.score_value, 'sortOrder', qo.sort_order,
                'isCorrect', qo.is_correct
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

  async update(
    questionId: string,
    dto: Pick<CreateQuestionDto, 'stem' | 'contextMd' | 'difficulty'>,
    adminId: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const rows = await manager.query(
        `SELECT id, status FROM questions WHERE id = $1 FOR UPDATE`,
        [questionId],
      );
      if (!rows[0]) throw new NotFoundException('Question tidak ditemukan');
      if (rows[0].status !== 'DRAFT') {
        throw new ConflictException('Hanya soal draft yang dapat diedit');
      }
      if (!dto.stem.trim()) {
        throw new BadRequestException('stem tidak boleh kosong');
      }
      const result = await manager.query(
        `UPDATE questions
         SET stem = $2,
             context_md = COALESCE($3, context_md),
             difficulty = COALESCE($4, difficulty)
         WHERE id = $1
         RETURNING id, stem, context_md, difficulty, status`,
        [questionId, dto.stem.trim(), dto.contextMd ?? null, dto.difficulty ?? null],
      );
      await manager.query(
        `INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, after_data, created_at)
         VALUES ($1, $2, 'QUESTION_UPDATED', 'questions', $3, $4::jsonb, NOW())`,
        [randomUUID(), adminId, questionId, JSON.stringify(result[0])],
      );
      return result[0];
    });
  }
}
