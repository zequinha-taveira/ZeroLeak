//! SSE Search Index implementation
//!
//! Stores encrypted search tokens indexed to blob IDs.
//! The server only sees opaque tokens - it cannot derive the original keywords.

use sqlx::PgPool;
use super::{SseStorage, SseError};
use async_trait::async_trait;

/// A search token (HMAC of keyword with user's key)
#[derive(Debug, Clone)]
pub struct SearchToken(pub String);

impl SearchToken {
    pub fn new(token: String) -> Self {
        Self(token)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// PostgreSQL-backed search index
pub struct SearchIndex {
    pool: PgPool,
}

impl SearchIndex {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }

    /// Ensure the search index table exists
    pub async fn ensure_table(&self) -> Result<(), SseError> {
        sqlx::query(
            r#"
            CREATE TABLE IF NOT EXISTS search_index (
                id SERIAL PRIMARY KEY,
                owner_hash CHAR(64) NOT NULL,
                token CHAR(64) NOT NULL,
                blob_id UUID NOT NULL REFERENCES blobs(id) ON DELETE CASCADE,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                UNIQUE(owner_hash, token, blob_id)
            );
            
            CREATE INDEX IF NOT EXISTS idx_search_owner_token 
            ON search_index(owner_hash, token);
            "#,
        )
        .execute(&self.pool)
        .await?;

        Ok(())
    }
}

#[async_trait]
impl SseStorage for SearchIndex {
    async fn add_token(&self, owner_hash: &str, token: &str, blob_id: &str) -> Result<(), SseError> {
        let blob_uuid: uuid::Uuid = blob_id
            .parse()
            .map_err(|_| SseError::Token("Invalid blob ID".to_string()))?;

        sqlx::query(
            r#"
            INSERT INTO search_index (owner_hash, token, blob_id)
            VALUES ($1, $2, $3)
            ON CONFLICT (owner_hash, token, blob_id) DO NOTHING
            "#,
        )
        .bind(owner_hash)
        .bind(token)
        .bind(blob_uuid)
        .execute(&self.pool)
        .await?;

        Ok(())
    }

    async fn remove_blob_tokens(&self, owner_hash: &str, blob_id: &str) -> Result<(), SseError> {
        let blob_uuid: uuid::Uuid = blob_id
            .parse()
            .map_err(|_| SseError::Token("Invalid blob ID".to_string()))?;

        sqlx::query(
            "DELETE FROM search_index WHERE owner_hash = $1 AND blob_id = $2",
        )
        .bind(owner_hash)
        .bind(blob_uuid)
        .execute(&self.pool)
        .await?;

        Ok(())
    }

    async fn search(&self, owner_hash: &str, token: &str) -> Result<Vec<String>, SseError> {
        let rows: Vec<(uuid::Uuid,)> = sqlx::query_as(
            r#"
            SELECT blob_id 
            FROM search_index 
            WHERE owner_hash = $1 AND token = $2
            ORDER BY created_at DESC
            LIMIT 100
            "#,
        )
        .bind(owner_hash)
        .bind(token)
        .fetch_all(&self.pool)
        .await?;

        Ok(rows.into_iter().map(|(id,)| id.to_string()).collect())
    }

    async fn multi_search(&self, owner_hash: &str, tokens: &[String]) -> Result<Vec<String>, SseError> {
        if tokens.is_empty() {
            return Ok(Vec::new());
        }

        // Use a single query with intersection logic
        // We find blobs that have associations with ALL provided tokens for this owner.
        let rows: Vec<(uuid::Uuid,)> = sqlx::query_as(
            r#"
            SELECT blob_id 
            FROM search_index 
            WHERE owner_hash = $1 AND token = ANY($2)
            GROUP BY blob_id
            HAVING COUNT(DISTINCT token) = $3
            ORDER BY MAX(created_at) DESC
            LIMIT 100
            "#,
        )
        .bind(owner_hash)
        .bind(tokens)
        .bind(tokens.len() as i64)
        .fetch_all(&self.pool)
        .await?;

        Ok(rows.into_iter().map(|(id,)| id.to_string()).collect())
    }
}
