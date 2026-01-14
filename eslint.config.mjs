import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
    {
        files: ["**/*.{js,mjs,cjs,ts,tsx}"],
        rules: {
            "no-console": "warn",
            "prefer-const": "error",
        },
    },
    globalIgnores([
        "**/node_modules/**",
        "**/dist/**",
        "**/target/**",
        "**/build/**",
        "**/.next/**",
        "**/wasm/**",
    ]),
]);
