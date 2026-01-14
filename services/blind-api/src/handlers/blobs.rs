//! Blob management handlers
//! 
//! The server only handles encrypted blobs - it cannot decrypt content.

use axum::{
    body::{Bytes, Body},
    extract::{Path, State, Extension},
    http::{StatusCode, HeaderMap},
    Json,
};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

use crate::{
    auth::Claims,
    error::{ApiError, ApiResult},
    AppState,
};

/// Blob metadata returned to clients
#[derive(Debug, Serialize, FromRow)]
pub struct BlobMetadata {
    pub id: Uuid,
    pub size_bytes: i64,
    pub content_hash: String,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub is_public: bool,
}

/// Request to upload a blob
#[derive(Debug, Deserialize)]
pub struct UploadRequest {
    /// BLAKE3 hash of the ciphertext (client-computed)
    pub content_hash: String,
    /// Optional encrypted metadata blob
    pub metadata_blob: Option<Vec<u8>>,
    /// Is this blob publicly accessible?
    pub is_public: Option<bool>,
}

/// Response after successful upload
#[derive(Debug, Serialize)]
pub struct UploadResponse {
    pub id: Uuid,
    pub size_bytes: i64,
}

/// Upload an encrypted blob
pub async fn upload_blob(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Json(request): Json<UploadWithData>,
) -> ApiResult<(StatusCode, Json<UploadResponse>)> {
    let owner_hash = claims.owner_hash();
    let blob_id = Uuid::new_v4();
    let data = &request.data;
    let size = data.len() as i64;

    // Check quota
    let quota = get_or_create_quota(&state.pool, owner_hash).await?;
    if quota.storage_used_bytes + size > quota.storage_limit_bytes {
        return Err(ApiError::QuotaExceeded(format!(
            "Would exceed quota: {} + {} > {}",
            quota.storage_used_bytes, size, quota.storage_limit_bytes
        )));
    }

    // Store the blob
    state
        .storage
        .store(&blob_id.to_string(), data)
        .await
        .map_err(|e| ApiError::Internal(e.into()))?;

    // Record in database
    sqlx::query(
        r#"
        INSERT INTO blobs (id, owner_hash, size_bytes, content_hash, metadata_blob, is_public)
        VALUES ($1, $2, $3, $4, $5, $6)
        "#,
    )
    .bind(blob_id)
    .bind(owner_hash)
    .bind(size)
    .bind(&request.content_hash)
    .bind(&request.metadata_blob)
    .bind(request.is_public.unwrap_or(false))
    .execute(&state.pool)
    .await?;

    // Update quota
    sqlx::query(
        r#"
        UPDATE quotas 
        SET storage_used_bytes = storage_used_bytes + $1,
            blob_count = blob_count + 1,
            updated_at = NOW()
        WHERE owner_hash = $2
        "#,
    )
    .bind(size)
    .bind(owner_hash)
    .execute(&state.pool)
    .await?;

    Ok((
        StatusCode::CREATED,
        Json(UploadResponse {
            id: blob_id,
            size_bytes: size,
        }),
    ))
}

#[derive(Debug, Deserialize)]
pub struct UploadWithData {
    pub content_hash: String,
    pub metadata_blob: Option<Vec<u8>>,
    pub is_public: Option<bool>,
    #[serde(with = "base64_serde")]
    pub data: Vec<u8>,
}

mod base64_serde {
    use base64::{engine::general_purpose::STANDARD, Engine};
    use serde::{Deserialize, Deserializer};

    pub fn deserialize<'de, D>(deserializer: D) -> Result<Vec<u8>, D::Error>
    where
        D: Deserializer<'de>,
    {
        let s = String::deserialize(deserializer)?;
        STANDARD.decode(&s).map_err(serde::de::Error::custom)
    }
}

// ...

