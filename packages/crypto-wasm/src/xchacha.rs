//! XChaCha20-Poly1305 Authenticated Encryption
//!
//! Provides 256-bit encryption with a 192-bit nonce (extended nonce for better security).
//! Includes authentication tag to detect tampering.

use chacha20poly1305::{
    aead::{Aead, KeyInit, OsRng},
    XChaCha20Poly1305, XNonce,
};
use rand::RngCore;
use wasm_bindgen::prelude::*;

use crate::error::CryptoError;

/// Nonce size for XChaCha20-Poly1305 (24 bytes / 192 bits)
const NONCE_SIZE: usize = 24;

/// Encrypt plaintext using XChaCha20-Poly1305
/// 
/// # Arguments
/// * `plaintext` - Data to encrypt
/// * `key` - 32-byte encryption key (use `derive_key` to generate from password)
/// 
/// # Returns
/// Ciphertext with prepended nonce (nonce || ciphertext || tag)
#[wasm_bindgen]
pub fn encrypt(plaintext: &[u8], key: &[u8]) -> Result<Vec<u8>, JsError> {
    if key.len() != 32 {
        return Err(CryptoError::InvalidKeyLength(key.len()).into());
    }

    let cipher = XChaCha20Poly1305::new_from_slice(key)
        .map_err(|_| CryptoError::CipherInitFailed)?;

    // Generate random nonce
    let mut nonce_bytes = [0u8; NONCE_SIZE];
    OsRng.fill_bytes(&mut nonce_bytes);
    let nonce = XNonce::from_slice(&nonce_bytes);

    // Encrypt with authentication
    let ciphertext = cipher
        .encrypt(nonce, plaintext)
        .map_err(|_| CryptoError::EncryptionFailed)?;

    // Prepend nonce to ciphertext
    let mut result = Vec::with_capacity(NONCE_SIZE + ciphertext.len());
    result.extend_from_slice(&nonce_bytes);
    result.extend(ciphertext);

    Ok(result)
}

/// Decrypt ciphertext using XChaCha20-Poly1305
/// 
/// # Arguments
/// * `ciphertext` - Data to decrypt (nonce || ciphertext || tag)
/// * `key` - 32-byte encryption key
/// 
/// # Returns
/// Original plaintext if authentication succeeds
#[wasm_bindgen]
pub fn decrypt(ciphertext: &[u8], key: &[u8]) -> Result<Vec<u8>, JsError> {
    if key.len() != 32 {
        return Err(CryptoError::InvalidKeyLength(key.len()).into());
    }

    if ciphertext.len() < NONCE_SIZE + 16 {
        // Minimum: nonce (24) + auth tag (16)
        return Err(CryptoError::CiphertextTooShort.into());
    }

    let cipher = XChaCha20Poly1305::new_from_slice(key)
        .map_err(|_| CryptoError::CipherInitFailed)?;

    // Extract nonce from ciphertext
    let nonce = XNonce::from_slice(&ciphertext[..NONCE_SIZE]);
    let encrypted_data = &ciphertext[NONCE_SIZE..];

    // Decrypt and verify authentication
    let plaintext = cipher
        .decrypt(nonce, encrypted_data)
        .map_err(|_| CryptoError::DecryptionFailed)?;

    Ok(plaintext)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_encrypt_decrypt_roundtrip() {
        let key = [0u8; 32];
        let plaintext = b"Hello, ZeroLeak!";

        let ciphertext = encrypt(plaintext, &key).unwrap();
        let decrypted = decrypt(&ciphertext, &key).unwrap();

        assert_eq!(plaintext.to_vec(), decrypted);
    }

    #[test]
    fn test_different_nonces() {
        let key = [0u8; 32];
        let plaintext = b"Same message";

        let ct1 = encrypt(plaintext, &key).unwrap();
        let ct2 = encrypt(plaintext, &key).unwrap();

        // Ciphertexts should differ due to random nonces
        assert_ne!(ct1, ct2);
    }

    #[test]
    fn test_invalid_key_length() {
        let short_key = [0u8; 16];
        let plaintext = b"test";

        assert!(encrypt(plaintext, &short_key).is_err());
    }

    #[test]
    fn test_tampered_ciphertext() {
        let key = [0u8; 32];
        let plaintext = b"Important data";

        let mut ciphertext = encrypt(plaintext, &key).unwrap();
        // Tamper with the ciphertext
        ciphertext[NONCE_SIZE + 5] ^= 0xFF;

        assert!(decrypt(&ciphertext, &key).is_err());
    }
}
