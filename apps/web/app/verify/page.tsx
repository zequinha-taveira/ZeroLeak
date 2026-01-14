"use client";

import { useEffect, useState } from "react";
import { getCrypto } from "@/lib/crypto";

export default function VerifyPage() {
    const [status, setStatus] = useState("Initializing WASM...");
    const [hash, setHash] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        async function verify() {
            try {
                const crypto = await getCrypto();
                setStatus("WASM Loaded! Testing BLAKE3...");

                const data = new TextEncoder().encode("Hello ZeroLeak");
                const hash = crypto.hash(data);
                setHash(hash);
                setStatus("Verification Successful ✅");
            } catch (err: any) {
                console.error(err);
                setError(err.message || "Unknown error");
                setStatus("Verification Failed ❌");
            }
        }

        verify();
    }, []);

    return (
        <div className="p-8 font-mono">
            <h1 className="text-2xl font-bold mb-4">Crypto Verification</h1>
            <div className="space-y-2">
                <p>Status: <span className="font-bold">{status}</span></p>
                {hash && <p>BLAKE3("Hello ZeroLeak"): <br /><code className="bg-gray-100 p-1 rounded">{hash}</code></p>}
                {error && <p className="text-red-500">Error: {error}</p>}
            </div>
        </div>
    );
}
