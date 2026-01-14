//! Application configuration loaded from environment variables

use std::env;

#[derive(Debug, Clone)]
pub struct Config {
    /// Database connection URL
    pub database_url: String,
    /// JWT secret for token signing
    pub jwt_secret: String,
    /// Server port
    pub port: u16,
    /// Maximum upload size in bytes
    pub max_upload_size: usize,
    /// Storage backend: "local" or "s3"
    pub storage_backend: String,
    /// Local storage path
    pub storage_path: String,
    /// S3 endpoint (optional)
    pub s3_endpoint: Option<String>,
    /// S3 bucket name (optional)
    pub s3_bucket: Option<String>,
    /// S3 access key (optional)
    pub s3_access_key: Option<String>,
    /// S3 secret key (optional)
    pub s3_secret_key: Option<String>,
    /// Upstream URL for Edge nodes (optional)
    pub upstream_url: Option<String>,
}

impl Config {
    /// Load configuration from environment variables
    pub fn from_env() -> Result<Self, ConfigError> {
        Ok(Self {
            database_url: env::var("DATABASE_URL")
                .map_err(|_| ConfigError::Missing("DATABASE_URL"))?,
            jwt_secret: env::var("JWT_SECRET")
                .map_err(|_| ConfigError::Missing("JWT_SECRET"))?,
            port: env::var("PORT")
                .unwrap_or_else(|_| "3000".to_string())
                .parse()
                .map_err(|_| ConfigError::Invalid("PORT"))?,
            max_upload_size: env::var("MAX_UPLOAD_SIZE")
                .unwrap_or_else(|_| "104857600".to_string()) // 100MB
                .parse()
                .map_err(|_| ConfigError::Invalid("MAX_UPLOAD_SIZE"))?,
            storage_backend: env::var("STORAGE_BACKEND")
                .unwrap_or_else(|_| "local".to_string()),
            storage_path: env::var("STORAGE_PATH")
                .unwrap_or_else(|_| "./data/blobs".to_string()),
            s3_endpoint: env::var("S3_ENDPOINT").ok(),
            s3_bucket: env::var("S3_BUCKET").ok(),
            s3_access_key: env::var("S3_ACCESS_KEY").ok(),
            s3_secret_key: env::var("S3_SECRET_KEY").ok(),
            upstream_url: env::var("UPSTREAM_URL").ok(),
        })
    }
}

#[derive(Debug, thiserror::Error)]
pub enum ConfigError {
    #[error("Missing required environment variable: {0}")]
    Missing(&'static str),
    #[error("Invalid value for environment variable: {0}")]
    Invalid(&'static str),
}
