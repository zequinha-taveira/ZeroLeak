-- ZeroLeak Database Initialization
-- Creates tables for blob metadata (content is always encrypted client-side)

-- Enable pgvector extension for future AI features
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Blob metadata (server never sees content)
CREATE TABLE IF NOT EXISTS blobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- User ownership (hashed user ID for anonymity)
    owner_hash CHAR(64) NOT NULL,
    
    -- Encrypted metadata blob (only client can decrypt)
    metadata_blob BYTEA,
    
    -- Server-side tracking (no sensitive info)
    size_bytes BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    
    -- Integrity
    content_hash CHAR(64) NOT NULL,  -- BLAKE3 hash of ciphertext
    
    -- Access control
    is_public BOOLEAN NOT NULL DEFAULT FALSE,
    access_count INTEGER NOT NULL DEFAULT 0
);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_blobs_owner ON blobs(owner_hash);
CREATE INDEX IF NOT EXISTS idx_blobs_created ON blobs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_blobs_expires ON blobs(expires_at) WHERE expires_at IS NOT NULL;

-- Share links (zero-knowledge - decryption key is in URL fragment)
CREATE TABLE IF NOT EXISTS share_links (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    blob_id UUID NOT NULL REFERENCES blobs(id) ON DELETE CASCADE,
    
    -- Link identifier (public part of the share URL)
    link_token CHAR(32) UNIQUE NOT NULL,
    
    -- Access control
    max_downloads INTEGER,
    download_count INTEGER NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ,
    
    -- Tracking
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_share_links_token ON share_links(link_token);
CREATE INDEX IF NOT EXISTS idx_share_links_blob ON share_links(blob_id);

-- Usage quotas per user
CREATE TABLE IF NOT EXISTS quotas (
    owner_hash CHAR(64) PRIMARY KEY,
    storage_used_bytes BIGINT NOT NULL DEFAULT 0,
    storage_limit_bytes BIGINT NOT NULL DEFAULT 5368709120,  -- 5 GB default
    blob_count INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger
CREATE TRIGGER trigger_blobs_updated_at
    BEFORE UPDATE ON blobs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

-- Log message
DO $$
BEGIN
    RAISE NOTICE 'ZeroLeak database initialized successfully';
END $$;
