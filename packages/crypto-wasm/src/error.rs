//! Error types for crypto operations

use thiserror::Error;

#[derive(Error, Debug)]
pub enum CryptoError {
    #[error("Invalid key length: expected 32 bytes, got {0}")]
    InvalidKeyLength(usize),

    #[error("Invalid salt length: expected 16 bytes, got {0}")]
    InvalidSaltLength(usize),

    #[error("Invalid salt encoding")]
    InvalidSaltEncoding,

    #[error("Ciphertext too short")]
    CiphertextTooShort,

    #[error("Failed to initialize cipher")]
    CipherInitFailed,

    #[error("Encryption failed")]
    EncryptionFailed,

    #[error("Decryption failed - data may be corrupted or tampered")]
    DecryptionFailed,

    #[error("Key derivation failed")]
    KeyDerivationFailed,

    #[error("Invalid KDF parameters")]
    InvalidKdfParams,
}

// Note: wasm_bindgen provides a blanket impl `From<E: Error> for JsError`
// so we don't need a manual conversion here
