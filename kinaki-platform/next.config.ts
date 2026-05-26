import type { NextConfig } from "next";

const nextConfig: any = {
  typescript: {
    ignoreBuildErrors: true,
  },
  transpilePackages: ['@photo-sphere-viewer/core'],
};

export default nextConfig;
