import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { basename } from 'node:path';
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';
import { DataSource } from 'typeorm';

import { AiProviderService } from '../../ai/providers/ai-provider.service';
import { ObjectStorageService } from '../../storage/object-storage.service';
import { SearchKnowledgeDto } from './dto/search-knowledge.dto';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
]);
const CHUNK_SIZE = 3_000;
const CHUNK_OVERLAP = 350;
const MAX_FILE_SIZE = 10 * 1024 * 1024;

interface KnowledgeSourceRow {
  id: string;
  file_key: string;
  file_mime: string;
  attribute_id: string;
  level_id: string;
  ingestion_status: string;
}

interface RetrievedKnowledgeChunkRow {
  id: string;
  source_id: string;
  title: string | null;
  url: string | null;
  content: string;
  similarity: number | string;
}

export interface RetrievedKnowledgeChunk {
  id: string;
  source_id: string;
  title: string;
  url: string | null;
  content: string;
  similarity: number;
  rerank_score?: number;
  rank: number;
}

@Injectable()
export class KnowledgeBaseService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly ai: AiProviderService,
    private readonly storage: ObjectStorageService,
  ) {}

  async uploadDocument(input: {
    file: Express.Multer.File;
    title: string;
    attributeId: string;
    levelId: string;
    userId: string;
    queueIngestion: (sourceId: string) => Promise<void>;
  }) {
    const { file } = input;

    if (!input.title?.trim() || input.title.trim().length > 255) {
      throw new BadRequestException(
        'Judul sumber wajib diisi dan maksimal 255 karakter.',
      );
    }
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new UnsupportedMediaTypeException(
        'Hanya PDF, DOCX, dan TXT yang didukung.',
      );
    }
    if (!file.buffer?.length) {
      throw new BadRequestException('File kosong.');
    }
    if (file.buffer.length > MAX_FILE_SIZE) {
      throw new BadRequestException('Ukuran file maksimum 10 MB.');
    }
    if (
      file.mimetype === 'application/pdf' &&
      file.buffer.subarray(0, 5).toString() !== '%PDF-'
    ) {
      throw new BadRequestException('Signature file PDF tidak valid.');
    }
    if (
      file.mimetype ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' &&
      file.buffer.subarray(0, 2).toString('hex') !== '504b'
    ) {
      throw new BadRequestException('Signature file DOCX tidak valid.');
    }
    if (file.mimetype === 'text/plain' && file.buffer.includes(0)) {
      throw new BadRequestException(
        'File TXT mengandung byte null yang tidak valid.',
      );
    }

    await this.validateScope(input.attributeId, input.levelId);

    const sourceId = randomUUID();
    const safeName = basename(file.originalname)
      .replace(/[^\w.-]+/g, '_')
      .slice(0, 180);
    const fileKey = `knowledge/${sourceId}/${safeName}`;

    await this.storage.put(fileKey, file.buffer, file.mimetype);

    try {
      await this.dataSource.query(
        `INSERT INTO knowledge_sources
          (id, attribute_id, level_id, title, source_type, origin, file_key,
           file_mime, status, ingestion_status, uploaded_by, created_at, updated_at)
         VALUES ($1,$2,$3,$4,'FILE',$5,$6,$7,'PENDING','QUEUED',$8,now(),now())`,
        [
          sourceId,
          input.attributeId,
          input.levelId,
          input.title.trim(),
          safeName,
          fileKey,
          file.mimetype,
          input.userId,
        ],
      );
      await input.queueIngestion(sourceId);
    } catch (error) {
      await this.dataSource.query(
        `UPDATE knowledge_sources
         SET ingestion_status='FAILED', updated_at=now()
         WHERE id=$1`,
        [sourceId],
      );
      throw error;
    }

    return { id: sourceId, status: 'PENDING', ingestion_status: 'QUEUED' };
  }

  async requeueIngestion(
    sourceId: string,
    queueIngestion: (sourceId: string) => Promise<void>,
  ) {
    const [source] = (await this.dataSource.query(
      `SELECT id, ingestion_status
       FROM knowledge_sources
       WHERE id=$1 AND deleted_at IS NULL`,
      [sourceId],
    )) as Array<Pick<KnowledgeSourceRow, 'id' | 'ingestion_status'>>;

    if (!source) {
      throw new NotFoundException('Knowledge source tidak ditemukan.');
    }
    if (source.ingestion_status === 'PROCESSING') {
      throw new ConflictException('Sumber sedang diproses.');
    }

    await this.dataSource.query(
      `UPDATE knowledge_sources
       SET ingestion_status='QUEUED', updated_at=now()
       WHERE id=$1`,
      [sourceId],
    );
    await queueIngestion(sourceId);

    return { id: sourceId, ingestion_status: 'QUEUED' };
  }

  async processIngestion(sourceId: string): Promise<void> {
    const [source] = (await this.dataSource.query(
      `SELECT id, file_key, file_mime, attribute_id, level_id, ingestion_status
       FROM knowledge_sources
       WHERE id=$1 AND deleted_at IS NULL`,
      [sourceId],
    )) as KnowledgeSourceRow[];

    if (!source) {
      throw new NotFoundException('Knowledge source tidak ditemukan.');
    }

    await this.dataSource.query(
      `UPDATE knowledge_sources
       SET ingestion_status='PROCESSING', ingestion_error=NULL, updated_at=now()
       WHERE id=$1`,
      [sourceId],
    );

    try {
      const file = await this.storage.get(source.file_key);
      const text = await this.extractText(file, source.file_mime);
      const chunks = this.chunkText(text);
      if (!chunks.length) {
        throw new Error('Dokumen tidak mengandung teks yang dapat diekstrak.');
      }

      await this.dataSource.transaction(async (manager) => {
        await manager.query(`DELETE FROM knowledge_chunks WHERE source_id=$1`, [
          sourceId,
        ]);

        for (let index = 0; index < chunks.length; index += 1) {
          const content = chunks[index];
          await manager.query(
            `INSERT INTO knowledge_chunks
              (id, source_id, attribute_id, level_id, chunk_index, content,
               token_count, embedding, embedding_model, metadata, created_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,NULL,$8,$9::jsonb,now())`,
            [
              randomUUID(),
              sourceId,
              source.attribute_id,
              source.level_id,
              index,
              content,
              Math.ceil(content.length / 4),
              'postgres-full-text-v1',
              JSON.stringify({
                extraction: 'pdf-docx-txt',
                chunker: 'char-overlap-v1', retrieval: 'postgres-full-text',
              }),
            ],
          );
        }

        await manager.query(
          `UPDATE knowledge_sources
           SET ingestion_status='READY', ingestion_error=NULL, updated_at=now()
           WHERE id=$1`,
          [sourceId],
        );
      });
    } catch (error) {
      await this.dataSource.query(
        `UPDATE knowledge_sources
         SET ingestion_status='FAILED', ingestion_error=$2, updated_at=now()
         WHERE id=$1`,
        [
          sourceId,
          error instanceof Error
            ? error.message.slice(0, 1500)
            : 'Ingestion gagal',
        ],
      );
      throw error;
    }
  }

  async retrieve(dto: SearchKnowledgeDto): Promise<RetrievedKnowledgeChunk[]> {
    const candidateLimit = Math.min((dto.topK ?? 5) * 4, 40);
    const searchQuery = this.buildSearchQuery(dto.query);
    let rows = (await this.dataSource.query(
      `SELECT kc.id, kc.source_id, ks.title, ks.url, kc.content,
              ts_rank_cd(
                to_tsvector('simple', coalesce(kc.content, '')),
                websearch_to_tsquery('simple', $1),
                32
              )::float AS similarity
       FROM knowledge_chunks kc
       INNER JOIN knowledge_sources ks ON ks.id=kc.source_id
       WHERE ks.deleted_at IS NULL
         AND ks.status='ACTIVE'
         AND ks.verified_at IS NOT NULL
         AND ks.ingestion_status='READY'
         AND ks.attribute_id=$2
         AND ks.level_id=$3
         AND to_tsvector('simple', coalesce(kc.content, '')) @@ websearch_to_tsquery('simple', $1)
       ORDER BY similarity DESC, kc.chunk_index ASC
       LIMIT $4`,
      [
        searchQuery,
        dto.attributeId,
        dto.levelId,
        candidateLimit,
      ],
    )) as RetrievedKnowledgeChunkRow[];

    // A scoped fallback keeps RAG useful when the question uses different
    // wording from the source. It never leaves the selected attribute/level.
    if (!rows.length) {
      rows = (await this.dataSource.query(
        `SELECT kc.id, kc.source_id, ks.title, ks.url, kc.content, 0::float AS similarity
         FROM knowledge_chunks kc
         INNER JOIN knowledge_sources ks ON ks.id=kc.source_id
         WHERE ks.deleted_at IS NULL
           AND ks.status='ACTIVE'
           AND ks.verified_at IS NOT NULL
           AND ks.ingestion_status='READY'
           AND ks.attribute_id=$1
           AND ks.level_id=$2
         ORDER BY kc.chunk_index ASC
         LIMIT $3`,
        [dto.attributeId, dto.levelId, candidateLimit],
      )) as RetrievedKnowledgeChunkRow[];
    }

    const candidates = rows
      .map((row) => ({
        ...row,
        title: row.title ?? 'Untitled source',
        similarity: Number(row.similarity),
      }))
      .filter((row) => Number.isFinite(row.similarity));

    return this.rerankChunks(dto.query, candidates, dto.topK ?? 5);
  }

  private rerankChunks(
    query: string,
    candidates: Array<Omit<RetrievedKnowledgeChunk, 'rank' | 'rerank_score'>>,
    topK: number,
  ): RetrievedKnowledgeChunk[] {
    const terms = new Set(
      query.toLocaleLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [],
    );

    return candidates
      .map((chunk) => {
        const contentTerms = new Set(
          `${chunk.title} ${chunk.content}`.toLocaleLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [],
        );
        const overlap = terms.size
          ? [...terms].filter((term) => contentTerms.has(term)).length /
            terms.size
          : 0;
        return {
          ...chunk,
          rerank_score: Number(
            (chunk.similarity * 0.7 + overlap * 0.3).toFixed(6),
          ),
        };
      })
      .sort((a, b) => b.rerank_score - a.rerank_score)
      .slice(0, topK)
      .map((chunk, index) => ({ ...chunk, rank: index + 1 }));
  }

  private buildSearchQuery(query: string): string {
    const ignored = new Set([
      'buat', 'soal', 'assessment', 'untuk', 'dengan', 'yang', 'dan',
      'atau', 'pada', 'dari', 'level', 'materi', 'tentang', 'aixel',
    ]);
    const terms = query.match(/[\p{L}\p{N}]{3,}/gu) ?? [];
    const focused = terms.filter((term) => !ignored.has(term.toLocaleLowerCase()));
    return (focused.length ? focused : terms).join(' ') || query;
  }

  async searchAndAnswer(dto: SearchKnowledgeDto, userId: string) {
    const startedAt = Date.now();
    const runId = randomUUID();
    const inputHash = createHash('sha256').update(dto.query).digest('hex');

    try {
      const chunks = await this.retrieve(dto);
      if (!chunks.length) {
        const answer =
          'Saya belum menemukan sumber terverifikasi yang cukup relevan untuk menjawab pertanyaan ini.';
        await this.saveRagRun({
          runId,
          userId,
          dto,
          inputHash,
          answer,
          chunks,
          confidence: 0,
          durationMs: Date.now() - startedAt,
        });
        return { runId, answer, confidence: 0, abstained: true, citations: [] };
      }

      const context = chunks
        .map(
          (chunk) =>
            `[S${chunk.rank}] source_id=${chunk.source_id}; chunk_id=${chunk.id}; title=${chunk.title}\n${chunk.content}`,
        )
        .join('\n\n');
      const prompt = [
        'Anda adalah asisten pembelajaran AIXEL.',
        'Jawab hanya menggunakan CONTEXT. Jangan memakai pengetahuan luar atau mengarang fakta.',
        'Setiap klaim faktual harus menyertakan sitasi [S1], [S2], dan seterusnya.',
        'Jika konteks tidak cukup, katakan secara eksplisit bahwa sumber belum cukup dan jangan menebak.',
        'Balas dalam Bahasa Indonesia dengan struktur ringkas dan jelas.',
        '',
        '<CONTEXT>',
        context,
        '</CONTEXT>',
        '',
        `Pertanyaan: ${dto.query}`,
      ].join('\n');

      const generated = await this.ai.generate(prompt);
      const citedRanks = [...generated.text.matchAll(/\[S(\d+)\]/g)].map(
        (match) => Number(match[1]),
      );
      const validCitations =
        citedRanks.length > 0 &&
        citedRanks.every((rank) => chunks.some((chunk) => chunk.rank === rank));
      const averageSimilarity =
        chunks.reduce((sum, chunk) => sum + chunk.similarity, 0) /
        chunks.length;
      const confidence = Number(
        (
          Math.max(0, Math.min(1, averageSimilarity)) *
          (validCitations ? 1 : 0.65)
        ).toFixed(4),
      );
      const answer = validCitations
        ? generated.text
        : 'Saya belum dapat memberikan jawaban yang dapat diverifikasi dari sumber yang ditemukan. Mohon lengkapi atau verifikasi sumber knowledge base.';
      const abstained = !validCitations;

      await this.saveRagRun({
        runId,
        userId,
        dto,
        inputHash,
        answer,
        chunks,
        confidence,
        durationMs: Date.now() - startedAt,
        provider: generated.provider,
        model: generated.model,
      });

      return {
        runId,
        answer,
        confidence,
        abstained,
        citations: abstained
          ? []
          : chunks.map((chunk) => ({
              ref: `S${chunk.rank}`,
              sourceId: chunk.source_id,
              chunkId: chunk.id,
              title: chunk.title,
              url: chunk.url,
              excerpt: chunk.content.slice(0, 500),
              similarity: chunk.similarity,
            })),
      };
    } catch (error) {
      await this.dataSource.query(
        `INSERT INTO ai_runs
          (id,run_type,status,input_hash,error_message,created_by,duration_ms,completed_at)
         VALUES ($1,'RAG_QUERY','FAILED',$2,$3,$4,$5,now())`,
        [
          runId,
          inputHash,
          error instanceof Error
            ? error.message.slice(0, 1500)
            : 'RAG query failed',
          userId,
          Date.now() - startedAt,
        ],
      );
      throw error;
    }
  }

  private async saveRagRun(input: {
    runId: string;
    userId: string;
    dto: SearchKnowledgeDto;
    inputHash: string;
    answer: string;
    chunks: RetrievedKnowledgeChunk[];
    confidence: number;
    durationMs: number;
    provider?: string;
    model?: string;
  }) {
    await this.dataSource.query(
      `INSERT INTO ai_runs
        (id,run_type,status,provider,model,attribute_id,level_id,input_hash,
         output_json,source_chunk_ids,confidence,duration_ms,created_by,created_at,completed_at)
       VALUES ($1,'RAG_QUERY','COMPLETED',$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,now(),now())`,
      [
        input.runId,
        input.provider ?? this.ai.llmProviderName(),
        input.model ?? this.ai.llmModelName(),
        input.dto.attributeId,
        input.dto.levelId,
        input.inputHash,
        JSON.stringify({ answer: input.answer }),
        input.chunks.map((chunk) => chunk.id),
        input.confidence,
        input.durationMs,
        input.userId,
      ],
    );
  }

  async verifySource(id: string, adminId: string) {
    const [source] = await this.dataSource.query(
      `SELECT id, ingestion_status
       FROM knowledge_sources
       WHERE id=$1 AND deleted_at IS NULL`,
      [id],
    );
    if (!source) {
      throw new NotFoundException('Knowledge source tidak ditemukan.');
    }
    if (source.ingestion_status !== 'READY') {
      throw new ConflictException(
        'Sumber hanya dapat diverifikasi setelah ingestion READY.',
      );
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.query(
        `UPDATE knowledge_sources
         SET status='ACTIVE', verified_at=now(), verified_by=$2, updated_at=now()
         WHERE id=$1`,
        [id, adminId],
      );
      await manager.query(
        `INSERT INTO audit_logs
          (id,actor_id,action,entity_type,entity_id,after_data,reason,created_at)
         VALUES ($1,$2,'KNOWLEDGE_SOURCE_VERIFIED','knowledge_source',$3,$4::jsonb,
                 'Admin verified source for RAG retrieval',now())`,
        [
          randomUUID(),
          adminId,
          id,
          JSON.stringify({ status: 'ACTIVE', ingestion_status: 'READY' }),
        ],
      );
    });

    return { id, status: 'ACTIVE', verified: true };
  }

  async getSourceStatus(id: string) {
    const [source] = await this.dataSource.query(
      `SELECT id,title,source_type,origin,url,attribute_id,level_id,status,
              ingestion_status,ingestion_error,link_status,verified_at,verified_by,
              created_at,updated_at
       FROM knowledge_sources
       WHERE id=$1 AND deleted_at IS NULL`,
      [id],
    );
    if (!source) {
      throw new NotFoundException('Knowledge source tidak ditemukan.');
    }
    return source;
  }

  async listChunks(sourceId: string) {
    const [source] = await this.dataSource.query(
      `SELECT id
       FROM knowledge_sources
       WHERE id=$1 AND deleted_at IS NULL`,
      [sourceId],
    );
    if (!source) {
      throw new NotFoundException('Knowledge source tidak ditemukan.');
    }

    return this.dataSource.query(
      `SELECT id,chunk_index,content,token_count,embedding_model,metadata,created_at
       FROM knowledge_chunks
       WHERE source_id=$1
       ORDER BY chunk_index ASC`,
      [sourceId],
    );
  }

  async getAiRun(id: string) {
    const [run] = await this.dataSource.query(
      `SELECT id,run_type,status,provider,model,attribute_id,level_id,output_json,
              source_chunk_ids,confidence,error_message,duration_ms,created_at,completed_at
       FROM ai_runs
       WHERE id=$1`,
      [id],
    );
    if (!run) {
      throw new NotFoundException('AI run tidak ditemukan.');
    }
    return run;
  }

  private async validateScope(attributeId: string, levelId: string) {
    const [level] = await this.dataSource.query(
      `SELECT id,attribute_id FROM attribute_levels WHERE id=$1`,
      [levelId],
    );
    if (!level) {
      throw new BadRequestException('Level tidak ditemukan.');
    }
    if (level.attribute_id !== attributeId) {
      throw new BadRequestException('Level tidak sesuai dengan attribute.');
    }

    const [attribute] = await this.dataSource.query(
      `SELECT id FROM attributes WHERE id=$1`,
      [attributeId],
    );
    if (!attribute) {
      throw new BadRequestException('Attribute tidak ditemukan.');
    }
  }

  private async extractText(buffer: Buffer, mimeType: string): Promise<string> {
    if (mimeType === 'text/plain') {
      return buffer.toString('utf8');
    }
    if (mimeType === 'application/pdf') {
      const parser = new PDFParse({ data: buffer });
      try {
        return (await parser.getText()).text ?? '';
      } finally {
        await parser.destroy();
      }
    }
    if (
      mimeType ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {
      return (await mammoth.extractRawText({ buffer })).value;
    }
    throw new UnsupportedMediaTypeException('Tipe dokumen tidak didukung.');
  }

  private chunkText(text: string): string[] {
    const normalized = text
      .replace(/\r/g, '')
      .replace(/[\t ]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (!normalized) {
      return [];
    }

    const chunks: string[] = [];
    let start = 0;
    while (start < normalized.length) {
      let end = Math.min(start + CHUNK_SIZE, normalized.length);
      if (end < normalized.length) {
        const boundary = normalized.lastIndexOf('\n', end);
        if (boundary > start + Math.floor(CHUNK_SIZE * 0.65)) {
          end = boundary;
        }
      }

      const value = normalized.slice(start, end).trim();
      if (value) {
        chunks.push(value);
      }
      if (end >= normalized.length) {
        break;
      }
      start = Math.max(end - CHUNK_OVERLAP, start + 1);
    }

    return chunks;
  }
}
