"use client";

import { useState } from "react";
import { generateMasterKey, deriveInternalKeys } from "@/lib/auth";
import { useAuthStore } from "@/store/auth";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Key, Copy, Check, ShieldCheck, ArrowRight } from "lucide-react";

export default function SetupPage() {
    const [step, setStep] = useState(1);
    const [masterKey, setMasterKey] = useState("");
    const [copied, setCopied] = useState(false);
    const [loading, setLoading] = useState(false);
    const setKeys = useAuthStore(state => state.setKeys);
    const router = useRouter();

    const handleGenerate = () => {
        setMasterKey(generateMasterKey());
        setStep(2);
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(masterKey);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleConfirm = async () => {
        setLoading(true);
        try {
            const keys = await deriveInternalKeys(masterKey);
            setKeys(keys.authKey, keys.encryptionKey, keys.userId, keys.ownerHash, masterKey);
            router.push("/dashboard");
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex items-center justify-center min-h-screen bg-slate-50 p-4">
            <Card className="max-w-md w-full shadow-xl border-t-4 border-t-indigo-500">
                <CardHeader>
                    <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center mb-2">
                        <ShieldCheck className="text-indigo-600 w-6 h-6" />
                    </div>
                    <CardTitle className="text-2xl">Initialize ZeroLeak</CardTitle>
                    <CardDescription>
                        Create your private encryption identities. Everything happens on your device.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {step === 1 && (
                        <div className="space-y-4 py-4 text-center">
                            <p className="text-sm text-slate-600">
                                ZeroLeak is a "blind" storage system. You are in control of your keys.
                                We never see your password or your data.
                            </p>
                            <Button onClick={handleGenerate} className="w-full h-12 text-lg bg-indigo-600 hover:bg-indigo-700">
                                <Key className="mr-2 w-5 h-5" />
                                Generate Master Key
                            </Button>
                        </div>
                    )}

                    {step === 2 && (
                        <div className="space-y-4">
                            <div className="p-4 bg-slate-900 rounded-lg border border-slate-700">
                                <label className="text-xs uppercase font-bold text-indigo-400 mb-2 block">Your Master Key</label>
                                <div className="font-mono text-sm break-all text-white bg-slate-800 p-3 rounded border border-slate-700 select-all">
                                    {masterKey}
                                </div>
                            </div>

                            <div className="bg-amber-50 border border-amber-200 p-3 rounded-md">
                                <p className="text-xs text-amber-800 leading-relaxed font-medium">
                                    ⚠️ IMPORTANT: Save this key somewhere safe (e.g., a password manager).
                                    If you lose it, we cannot recover your data.
                                </p>
                            </div>

                            <Button
                                variant="outline"
                                onClick={handleCopy}
                                className="w-full border-slate-300 hover:bg-slate-100"
                            >
                                {copied ? <Check className="mr-2 w-4 h-4 text-green-600" /> : <Copy className="mr-2 w-4 h-4" />}
                                {copied ? "Copied!" : "Copy to Clipboard"}
                            </Button>
                        </div>
                    )}
                </CardContent>
                <CardFooter>
                    {step === 2 && (
                        <Button
                            disabled={loading}
                            onClick={handleConfirm}
                            className="w-full bg-slate-900 text-white hover:bg-slate-800 group"
                        >
                            {loading ? "Initializing..." : "I've saved it, let's go!"}
                            <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </Button>
                    )}
                </CardFooter>
            </Card>
        </div>
    );
}
