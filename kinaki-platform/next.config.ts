import type { NextConfig } from "next";

const nextConfig: any = {
  typescript: {
    ignoreBuildErrors: true,
  },
  transpilePackages: ['@photo-sphere-viewer/core'],
  images: {
    remotePatterns: [
      {
        // Supabase Storage — all projects
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      {
        // Direct Supabase hostname used in this project
        protocol: 'https',
        hostname: 'ethlfkufbodgypljnxhb.supabase.co',
      },
    ],
  },
};

export default nextConfig;
