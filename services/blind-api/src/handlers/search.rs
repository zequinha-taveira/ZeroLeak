//! Search handlers

use axum::{extract::{State, Extension}, Json};
use serde::{Deserialize, Serialize};

use crate::{
    auth::Claims,
    error::ApiResult,
    sse::SseStorage,
    AppState,
};

/// Search request with encrypted tokens
#[derive(Debug, Deserialize)]
pub struct SearchRequest {
    /// HMAC-based search tokens (client generates these from keywords)
    pub tokens: Vec<String>,
}

/// Search response
#[derive(Debug, Serialize)]
pub struct SearchResponse {
    /// Blob IDs matching the search tokens
    pub results: Vec<String>,
}

/// Search for blobs by encrypted tokens
/// 
/// The client generates tokens like: token = HMAC(key, keyword)
/// The server only sees opaque tokens and returns matching blob IDs.
pub async fn search_blobs(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Json(request): Json<SearchRequest>,
) -> ApiResult<Json<SearchResponse>> {
    let owner_hash = claims.owner_hash();
    
    let results = state
        .search_index
        .multi_search(owner_hash, &request.tokens)
        .await
        .map_err(|e| crate::error::ApiError::Internal(e.into()))?;

    Ok(Json(SearchResponse { results }))
}

/// Add search tokens for a blob
#[derive(Debug, Deserialize)]
pub struct IndexRequest {
    pub blob_id: String,
    pub tokens: Vec<String>,
}

pub async fn index_blob(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Json(request): Json<IndexRequest>,
) -> ApiResult<Json<()>> {
    let owner_hash = claims.owner_hash();

    for token in &request.tokens {
        state
            .search_index
            .add_token(owner_hash, token, &request.blob_id)
            .await
            .map_err(|e| crate::error::ApiError::Internal(e.into()))?;
    }

    Ok(Json(()))
}
