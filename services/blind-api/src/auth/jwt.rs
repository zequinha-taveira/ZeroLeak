//! JWT token generation and validation

use jsonwebtoken::{decode, encode, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};
use std::time::{SystemTime, UNIX_EPOCH};

/// JWT Claims
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Claims {
    /// Subject (user ID hash or anonymous ID)
    pub sub: String,
    /// Expiration time (Unix timestamp)
    pub exp: usize,
    /// Issued at (Unix timestamp)
    pub iat: usize,
    /// Is this an anonymous token?
    pub anon: bool,
}

impl Claims {
    /// Get the owner hash for database lookups
    pub fn owner_hash(&self) -> &str {
        &self.sub
    }
}

/// Create a user token (for authenticated users)
pub fn create_token(user_id: &str, secret: &str) -> Result<String, jsonwebtoken::errors::Error> {
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_secs() as usize;

    let claims = Claims {
        sub: user_id.to_string(),
        exp: now + 86400 * 7, // 7 days
        iat: now,
        anon: false,
    };

    encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(secret.as_bytes()),
    )
}

/// Create an anonymous token (for quota tracking without accounts)
pub fn create_anonymous_token(secret: &str) -> Result<String, jsonwebtoken::errors::Error> {
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_secs() as usize;

    // Generate a random anonymous ID using BLAKE3
    let random_bytes: [u8; 16] = rand::random();
    let anon_id = blake3::hash(&random_bytes).to_hex().to_string();

    let claims = Claims {
        sub: anon_id,
        exp: now + 86400 * 365, // 1 year for anon tokens
        iat: now,
        anon: true,
    };

    encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(secret.as_bytes()),
    )
}

/// Validate a JWT token and extract claims
pub fn validate_token(token: &str, secret: &str) -> Result<Claims, jsonwebtoken::errors::Error> {
    let token_data = decode::<Claims>(
        token,
        &DecodingKey::from_secret(secret.as_bytes()),
        &Validation::default(),
    )?;
    Ok(token_data.claims)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_create_and_validate_token() {
        let secret = "test_secret_key_32_bytes_long!!!";
        let user_id = "user123";

        let token = create_token(user_id, secret).unwrap();
        let claims = validate_token(&token, secret).unwrap();

        assert_eq!(claims.sub, user_id);
        assert!(!claims.anon);
    }

    #[test]
    fn test_anonymous_token() {
        let secret = "test_secret_key_32_bytes_long!!!";

        let token = create_anonymous_token(secret).unwrap();
        let claims = validate_token(&token, secret).unwrap();

        assert!(claims.anon);
        assert_eq!(claims.sub.len(), 64); // BLAKE3 hex output
    }
}
