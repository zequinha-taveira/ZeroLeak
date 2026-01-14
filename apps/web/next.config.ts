import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  webpack: (config) => {
    // Enable async WebAssembly
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
      layers: true,
    };

    return config;
  },
  // Ensure we can import from the workspace package
  transpilePackages: ['@zeroleak/crypto-ts'],
};

export default nextConfig;
