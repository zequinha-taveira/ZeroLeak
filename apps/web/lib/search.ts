import { getCrypto } from './crypto';

/**
 * Generates opaque search tokens for a given term.
 * In a real SSE implementation, this would use a Keyed Hash (HMAC/BLAKE3-Keyed)
 * with a dedicated search key.
 */
export async function generateSearchTokens(query: string, searchKey: Uint8Array): Promise<string[]> {
    const crypto = await getCrypto();

    // Normalize and split into words
    const words = query.toLowerCase().trim().split(/\s+/).filter(w => w.length >= 2);
    if (words.length === 0) return [];

    const tokenSet = new Set<string>();
    const encoder = new TextEncoder();

    for (const word of words) {
        // 1. Exact match token for the word
        tokenSet.add(deriveToken(word, searchKey, crypto, encoder));

        // 2. Prefix tokens (from 3 chars up to full length - 1)
        // We cap this to avoid too many tokens and leaking too much information.
        for (let i = 3; i < word.length; i++) {
            const prefix = word.substring(0, i);
            tokenSet.add(deriveToken(prefix, searchKey, crypto, encoder));
        }
    }

    return Array.from(tokenSet);
}

/**
 * Helper to derive a blind token from a string and key.
 */
function deriveToken(input: string, key: Uint8Array, crypto: any, encoder: TextEncoder): string {
    const data = new Uint8Array(key.length + input.length);
    data.set(key);
    data.set(encoder.encode(input), key.length);
    return crypto.hash(data);
}

/**
 * Derives a dedicated Search Key from the master encryption key.
 */
export async function deriveSearchKey(encryptionKey: Uint8Array): Promise<Uint8Array> {
    const crypto = await getCrypto();
    // Hash the encryption key with a salt to get a domain-separated search key
    const salt = new TextEncoder().encode("zeroleak-sse-v1");
    const data = new Uint8Array(encryptionKey.length + salt.length);
    data.set(encryptionKey);
    data.set(salt, encryptionKey.length);

    return crypto.hashBytes(data);
}
