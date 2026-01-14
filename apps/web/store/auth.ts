import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AuthState {
    // Opaque identifiers
    userId: string | null;
    ownerHash: string | null;

    // Ephemeral keys (never persisted in plaintext)
    authKey: string | null;      // Used for JWT / Session
    encryptionKey: Uint8Array | null; // Used for Blobs
    masterKey: string | null;    // Recovery phrase (optional, in-memory only)

    // Persisted (encrypted/wrapped)
    isSetup: boolean;

    // Actions
    setKeys: (authKey: string, encryptionKey: Uint8Array, userId: string, ownerHash: string, masterKey?: string) => void;
    logout: () => void;
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set) => ({
            userId: null,
            ownerHash: null,
            authKey: null,
            encryptionKey: null,
            masterKey: null,
            isSetup: false,

            setKeys: (authKey, encryptionKey, userId, ownerHash, masterKey) =>
                set({ authKey, encryptionKey, userId, ownerHash, masterKey: masterKey || null, isSetup: true }),

            logout: () => set({
                authKey: null,
                encryptionKey: null,
                userId: null,
                ownerHash: null,
                masterKey: null
            }),
        }),
        {
            name: 'zl-auth-storage',
            // Only persist isSetup status, not the keys themselves!
            // Keys are kept in memory and cleared on reload/logout.
            partialize: (state) => ({ isSetup: state.isSetup }),
        }
    )
);
