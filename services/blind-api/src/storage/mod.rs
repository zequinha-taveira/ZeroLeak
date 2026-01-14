//! Storage backend abstraction for blob storage

mod local;
mod proxy;
#[cfg(feature = "s3")]
mod s3;

pub use local::LocalStorage;
pub use proxy::ProxyStorage;
#[cfg(feature = "s3")]
pub use s3::S3Storage;

use async_trait::async_trait;
use std::path::Path;

/// Blob storage backend trait
#[async_trait]
pub trait BlobStorage: Send + Sync {
    /// Store a blob and return its storage path
    async fn store(&self, id: &str, data: &[u8]) -> Result<String, StorageError>;

    /// Retrieve a blob by ID
    async fn retrieve(&self, id: &str) -> Result<Vec<u8>, StorageError>;

    /// Delete a blob by ID
    async fn delete(&self, id: &str) -> Result<(), StorageError>;

    /// Check if a blob exists
    async fn exists(&self, id: &str) -> Result<bool, StorageError>;

    /// Get the size of a stored blob
    async fn size(&self, id: &str) -> Result<u64, StorageError>;
}

#[derive(Debug, thiserror::Error)]
pub enum StorageError {
    #[error("Blob not found: {0}")]
    NotFound(String),

    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),

    #[error("Storage backend error: {0}")]
    Backend(String),
}

/// Create the appropriate storage backend based on configuration
pub fn create_storage(backend: &str, path: &str, upstream_url: Option<String>) -> Box<dyn BlobStorage> {
    let local = crate::storage::LocalStorage::new(Path::new(path));
    
    match backend {
        "local" => Box::new(local),
        "proxy" => {
            let url = upstream_url.expect("UPSTREAM_URL required for proxy storage");
            Box::new(ProxyStorage::new(url, std::sync::Arc::new(local)))
        }
        #[cfg(feature = "s3")]
        "s3" => {
            // S3 storage would be configured here
            todo!("S3 storage not yet implemented")
        }
        _ => Box::new(local),
    }
}
