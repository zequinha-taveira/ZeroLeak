/**
 * ZeroLeak Crypto API
 * 
 * High-level encryption/decryption API with type safety.
 * Wraps the WASM module with ergonomic TypeScript interfaces.
 */

import { loadWasm, getWasm, type Blake3HasherInstance } from './wasm-loader.js';
import type { EncryptedBlob, DerivedKey, CryptoConfig } from './types.js';

const DEFAULT_CONFIG: Required<CryptoConfig> = {
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
};

/**
 * Main crypto class - singleton instance
 */
export class ZeroLeakCrypto {
    private config: Required<CryptoConfig>;

    constructor(config: CryptoConfig = {}) {
        this.config = { ...DEFAULT_CONFIG, ...config };
    }

    /**
     * Get the WASM module version
     */
    version(): string {
        return getWasm().version();
    }

    /**
     * Derive an encryption key from a password
     * 
     * @param password - User password
     * @returns Derived key and salt (save the salt!)
     */
    deriveKey(password: string): DerivedKey {
        const wasm = getWasm();
        const result = wasm.derive_key_with_params(
            password,
            this.config.memoryCost,
            this.config.timeCost,
            this.config.parallelism
        );

        return {
            salt: result.slice(0, 16),
            key: result.slice(16),
        };
    }

    /**
     * Re-derive a key from password and existing salt
     * 
     * @param password - User password
     * @param salt - Salt from previous deriveKey() call
     */
    deriveKeyWithSalt(password: string, salt: Uint8Array): Uint8Array {
        return getWasm().derive_key_with_salt(password, salt);
    }

    /**
     * Encrypt data with XChaCha20-Poly1305
     * 
     * @param plaintext - Data to encrypt
     * @param key - 32-byte key from deriveKey()
     * @returns Encrypted blob with hash and metadata
     */
    encrypt(plaintext: Uint8Array, key: Uint8Array): EncryptedBlob {
        const wasm = getWasm();

        const ciphertext = wasm.encrypt(plaintext, key);
        const hash = wasm.hash_blake3_hex(ciphertext);

        return {
            data: ciphertext,
            hash,
            originalSize: plaintext.length,
            encryptedSize: ciphertext.length,
        };
    }

    /**
     * Decrypt data with XChaCha20-Poly1305
     * 
     * @param ciphertext - Data to decrypt (nonce || ct || tag)
     * @param key - 32-byte key
     * @returns Original plaintext
     * @throws If decryption fails (wrong key or tampered data)
     */
    decrypt(ciphertext: Uint8Array, key: Uint8Array): Uint8Array {
        return getWasm().decrypt(ciphertext, key);
    }

    /**
     * Hash data with BLAKE3 (returns hex string)
     */
    hash(data: Uint8Array): string {
        return getWasm().hash_blake3_hex(data);
    }

    /**
     * Hash data with BLAKE3 (returns bytes)
     */
    hashBytes(data: Uint8Array): Uint8Array {
        return getWasm().hash_blake3(data);
    }

    /**
     * Create a streaming hasher for large files
     */
    createHasher(): StreamingHasher {
        const instance = new (getWasm().Blake3Hasher)();
        return new StreamingHasher(instance);
    }

    /**
     * Encrypt a file (convenience method)
     * 
     * @param file - File to encrypt
     * @param key - Encryption key
     */
    async encryptFile(file: File, key: Uint8Array): Promise<EncryptedBlob> {
        const buffer = await file.arrayBuffer();
        return this.encrypt(new Uint8Array(buffer), key);
    }

    /**
     * Verify blob integrity using stored hash
     */
    verifyIntegrity(blob: EncryptedBlob): boolean {
        const computedHash = this.hash(blob.data);
        return computedHash === blob.hash;
    }
}

/**
 * Streaming BLAKE3 hasher for large files
 */
export class StreamingHasher {
    private instance: Blake3HasherInstance;

    constructor(instance: Blake3HasherInstance) {
        this.instance = instance;
    }

    update(chunk: Uint8Array): this {
        this.instance.update(chunk);
        return this;
    }

    finalize(): string {
        return this.instance.finalize_hex();
    }

    finalizeBytes(): Uint8Array {
        return this.instance.finalize();
    }

    reset(): this {
        this.instance.reset();
        return this;
    }

    free(): void {
        this.instance.free();
    }
}

// Singleton instance
let cryptoInstance: ZeroLeakCrypto | null = null;

/**
 * Initialize the crypto library (call once at app startup)
 */
export async function initCrypto(config?: CryptoConfig): Promise<ZeroLeakCrypto> {
    await loadWasm();
    cryptoInstance = new ZeroLeakCrypto(config);
    return cryptoInstance;
}

/**
 * Get the initialized crypto instance
 */
export function getCrypto(): ZeroLeakCrypto {
    if (!cryptoInstance) {
        throw new Error('Crypto not initialized. Call initCrypto() first.');
    }
    return cryptoInstance;
}
