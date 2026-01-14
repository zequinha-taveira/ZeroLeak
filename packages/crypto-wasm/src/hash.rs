//! BLAKE3 Hashing
//!
//! Ultra-fast cryptographic hashing for file integrity verification.
//! BLAKE3 is significantly faster than SHA-256 while maintaining security.

use wasm_bindgen::prelude::*;

/// Hash data using BLAKE3 (returns 32 bytes)
#[wasm_bindgen]
pub fn hash_blake3(data: &[u8]) -> Vec<u8> {
    blake3::hash(data).as_bytes().to_vec()
}

/// Hash data using BLAKE3 (returns hex string)
#[wasm_bindgen]
pub fn hash_blake3_hex(data: &[u8]) -> String {
    blake3::hash(data).to_hex().to_string()
}

/// Incremental hasher for large files (streaming)
#[wasm_bindgen]
pub struct Blake3Hasher {
    hasher: blake3::Hasher,
}

#[wasm_bindgen]
impl Blake3Hasher {
    /// Create a new incremental hasher
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            hasher: blake3::Hasher::new(),
        }
    }

    /// Update the hasher with more data
    pub fn update(&mut self, data: &[u8]) {
        self.hasher.update(data);
    }

    /// Finalize and get the hash (32 bytes)
    pub fn finalize(&self) -> Vec<u8> {
        self.hasher.finalize().as_bytes().to_vec()
    }

    /// Finalize and get the hash as hex string
    pub fn finalize_hex(&self) -> String {
        self.hasher.finalize().to_hex().to_string()
    }

    /// Reset the hasher for reuse
    pub fn reset(&mut self) {
        self.hasher.reset();
    }
}

impl Default for Blake3Hasher {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_hash_blake3() {
        let data = b"Hello, ZeroLeak!";
        let hash = hash_blake3(data);
        
        assert_eq!(hash.len(), 32);
    }

    #[test]
    fn test_hash_blake3_hex() {
        let data = b"test";
        let hex = hash_blake3_hex(data);
        
        assert_eq!(hex.len(), 64); // 32 bytes = 64 hex chars
    }

    #[test]
    fn test_incremental_hasher() {
        let data = b"Hello, ZeroLeak!";
        
        // One-shot hash
        let hash1 = hash_blake3(data);

        // Incremental hash
        let mut hasher = Blake3Hasher::new();
        hasher.update(b"Hello, ");
        hasher.update(b"ZeroLeak!");
        let hash2 = hasher.finalize();

        assert_eq!(hash1, hash2);
    }

    #[test]
    fn test_deterministic() {
        let data = b"Same input";
        let hash1 = hash_blake3(data);
        let hash2 = hash_blake3(data);
        
        assert_eq!(hash1, hash2);
    }
}
