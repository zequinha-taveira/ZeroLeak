"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
    Shield,
    Globe,
    Lock,
    Server,
    CheckCircle2,
    ArrowRight,
    ArrowLeft,
    Download,
    AlertCircle
} from "lucide-react";
import { cn } from "@/lib/utils";

type Step = "domain" | "traefik" | "storage" | "finalize";

export default function SetupWizardPage() {
    const [step, setStep] = useState<Step>("domain");
    const [config, setConfig] = useState({
        domain: "",
        email: "",
        storageType: "local",
        s3Key: "",
        s3Secret: "",
        s3Region: "",
        s3Bucket: "",
        upstreamUrl: ""
    });

    const nextStep = () => {
        if (step === "domain") setStep("traefik");
        else if (step === "traefik") setStep("storage");
        else if (step === "storage") setStep("finalize");
    };

    const prevStep = () => {
        if (step === "traefik") setStep("domain");
        else if (step === "storage") setStep("traefik");
        else if (step === "finalize") setStep("storage");
    };

    const handleDownloadEnv = () => {
        const envContent = `# ZeroLeak Configuration - Generated on ${new Date().toLocaleDateString()}
BASE_DOMAIN=${config.domain}
ADMIN_EMAIL=${config.email}
STORAGE_BACKEND=${config.storageType}
${config.storageType === 's3' ? `
S3_BUCKET=${config.s3Bucket}
S3_REGION=${config.s3Region}
S3_ACCESS_KEY=${config.s3Key}
S3_SECRET_KEY=${config.s3Secret}
` : config.storageType === 'proxy' ? `
UPSTREAM_URL=${config.upstreamUrl}
` : 'STORAGE_LOCAL_PATH=./data/blobs'}
JWT_SECRET=${Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)}
`;
        const blob = new Blob([envContent], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'zeroleak.env';
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleDownloadCompose = () => {
        const yamlContent = `version: '3.8'
services:
  blind-api:
    image: zeroleak/blind-api:latest
    env_file: ./zeroleak.env
    volumes:
      - ./data:/app/data
    networks:
      - zeroleak-net
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.api.rule=Host(\`api.\${BASE_DOMAIN}\`)"
      - "traefik.http.routers.api.entrypoints=websecure"
      - "traefik.http.routers.api.tls.certresolver=myresolver"

  web:
    image: zeroleak/web:latest
    env_file: ./zeroleak.env
    networks:
      - zeroleak-net
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.web.rule=Host(\`\${BASE_DOMAIN}\`)"
      - "traefik.http.routers.web.entrypoints=websecure"
      - "traefik.http.routers.web.tls.certresolver=myresolver"

networks:
  zeroleak-net:
    driver: bridge
`;
        const blob = new Blob([yamlContent], { type: 'text/yaml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'docker-compose.yml';
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center py-12 px-4">
            <div className="w-full max-w-2xl space-y-8">
                {/* Header */}
                <div className="text-center space-y-2">
                    <div className="flex justify-center mb-4">
                        <div className="p-3 bg-indigo-500/20 rounded-2xl">
                            <Shield className="w-12 h-12 text-indigo-400" />
                        </div>
                    </div>
                    <h1 className="text-3xl font-bold tracking-tight">ZeroLeak Setup Wizard</h1>
                    <p className="text-slate-400">Configure your private, blind-by-design storage node.</p>
                </div>

                {/* Stepper */}
                <div className="flex justify-between max-w-md mx-auto relative mb-12">
                    <div className="absolute top-1/2 left-0 w-full h-0.5 bg-slate-800 -translate-y-1/2 -z-10" />
                    <StepIndicator current={step === "domain"} completed={step !== "domain"} icon={<Globe className="w-4 h-4" />} />
                    <StepIndicator current={step === "traefik"} completed={["storage", "finalize"].includes(step)} icon={<Lock className="w-4 h-4" />} />
                    <StepIndicator current={step === "storage"} completed={step === "finalize"} icon={<Server className="w-4 h-4" />} />
                    <StepIndicator current={step === "finalize"} completed={false} icon={<CheckCircle2 className="w-4 h-4" />} />
                </div>

                {/* Content */}
                <Card className="bg-slate-800 border-slate-700 text-white shadow-2xl">
                    <CardHeader>
                        {step === "domain" && (
                            <>
                                <CardTitle>Domain Configuration</CardTitle>
                                <CardDescription className="text-slate-400">Where will your ZeroLeak instance be reachable?</CardDescription>
                            </>
                        )}
                        {step === "traefik" && (
                            <>
                                <CardTitle>SSL & Reverse Proxy</CardTitle>
                                <CardDescription className="text-slate-400">Secure your gateway with Traefik and Let's Encrypt.</CardDescription>
                            </>
                        )}
                        {step === "storage" && (
                            <>
                                <CardTitle>Storage Backend</CardTitle>
                                <CardDescription className="text-slate-400">Choose where to store the encrypted blind blobs.</CardDescription>
                            </>
                        )}
                        {step === "finalize" && (
                            <>
                                <CardTitle>Finalize Deployment</CardTitle>
                                <CardDescription className="text-slate-400">Your configuration is ready to be exported.</CardDescription>
                            </>
                        )}
                    </CardHeader>
                    <CardContent className="min-h-[250px]">
                        {step === "domain" && (
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-slate-300">Base Domain</label>
                                    <Input
                                        placeholder="zeroleak.example.com"
                                        className="bg-slate-900 border-slate-700"
                                        value={config.domain}
                                        onChange={(e) => setConfig({ ...config, domain: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-slate-300">Admin Email (for SSL updates)</label>
                                    <Input
                                        placeholder="admin@example.com"
                                        className="bg-slate-900 border-slate-700"
                                        value={config.email}
                                        onChange={(e) => setConfig({ ...config, email: e.target.value })}
                                    />
                                </div>
                            </div>
                        )}

                        {step === "traefik" && (
                            <div className="space-y-6">
                                <div className="p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-lg flex gap-3">
                                    <AlertCircle className="w-5 h-5 text-indigo-400 shrink-0" />
                                    <p className="text-xs text-indigo-100 leading-relaxed">
                                        We use Traefik to automatically handle SSL certificates. Ensure your DNS A/CNAME records
                                        point <strong>{config.domain || "your domain"}</strong> to your server's IP address.
                                    </p>
                                </div>
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between p-3 bg-slate-900 rounded-lg border border-slate-700">
                                        <div className="text-sm">HTTP-01 Challenge</div>
                                        <div className="text-xs text-green-400 font-bold uppercase">Enabled</div>
                                    </div>
                                    <div className="flex items-center justify-between p-3 bg-slate-900 rounded-lg border border-slate-700">
                                        <div className="text-sm">TLS Version</div>
                                        <div className="text-xs text-slate-400">v1.3 (Modern Only)</div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {step === "storage" && (
                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <StorageOption
                                        active={config.storageType === "local"}
                                        onClick={() => setConfig({ ...config, storageType: "local" })}
                                        title="Local Disk"
                                        desc="Stores files on the server's filesystem."
                                    />
                                    <StorageOption
                                        active={config.storageType === "s3"}
                                        onClick={() => setConfig({ ...config, storageType: "s3" })}
                                        title="S3 Compatible"
                                        desc="AWS S3, R2, or Minio."
                                    />
                                    <StorageOption
                                        active={config.storageType === "proxy"}
                                        onClick={() => setConfig({ ...config, storageType: "proxy" })}
                                        title="Edge Node"
                                        desc="Pull-through cache for another node."
                                    />
                                </div>

                                {config.storageType === "s3" && (
                                    <div className="space-y-3 pt-4 border-t border-slate-700">
                                        <Input
                                            placeholder="S3 Bucket Name"
                                            className="bg-slate-900 border-slate-700"
                                        />
                                        <div className="grid grid-cols-2 gap-3">
                                            <Input placeholder="Access Key" className="bg-slate-900 border-slate-700" />
                                            <Input placeholder="Secret Key" type="password" className="bg-slate-900 border-slate-700" />
                                        </div>
                                    </div>
                                )}

                                {config.storageType === "proxy" && (
                                    <div className="space-y-3 pt-4 border-t border-slate-700">
                                        <label className="text-sm font-medium text-slate-300">Upstream ZeroLeak URL</label>
                                        <Input
                                            placeholder="https://vault.main-instance.com"
                                            className="bg-slate-900 border-slate-700"
                                            value={config.upstreamUrl || ""}
                                            onChange={(e) => setConfig({ ...config, upstreamUrl: e.target.value })}
                                        />
                                        <p className="text-[10px] text-slate-400">
                                            The Edge Node will fetch and cache files from this instance on-demand.
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}

                        {step === "finalize" && (
                            <div className="space-y-6 text-center py-4">
                                <CheckCircle2 className="w-16 h-16 text-green-400 mx-auto" />
                                <div className="space-y-2">
                                    <p className="text-lg font-bold">Ready to Deploy</p>
                                    <p className="text-sm text-slate-400">
                                        Download your configuration files and run them on your server with Docker Compose.
                                    </p>
                                </div>
                                <div className="flex flex-col gap-2">
                                    <Button onClick={handleDownloadEnv} className="w-full bg-indigo-600 hover:bg-indigo-700 gap-2 h-12">
                                        <Download className="w-4 h-4" />
                                        Download zero-leak.env
                                    </Button>
                                    <Button onClick={handleDownloadCompose} variant="outline" className="w-full border-slate-700 hover:bg-slate-700 h-12">
                                        <Download className="w-4 h-4" />
                                        Download docker-compose.yml
                                    </Button>
                                </div>
                            </div>
                        )}
                    </CardContent>
                    <CardFooter className="flex justify-between border-t border-slate-700 pt-6">
                        <Button
                            variant="ghost"
                            onClick={prevStep}
                            disabled={step === "domain"}
                            className="text-slate-400 hover:text-white"
                        >
                            <ArrowLeft className="mr-2 w-4 h-4" />
                            Back
                        </Button>
                        <Button
                            onClick={nextStep}
                            disabled={step === "finalize"}
                            className="bg-indigo-600 hover:bg-indigo-700"
                        >
                            Next
                            <ArrowRight className="ml-2 w-4 h-4" />
                        </Button>
                    </CardFooter>
                </Card>
            </div>
        </div>
    );
}

function StepIndicator({ current, completed, icon }: { current: boolean, completed: boolean, icon: React.ReactNode }) {
    return (
        <div className={cn(
            "w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all bg-slate-900",
            current ? "border-indigo-400 text-indigo-400 ring-4 ring-indigo-400/10" :
                completed ? "border-green-400 bg-green-400 text-slate-900" : "border-slate-800 text-slate-500"
        )}>
            {completed ? <CheckCircle2 className="w-5 h-5" /> : icon}
        </div>
    );
}

function StorageOption({ active, onClick, title, desc }: { active: boolean, onClick: () => void, title: string, desc: string }) {
    return (
        <button
            onClick={onClick}
            className={cn(
                "p-4 rounded-xl border text-left transition-all",
                active ? "border-indigo-400 bg-indigo-400/10 ring-2 ring-indigo-400/20" : "border-slate-700 hover:border-slate-600 bg-slate-900/50"
            )}
        >
            <p className={cn("font-bold text-sm", active ? "text-indigo-300" : "text-slate-100")}>{title}</p>
            <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">{desc}</p>
        </button>
    );
}
