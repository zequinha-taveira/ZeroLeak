import { initCrypto, ZeroLeakCrypto } from '@zeroleak/crypto-ts';

let cryptoInstance: ZeroLeakCrypto | null = null;
let initPromise: Promise<ZeroLeakCrypto> | null = null;

export const getCrypto = async (): Promise<ZeroLeakCrypto> => {
    if (cryptoInstance) return cryptoInstance;

    if (!initPromise) {
        initPromise = (async () => {
            await initCrypto();
            cryptoInstance = new ZeroLeakCrypto();
            return cryptoInstance;
        })();
    }

    return initPromise;
};
