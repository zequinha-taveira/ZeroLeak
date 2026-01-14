"use client";

import { useEffect, useState } from "react";
import { Search, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function SearchBar({ onSearch, loading = false }: { onSearch: (query: string) => void, loading?: boolean }) {
    const [query, setQuery] = useState("");

    // Debounced search
    useEffect(() => {
        const timer = setTimeout(() => {
            onSearch(query);
        }, 500);

        return () => clearTimeout(timer);
    }, [query, onSearch]);

    return (
        <div className="relative group w-full max-w-md">
            <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                {loading ? (
                    <Loader2 className="w-4 h-4 text-indigo-500 animate-spin" />
                ) : (
                    <Search className="w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                )}
            </div>
            <Input
                type="text"
                placeholder="Search your secure vault..."
                value={query}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
                className="pl-10 h-10 bg-white border-slate-200 focus:border-indigo-300 focus:ring-indigo-100 transition-all rounded-full shadow-sm"
            />
        </div>
    );
}
