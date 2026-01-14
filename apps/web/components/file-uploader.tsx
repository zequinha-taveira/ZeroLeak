"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/auth";
import { getCrypto } from "@/lib/crypto";
import { ApiClient } from "@/lib/api";
import { generateSearchTokens, deriveSearchKey } from "@/lib/search";
import { Upload, X, File, Loader2, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function FileUploader({ onComplete }: { onComplete?: () => void }) {
    const [file, setFile] = useState<File | null>(null);
    const [uploading, setUploading] = useState(false);
    const [progress, setProgress] = useState("");
    const [error, setError] = useState("");
    const fileInputRef = useRef<HTMLInputElement>(null);
    const { encryptionKey, authKey } = useAuthStore();

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
            setError("");
        }
    };

    const handleUpload = async () => {
        if (!file || !encryptionKey || !authKey) return;

        setUploading(true);
        setError("");
        setProgress("Initializing Crypto...");

        try {
            const crypto = await getCrypto();

            // 1. Read file
            setProgress("Reading file...");
            const buffer = await file.arrayBuffer();
            const data = new Uint8Array(buffer);

            // 2. Encrypt locally
            setProgress("Encrypting locally...");
            const encrypted = crypto.encrypt(data, encryptionKey);

            // 3. Upload to API
            setProgress("Uploading to blind-api...");
            const result = await ApiClient.uploadBlob(encrypted.data, encrypted.hash, authKey);

            // 4. Index for search (generate blind tokens for filename fragments)
            setProgress("Indexing for search...");
            const searchKey = await deriveSearchKey(encryptionKey);
            const fragments = file.name.toLowerCase()
                .split(/[^a-z0-9]/)
                .filter(f => f.length > 2);

            const allTokens: string[] = [];
            for (const frag of fragments) {
                const tokens = await generateSearchTokens(frag, searchKey);
                allTokens.push(...tokens);
            }

            if (allTokens.length > 0) {
                await ApiClient.indexBlob(result.id, allTokens, authKey);
            }

            setProgress("Completed!");
            setFile(null);
            if (onComplete) onComplete();
        } catch (err: any) {
            console.error(err);
            setError(err.message || "Upload failed");
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className="space-y-4">
            <div
                onClick={() => !uploading && fileInputRef.current?.click()}
                className={cn(
                    "border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors",
                    file ? "border-indigo-300 bg-indigo-50" : "border-slate-200 hover:border-indigo-300 hover:bg-slate-50",
                    uploading && "opacity-50 cursor-not-allowed"
                )}
            >
                <input
                    type="file"
                    className="hidden"
                    onChange={handleFileSelect}
                    ref={fileInputRef}
                    disabled={uploading}
                />

                {!file ? (
                    <div className="space-y-2">
                        <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto">
                            <Upload className="w-6 h-6 text-slate-400" />
                        </div>
                        <p className="text-sm font-medium text-slate-900">Click to upload or drag and drop</p>
                        <p className="text-xs text-slate-500">Files are encrypted before leaving your browser</p>
                    </div>
                ) : (
                    <div className="flex items-center justify-between bg-white p-3 rounded-lg border border-indigo-100 shadow-sm">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-indigo-100 rounded flex items-center justify-center">
                                <File className="w-5 h-5 text-indigo-600" />
                            </div>
                            <div className="text-left">
                                <p className="text-sm font-medium text-slate-900 truncate max-w-[200px]">{file.name}</p>
                                <p className="text-xs text-slate-500">{(file.size / 1024).toFixed(1)} KB</p>
                            </div>
                        </div>
                        {!uploading && (
                            <button
                                onClick={(e) => { e.stopPropagation(); setFile(null); }}
                                className="p-1 hover:bg-slate-100 rounded-full text-slate-400 hover:text-red-500"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                )}
            </div>

            {uploading && (
                <div className="flex items-center gap-2 text-sm text-indigo-600 font-medium animate-pulse pb-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {progress}
                </div>
            )}

            {error && (
                <div className="p-3 bg-red-50 border border-red-100 text-red-600 text-xs rounded-md">
                    {error}
                </div>
            )}

            <Button
                onClick={handleUpload}
                className="w-full h-11"
                disabled={!file || uploading}
            >
                {uploading ? "Securing Your Data..." : "Upload & Encrypt"}
            </Button>
        </div>
    );
}
