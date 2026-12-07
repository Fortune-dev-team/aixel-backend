import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { DataSource } from 'typeorm';
import { createHash, randomUUID } from 'node:crypto';
import { KnowledgeBaseService, RetrievedKnowledgeChunk } from '../knowledge-base/knowledge-base.service';
import { AiProviderService } from '../../ai/providers/ai-provider.service';
import { GenerateRubricDto } from './dto/generate-rubric.dto';
import { GenerateMaterialDto } from './dto/generate-material.dto';

export const AI_GENERATION_QUEUE = 'ai-generation';
export type GenerationKind = 'MATERIAL' | 'RUBRIC';
interface GenerationJobData { runId: string; kind: GenerationKind; userId: string; input: Record<string, unknown> }

@Injectable()
    export class AiGenerationService {
    constructor(
        private readonly db: DataSource,
        private readonly knowledge: KnowledgeBaseService,
        private readonly ai: AiProviderService,
        @InjectQueue(AI_GENERATION_QUEUE) private readonly queue: Queue<GenerationJobData>,
    ) {}

    async enqueueMaterial(levelId: string, userId: string, dto: GenerateMaterialDto) {
        const [level] = await this.getLevel(levelId);
        return this.enqueue('MATERIAL', userId, level.attribute_id, levelId, dto);
    }

    async enqueueRubric(userId: string, dto: GenerateRubricDto) {
        await this.assertScope(dto.attributeId, dto.levelId);
        this.validateRubricSeed(dto);
        const query = dto.query?.trim() || this.buildRubricQuery(dto);
        return this.enqueue('RUBRIC', userId, dto.attributeId, dto.levelId, { ...dto, query });
    }

    private async enqueue(kind: GenerationKind, userId: string, attributeId: string, levelId: string, input: object) {
        const runId = randomUUID();
        const promptHash = createHash('sha256').update(JSON.stringify({ kind, input })).digest('hex');
        await this.db.query(
        `INSERT INTO ai_generation_runs
            (id,purpose,requested_by,attribute_id,level_id,provider,model,prompt_version,prompt_hash,status,created_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,'aixel-sprint-1-3-v1',$8,'QUEUED',now())`,
        [runId, kind, userId, attributeId, levelId, this.ai.llmProviderName(), this.ai.llmModelName(), promptHash],
        );
        try {
        await this.queue.add('generate', { runId, kind, userId, input: input as Record<string, unknown> }, {
            jobId: `generation-${runId}`,
            attempts: 3,
            backoff: { type: 'exponential', delay: 3_000 },
            removeOnComplete: 500,
            removeOnFail: 1_000,
        });
        } catch (error) {
        await this.markFailed(runId, error);
        throw error;
        }
        return { runId, status: 'QUEUED', kind };
    }

    async processGeneration(data: GenerationJobData): Promise<void> {
        const started = Date.now();
        try {
        const [run] = await this.db.query(
            `SELECT id,attribute_id,level_id,status FROM ai_generation_runs WHERE id=$1`, [data.runId],
        );
        if (!run) throw new NotFoundException('AI generation run tidak ditemukan.');
        if (run.status === 'COMPLETED') return;
        await this.db.query(`UPDATE ai_generation_runs SET status='PROCESSING', error_message=NULL WHERE id=$1`, [data.runId]);
        const query = String(data.input.query ?? '');
        const chunks = await this.knowledge.retrieve({
            attributeId: run.attribute_id,
            levelId: run.level_id,
            query,
            topK: 8,
        } as any);
        if (!chunks.length) {
            throw new BadRequestException('Tidak ada knowledge source yang terverifikasi dan relevan. Verifikasi sumber terlebih dahulu atau lengkapi knowledge base.');
        }
        await this.saveRunChunks(data.runId, chunks);
        const context = this.buildContext(chunks);
        const prompt = this.buildPrompt(data.kind, data.input, context);
        const generated = await this.ai.generate(prompt);
        const parsed = this.parseJson(generated.text);

        if (data.kind === 'MATERIAL') await this.persistMaterial(data, run, parsed, chunks);
        else await this.persistRubric(data, run, parsed);

        await this.db.query(
            `UPDATE ai_generation_runs SET status='COMPLETED',provider=$2,model=$3,latency_ms=$4,output_json=$5::jsonb WHERE id=$1`,
            [data.runId, generated.provider, generated.model, Date.now() - started, JSON.stringify(parsed)],
        );
        } catch (error) {
        await this.db.query(
            `UPDATE ai_generation_runs SET status='FAILED',error_message=$2,latency_ms=$3 WHERE id=$1`,
            [data.runId, error instanceof Error ? error.message.slice(0, 2000) : 'Generation failed', Date.now() - started],
        ).catch(() => undefined);
        throw error;
        }
    }

    private buildContext(chunks: RetrievedKnowledgeChunk[]) {
        return chunks.map((chunk) =>
        `[S${chunk.rank}] chunk_id=${chunk.id}; source_id=${chunk.source_id}; title=${chunk.title}; similarity=${chunk.similarity.toFixed(3)}; rerank_score=${(chunk.rerank_score ?? chunk.similarity).toFixed(3)}\n${chunk.content}`,
        ).join('\n\n');
    }

    private buildPrompt(kind: GenerationKind, input: Record<string, unknown>, context: string) {
        const common = [
        'Anda adalah instructional designer untuk AIXEL.',
        'Gunakan hanya konteks sumber yang diberikan. Jangan menambah fakta, standar, atau referensi eksternal.',
        'Konten harus sesuai attribute/level yang diminta, aplikatif, terukur, dan menggunakan Bahasa Indonesia.',
        'Setiap klaim substantif harus menyertakan sitasi [S1], [S2], dan seterusnya.',
        'Kembalikan JSON valid saja tanpa markdown fence, tanpa komentar, tanpa teks tambahan.',
        'Jika sumber tidak cukup, jangan mengarang; hasilkan JSON dengan field "needs_review": true dan "review_reason".',
        '', '<APPROVED_KNOWLEDGE_CONTEXT>', context, '</APPROVED_KNOWLEDGE_CONTEXT>', '',
        `INPUT:\n${JSON.stringify(input)}`,
        ];
        if (kind === 'RUBRIC' && Array.isArray(input.criteria)) {
        common.push('Gunakan kriteria pada INPUT.criteria sebagai acuan: pertahankan jumlah kriteria, nama, deskripsi yang diberikan, dan bobotnya. Gunakan deskriptor input sebagai petunjuk, lalu susun deskriptor skor 1-4 yang terukur dan didukung konteks sumber.');
        }
        const format = kind === 'MATERIAL'
        ? `JSON schema: {"title":"...","summary_md":"Markdown materi lengkap, gunakan sitasi [S#] pada klaim","learning_objectives":["..."],"needs_review":false,"review_reason":null}`
        : `JSON schema: {"name":"...","criteria":[{"name":"...","description":"...","weight":1,"descriptors":[{"score":1,"label":"Benchmark","descriptor":"..."},{"score":2,"label":"Milestone dasar","descriptor":"..."},{"score":3,"label":"Milestone lanjutan","descriptor":"..."},{"score":4,"label":"Capstone","descriptor":"..."}],"source_refs":["S1"]}],"needs_review":false,"review_reason":null}. Total weight seluruh kriteria harus 1.0; setiap kriteria wajib memiliki deskriptor skor 1-4.`;
        return [...common, '', format].join('\n');
    }

    private parseJson(raw: string): any {
        const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
        const start = cleaned.indexOf('{');
        const end = cleaned.lastIndexOf('}');
        if (start < 0 || end <= start) throw new BadRequestException('Provider tidak mengembalikan JSON object yang valid.');
        try { return JSON.parse(cleaned.slice(start, end + 1)); }
        catch { throw new BadRequestException('JSON dari AI tidak valid. Job akan dicoba ulang.'); }
    }

    private async saveRunChunks(runId: string, chunks: RetrievedKnowledgeChunk[]) {
        await this.db.query(`DELETE FROM ai_generation_run_chunks WHERE run_id=$1`, [runId]);
        for (const chunk of chunks) {
        await this.db.query(
            `INSERT INTO ai_generation_run_chunks (id,run_id,chunk_id,similarity,rank)
            VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,
            [randomUUID(), runId, chunk.id, chunk.similarity, chunk.rank],
        );
        }
    }

    private assertNeedsReview(output: any) {
        if (output?.needs_review === true) {
        throw new BadRequestException(`AI menandai hasil perlu ditinjau: ${String(output.review_reason ?? 'sumber belum cukup')}`);
        }
    }

    private validateSourceRefs(refs: unknown, chunks: RetrievedKnowledgeChunk[]) {
        if (!Array.isArray(refs) || refs.length === 0) throw new BadRequestException('Hasil AI wajib menyertakan source_refs.');
        const allowed = new Set(chunks.map((chunk) => `S${chunk.rank}`));
        if (refs.some((ref) => typeof ref !== 'string' || !allowed.has(ref))) {
        throw new BadRequestException('Hasil AI memuat sitasi yang tidak ada pada konteks retrieval.');
        }
    }

    private async persistMaterial(data: GenerationJobData, run: any, output: any, chunks: RetrievedKnowledgeChunk[]) {
        this.assertNeedsReview(output);
        if (typeof output.title !== 'string' || typeof output.summary_md !== 'string' || output.summary_md.trim().length < 100) {
        throw new BadRequestException('Struktur draft materi tidak memenuhi kontrak.');
        }
        const materialRefs = [...output.summary_md.matchAll(/\[S(\d+)\]/g)].map((match: RegExpMatchArray) => `S${match[1]}`);
        this.validateSourceRefs(materialRefs, chunks);
        const id = randomUUID();
        const objectives = Array.isArray(output.learning_objectives) ? output.learning_objectives : [];
        const summary = objectives.length
        ? `${output.summary_md}\n\n## Tujuan Pembelajaran\n${objectives.map((item: string) => `- ${item}`).join('\n')}`
        : output.summary_md;
        await this.db.transaction(async (manager) => {
        await manager.query(`DELETE FROM course_material_sources WHERE material_id IN (SELECT id FROM course_materials WHERE generation_run_id=$1)`, [data.runId]);
        await manager.query(`DELETE FROM course_materials WHERE generation_run_id=$1`, [data.runId]);
        await manager.query(
            `INSERT INTO course_materials (id,level_id,title,summary_md,status,origin,version,generation_run_id,created_by,created_at,updated_at)
            VALUES ($1,$2,$3,$4,'DRAFT','AI',1,$5,$6,now(),now())`,
            [id, run.level_id, output.title.slice(0, 255), summary, data.runId, data.userId],
        );
        for (const chunk of chunks) {
            await manager.query(
            `INSERT INTO course_material_sources (id,material_id,source_id,chunk_id,citation_note)
            VALUES ($1,$2,$3,$4,$5)`,
            [randomUUID(), id, chunk.source_id, chunk.id, `S${chunk.rank}`],
            );
        }
        });
    }

    private async persistRubric(data: GenerationJobData, run: any, output: any) {
        this.assertNeedsReview(output);
        if (!Array.isArray(output.criteria) || output.criteria.length < 2) throw new BadRequestException('Rubrik minimal harus memiliki dua kriteria.');
        const seedCriteria = Array.isArray(data.input.criteria) ? data.input.criteria : undefined;
        if (seedCriteria) {
        if (output.criteria.length !== seedCriteria.length) throw new BadRequestException('Jumlah kriteria hasil AI harus sama dengan jumlah kriteria input.');
        output.criteria = output.criteria.map((generated: any, index: number) => {
            const seed = seedCriteria[index] as Record<string, unknown>;
            return {
            ...generated,
            name: seed.name,
            description: seed.description ?? generated.description,
            weight: Number(seed.weight),
            };
        });
        }
        const totalWeight = output.criteria.reduce((sum: number, criterion: any) => sum + Number(criterion.weight ?? 0), 0);
        if (Math.abs(totalWeight - 1) > 0.03) throw new BadRequestException('Bobot kriteria rubrik harus berjumlah 1.0.');
        const rubricId = randomUUID();
        await this.db.transaction(async (manager) => {
        await manager.query(`DELETE FROM rubric_descriptors WHERE criterion_id IN (SELECT id FROM rubric_criteria WHERE rubric_id IN (SELECT id FROM rubrics WHERE generation_run_id=$1))`, [data.runId]);
        await manager.query(`DELETE FROM rubric_criteria WHERE rubric_id IN (SELECT id FROM rubrics WHERE generation_run_id=$1)`, [data.runId]);
        await manager.query(`DELETE FROM rubrics WHERE generation_run_id=$1`, [data.runId]);
        await manager.query(
            `INSERT INTO rubrics (id,attribute_id,level_id,rubric_type,name,version,status,origin,generation_run_id,scale_max,created_by,created_at,updated_at)
            VALUES ($1,$2,$3,$4,$5,1,'DRAFT','AI',$6,4,$7,now(),now())`,
            [rubricId, run.attribute_id, run.level_id, data.input.rubricType ?? 'SELF_ASSESSMENT', data.input.name ?? output.name, data.runId, data.userId],
        );
        for (let index = 0; index < output.criteria.length; index += 1) {
            const criterion = output.criteria[index];
            if (typeof criterion.name !== 'string' || !criterion.name.trim()) throw new BadRequestException('Nama kriteria rubrik wajib diisi.');
            this.validateSourceRefs(criterion.source_refs, (await this.getRunChunks(data.runId)));
            if (!Array.isArray(criterion.descriptors) || criterion.descriptors.length !== 4 || new Set(criterion.descriptors.map((d: any) => Number(d.score))).size !== 4 || ![1,2,3,4].every((score) => criterion.descriptors.some((d: any) => Number(d.score) === score))) throw new BadRequestException('Setiap kriteria harus memiliki tepat satu deskriptor untuk skor 1, 2, 3, dan 4.');
            const criterionId = randomUUID();
            await manager.query(
            `INSERT INTO rubric_criteria (id,rubric_id,name,description,weight,sort_order) VALUES ($1,$2,$3,$4,$5,$6)`,
            [criterionId, rubricId, criterion.name, criterion.description ?? null, Number(criterion.weight), index],
            );
            for (const descriptor of criterion.descriptors) {
            if (![1,2,3,4].includes(Number(descriptor.score)) || !descriptor.descriptor) throw new BadRequestException('Deskriptor rubrik harus memiliki skor 1-4 dan deskripsi.');
            await manager.query(
                `INSERT INTO rubric_descriptors (id,criterion_id,score,label,descriptor) VALUES ($1,$2,$3,$4,$5)`,
                [randomUUID(), criterionId, Number(descriptor.score), descriptor.label ?? null, descriptor.descriptor],
            );
            }
        }
        });
    }

    private async getRunChunks(runId: string): Promise<RetrievedKnowledgeChunk[]> {
        const rows = await this.db.query(
        `SELECT kc.id,kc.source_id,ks.title,ks.url,kc.content,rgc.similarity,rgc.rank
        FROM ai_generation_run_chunks rgc
        JOIN knowledge_chunks kc ON kc.id=rgc.chunk_id
        JOIN knowledge_sources ks ON ks.id=kc.source_id
        WHERE rgc.run_id=$1 ORDER BY rgc.rank`, [runId],
        );
        return rows.map((row: any) => ({ ...row, similarity: Number(row.similarity), rank: Number(row.rank) }));
    }

    async getRun(id: string) {
        const [run] = await this.db.query(`SELECT * FROM ai_generation_runs WHERE id=$1`, [id]);
        if (!run) throw new NotFoundException('AI generation run tidak ditemukan.');
        const sources = await this.db.query(
        `SELECT rgc.rank,rgc.similarity,kc.id AS chunk_id,kc.source_id,ks.title
        FROM ai_generation_run_chunks rgc
        JOIN knowledge_chunks kc ON kc.id=rgc.chunk_id
        JOIN knowledge_sources ks ON ks.id=kc.source_id
        WHERE rgc.run_id=$1 ORDER BY rgc.rank`, [id],
        );
        const [material] = await this.db.query(`SELECT id,title,status FROM course_materials WHERE generation_run_id=$1`, [id]);
        const [rubric] = await this.db.query(`SELECT id,name,status,version FROM rubrics WHERE generation_run_id=$1`, [id]);
        return { ...run, sources, material: material ?? null, rubric: rubric ?? null };
    }

    async listMaterials(query: any) {
        const values: unknown[] = [];
        const where: string[] = [];
        if (query.levelId) { values.push(query.levelId); where.push(`cm.level_id=$${values.length}`); }
        if (query.status) { values.push(query.status); where.push(`cm.status=$${values.length}`); }
        const rows = await this.db.query(
        `SELECT cm.*, COALESCE(json_agg(DISTINCT jsonb_build_object('source_id',cms.source_id,'source_title',ks.title,'chunk_id',cms.chunk_id,'citation_note',cms.citation_note)) FILTER (WHERE cms.id IS NOT NULL),'[]') AS sources
        FROM course_materials cm LEFT JOIN course_material_sources cms ON cms.material_id=cm.id
        LEFT JOIN knowledge_sources ks ON ks.id=cms.source_id
        ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
        GROUP BY cm.id ORDER BY cm.created_at DESC LIMIT 100`, values,
        );
        return rows;
    }

    async updateMaterial(id: string, userId: string, dto: any) {
        if (dto.title !== undefined && (typeof dto.title !== 'string' || !dto.title.trim())) throw new BadRequestException('Judul materi tidak boleh kosong.');
        if (dto.summary_md !== undefined && (typeof dto.summary_md !== 'string' || dto.summary_md.trim().length < 50)) throw new BadRequestException('Isi materi minimal 50 karakter.');
        const [current] = await this.db.query(`SELECT id,status FROM course_materials WHERE id=$1`, [id]);
        if (!current) throw new NotFoundException('Materi tidak ditemukan.');
        if (current.status !== 'DRAFT') throw new ConflictException('Hanya draft yang dapat diedit.');
        await this.db.query(`UPDATE course_materials SET title=COALESCE($2,title),summary_md=COALESCE($3,summary_md),updated_at=now() WHERE id=$1`, [id,dto.title ?? null,dto.summary_md ?? null]);
        return { id, updated: true, updated_by: userId };
    }

    async approveMaterial(id: string, adminId: string) {
        const [sourceCount] = await this.db.query(`SELECT COUNT(*)::int AS total FROM course_material_sources WHERE material_id=$1`, [id]);
        if (!sourceCount || Number(sourceCount.total) < 1) throw new ConflictException('Materi tanpa provenance sumber tidak dapat di-approve.');
        const result = await this.db.query(`UPDATE course_materials SET status='APPROVED',approved_by=$2,approved_at=now(),updated_at=now() WHERE id=$1 AND status='DRAFT' RETURNING id,status,approved_at`, [id,adminId]);
        if (!result.length) throw new ConflictException('Materi tidak ditemukan atau bukan draft.');
        return result[0];
    }

    async archiveMaterial(id: string) {
        const result = await this.db.query(`UPDATE course_materials SET status='ARCHIVED',updated_at=now() WHERE id=$1 AND status IN ('DRAFT','APPROVED') RETURNING id,status`, [id]);
        if (!result.length) throw new NotFoundException('Materi tidak ditemukan atau tidak dapat diarsipkan.');
        return result[0];
    }

    async listRubrics(query: any) {
        const values: unknown[] = [];
        const where: string[] = [];
        if (query.attributeId) { values.push(query.attributeId); where.push(`r.attribute_id=$${values.length}`); }
        if (query.levelId) { values.push(query.levelId); where.push(`r.level_id=$${values.length}`); }
        if (query.status) { values.push(query.status); where.push(`r.status=$${values.length}`); }
        return this.db.query(`SELECT r.* FROM rubrics r ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY r.created_at DESC LIMIT 100`, values);
    }

    async getRubric(id: string) {
        const [rubric] = await this.db.query(`SELECT * FROM rubrics WHERE id=$1`, [id]);
        if (!rubric) throw new NotFoundException('Rubrik tidak ditemukan.');
        const criteria = await this.db.query(
        `SELECT rc.*,COALESCE(json_agg(jsonb_build_object('score',rd.score,'label',rd.label,'descriptor',rd.descriptor) ORDER BY rd.score) FILTER (WHERE rd.id IS NOT NULL),'[]') AS descriptors
        FROM rubric_criteria rc LEFT JOIN rubric_descriptors rd ON rd.criterion_id=rc.id
        WHERE rc.rubric_id=$1 GROUP BY rc.id ORDER BY rc.sort_order`, [id],
        );
        const source_refs = rubric.generation_run_id
        ? await this.db.query(`SELECT rgc.rank,rgc.similarity,kc.id AS chunk_id,ks.id AS source_id,ks.title FROM ai_generation_run_chunks rgc JOIN knowledge_chunks kc ON kc.id=rgc.chunk_id JOIN knowledge_sources ks ON ks.id=kc.source_id WHERE rgc.run_id=$1 ORDER BY rgc.rank`, [rubric.generation_run_id])
        : [];
        return { ...rubric, criteria, source_refs };
    }

    async createRubric(userId: string, dto: any) {
        await this.assertScope(dto.attribute_id, dto.level_id);
        if (typeof dto.name !== 'string' || !dto.name.trim()) throw new BadRequestException('Nama rubrik wajib diisi.');
        if (!Array.isArray(dto.criteria) || dto.criteria.length < 2) throw new BadRequestException('Rubrik minimal memiliki dua kriteria.');
        const totalWeight = dto.criteria.reduce((sum: number, criterion: any) => sum + Number(criterion.weight ?? 0), 0);
        if (Math.abs(totalWeight - 1) > 0.03) throw new BadRequestException('Bobot seluruh kriteria harus berjumlah 1.0.');
        const id=randomUUID();
        await this.db.transaction(async (manager) => {
        await manager.query(`INSERT INTO rubrics (id,attribute_id,level_id,rubric_type,name,version,status,origin,scale_max,created_by,created_at,updated_at) VALUES ($1,$2,$3,$4,$5,1,'DRAFT','MANUAL',$6,$7,now(),now())`, [id,dto.attribute_id,dto.level_id,dto.rubric_type ?? 'SELF_ASSESSMENT',dto.name,dto.scale_max ?? 4,userId]);
        for (let i=0;i<(dto.criteria ?? []).length;i+=1) {
            const c=dto.criteria[i];
            if (!Array.isArray(c.descriptors) || c.descriptors.length !== 4 || new Set(c.descriptors.map((d: any) => Number(d.score))).size !== 4 || ![1,2,3,4].every((score) => c.descriptors.some((d: any) => Number(d.score) === score))) throw new BadRequestException('Setiap kriteria harus memiliki deskriptor skor 1-4.');
            const cid=randomUUID();
            await manager.query(`INSERT INTO rubric_criteria (id,rubric_id,name,description,weight,sort_order) VALUES ($1,$2,$3,$4,$5,$6)`, [cid,id,c.name,c.description ?? null,c.weight ?? 1/(dto.criteria.length || 1),i]);
            for (const d of c.descriptors ?? []) await manager.query(`INSERT INTO rubric_descriptors (id,criterion_id,score,label,descriptor) VALUES ($1,$2,$3,$4,$5)`, [randomUUID(),cid,d.score,d.label ?? null,d.descriptor]);
        }
        });
        return { id,status:'DRAFT',version:1 };
    }

    async updateRubric(id: string, dto: any) {
        const [row] = await this.db.query(`SELECT id,status FROM rubrics WHERE id=$1`, [id]);
        if (!row) throw new NotFoundException('Rubrik tidak ditemukan.');
        if (row.status !== 'DRAFT') throw new ConflictException('Hanya rubrik draft yang dapat diedit.');
        if (dto.criteria !== undefined && (!Array.isArray(dto.criteria) || dto.criteria.length < 2)) throw new BadRequestException('Rubrik minimal memiliki dua kriteria.');
        if (Array.isArray(dto.criteria)) {
        const weight = dto.criteria.reduce((sum: number, criterion: any) => sum + Number(criterion.weight ?? 0), 0);
        if (Math.abs(weight - 1) > 0.03) throw new BadRequestException('Bobot seluruh kriteria harus berjumlah 1.0.');
        }
        await this.db.transaction(async (manager) => {
        await manager.query(`UPDATE rubrics SET name=COALESCE($2,name),rubric_type=COALESCE($3,rubric_type),updated_at=now() WHERE id=$1`, [id,dto.name ?? null,dto.rubric_type ?? null]);
        if (Array.isArray(dto.criteria)) {
            await manager.query(`DELETE FROM rubric_descriptors WHERE criterion_id IN (SELECT id FROM rubric_criteria WHERE rubric_id=$1)`, [id]);
            await manager.query(`DELETE FROM rubric_criteria WHERE rubric_id=$1`, [id]);
            for (let i=0;i<dto.criteria.length;i+=1) {
            const criterion=dto.criteria[i];
            if (typeof criterion.name !== 'string' || !criterion.name.trim()) throw new BadRequestException('Nama kriteria rubrik wajib diisi.');
            if (!Array.isArray(criterion.descriptors) || criterion.descriptors.length !== 4 || new Set(criterion.descriptors.map((d: any) => Number(d.score))).size !== 4 || ![1,2,3,4].every((score) => criterion.descriptors.some((d: any) => Number(d.score) === score))) throw new BadRequestException('Setiap kriteria harus memiliki deskriptor skor 1-4.');
            const criterionId=randomUUID();
            await manager.query(`INSERT INTO rubric_criteria (id,rubric_id,name,description,weight,sort_order) VALUES ($1,$2,$3,$4,$5,$6)`, [criterionId,id,criterion.name,criterion.description ?? null,Number(criterion.weight),i]);
            for (const descriptor of criterion.descriptors) await manager.query(`INSERT INTO rubric_descriptors (id,criterion_id,score,label,descriptor) VALUES ($1,$2,$3,$4,$5)`, [randomUUID(),criterionId,Number(descriptor.score),descriptor.label ?? null,descriptor.descriptor]);
            }
        }
        });
        return { id,updated:true };
    }

    async approveRubric(id: string, adminId: string) {
        const [rubric] = await this.db.query(`SELECT id,attribute_id,level_id,version,status FROM rubrics WHERE id=$1`, [id]);
        if (!rubric || rubric.status !== 'DRAFT') throw new ConflictException('Rubrik tidak ditemukan atau bukan draft.');
        const [validation] = await this.db.query(
        `SELECT COUNT(DISTINCT rc.id)::int AS criteria_count,
                COUNT(DISTINCT rc.id) FILTER (WHERE COALESCE(descriptor_counts.total,0) <> 4)::int AS invalid_criteria,
                COALESCE(SUM(rc.weight),0)::float AS total_weight
        FROM rubric_criteria rc
        LEFT JOIN (SELECT criterion_id,COUNT(*)::int AS total FROM rubric_descriptors GROUP BY criterion_id) descriptor_counts ON descriptor_counts.criterion_id=rc.id
        WHERE rc.rubric_id=$1`, [id],
        );
        if (Number(validation.criteria_count) < 2 || Number(validation.invalid_criteria) > 0 || Math.abs(Number(validation.total_weight) - 1) > 0.03) {
        throw new ConflictException('Rubrik harus memiliki minimal dua kriteria, empat deskriptor per kriteria, dan total bobot 1.0.');
        }
        await this.db.transaction(async (manager) => {
        await manager.query(`UPDATE rubrics SET status='ARCHIVED',updated_at=now() WHERE attribute_id=$1 AND level_id=$2 AND rubric_type=(SELECT rubric_type FROM rubrics WHERE id=$3) AND status='APPROVED'`, [rubric.attribute_id,rubric.level_id,id]);
        await manager.query(`UPDATE rubrics SET status='APPROVED',approved_by=$2,approved_at=now(),updated_at=now() WHERE id=$1`, [id,adminId]);
        });
        return { id,status:'APPROVED',version:rubric.version };
    }

    async newRubricVersion(id: string, userId: string) {
        const source = await this.getRubric(id);
        if (source.status !== 'APPROVED') throw new ConflictException('Versi baru hanya dapat dibuat dari rubrik yang sudah disetujui.');
        const nextId=randomUUID();
        await this.db.transaction(async (manager) => {
        await manager.query(`INSERT INTO rubrics (id,attribute_id,level_id,rubric_type,name,version,status,origin,scale_max,created_by,created_at,updated_at) VALUES ($1,$2,$3,$4,$5,$6,'DRAFT','MANUAL',$7,$8,now(),now())`, [nextId,source.attribute_id,source.level_id,source.rubric_type,source.name,Number(source.version ?? 1)+1,source.scale_max ?? 4,userId]);
        for (const c of source.criteria) {
            const cid=randomUUID();
            await manager.query(`INSERT INTO rubric_criteria (id,rubric_id,name,description,weight,sort_order) VALUES ($1,$2,$3,$4,$5,$6)`, [cid,nextId,c.name,c.description,c.weight,c.sort_order]);
            for (const d of c.descriptors) await manager.query(`INSERT INTO rubric_descriptors (id,criterion_id,score,label,descriptor) VALUES ($1,$2,$3,$4,$5)`, [randomUUID(),cid,d.score,d.label,d.descriptor]);
        }
        });
        return { id:nextId,status:'DRAFT',version:Number(source.version ?? 1)+1 };
    }

    async archiveRubric(id: string) {
        const result=await this.db.query(`UPDATE rubrics SET status='ARCHIVED',updated_at=now() WHERE id=$1 AND status IN ('DRAFT','APPROVED') RETURNING id,status`,[id]);
        if (!result.length) throw new NotFoundException('Rubrik tidak ditemukan atau tidak dapat diarsipkan.');
        return result[0];
    }

    private async getLevel(levelId: string) {
        const rows = await this.db.query(`SELECT id,attribute_id FROM attribute_levels WHERE id=$1`, [levelId]);
        if (!rows.length || !rows[0].attribute_id) throw new NotFoundException('Level atau attribute level tidak ditemukan.');
        return rows;
    }

    private async assertScope(attributeId: string, levelId: string) {
        const [level] = await this.getLevel(levelId);
        if (level.attribute_id !== attributeId) throw new BadRequestException('Level tidak sesuai dengan attribute.');
    }

    private buildRubricQuery(dto: GenerateRubricDto): string {
        const criterionDetails = (dto.criteria ?? []).flatMap((criterion) => [
        criterion.name,
        criterion.description,
        ...criterion.descriptors.map((descriptor) => descriptor.descriptor),
        ]);
        return [dto.name, ...criterionDetails].filter(Boolean).join('\n');
    }

    private validateRubricSeed(dto: GenerateRubricDto) {
        if (!dto.criteria) {
        if (!dto.query?.trim()) throw new BadRequestException('Isi query atau criteria sebagai acuan RAG.');
        return;
        }
        const totalWeight = dto.criteria.reduce((sum, criterion) => sum + Number(criterion.weight), 0);
        if (Math.abs(totalWeight - 1) > 0.03) throw new BadRequestException('Bobot seluruh kriteria harus berjumlah 1.0.');
        for (const criterion of dto.criteria) {
        if (!criterion.name.trim()) throw new BadRequestException('Nama kriteria rubrik wajib diisi.');
        const scores = criterion.descriptors.map((descriptor) => Number(descriptor.score));
        if (new Set(scores).size !== 4 || ![1, 2, 3, 4].every((score) => scores.includes(score))) {
            throw new BadRequestException('Setiap kriteria harus memiliki tepat satu deskriptor untuk skor 1, 2, 3, dan 4.');
        }
        if (criterion.descriptors.some((descriptor) => !descriptor.descriptor.trim())) {
            throw new BadRequestException('Deskriptor rubrik tidak boleh kosong.');
        }
        }
    }

    private async markFailed(runId: string, error: unknown) {
        await this.db.query(`UPDATE ai_generation_runs SET status='FAILED',error_message=$2 WHERE id=$1`, [runId,error instanceof Error ? error.message.slice(0,2000) : 'Queue failed']).catch(()=>undefined);
    }
}
