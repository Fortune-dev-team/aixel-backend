import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { AiAssessmentService } from './ai-assessement.service';
import { SaveAttemptAnswerDto } from './dto/assessment-attempt.dto';

interface AttemptOwnerRow {
  id: string;
  user_id: string;
  status: string;
}

@Injectable()
export class AssessmentAttemptService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly aiAssessment: AiAssessmentService,
  ) {}

  async createAttempt(
    goalId: string,
    levelId: string,
    user: AuthenticatedUser,
  ) {
    const attemptId = await this.dataSource.transaction(async (manager) => {
      const [progress] = await manager.query(
        `
          SELECT glp.id, glp.status, glp.attempts_used, glp.passed_at,
              al.question_count, al.max_retry, al.pass_score,
              al.level_number, al.attribute_id,
              g.id AS goal_id
          FROM goal_level_progress glp
          INNER JOIN goals g ON g.id = glp.goal_id
          INNER JOIN attribute_levels al ON al.id = glp.level_id
          WHERE g.id = $1 AND g.user_id = $2 AND g.status = 'ACTIVE'
              AND al.id = $3
          FOR UPDATE OF glp
        `,
        [goalId, user.id, levelId],
      );

      if (!progress) throw new NotFoundException('Level tidak ditemukan');
      if (Number(progress.level_number) > 2) {
        throw new BadRequestException(
          'Assessment mandiri hanya tersedia untuk Level 1 dan 2',
        );
      }
      if (progress.passed_at || progress.status === 'PASSED') {
        throw new ConflictException('Level ini sudah lulus');
      }
      const [incompletePreviousLevels] = await manager.query(
        `
          SELECT COUNT(*)::int AS count
          FROM attribute_levels previous
          LEFT JOIN goal_level_progress previous_progress
              ON previous_progress.goal_id = $1
              AND previous_progress.level_id = previous.id
          WHERE previous.attribute_id = $2
              AND previous.level_number < $3
              AND COALESCE(previous_progress.status, '') <> 'PASSED'
        `,
        [progress.goal_id, progress.attribute_id, progress.level_number],
      );
      if (Number(incompletePreviousLevels.count) > 0) {
        throw new ConflictException(
          'Selesaikan level sebelumnya terlebih dahulu',
        );
      }
      if (!['UNLOCKED', 'IN_PROGRESS', 'FAILED'].includes(progress.status)) {
        throw new ConflictException('Level ini belum terbuka');
      }

      const [activeAttempt] = (await manager.query(
        `
          SELECT id
          FROM level_attempts
          WHERE goal_level_progress_id = $1
              AND status IN ('IN_PROGRESS', 'SUBMITTED', 'GRADING', 'GRADING_FAILED')
          ORDER BY attempt_number DESC
          LIMIT 1
        `,
        [progress.id],
      )) as Array<{ id: string }>;
      if (activeAttempt) return activeAttempt.id;

      const [rule] = await manager.query(
        `SELECT value FROM system_rules WHERE key = 'learning.max_attempts'`,
      );
      const attemptLimits: number[] = [];
      const systemMaximum = Number(rule?.value);
      if (Number.isInteger(systemMaximum) && systemMaximum > 0) {
        attemptLimits.push(systemMaximum);
      }
      if (progress.max_retry !== null && progress.max_retry !== undefined) {
        const levelRetakes = Number(progress.max_retry);
        if (Number.isInteger(levelRetakes) && levelRetakes >= 0) {
          attemptLimits.push(levelRetakes + 1);
        }
      }
      const maximumAttempts =
        attemptLimits.length > 0
          ? Math.min(...attemptLimits)
          : Number.POSITIVE_INFINITY;
      const [attemptCount] = await manager.query(
        `SELECT COUNT(*)::int AS count FROM level_attempts WHERE goal_level_progress_id = $1`,
        [progress.id],
      );
      const attemptNumber = Number(attemptCount.count) + 1;
      if (attemptNumber > maximumAttempts) {
        throw new ConflictException(
          'Batas percobaan assessment telah tercapai',
        );
      }

      const [rubric] = await manager.query(
        `
          SELECT id
          FROM rubrics
          WHERE level_id = $1 AND status = 'APPROVED'
          ORDER BY version DESC NULLS LAST, created_at DESC
          LIMIT 1
        `,
        [levelId],
      );
      const [questionCount] = await manager.query(
        `
          SELECT COUNT(*)::int AS count
          FROM questions q
          WHERE q.level_id = $1 AND q.status = 'APPROVED'
              AND ($2::uuid IS NULL OR q.rubric_id IS NULL OR q.rubric_id = $2)
              AND NOT EXISTS (
                  SELECT 1
                  FROM level_attempts previous
                  INNER JOIN attempt_answers previous_answer
                      ON previous_answer.attempt_id = previous.id
                  WHERE previous.goal_level_progress_id = $3
                      AND previous_answer.question_id = q.id
              )
        `,
        [levelId, rubric?.id ?? null, progress.id],
      );
      const requiredQuestionCount = Number(progress.question_count);
      if (
        !Number.isInteger(requiredQuestionCount) ||
        requiredQuestionCount < 1
      ) {
        throw new BadRequestException(
          'Jumlah soal untuk level ini belum dikonfigurasi',
        );
      }
      if (Number(questionCount.count) < requiredQuestionCount) {
        throw new ConflictException(
          'Bank soal baru tidak cukup untuk membuat percobaan ulang',
        );
      }

      const questions = (await manager.query(
        `
          SELECT q.id
          FROM questions q
          WHERE q.level_id = $1 AND q.status = 'APPROVED'
              AND ($2::uuid IS NULL OR q.rubric_id IS NULL OR q.rubric_id = $2)
              AND NOT EXISTS (
                  SELECT 1
                  FROM level_attempts previous
                  INNER JOIN attempt_answers previous_answer
                      ON previous_answer.attempt_id = previous.id
                  WHERE previous.goal_level_progress_id = $3
                      AND previous_answer.question_id = q.id
              )
          ORDER BY random()
          LIMIT $4
        `,
        [levelId, rubric?.id ?? null, progress.id, requiredQuestionCount],
      )) as Array<{ id: string }>;

      const id = randomUUID();
      await manager.query(
        `
          INSERT INTO level_attempts
              (id, goal_level_progress_id, user_id, level_id, attempt_number,
               status, rubric_id, started_at)
          VALUES ($1, $2, $3, $4, $5, 'IN_PROGRESS', $6, now())
        `,
        [id, progress.id, user.id, levelId, attemptNumber, rubric?.id ?? null],
      );
      for (const question of questions) {
        await manager.query(
          `
            INSERT INTO attempt_answers (id, attempt_id, question_id)
            VALUES ($1, $2, $3)
          `,
          [randomUUID(), id, question.id],
        );
      }
      await manager.query(
        `
          UPDATE goal_level_progress
          SET status = 'IN_PROGRESS', attempts_used = $2, updated_at = now()
          WHERE id = $1
        `,
        [progress.id, attemptNumber],
      );
      return id;
    });

    return this.getAttempt(attemptId, user);
  }

  async getAttempt(attemptId: string, user: AuthenticatedUser) {
    const [attempt] = (await this.dataSource.query(
      `
        SELECT id, user_id, level_id, attempt_number, status, started_at,
            submitted_at, graded_at, score_percent, passed
        FROM level_attempts
        WHERE id = $1 AND user_id = $2
      `,
      [attemptId, user.id],
    )) as AttemptOwnerRow[];
    if (!attempt) throw new NotFoundException('Attempt tidak ditemukan');

    const answers = await this.dataSource.query(
      `
        SELECT aa.question_id, aa.answer_text, aa.selected_option_id,
            q.question_type, q.stem, q.context_md,
            COALESCE(
                json_agg(json_build_object(
                    'id', qo.id, 'label', qo.label, 'text', qo.option_text
                ) ORDER BY qo.sort_order) FILTER (WHERE qo.id IS NOT NULL),
                '[]'
            ) AS options
        FROM attempt_answers aa
        INNER JOIN questions q ON q.id = aa.question_id
        LEFT JOIN question_options qo ON qo.question_id = q.id
        WHERE aa.attempt_id = $1
        GROUP BY aa.id, q.id
        ORDER BY q.created_at, q.id
      `,
      [attemptId],
    );

    return { ...attempt, questions: answers };
  }

  async saveAnswer(
    attemptId: string,
    questionId: string,
    dto: SaveAttemptAnswerDto,
    user: AuthenticatedUser,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const [attempt] = (await manager.query(
        `
          SELECT id, status
          FROM level_attempts
          WHERE id = $1 AND user_id = $2
          FOR UPDATE
        `,
        [attemptId, user.id],
      )) as AttemptOwnerRow[];
      if (!attempt) throw new NotFoundException('Attempt tidak ditemukan');
      if (attempt.status !== 'IN_PROGRESS') {
        throw new ConflictException(
          'Jawaban tidak dapat diubah setelah submit',
        );
      }

      const hasOption =
        dto.selectedOptionId !== undefined && dto.selectedOptionId !== null;
      const hasText = dto.answerText !== undefined && dto.answerText !== null;

      if (hasOption === hasText) {
        throw new BadRequestException(
          'Isi tepat satu dari selectedOptionId atau answerText',
        );
      }

      const [question] = await manager.query(
        `
          SELECT q.question_type
          FROM questions q
          INNER JOIN attempt_answers aa
            ON aa.question_id = q.id
          WHERE aa.attempt_id = $1
            AND aa.question_id = $2
        `,
        [attemptId, questionId],
      );

      if (!question) {
        throw new NotFoundException('Soal tidak ditemukan pada attempt ini');
      }

      const questionType = String(question.question_type).toLowerCase();

      if (questionType === 'multiple_choice' && !hasOption) {
        throw new BadRequestException(
          'Soal pilihan ganda harus menggunakan selectedOptionId',
        );
      }

      if (questionType === 'case_study' && !hasText) {
        throw new BadRequestException(
          'Soal studi kasus harus menggunakan answerText',
        );
      }

      if (dto.selectedOptionId) {
        const [option] = await manager.query(
          `
            SELECT qo.id
            FROM question_options qo
            INNER JOIN attempt_answers aa ON aa.question_id = qo.question_id
            WHERE aa.attempt_id = $1 AND aa.question_id = $2 AND qo.id = $3
          `,
          [attemptId, questionId, dto.selectedOptionId],
        );
        if (!option) {
          throw new BadRequestException('Pilihan jawaban tidak valid');
        }
      }

      const result = await manager.query(
        `
          UPDATE attempt_answers
          SET selected_option_id = $3, answer_text = $4, answered_at = now()
          WHERE attempt_id = $1 AND question_id = $2
          RETURNING question_id, answered_at
        `,
        [
          attemptId,
          questionId,
          dto.selectedOptionId ?? null,
          dto.answerText ?? null,
        ],
      );
      if (!result.length) {
        throw new NotFoundException('Soal tidak ditemukan pada attempt ini');
      }
      return result[0];
    });
  }

  async submitAttempt(attemptId: string, user: AuthenticatedUser) {
    const submitted = await this.dataSource.transaction(async (manager) => {
      const [attempt] = (await manager.query(
        `
          SELECT id, goal_level_progress_id, level_id, rubric_id, status
          FROM level_attempts
          WHERE id = $1 AND user_id = $2
          FOR UPDATE
        `,
        [attemptId, user.id],
      )) as Array<{
        id: string;
        goal_level_progress_id: string;
        level_id: string;
        rubric_id: string | null;
        status: string;
      }>;
      if (!attempt) throw new NotFoundException('Attempt tidak ditemukan');
      if (attempt.status !== 'IN_PROGRESS') {
        throw new ConflictException('Attempt sudah dikirim');
      }

      const answers = (await manager.query(
        `
          SELECT aa.id, aa.question_id, aa.answer_text, aa.selected_option_id,
              selected.is_correct, selected.score_value,
              COALESCE(option_scores.max_score, 1) AS max_score
          FROM attempt_answers aa
          LEFT JOIN question_options selected ON selected.id = aa.selected_option_id
          LEFT JOIN LATERAL (
              SELECT MAX(score_value) AS max_score
              FROM question_options
              WHERE question_id = aa.question_id
          ) option_scores ON true
          WHERE aa.attempt_id = $1
        `,
        [attemptId],
      )) as Array<{
        id: string;
        question_id: string;
        answer_text: string | null;
        selected_option_id: string | null;
        is_correct: boolean | null;
        score_value: number | null;
        max_score: number;
      }>;
      if (
        !answers.length ||
        answers.some(
          (answer) => !answer.selected_option_id && !answer.answer_text?.trim(),
        )
      ) {
        throw new BadRequestException('Lengkapi semua jawaban sebelum submit');
      }

      const hasWrittenAnswers = answers.some((answer) => answer.answer_text);
      if (hasWrittenAnswers && !attempt.rubric_id) {
        throw new BadRequestException(
          'Rubrik yang disetujui belum tersedia untuk menilai jawaban tertulis',
        );
      }

      const [updated] = await manager.query(
        `
          UPDATE level_attempts
          SET status = 'SUBMITTED', submitted_at = now()
          WHERE id = $1 AND user_id = $2 AND status = 'IN_PROGRESS'
          RETURNING id
        `,
        [attemptId, user.id],
      );
      if (!updated) throw new ConflictException('Attempt sudah dikirim');

      if (!hasWrittenAnswers) {
        let totalScore = 0;
        let maxScore = 0;
        for (const answer of answers) {
          const points = Number(answer.score_value ?? 1);
          const maximum = Number(answer.max_score ?? 1);
          const correct = answer.is_correct === true;
          totalScore += correct ? points : 0;
          maxScore += maximum;
          await manager.query(
            `
              UPDATE attempt_answers
              SET auto_score = $2, is_correct = $3
              WHERE id = $1
            `,
            [answer.id, correct ? points : 0, correct],
          );
        }
        const [level] = await manager.query(
          `SELECT pass_score FROM attribute_levels WHERE id = $1`,
          [attempt.level_id],
        );
        const [rule] = await manager.query(
          `SELECT value FROM system_rules WHERE key = 'learning.default_pass_score'`,
        );
        const passScore = Number(level?.pass_score ?? rule?.value ?? 70);
        const scorePercent = maxScore > 0 ? (totalScore / maxScore) * 100 : 0;
        const passed = scorePercent >= passScore;
        await manager.query(
          `
            UPDATE level_attempts
            SET status = 'GRADED', total_score = $2, max_score = $3,
                score_percent = $4, passed = $5, graded_at = now()
            WHERE id = $1
          `,
          [attemptId, totalScore, maxScore, scorePercent, passed],
        );
        await this.updateLevelProgress(manager, attempt, scorePercent, passed);
        return { attemptId, status: 'GRADED', passed, scorePercent };
      }

      return {
        attemptId,
        status: 'SUBMITTED',
        passed: null,
        scorePercent: null,
      };
    });

    if (submitted.status === 'GRADED') return submitted;
    return this.aiAssessment.enqueueAttemptGrading(attemptId, user);
  }

  async getResult(attemptId: string, user: AuthenticatedUser) {
    const [attempt] = (await this.dataSource.query(
      `
        SELECT id, status, total_score, max_score, score_percent, passed,
            feedback_summary, review_recommendations, started_at,
            submitted_at, graded_at
        FROM level_attempts
        WHERE id = $1 AND user_id = $2
      `,
      [attemptId, user.id],
    )) as Array<Record<string, unknown>>;
    if (!attempt) throw new NotFoundException('Attempt tidak ditemukan');

    const answers = await this.dataSource.query(
      `
        SELECT aa.question_id, q.stem, aa.answer_text, aa.selected_option_id,
            aa.auto_score, aa.ai_score, aa.final_score, aa.is_correct,
            aa.feedback, COALESCE(
                json_agg(json_build_object(
                    'criterionId', scores.criterion_id,
                    'score', scores.score,
                    'matchedDescriptorId', scores.matched_descriptor_id,
                    'evidence', scores.evidence
                )) FILTER (WHERE scores.id IS NOT NULL),
                '[]'
            ) AS criterion_scores
        FROM attempt_answers aa
        INNER JOIN questions q ON q.id = aa.question_id
        LEFT JOIN LATERAL (
            SELECT id
            FROM ai_grading_results
            WHERE attempt_answer_id = aa.id
            ORDER BY run_index DESC
            LIMIT 1
        ) latest ON true
        LEFT JOIN ai_grading_criterion_scores scores
            ON scores.grading_result_id = latest.id
        WHERE aa.attempt_id = $1
        GROUP BY aa.id, q.stem
        ORDER BY aa.id
      `,
      [attemptId],
    );
    return { ...attempt, answers };
  }

  async listAttempts(goalId: string, levelId: string, user: AuthenticatedUser) {
    const rows = await this.dataSource.query(
      `
        SELECT la.id, la.attempt_number, la.status, la.score_percent,
            la.passed, la.started_at, la.submitted_at, la.graded_at
        FROM level_attempts la
        INNER JOIN goal_level_progress glp ON glp.id = la.goal_level_progress_id
        INNER JOIN goals g ON g.id = glp.goal_id
        WHERE g.id = $1 AND g.user_id = $2 AND glp.level_id = $3
        ORDER BY la.attempt_number DESC
      `,
      [goalId, user.id, levelId],
    );
    return rows;
  }

  private async updateLevelProgress(
    manager: { query: (sql: string, parameters?: unknown[]) => Promise<any> },
    attempt: { goal_level_progress_id: string; level_id: string },
    scorePercent: number,
    passed: boolean,
  ) {
    await manager.query(
      `
        UPDATE goal_level_progress
        SET status = $2,
            best_score = GREATEST(COALESCE(best_score, 0), $3),
            passed_at = CASE WHEN $2 = 'PASSED' THEN now() ELSE passed_at END,
            updated_at = now()
        WHERE id = $1
      `,
      [
        attempt.goal_level_progress_id,
        passed ? 'PASSED' : 'FAILED',
        scorePercent,
      ],
    );
    if (!passed) return;

    const [current] = await manager.query(
      `
        SELECT g.id AS goal_id, al.attribute_id, al.level_number
        FROM goal_level_progress glp
        INNER JOIN goals g ON g.id = glp.goal_id
        INNER JOIN attribute_levels al ON al.id = glp.level_id
        WHERE glp.id = $1
      `,
      [attempt.goal_level_progress_id],
    );
    const [nextLevel] = await manager.query(
      `
        SELECT id
        FROM attribute_levels
        WHERE attribute_id = $1 AND level_number > $2
        ORDER BY level_number
        LIMIT 1
      `,
      [current.attribute_id, current.level_number],
    );
    if (nextLevel) {
      await manager.query(
        `
          INSERT INTO goal_level_progress
              (id, goal_id, level_id, status, unlocked_at, updated_at)
          SELECT $1, $2, $3, 'UNLOCKED', now(), now()
          WHERE NOT EXISTS (
              SELECT 1 FROM goal_level_progress
              WHERE goal_id = $2 AND level_id = $3
          )
        `,
        [randomUUID(), current.goal_id, nextLevel.id],
      );
    }
  }
}
