import { AiGenerationService } from './ai-generation.service';

describe('AiGenerationService JSON contract', () => {
    const service = Object.create(AiGenerationService.prototype) as AiGenerationService;

    it('parses a JSON object returned by the provider', () => {
        const parsed = (service as any).parseJson('```json\n{"title":"Materi","needs_review":false}\n```');
        expect(parsed.title).toBe('Materi');
        expect(parsed.needs_review).toBe(false);
    });

    it('rejects invalid provider output', () => {
        expect(() => (service as any).parseJson('not json')).toThrow();
    });

    it('rejects citations that are not present in the retrieval context', () => {
        expect(() => (service as any).validateSourceRefs(['S9'], [{ rank: 1 }])).toThrow();
    });
});
