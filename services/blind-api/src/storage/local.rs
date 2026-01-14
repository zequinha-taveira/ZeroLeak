//! Local filesystem storage backend

use super::{BlobStorage, StorageError};
use async_trait::async_trait;
use std::path::{Path, PathBuf};
use tokio::fs;

/// Local filesystem blob storage
pub struct LocalStorage {
    base_path: PathBuf,
}

impl LocalStorage {
    pub fn new(base_path: &Path) -> Self {
        Self {
            base_path: base_path.to_path_buf(),
        }
    }

    /// Get the full path for a blob ID
    fn blob_path(&self, id: &str) -> PathBuf {
        // Use first 2 chars as subdirectory for better filesystem performance
        let subdir = if id.len() >= 2 { &id[..2] } else { "00" };
        self.base_path.join(subdir).join(id)
    }
}

#[async_trait]
impl BlobStorage for LocalStorage {
    async fn store(&self, id: &str, data: &[u8]) -> Result<String, StorageError> {
        let path = self.blob_path(id);

        // Create parent directory if needed
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).await?;
        }

        fs::write(&path, data).await?;

        Ok(path.to_string_lossy().to_string())
    }

    async fn retrieve(&self, id: &str) -> Result<Vec<u8>, StorageError> {
        let path = self.blob_path(id);

        if !path.exists() {
            return Err(StorageError::NotFound(id.to_string()));
        }

        let data = fs::read(&path).await?;
        Ok(data)
    }

    async fn delete(&self, id: &str) -> Result<(), StorageError> {
        let path = self.blob_path(id);

        if !path.exists() {
            return Err(StorageError::NotFound(id.to_string()));
        }

        fs::remove_file(&path).await?;
        Ok(())
    }

    async fn exists(&self, id: &str) -> Result<bool, StorageError> {
        let path = self.blob_path(id);
        Ok(path.exists())
    }

    async fn size(&self, id: &str) -> Result<u64, StorageError> {
        let path = self.blob_path(id);

        if !path.exists() {
            return Err(StorageError::NotFound(id.to_string()));
        }

        let metadata = fs::metadata(&path).await?;
        Ok(metadata.len())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[tokio::test]
    async fn test_store_and_retrieve() {
        let dir = tempdir().unwrap();
        let storage = LocalStorage::new(dir.path());

        let id = "test-blob-123";
        let data = b"Hello, ZeroLeak!";

        storage.store(id, data).await.unwrap();

        let retrieved = storage.retrieve(id).await.unwrap();
        assert_eq!(retrieved, data);
    }

    #[tokio::test]
    async fn test_delete() {
        let dir = tempdir().unwrap();
        let storage = LocalStorage::new(dir.path());

        let id = "to-delete";
        storage.store(id, b"data").await.unwrap();

        assert!(storage.exists(id).await.unwrap());
        storage.delete(id).await.unwrap();
        assert!(!storage.exists(id).await.unwrap());
    }
}
