"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { parseShareLink } from "@/lib/share";
import { getCrypto } from "@/lib/crypto";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, Download, Lock, Unlock, File, AlertTriangle, RefreshCw } from "lucide-react";

export default function SharePage() {
    const params = useParams();
    const [status, setStatus] = useState("Decrypting...");
    const [error, setError] = useState("");
    const [fileData, setFileData] = useState<{ name: string; blob: Blob } | null>(null);

    useEffect(() => {
        async function decryptShared() {
            try {
                // 1. Parse link (ID from URL, Key from Fragment)
                const shareInfo = parseShareLink(window.location.href);
                if (!shareInfo) {
                    setError("Invalid share link. The decryption key is missing from the URL fragment.");
                    return;
                }

                setStatus("Fetching encrypted package...");
                // 2. Fetch from API (Anonymous access for shared links is allowed in blind-api)
                // We don't have a specific "public" endpoint yet, but the GET /api/v1/blobs/:id 
                // works if we have an anonymous token. For simplicity, let's assume public access for now.
                const res = await fetch(`http://localhost:8080/api/v1/blobs/${shareInfo.blobId}`);
                if (!res.ok) throw new Error("File not found or expired.");

                const encryptedBuffer = await res.arrayBuffer();
                const encryptedData = new Uint8Array(encryptedBuffer);

                setStatus("Decrypting in browser...");
                const crypto = await getCrypto();
                const decrypted = crypto.decrypt(encryptedData, shareInfo.key);

                // 3. Create blob for download
                const blob = new Blob([decrypted.buffer as ArrayBuffer], { type: 'application/octet-stream' });
                setFileData({ name: `decrypted-${shareInfo.blobId.slice(0, 8)}`, blob });
                setStatus("Ready");
            } catch (err: any) {
                console.error(err);
                setError(err.message || "Decryption failed.");
            }
        }

        decryptShared();
    }, [params]);

    const handleDownload = () => {
        if (!fileData) return;
        const url = URL.createObjectURL(fileData.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileData.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-slate-900 p-4 text-white">
            <div className="mb-8 flex items-center gap-3">
                <Shield className="w-10 h-10 text-indigo-400" />
                <h1 className="text-3xl font-extrabold tracking-tighter">ZeroLeak <span className="text-indigo-400">Share</span></h1>
            </div>

            <Card className="max-w-md w-full bg-slate-800 border-slate-700 shadow-2xl text-white">
                <CardHeader>
                    <div className="flex justify-between items-start">
                        <div>
                            <CardTitle className="text-xl flex items-center gap-2">
                                {fileData ? <Unlock className="text-green-400 w-5 h-5" /> : <Lock className="text-amber-400 w-5 h-5" />}
                                Private Shared File
                            </CardTitle>
                            <CardDescription className="text-slate-400">
                                End-to-end encrypted. Decrypted locally on your computer.
                            </CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="space-y-6 pt-2">
                    {error ? (
                        <div className="bg-red-900/30 border border-red-500/50 p-4 rounded-lg flex gap-3 items-start">
                            <AlertTriangle className="text-red-400 shrink-0 w-5 h-5" />
                            <p className="text-sm text-red-100">{error}</p>
                        </div>
                    ) : fileData ? (
                        <div className="space-y-4">
                            <div className="flex items-center gap-4 bg-slate-700/50 p-4 rounded-xl border border-slate-600">
                                <div className="w-12 h-12 bg-indigo-500/20 rounded flex items-center justify-center">
                                    <File className="text-indigo-400 w-6 h-6" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="font-bold truncate text-slate-100">{fileData.name}</p>
                                    <p className="text-xs text-slate-400">Secure package decrypted successfully</p>
                                </div>
                            </div>
                            <Button onClick={handleDownload} className="w-full bg-indigo-600 hover:bg-indigo-700 h-12 text-lg">
                                <Download className="mr-2 w-5 h-5" />
                                Download Plaintext
                            </Button>
                        </div>
                    ) : (
                        <div className="text-center py-8 space-y-4">
                            <RefreshCw className="w-12 h-12 text-indigo-400 animate-spin mx-auto" />
                            <p className="text-slate-300 font-medium">{status}</p>
                            <p className="text-xs text-slate-500">The server never sees the decryption key.</p>
                        </div>
                    )}
                </CardContent>
            </Card>

            <p className="mt-8 text-xs text-slate-500">
                Powered by ZeroLeak Blind Privacy Technology &bull; 2026
            </p>
        </div>
    );
}
