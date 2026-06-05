-- ============================================================
-- LAYER 1: RESEARCH PAPERS
-- Academic and agricultural research papers ingestion
-- ============================================================

-- Research papers database
CREATE TABLE IF NOT EXISTS research_papers (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title               TEXT NOT NULL,
    authors             TEXT[] DEFAULT '{}',
    abstract            TEXT,
    publication_date    DATE,
    journal             VARCHAR(300),
    doi                 VARCHAR(100),
    url                 TEXT,
    category            VARCHAR(50),
    crop_types          TEXT[] DEFAULT '{}',
    disease_types       TEXT[] DEFAULT '{}',
    key_findings        TEXT,
    recommendations     TEXT,
    confidence_score    DECIMAL(5,2),
    is_verified         BOOLEAN DEFAULT FALSE,
    citation_count      INTEGER DEFAULT 0,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_papers_crop ON research_papers USING gin(crop_types);
CREATE INDEX idx_papers_disease ON research_papers USING gin(disease_types);
CREATE INDEX idx_papers_date ON research_papers(publication_date DESC);
CREATE INDEX idx_papers_confidence ON research_papers(confidence_score DESC);

-- Paper embeddings for RAG (vector search)
CREATE TABLE IF NOT EXISTS paper_embeddings (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    paper_id            UUID NOT NULL REFERENCES research_papers(id),
    embedding           vector(1536),
    content_type        VARCHAR(50) DEFAULT 'abstract',
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_embeddings_paper ON paper_embeddings(paper_id);
CREATE INDEX idx_embeddings_vector ON paper_embeddings USING ivfflat (embedding vector_cosine_ops);