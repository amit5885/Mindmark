-- Enable pgvector, used later to store embeddings for "ask AI about your cards".
-- IF NOT EXISTS makes this safe on databases where it is already enabled.
CREATE EXTENSION IF NOT EXISTS vector;
