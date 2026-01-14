"use client";

import { useEffect, useState } from "react";
import { useAuthStore } from "@/store/auth";
import { Button } from "@/components/ui/button";
import { ApiClient } from "@/lib/api";
import { FileUploader } from "@/components/file-uploader";
import { getCrypto } from "@/lib/crypto";
import {
    Shield,
    HardDrive,
    Search,
    Settings,
    LogOut,
    User,
    Plus,
    File as FileIcon,
    RefreshCw,
    MoreVertical,
    Download,
    Trash2,
    Share2
} from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { SearchBar } from "@/components/search-bar";
import { generateSearchTokens, deriveSearchKey } from "@/lib/search";
import { createShareLink } from "@/lib/share";
import { cn } from "@/lib/utils";
import Link from "next/link";

export default function DashboardPage() {
    const { userId, encryptionKey, authKey, logout } = useAuthStore();
    const [blobs, setBlobs] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searching, setSearching] = useState(false);
    const [uploadOpen, setUploadOpen] = useState(false);

    const loadBlobs = async () => {
        if (!authKey) return;
        setLoading(true);
        try {
            const data = await ApiClient.listBlobs(authKey);
            setBlobs(data);
        } catch (err) {
            console.error("Failed to load blobs:", err);
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = async (query: string) => {
        if (!query.trim() || !encryptionKey || !authKey) {
            if (!query.trim()) loadBlobs();
            return;
        }

        setSearching(true);
        try {
            const searchKey = await deriveSearchKey(encryptionKey);
            const tokens = await generateSearchTokens(query, searchKey);
            const rawResults = await ApiClient.search(tokens[0], authKey);

            setBlobs(rawResults.map((r: any) => ({ ...r.blob, id: r.blob_id })));
        } catch (err) {
            console.error("Search failed:", err);
        } finally {
            setSearching(false);
        }
    };

    const handleShare = async (blobId: string) => {
        if (!encryptionKey) return;
        try {
            const link = await createShareLink(blobId, encryptionKey);
            await navigator.clipboard.writeText(link);
            alert("Share link copied to clipboard! (Fragment contains decryption key)");
        } catch (err) {
            console.error("Sharing failed:", err);
        }
    };

    const handleDownload = async (blobId: string) => {
        if (!authKey || !encryptionKey) return;
        try {
            setLoading(true);
            const encryptedData = await ApiClient.downloadBlob(blobId, authKey);
            const crypto = await getCrypto();
            const decrypted = crypto.decrypt(encryptedData, encryptionKey);

            const blob = new Blob([decrypted.buffer as ArrayBuffer], { type: 'application/octet-stream' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `decrypted-${blobId.slice(0, 8)}`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch (err) {
            console.error("Download/Decryption failed:", err);
            alert("Failed to download or decrypt file.");
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (blobId: string) => {
        if (!authKey) return;
        if (!confirm("Are you sure you want to delete this file? This action is irreversible.")) return;

        try {
            await ApiClient.deleteBlob(blobId, authKey);
            loadBlobs();
        } catch (err) {
            console.error("Deletion failed:", err);
            alert("Failed to delete file.");
        }
    };

    useEffect(() => {
        loadBlobs();
    }, [authKey]);

    return (
        <div className="flex h-screen bg-slate-50">
            {/* Sidebar */}
            <aside className="w-64 bg-white border-r border-slate-200 flex flex-col">
                <div className="p-6 border-b border-slate-100 flex items-center gap-2">
                    <Shield className="w-8 h-8 text-indigo-600" />
                    <span className="font-bold text-xl tracking-tight">ZeroLeak</span>
                </div>

                <nav className="flex-1 p-4 space-y-1">
                    <NavItem icon={<HardDrive className="w-4 h-4" />} label="My Files" active />
                    <NavItem icon={<Search className="w-4 h-4" />} label="Search" />
                    <Link href="/settings">
                        <NavItem icon={<Settings className="w-4 h-4" />} label="Settings" />
                    </Link>
                </nav>

                <div className="p-4 border-t border-slate-100 mt-auto">
                    <div className="flex items-center gap-3 p-2 mb-4 bg-slate-50 rounded-lg">
                        <div className="w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center">
                            <User className="w-4 h-4 text-indigo-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold truncate">User Identity</p>
                            <p className="text-[10px] text-slate-500 truncate">{userId}</p>
                        </div>
                    </div>
                    <Button variant="ghost" onClick={logout} className="w-full justify-start text-slate-600 hover:text-red-600 hover:bg-red-50">
                        <LogOut className="mr-2 w-4 h-4" />
                        Lock Vault
                    </Button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
                <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8">
                    <div className="flex items-center gap-4 flex-1 max-w-xl">
                        <SearchBar onSearch={handleSearch} loading={searching} />
                        <button
                            onClick={loadBlobs}
                            className="p-1.5 hover:bg-slate-100 rounded-full text-slate-400 transition-colors"
                            title="Refresh"
                        >
                            <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
                        </button>
                    </div>

                    <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
                        <DialogTrigger asChild>
                            <Button size="sm" className="gap-2">
                                <Plus className="w-4 h-4" />
                                New Upload
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Secure Upload</DialogTitle>
                                <DialogDescription>
                                    Select a file to encrypt and store in your blind vault.
                                </DialogDescription>
                            </DialogHeader>
                            <FileUploader onComplete={() => {
                                setUploadOpen(false);
                                loadBlobs();
                            }} />
                        </DialogContent>
                    </Dialog>
                </header>

                <div className="flex-1 overflow-y-auto p-8">
                    <div className="max-w-5xl mx-auto text-slate-400">
                        {loading && blobs.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-64 border-2 border-dashed rounded-xl">
                                <RefreshCw className="w-8 h-8 animate-spin mb-2" />
                                <p className="text-sm">Loading your vault...</p>
                            </div>
                        ) : blobs.length === 0 ? (
                            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center space-y-4">
                                <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <HardDrive className="w-8 h-8 text-slate-400" />
                                </div>
                                <h3 className="text-lg font-semibold text-slate-900">No files yet</h3>
                                <p className="text-slate-500 max-w-sm mx-auto">
                                    Your data is encrypted in your browser before being sent to our servers.
                                    Start by uploading your first sensitive file.
                                </p>
                                <Button onClick={() => setUploadOpen(true)} variant="outline" className="mt-4">
                                    <Plus className="mr-2 w-4 h-4" />
                                    Upload First File
                                </Button>
                            </div>
                        ) : (
                            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-slate-50 border-b border-slate-200">
                                        <tr>
                                            <th className="px-6 py-3 font-semibold text-slate-700">Name / ID</th>
                                            <th className="px-6 py-3 font-semibold text-slate-700 text-right">Size</th>
                                            <th className="px-6 py-3 font-semibold text-slate-700 text-right">Created</th>
                                            <th className="px-6 py-3 font-semibold text-slate-700 w-10"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {blobs.map((blob) => (
                                            <tr key={blob.id} className="hover:bg-slate-50 transition-colors group">
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-8 h-8 bg-slate-100 rounded flex items-center justify-center group-hover:bg-indigo-100 transition-colors">
                                                            <FileIcon className="w-4 h-4 text-slate-400 group-hover:text-indigo-600" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="font-medium text-slate-900 truncate">
                                                                {blob.id.slice(0, 12)}...
                                                            </p>
                                                            <p className="text-[10px] text-slate-400 font-mono truncate max-w-[150px]">
                                                                {blob.hash.slice(0, 24)}...
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-right text-slate-500">
                                                    {(blob.size_bytes / 1024).toFixed(1)} KB
                                                </td>
                                                <td className="px-6 py-4 text-right text-slate-500">
                                                    {new Date(blob.created_at).toLocaleDateString()}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <button
                                                            onClick={() => handleShare(blob.id)}
                                                            className="p-1.5 hover:bg-slate-200 rounded text-slate-500"
                                                            title="Share Link"
                                                        >
                                                            <Share2 className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDownload(blob.id)}
                                                            className="p-1.5 hover:bg-slate-200 rounded text-slate-500"
                                                            title="Download"
                                                        >
                                                            <Download className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDelete(blob.id)}
                                                            className="p-1.5 hover:bg-red-50 rounded text-slate-500 hover:text-red-600"
                                                            title="Delete"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}

function NavItem({ icon, label, active = false }: { icon: React.ReactNode, label: string, active?: boolean }) {
    return (
        <a href="#" className={cn(
            "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
            active ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
        )}>
            {icon}
            {label}
        </a>
    );
}
