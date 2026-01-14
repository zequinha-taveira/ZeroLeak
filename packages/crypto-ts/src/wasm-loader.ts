/**
 * WASM Module Loader
 * 
 * Handles lazy initialization of the crypto WASM module.
 */

// Types for the WASM module exports
export interface CryptoWasmModule {
    version(): string;
    encrypt(plaintext: Uint8Array, key: Uint8Array): Uint8Array;
    decrypt(ciphertext: Uint8Array, key: Uint8Array): Uint8Array;
    derive_key(password: string): Uint8Array;
    derive_key_with_params(
        password: string,
        memoryKib: number,
        iterations: number,
        parallelism: number
    ): Uint8Array;
    derive_key_with_salt(password: string, salt: Uint8Array): Uint8Array;
    hash_blake3(data: Uint8Array): Uint8Array;
    hash_blake3_hex(data: Uint8Array): string;
    Blake3Hasher: {
        new(): Blake3HasherInstance;
    };
}

export interface Blake3HasherInstance {
    update(data: Uint8Array): void;
    finalize(): Uint8Array;
    finalize_hex(): string;
    reset(): void;
    free(): void;
}

let wasmModule: CryptoWasmModule | null = null;
let initPromise: Promise<CryptoWasmModule> | null = null;

/**
 * Initialize the WASM module (lazy, singleton)
 */
export async function loadWasm(): Promise<CryptoWasmModule> {
    if (wasmModule) {
        return wasmModule;
    }

    if (initPromise) {
        return initPromise;
    }

    initPromise = (async () => {
        // Dynamic import of the WASM module
        const wasm = await import('../wasm/crypto_wasm.js');
        await wasm.default();

        wasmModule = wasm as unknown as CryptoWasmModule;
        return wasmModule;
    })();

    return initPromise;
}

/**
 * Get the initialized WASM module (throws if not initialized)
 */
export function getWasm(): CryptoWasmModule {
    if (!wasmModule) {
        throw new Error('WASM module not initialized. Call initCrypto() first.');
    }
    return wasmModule;
}

/**
 * Check if WASM module is loaded
 */
export function isWasmLoaded(): boolean {
    return wasmModule !== null;
}
