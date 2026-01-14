//! Argon2id Key Derivation
//!
//! Derives encryption keys from passwords using memory-hard Argon2id.
//! Configurable cost parameters for security/performance tradeoff.

use argon2::{
    password_hash::{PasswordHasher, SaltString},
    Algorithm, Argon2, Params, Version,
};
use rand::rngs::OsRng;
use wasm_bindgen::prelude::*;

use crate::error::CryptoError;

/// Default Argon2id parameters (OWASP recommended minimum)
const DEFAULT_MEMORY_COST: u32 = 19_456; // 19 MiB
const DEFAULT_TIME_COST: u32 = 2;
const DEFAULT_PARALLELISM: u32 = 1;
const KEY_LENGTH: usize = 32; // 256-bit key for XChaCha20

/// Derive a 32-byte encryption key from a password
/// 
/// Uses Argon2id with OWASP-recommended parameters.
/// Returns both the derived key and the salt (for storage).
/// 
/// # Arguments
/// * `password` - User password
/// 
/// # Returns
/// 48 bytes: salt (16 bytes) || derived key (32 bytes)
#[wasm_bindgen]
pub fn derive_key(password: &str) -> Result<Vec<u8>, JsError> {
    derive_key_with_params(
        password,
        DEFAULT_MEMORY_COST,
        DEFAULT_TIME_COST,
        DEFAULT_PARALLELISM,
    )
}

/// Derive key with custom parameters
#[wasm_bindgen]
pub fn derive_key_with_params(
    password: &str,
    memory_kib: u32,
    iterations: u32,
    parallelism: u32,
) -> Result<Vec<u8>, JsError> {
    let salt = SaltString::generate(&mut OsRng);
    
    let params = Params::new(memory_kib, iterations, parallelism, Some(KEY_LENGTH))
        .map_err(|_| CryptoError::InvalidKdfParams)?;

    let argon2 = Argon2::new(Algorithm::Argon2id, Version::V0x13, params);

    let hash = argon2
        .hash_password(password.as_bytes(), &salt)
        .map_err(|_| CryptoError::KeyDerivationFailed)?;

    let hash_output = hash.hash.ok_or(CryptoError::KeyDerivationFailed)?;
    let key_bytes = hash_output.as_bytes();

    // Return salt || key
    let mut result = Vec::with_capacity(16 + KEY_LENGTH);
    result.extend_from_slice(salt.as_str().as_bytes().get(..16).unwrap_or(&[0u8; 16]));
    result.extend_from_slice(key_bytes);

    Ok(result)
}

/// Re-derive key from password and existing salt
/// 
/// # Arguments
/// * `password` - User password
/// * `salt` - 16-byte salt from previous `derive_key` call
#[wasm_bindgen]
pub fn derive_key_with_salt(password: &str, salt: &[u8]) -> Result<Vec<u8>, JsError> {
    if salt.len() != 16 {
        return Err(CryptoError::InvalidSaltLength(salt.len()).into());
    }

    let salt_str = std::str::from_utf8(salt)
        .map_err(|_| CryptoError::InvalidSaltEncoding)?;
    
    let salt_string = SaltString::from_b64(salt_str)
        .map_err(|_| CryptoError::InvalidSaltEncoding)?;

    let params = Params::new(
        DEFAULT_MEMORY_COST,
        DEFAULT_TIME_COST,
        DEFAULT_PARALLELISM,
        Some(KEY_LENGTH),
    )
    .map_err(|_| CryptoError::InvalidKdfParams)?;

    let argon2 = Argon2::new(Algorithm::Argon2id, Version::V0x13, params);

    let hash = argon2
        .hash_password(password.as_bytes(), &salt_string)
        .map_err(|_| CryptoError::KeyDerivationFailed)?;

    let hash_output = hash.hash.ok_or(CryptoError::KeyDerivationFailed)?;
    
    Ok(hash_output.as_bytes().to_vec())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_derive_key_length() {
        let result = derive_key("test_password").unwrap();
        assert_eq!(result.len(), 16 + 32); // salt + key
    }

    #[test]
    fn test_derive_key_deterministic_with_salt() {
        let password = "my_secure_password";
        let result1 = derive_key(password).unwrap();
        
        let salt = &result1[..16];
        let key1 = &result1[16..];

        let key2 = derive_key_with_salt(password, salt).unwrap();

        assert_eq!(key1, key2.as_slice());
    }

    #[test]
    fn test_different_passwords_different_keys() {
        let key1 = derive_key("password1").unwrap();
        let key2 = derive_key("password2").unwrap();

        assert_ne!(key1[16..], key2[16..]); // Compare keys, not salts
    }
}
