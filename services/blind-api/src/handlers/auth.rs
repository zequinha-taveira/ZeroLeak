//! Authentication handlers

use axum::{extract::State, Json};
use serde::{Deserialize, Serialize};

use crate::{auth::create_anonymous_token, error::ApiResult, AppState};

#[derive(Serialize)]
pub struct TokenResponse {
    token: String,
    expires_in: u64,
}

/// Create an anonymous token for quota tracking without registration
pub async fn create_anon_token(State(state): State<AppState>) -> ApiResult<Json<TokenResponse>> {
    let token = create_anonymous_token(&state.config.jwt_secret)
        .map_err(|e| crate::error::ApiError::Internal(e.into()))?;

    Ok(Json(TokenResponse {
        token,
        expires_in: 86400 * 365, // 1 year
    }))
}

#[derive(Deserialize)]
pub struct LoginRequest {
    pub user_id: String,
    // Future: Add password/passkey support
}

#[derive(Serialize)]
pub struct LoginResponse {
    pub token: String,
    pub expires_in: u64,
}
