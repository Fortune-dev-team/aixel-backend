import { KnowledgeBaseService } from './knowledge-base.service';

describe('KnowledgeBaseService', () => {
    const service = Object.create(KnowledgeBaseService.prototype) as KnowledgeBaseService;

    it('splits extracted text into overlapping chunks', () => {
        const input = 'A'.repeat(7000);
        const chunks = (service as any).chunkText(input) as string[];
        expect(chunks.length).toBeGreaterThan(1);
        expect(chunks[0].length).toBeLessThanOrEqual(3000);
        expect(chunks[1].length).toBeGreaterThan(0);
        expect(chunks[0].slice(-350)).toBe(chunks[1].slice(0, 350));
    });

    it('reranks full-text results by lexical score plus term overlap and respects topK', () => {
        const candidates = [
        { id: '1', source_id: 's1', title: 'A', url: null, content: 'database indexing query planner', similarity: 0.82 },
        { id: '2', source_id: 's2', title: 'B', url: null, content: 'unrelated cooking recipe ingredients', similarity: 0.84 },
        { id: '3', source_id: 's3', title: 'C', url: null, content: 'database query optimization indexing', similarity: 0.80 },
        ];
        const ranked = (service as any).rerankChunks('database query indexing', candidates, 2);
        expect(ranked).toHaveLength(2);
        expect(ranked[0].id).toBe('1');
        expect(ranked[0].rank).toBe(1);
    });
});
