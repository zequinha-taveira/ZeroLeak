"use client";

import { useAuthStore } from "@/store/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Copy, Key, Shield, User, Coins, Plus, Check, ArrowLeft, AlertCircle } from "lucide-react";
import { ApiClient } from "@/lib/api";
import { BlindTokenClient } from "@/lib/usage";
import Link from "next/link";
import { useState } from "react";

export default function SettingsPage() {
    const { userId, ownerHash, masterKey, logout } = useAuthStore();
    const [showKeyInfo, setShowKeyInfo] = useState(false);
    const [copied, setCopied] = useState(false);
    const [tokens, setTokens] = useState<{ message: string, signature: string }[]>([]);
    const [loadingCredit, setLoadingCredit] = useState(false);

    const handleAcquireCredit = async () => {
        setLoadingCredit(true);
        try {
            const token = await BlindTokenClient.acquireToken(ApiClient);
            setTokens(prev => [...prev, token]);
        } catch (err) {
            console.error(err);
        } finally {
            setLoadingCredit(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 p-8">
            <div className="max-w-3xl mx-auto space-y-8">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Link href="/dashboard">
                            <Button variant="ghost" size="sm" className="gap-2">
                                <ArrowLeft className="w-4 h-4" />
                                Back to Dashboard
                            </Button>
                        </Link>
                        <h1 className="text-2xl font-bold text-slate-900">Vault Settings</h1>
                    </div>
                    <Button variant="outline" onClick={logout} className="text-red-600 border-red-200 hover:bg-red-50">
                        Lock Vault
                    </Button>
                </div>

                <div className="grid gap-6">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg flex items-center gap-2">
                                <Shield className="w-5 h-5 text-indigo-600" />
                                Identity & Security
                            </CardTitle>
                            <CardDescription>
                                Your unique cryptographic identity in the ZeroLeak network.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="p-4 bg-slate-100 rounded-lg">
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">User ID (Public Hash)</p>
                                <p className="font-mono text-sm break-all text-slate-700">{userId}</p>
                            </div>

                            <div className="bg-amber-50 border border-amber-200 p-4 rounded-lg flex gap-3">
                                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                                <div className="flex-1">
                                    <p className="text-sm font-semibold text-amber-900">Backup your Master Key</p>
                                    <p className="text-xs text-amber-700 mt-1">
                                        ZeroLeak is non-custodial. If you lose your master key, your data is lost forever.
                                        We never store your keys on our servers.
                                    </p>

                                    <div className="mt-4 pt-4 border-t border-amber-200">
                                        {!masterKey ? (
                                            <p className="text-xs text-amber-600 italic">
                                                Master key is not in memory. For security, it's only available right after setup.
                                            </p>
                                        ) : (
                                            <div className="space-y-3">
                                                {!showKeyInfo ? (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => setShowKeyInfo(true)}
                                                        className="bg-amber-100 border-amber-300 text-amber-800 hover:bg-amber-200"
                                                    >
                                                        Reveal Master Key
                                                    </Button>
                                                ) : (
                                                    <div className="space-y-2">
                                                        <div className="p-3 bg-slate-900 rounded font-mono text-[10px] break-all text-indigo-300 border border-indigo-500/30 select-all">
                                                            {masterKey}
                                                        </div>
                                                        <div className="flex gap-2">
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() => {
                                                                    navigator.clipboard.writeText(masterKey || "");
                                                                    setCopied(true);
                                                                    setTimeout(() => setCopied(false), 2000);
                                                                }}
                                                            >
                                                                {copied ? <Check className="w-4 h-4 mr-1" /> : <Copy className="w-4 h-4 mr-1" />}
                                                                {copied ? "Copied!" : "Copy Key"}
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                onClick={() => setShowKeyInfo(false)}
                                                            >
                                                                Hide
                                                            </Button>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg flex items-center gap-2">
                                <Lock className="w-5 h-5 text-indigo-600" />
                                Preferences
                            </CardTitle>
                            <CardDescription>
                                Manage how your local vault behaves.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="flex items-center justify-between py-2">
                                <div>
                                    <p className="text-sm font-medium text-slate-900">Auto-lock timeout</p>
                                    <p className="text-xs text-slate-500">Automatically lock your vault after inactivity.</p>
                                </div>
                                <select className="text-sm bg-white border border-slate-200 rounded p-1">
                                    <option>Never</option>
                                    <option>1 hour</option>
                                    <option>4 hours</option>
                                    <option>24 hours</option>
                                </select>
                            </div>

                            <div className="flex items-center justify-between py-2 border-t border-slate-100">
                                <div>
                                    <p className="text-sm font-medium text-slate-900">Theme</p>
                                    <p className="text-xs text-slate-500">Choose your interface appearance.</p>
                                </div>
                                <div className="flex gap-2">
                                    <Button variant="outline" size="sm" className="bg-slate-50 border-indigo-200 text-indigo-700">Light</Button>
                                    <Button variant="outline" size="sm">Dark</Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Privacy Credits (Phase 5) */}
                    <Card className="bg-slate-800 border-slate-700 text-white shadow-xl">
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <Coins className="w-5 h-5 text-amber-400" />
                                <CardTitle>Privacy Credits</CardTitle>
                            </div>
                            <CardDescription className="text-sm text-slate-400">
                                Anonymous bandwidth credits using RSA Blind Signatures. Paid without tracking.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex items-center justify-between p-4 bg-slate-900 rounded-xl border border-slate-700">
                                <div className="space-y-1">
                                    <p className="text-sm font-medium">Available Credits</p>
                                    <p className="text-2xl font-bold">{tokens.length}</p>
                                </div>
                                <Button
                                    onClick={handleAcquireCredit}
                                    disabled={loadingCredit}
                                    className="bg-amber-600 hover:bg-amber-700"
                                >
                                    {loadingCredit ? "Blinding..." : (
                                        <>
                                            <Plus className="w-4 h-4 mr-2" />
                                            Get Credit
                                        </>
                                    )}
                                </Button>
                            </div>

                            {tokens.length > 0 && (
                                <div className="space-y-2">
                                    <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Unspent Blind Tokens</p>
                                    <div className="space-y-2 max-h-40 overflow-y-auto pr-2">
                                        {tokens.map((t, i) => (
                                            <div key={i} className="flex items-center justify-between p-2 bg-slate-900/50 rounded-lg border border-slate-800 text-[10px] font-mono">
                                                <span className="truncate w-32 text-slate-400">Msg: {t.message}</span>
                                                <span className="truncate w-32 text-slate-400">Sig: {t.signature}</span>
                                                <Check className="w-3 h-3 text-green-500" />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                <div className="text-center pt-8">
                    <p className="text-xs text-slate-400">
                        ZeroLeak Privacy v1.0 &bull; Secure Blind Storage
                    </p>
                </div>
            </div>
        </div>
    );
}
