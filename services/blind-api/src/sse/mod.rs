//! Symmetric Searchable Encryption (SSE) module
//!
//! Allows searching encrypted metadata without revealing plaintext to the server.
//! The client generates HMAC-based search tokens, and the server matches these
//! against a stored index of tokens → blob IDs.

mod index;

pub use index::SearchIndex;

use async_trait::async_trait;

/// SSE index storage trait
#[async_trait]
pub trait SseStorage: Send + Sync {
    /// Add a token → blob_id mapping
    async fn add_token(&self, owner_hash: &str, token: &str, blob_id: &str) -> Result<(), SseError>;

    /// Remove all tokens for a blob
    async fn remove_blob_tokens(&self, owner_hash: &str, blob_id: &str) -> Result<(), SseError>;

    /// Search for blobs matching a token
    async fn search(&self, owner_hash: &str, token: &str) -> Result<Vec<String>, SseError>;

    /// Search for blobs matching ALL provided tokens (intersection)
    async fn multi_search(&self, owner_hash: &str, tokens: &[String]) -> Result<Vec<String>, SseError>;
}

#[derive(Debug, thiserror::Error)]
pub enum SseError {
    #[error("Database error: {0}")]
    Database(#[from] sqlx::Error),

    #[error("Token error: {0}")]
    Token(String),
}
