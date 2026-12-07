-- RAG retrieval uses PostgreSQL full-text search, so pgvector is optional.
-- The index matches the expression used by KnowledgeBaseService.retrieve.
CREATE INDEX IF NOT EXISTS "knowledge_chunks_content_fts_idx"
ON "knowledge_chunks"
USING GIN (to_tsvector('simple', coalesce("content", '')));
