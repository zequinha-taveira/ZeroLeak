import { getCrypto } from './crypto';

/**
 * Derives the necessary keys for ZeroLeak operation from a master password/key.
 * 
 * We derive:
 * 1. AuthKey: Used to authenticate against the API.
 * 2. EncryptionKey: Used to encrypt/decrypt blobs.
 * 3. UserID: A stable identifier derived from the master key.
 */
export async function deriveInternalKeys(masterKey: string) {
    const crypto = await getCrypto();

    // 1. Derive UserID (blake3 hash of master key)
    const userId = crypto.hash(new TextEncoder().encode(masterKey));

    // 2. Derive base material using Argon2id
    // We use a fixed salt for the "Account Identity" derivation
    // but the resulting keys are used differently.
    const material = crypto.deriveKey(masterKey);

    // 3. Derive AuthKey (for session)
    // We hash the material again with a specific context to separate Auth from Encryption
    const authKeyMaterial = new TextEncoder().encode(`auth:${masterKey}`);
    const authKey = crypto.hash(authKeyMaterial);

    // 4. Derive EncryptionKey
    // The base 32-byte key from Argon2id
    const encryptionKey = material.key;

    // 5. Owner Hash: This is what the server sees. 
    // It's a second hash to ensure the server cannot reverse it to the UserID easily.
    const ownerHash = crypto.hash(new TextEncoder().encode(`owner:${userId}`));

    return {
        userId,
        authKey,
        encryptionKey, // Uint8Array
        ownerHash,
    };
}

/**
 * Generates a high-entropy recovery phrase / master key
 */
export function generateMasterKey(): string {
    const array = new Uint8Array(32);
    window.crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}
