/**
 * Simple RSA Blinding Utility for Usage Tokens
 * Uses native JS BigInt for modular arithmetic.
 */

export class BlindTokenClient {
    /**
     * Generate a new random token and blind it
     */
    static async acquireToken(apiClient: any) {
        // 1. Get Public Key from server
        const pubKey = await apiClient.getUsagePubkey();
        const n = BigInt("0x" + pubKey.n);
        const e = BigInt("0x" + pubKey.e);

        // 2. Generate random serial m and blinding factor r
        // In a real app, use crypto.getRandomValues
        const m = BigInt("0x" + Array.from(crypto.getRandomValues(new Uint8Array(32))).map(b => b.toString(16).padStart(2, '0')).join(''));
        const r = BigInt("0x" + Array.from(crypto.getRandomValues(new Uint8Array(32))).map(b => b.toString(16).padStart(2, '0')).join(''));

        // 3. Blind message
        const blinded = this.blind(m, r, n, e);

        // 4. Get Blind Signature from server
        const blindedSigHex = await apiClient.signUsageToken(blinded.toString(16));
        const sPrime = BigInt("0x" + blindedSigHex);

        // 5. Unblind signature
        const s = this.unblind(sPrime, r, n);

        return {
            message: m.toString(16),
            signature: s.toString(16)
        };
    }

    /**
     * Modular exponentiation: (base ** exp) % mod
     */
    static modPow(base: bigint, exp: bigint, mod: bigint): bigint {
        let res = 1n;
        base = base % mod;
        while (exp > 0n) {
            if (exp % 2n === 1n) res = (res * base) % mod;
            base = (base * base) % mod;
            exp = exp / 2n;
        }
        return res;
    }

    /**
     * Modular Inverse using Extended Euclidean Algorithm
     */
    static modInverse(a: bigint, m: bigint): bigint {
        let [m0, y, x] = [m, 0n, 1n];
        if (m === 1n) return 0n;
        while (a > 1n) {
            let q = a / m;
            let t = m;
            m = a % m;
            a = t;
            t = y;
            y = x - q * y;
            x = t;
        }
        if (x < 0n) x += m0;
        return x;
    }

    /**
     * Blind a message m with public key (n, e) and blinding factor r
     */
    static blind(m: bigint, r: bigint, n: bigint, e: bigint): bigint {
        const re = this.modPow(r, e, n);
        return (m * re) % n;
    }

    /**
     * Unblind a signature s' with blinding factor r
     */
    static unblind(sPrime: bigint, r: bigint, n: bigint): bigint {
        const rInv = this.modInverse(r, n);
        return (sPrime * rInv) % n;
    }
}
