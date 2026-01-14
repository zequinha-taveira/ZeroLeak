/**
 * ZeroLeak Crypto TypeScript Bindings
 * 
 * High-level API for client-side encryption operations.
 * All crypto happens in WASM - keys never leave the browser.
 */

export { ZeroLeakCrypto, initCrypto, getCrypto } from './crypto.js';
export type { EncryptedBlob, DerivedKey, CryptoConfig } from './types.js';
