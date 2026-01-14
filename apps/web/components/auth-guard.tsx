"use client";

import { useAuthStore } from "@/store/auth";
import { useRouter, usePathname } from "next/navigation";
import { useEffect } from "react";

export function AuthGuard({ children }: { children: React.ReactNode }) {
    const { isSetup, authKey } = useAuthStore();
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        // If not setup at all, go to setup
        if (!isSetup && pathname !== "/setup") {
            router.replace("/setup");
        }

        // If setup but no key in memory (locked), go to unlock (future)
        // For now, if no authKey we might need to "login" again
        // But if isSetup is true, user has an account identity.
    }, [isSetup, authKey, pathname, router]);

    return <>{children}</>;
}