pub async fn download_blob(
    State(state): State<AppState>,
    headers: HeaderMap,
    Extension(claims): Extension<Claims>,
    Path(id): Path<Uuid>,
) -> ApiResult<Bytes> {
    // 1. Enforce usage token if required (Phase 5)
    let usage_msg = headers.get("X-Usage-Message")
        .and_then(|h| h.to_str().ok())
        .and_then(|h| hex::decode(h).ok());
    
    let usage_sig = headers.get("X-Usage-Signature")
        .and_then(|h| h.to_str().ok())
        .and_then(|h| hex::decode(h).ok());

    match (usage_msg, usage_sig) {
        (Some(msg), Some(sig)) => {
            state.token_manager.verify_and_burn(&state.pool, &msg, &sig).await?;
        }
        _ => {
            // Enforcement logic here
        }
    }
    let owner_hash = claims.owner_hash();

    // Check ownership or public access
    let blob: Option<BlobMetadata> = sqlx::query_as(
        r#"
        SELECT id, size_bytes, content_hash, created_at, is_public
        FROM blobs
        WHERE id = $1 AND (owner_hash = $2 OR is_public = true)
        "#,
    )
    .bind(id)
    .bind(owner_hash)
    .fetch_optional(&state.pool)
    .await?;

    let blob = blob.ok_or_else(|| ApiError::NotFound("Blob not found".to_string()))?;

    // Increment access count
    sqlx::query("UPDATE blobs SET access_count = access_count + 1 WHERE id = $1")
        .bind(id)
        .execute(&state.pool)
        .await?;

    // Retrieve from storage
    let data = state
        .storage
        .retrieve(&id.to_string())
        .await
        .map_err(|e| ApiError::Internal(e.into()))?;

    Ok(Bytes::from(data))
}

/// Delete a blob
pub async fn delete_blob(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Path(id): Path<Uuid>,
) -> ApiResult<StatusCode> {
    let owner_hash = claims.owner_hash();

    // Get blob info for quota update
    let blob: Option<(i64,)> = sqlx::query_as(
        "SELECT size_bytes FROM blobs WHERE id = $1 AND owner_hash = $2",
    )
    .bind(id)
    .bind(owner_hash)
    .fetch_optional(&state.pool)
    .await?;

    let (size,) = blob.ok_or_else(|| ApiError::NotFound("Blob not found".to_string()))?;

    // Delete from storage
    state
        .storage
        .delete(&id.to_string())
        .await
        .map_err(|e| ApiError::Internal(e.into()))?;

    // Delete from database
    sqlx::query("DELETE FROM blobs WHERE id = $1")
        .bind(id)
        .execute(&state.pool)
        .await?;

    // Update quota
    sqlx::query(
        r#"
        UPDATE quotas 
        SET storage_used_bytes = storage_used_bytes - $1,
            blob_count = blob_count - 1,
            updated_at = NOW()
        WHERE owner_hash = $2
        "#,
    )
    .bind(size)
    .bind(owner_hash)
    .execute(&state.pool)
    .await?;

    Ok(StatusCode::NO_CONTENT)
}

/// List user's blobs
pub async fn list_blobs(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
) -> ApiResult<Json<Vec<BlobMetadata>>> {
    let owner_hash = claims.owner_hash();

    let blobs: Vec<BlobMetadata> = sqlx::query_as(
        r#"
        SELECT id, size_bytes, content_hash, created_at, is_public
        FROM blobs
        WHERE owner_hash = $1
        ORDER BY created_at DESC
        LIMIT 100
        "#,
    )
    .bind(owner_hash)
    .fetch_all(&state.pool)
    .await?;

    Ok(Json(blobs))
}

/// Quota information
#[derive(Debug, FromRow)]
struct Quota {
    storage_used_bytes: i64,
    storage_limit_bytes: i64,
    blob_count: i32,
}

async fn get_or_create_quota(pool: &sqlx::PgPool, owner_hash: &str) -> ApiResult<Quota> {
    // Try to get existing quota
    let quota: Option<Quota> = sqlx::query_as(
        "SELECT storage_used_bytes, storage_limit_bytes, blob_count FROM quotas WHERE owner_hash = $1",
    )
    .bind(owner_hash)
    .fetch_optional(pool)
    .await?;

    if let Some(q) = quota {
        return Ok(q);
    }

    // Create new quota
    sqlx::query(
        "INSERT INTO quotas (owner_hash) VALUES ($1) ON CONFLICT DO NOTHING",
    )
    .bind(owner_hash)
    .execute(pool)
    .await?;

    Ok(Quota {
        storage_used_bytes: 0,
        storage_limit_bytes: 5_368_709_120, // 5 GB
        blob_count: 0,
    })
}
