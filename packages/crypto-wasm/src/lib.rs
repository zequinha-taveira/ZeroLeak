//! ZeroLeak Crypto WASM Module
//! 
//! Client-side cryptographic primitives for blind-by-design storage.
//! All encryption/decryption happens in the browser - the server never sees plaintext.

mod xchacha;
mod kdf;
mod hash;
mod error;

pub use xchacha::{encrypt, decrypt};
pub use kdf::derive_key;
pub use hash::{hash_blake3, hash_blake3_hex};

use wasm_bindgen::prelude::*;

/// Initialize the WASM module (call once on load)
#[wasm_bindgen(start)]
pub fn init() {
    #[cfg(feature = "console_error_panic_hook")]
    console_error_panic_hook::set_once();
}

/// Get the library version
#[wasm_bindgen]
pub fn version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}
