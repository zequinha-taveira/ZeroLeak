/**
 * Type definitions for ZeroLeak crypto operations
 */

/** Encrypted blob with metadata for storage */
export interface EncryptedBlob {
    /** Ciphertext including nonce and auth tag */
    data: Uint8Array;
    /** BLAKE3 hash of the ciphertext (for integrity verification) */
    hash: string;
    /** Original file size (for quota tracking) */
    originalSize: number;
    /** Encrypted size */
    encryptedSize: number;
}

/** Result from key derivation */
export interface DerivedKey {
    /** The 32-byte encryption key */
    key: Uint8Array;
    /** The salt used (store this alongside encrypted data) */
    salt: Uint8Array;
}

/** Configuration for crypto operations */
export interface CryptoConfig {
    /** Argon2id memory cost in KiB (default: 19456 = 19 MiB) */
    memoryCost?: number;
    /** Argon2id time cost / iterations (default: 2) */
    timeCost?: number;
    /** Argon2id parallelism (default: 1) */
    parallelism?: number;
}

/** Stream encryption chunk */
export interface EncryptedChunk {
    /** Chunk index */
    index: number;
    /** Encrypted chunk data */
    data: Uint8Array;
    /** Is this the final chunk? */
    isFinal: boolean;
}
