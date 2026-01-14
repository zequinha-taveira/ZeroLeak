import { useAuthStore } from "@/store/auth";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

export class ApiClient {
    /**
     * Get an anonymous JWT token if needed (for initial setup/discovery)
     */
    static async getAnonymousToken() {
        const res = await fetch(`${API_BASE_URL}/api/v1/auth/anonymous`, {
            method: "POST"
        });
        if (!res.ok) throw new Error("Failed to get anonymous token");
        return await res.json();
    }

    /**
     * Upload an encrypted blob
     */
    static async uploadBlob(encryptedData: Uint8Array, hash: string, authKey: string) {
        const formData = new FormData();
        const blob = new Blob([encryptedData.buffer as ArrayBuffer], { type: 'application/octet-stream' });
        formData.append('file', blob);

        const res = await fetch(`${API_BASE_URL}/api/v1/blobs`, {
            method: "POST",
            headers: {
                'Authorization': `Bearer ${authKey}`,
                'X-Blob-Hash': hash,
            },
            body: formData,
        });

        if (!res.ok) {
            const error = await res.json();
            throw new Error(error.error || "Upload failed");
        }

        return await res.json();
    }

    /**
     * List blobs for the current owner
     */
    static async listBlobs(authKey: string) {
        const res = await fetch(`${API_BASE_URL}/api/v1/blobs`, {
            headers: {
                'Authorization': `Bearer ${authKey}`,
            },
        });

        if (!res.ok) throw new Error("Failed to list blobs");
        return await res.json();
    }

    /**
     * Index search tokens for a blob
     */
    static async indexBlob(blobId: string, tokens: string[], authKey: string) {
        const res = await fetch(`${API_BASE_URL}/api/v1/index`, {
            method: "POST",
            headers: {
                'Authorization': `Bearer ${authKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                blob_id: blobId,
                tokens,
            }),
        });

        if (!res.ok) throw new Error("Failed to index blob");
        return await res.json();
    }

    /**
     * Search for blobs by tokens (Phase 4 Refinement)
     */
    static async search(tokens: string[], authKey: string) {
        const res = await fetch(`${API_BASE_URL}/api/v1/search`, {
            method: "POST",
            headers: {
                'Authorization': `Bearer ${authKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ tokens }),
        });

        if (!res.ok) throw new Error("Search failed");
        return await res.json();
    }

    /**
     * Get usage token public key (Phase 5)
     */
    static async getUsagePubkey() {
        const res = await fetch(`${API_BASE_URL}/api/v1/usage/pubkey`);
        if (!res.ok) throw new Error("Failed to get usage pubkey");
        return await res.json();
    }

    /**
     * Blind sign a usage token (Phase 5)
     */
    static async signUsageToken(blindedMessageHex: string) {
        const res = await fetch(`${API_BASE_URL}/api/v1/usage/sign`, {
            method: "POST",
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ blinded_message: blindedMessageHex }),
        });
        if (!res.ok) throw new Error("Failed to sign usage token");
        return await res.json();
    }

    /**
     * Download a blob as a buffer (with optional usage tokens)
     */
    static async downloadBlob(blobId: string, authKey: string, usageToken?: { message: string, signature: string }): Promise<Uint8Array> {
        const headers: Record<string, string> = {
            'Authorization': `Bearer ${authKey}`,
        };

        if (usageToken) {
            headers['X-Usage-Message'] = usageToken.message;
            headers['X-Usage-Signature'] = usageToken.signature;
        }

        const res = await fetch(`${API_BASE_URL}/api/v1/blobs/${blobId}`, {
            headers,
        });

        if (!res.ok) {
            if (res.status === 402) throw new Error("USAGE_TOKEN_REQUIRED");
            throw new Error("Failed to download blob");
        }
        const buffer = await res.arrayBuffer();
        return new Uint8Array(buffer);
    }

    /**
     * Delete a blob
     */
    static async deleteBlob(blobId: string, authKey: string) {
        const res = await fetch(`${API_BASE_URL}/api/v1/blobs/${blobId}`, {
            method: "DELETE",
            headers: {
                'Authorization': `Bearer ${authKey}`,
            },
        });

        if (!res.ok) throw new Error("Failed to delete blob");
        return await res.json();
    }
}
