"use client";

import { getCrypto } from "./crypto";

/**
 * Generates a one-time sharing link for a blob.
 * 
 * The key is kept in the URL fragment (#), so it never touches the server.
 */
export async function createShareLink(blobId: string, encryptionKey: Uint8Array) {
    // In a real implementation, we might want to re-encrypt for a specific share link
    // or just pass the decryption key in the fragment.

    // For ZeroLeak, the fragment contains the hex decryption key.
    const keyHex = Array.from(encryptionKey, b => b.toString(16).padStart(2, '0')).join('');

    const baseUrl = window.location.origin;
    return `${baseUrl}/share/${blobId}#${keyHex}`;
}

/**
 * Parses a share link and extracts the ID and Key.
 */
export function parseShareLink(url: string) {
    try {
        const u = new URL(url);
        const blobId = u.pathname.split('/').pop() || "";
        const keyHex = u.hash.startsWith('#') ? u.hash.slice(1) : "";

        if (!blobId || !keyHex) return null;

        // Convert hex to Uint8Array
        const key = new Uint8Array(keyHex.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));

        return { blobId, key };
    } catch (e) {
        return null;
    }
}
