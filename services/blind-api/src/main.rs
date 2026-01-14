//! ZeroLeak Blind API
//! 
//! A "blind" storage API that handles encrypted blobs without
//! access to the encryption keys. The server cannot read user data.

mod auth;
mod config;
mod db;
mod error;
mod handlers;
mod storage;
mod sse;
mod middleware;

use axum::{
    routing::{get, post, delete},
    Router,
    Json,
};
use serde::Serialize;
use std::{net::SocketAddr, sync::Arc};
use tower_http::{
    cors::{Any, CorsLayer},
    trace::TraceLayer,
};
use tracing::info;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

use config::Config;
use storage::BlobStorage;
use sse::SearchIndex;

/// Application state shared across handlers
#[derive(Clone)]
pub struct AppState {
    pub config: Arc<Config>,
    pub pool: sqlx::PgPool,
    pub storage: Arc<dyn BlobStorage>,
    pub search_index: Arc<SearchIndex>,
    pub token_manager: Arc<auth::tokens::TokenManager>,
}

#[derive(Serialize)]
struct HealthResponse {
    status: &'static str,
    version: &'static str,
}

#[derive(Serialize)]
struct InfoResponse {
    name: &'static str,
    version: &'static str,
    description: &'static str,
    blind_mode: bool,
}

async fn health() -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "healthy",
        version: env!("CARGO_PKG_VERSION"),
    })
}

async fn info() -> Json<InfoResponse> {
    Json(InfoResponse {
        name: "ZeroLeak Blind API",
        version: env!("CARGO_PKG_VERSION"),
        description: "Encrypted blob storage - server cannot decrypt content",
        blind_mode: true,
    })
}

// Token acquisition handlers (placeholders/simple)
use axum::extract::State;
use crate::error::ApiResult;

#[derive(Serialize)]
struct PubKeyResponse {
    n: String,
    e: String,
}

async fn get_token_pubkey(State(state): State<AppState>) -> ApiResult<Json<PubKeyResponse>> {
    let n = state.token_manager.public_key_n().to_str_radix(16);
    let e = state.token_manager.public_key_e().to_str_radix(16);
    Ok(Json(PubKeyResponse { n, e }))
}

#[derive(serde::Deserialize)]
struct SignRequest {
    blinded_message: String, // hex
}

async fn sign_usage_token(
    State(state): State<AppState>,
    Json(req): Json<SignRequest>,
) -> ApiResult<Json<String>> {
    let blinded = hex::decode(req.blinded_message).map_err(|_| crate::error::ApiError::BadRequest("Invalid hex".to_string()))?;
    let sig = state.token_manager.sign_blinded(&blinded)?;
    Ok(Json(hex::encode(sig)))
}

fn create_router(state: AppState, rate_limit: Arc<middleware::rate_limit::RateLimitState>) -> Router {
    // Public routes (no auth required)
    let public_routes = Router::new()
        .route("/health", get(health))
        .route("/", get(info))
        .route("/api/v1/auth/anon", post(handlers::auth::create_anon_token))
        .route("/api/v1/usage/pubkey", get(get_token_pubkey))
        .route("/api/v1/usage/sign", post(sign_usage_token));

    // Protected routes (auth required)
    let protected_routes = Router::new()
        // Blob management
        .route("/api/v1/blobs", post(handlers::blobs::upload_blob))
        .route("/api/v1/blobs", get(handlers::blobs::list_blobs))
        .route("/api/v1/blobs/:id", get(handlers::blobs::download_blob))
        .route("/api/v1/blobs/:id", delete(handlers::blobs::delete_blob))
        // Search
        .route("/api/v1/search", post(handlers::search::search_blobs))
        .route("/api/v1/index", post(handlers::search::index_blob))
        .layer(axum::middleware::from_fn_with_state(
            state.clone(),
            auth::auth_middleware,
        ));

    Router::new()
        .merge(public_routes)
        .merge(protected_routes)
        .layer(axum::middleware::from_fn_with_state(
            rate_limit,
            middleware::rate_limit::rate_limit_middleware,
        ))
        .layer(
            CorsLayer::new()
                .allow_origin(Any)
                .allow_methods(Any)
                .allow_headers(Any),
        )
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}

#[tokio::main]
async fn main() {
    // Load .env file if present
    dotenvy::dotenv().ok();

    // Initialize tracing
    tracing_subscriber::registry()
        .with(tracing_subscriber::fmt::layer())
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "blind_api=info,tower_http=info".into()),
        )
        .init();

    // Load configuration
    let config = Config::from_env().expect("Failed to load configuration");
    let port = config.port;

    // Connect to database
    let pool = db::create_pool(&config.database_url)
        .await
        .expect("Failed to connect to database");

    // Initialize storage backend
    let storage: Arc<dyn BlobStorage> = Arc::from(storage::create_storage(
        &config.storage_backend,
        &config.storage_path,
        config.upstream_url.clone(),
    ));

    let search_index = Arc::new(SearchIndex::new(pool.clone()));
    search_index
        .ensure_table()
        .await
        .expect("Failed to create search index table");

    // Ensure all Phase 5 tables
    db::ensure_tables(&pool)
        .await
        .expect("Failed to ensure core tables");

    let token_manager = Arc::new(auth::tokens::TokenManager::new(&pool).await.expect("Failed to init TokenManager"));

    let rate_limit = Arc::new(middleware::rate_limit::RateLimitState::new());

    let state = AppState {
        config: Arc::new(config),
        pool,
        storage,
        search_index,
        token_manager,
    };

    let app = create_router(state, rate_limit);

    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    info!("🔐 ZeroLeak Blind API starting on {}", addr);
    info!("📦 Server operates in blind mode - cannot decrypt content");

    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    axum::serve(
        listener, 
        app.into_make_service_with_connect_info::<SocketAddr>()
    ).await.unwrap();
}
