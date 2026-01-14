use async_trait::async_trait;
use crate::storage::{BlobStorage, StorageError};
use std::sync::Arc;

pub struct ProxyStorage {
    upstream_url: String,
    local_cache: Arc<dyn BlobStorage>,
    client: reqwest::Client,
}

impl ProxyStorage {
    pub fn new(upstream_url: String, local_cache: Arc<dyn BlobStorage>) -> Self {
        Self {
            upstream_url: upstream_url.trim_end_matches('/').to_string(),
            local_cache,
            client: reqwest::Client::new(),
        }
    }
}

#[async_trait]
impl BlobStorage for ProxyStorage {
    async fn store(&self, id: &str, data: &[u8]) -> Result<String, StorageError> {
        // Edge nodes usually shouldn't accept new uploads? 
        // Or they forward to upstream. For now, let's treat Edge as Read-Only cache.
        // But we allow local storage for caching.
        self.local_cache.store(id, data).await
    }

    async fn retrieve(&self, id: &str) -> Result<Vec<u8>, StorageError> {
        // 1. Try local cache
        if let Ok(data) = self.local_cache.retrieve(id).await {
            return Ok(data);
        }

        // 2. Pull from upstream
        let url = format!("{}/api/v1/blobs/{}", self.upstream_url, id);
        let res = self.client.get(&url)
            .send()
            .await
            .map_err(|e| StorageError::Backend(format!("Upstream request failed: {}", e)))?;

        if !res.status().is_success() {
            return Err(StorageError::NotFound(id.to_string()));
        }

        let data = res.bytes().await
            .map_err(|e| StorageError::Backend(format!("Failed to read upstream body: {}", e)))?
            .to_vec();

        // 3. Store in local cache for next time
        let _ = self.local_cache.store(id, &data).await;

        Ok(data)
    }

    async fn delete(&self, id: &str) -> Result<(), StorageError> {
        // Delete locally. Upstream delete would require owner auth.
        self.local_cache.delete(id).await
    }

    async fn exists(&self, id: &str) -> Result<bool, StorageError> {
        if self.local_cache.exists(id).await? {
            return Ok(true);
        }

        let url = format!("{}/api/v1/blobs/{}", self.upstream_url, id);
        let res = self.client.head(&url)
            .send()
            .await
            .map_err(|e| StorageError::Backend(e.to_string()))?;

        Ok(res.status().is_success())
    }

    async fn size(&self, id: &str) -> Result<u64, StorageError> {
        if let Ok(size) = self.local_cache.size(id).await {
            return Ok(size);
        }

        let url = format!("{}/api/v1/blobs/{}", self.upstream_url, id);
        let res = self.client.head(&url)
            .send()
            .await
            .map_err(|e| StorageError::Backend(e.to_string()))?;

        if !res.status().is_success() {
            return Err(StorageError::NotFound(id.to_string()));
        }

        let content_length = res.headers()
            .get(reqwest::header::CONTENT_LENGTH)
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.parse::<u64>().ok())
            .unwrap_or(0);

        Ok(content_length)
    }
}
