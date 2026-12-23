import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@equitylensai/shared'],
  poweredByHeader: false,
  async rewrites() {
    const backendPort = process.env.BACKEND_PORT || '4000';
    const backendUrl = process.env.INTERNAL_BACKEND_URL || `http://127.0.0.1:${backendPort}`;
    return [
      {
        source: '/api/v1/:path*',
        destination: `${backendUrl}/api/v1/:path*`,
      },
      {
        source: '/docs',
        destination: `${backendUrl}/docs`,
      },
      {
        source: '/openapi.json',
        destination: `${backendUrl}/openapi.json`,
      },
    ];
  },
};

export default nextConfig;
