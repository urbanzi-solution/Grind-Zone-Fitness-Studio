/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  reactCompiler: true,
  // Use a constant build directory so FTP Deploy Action does not fail on old missing folders
  generateBuildId: async () => {
    return 'fixed-build-id';
  },
  // Ensure uploads directory is accessible
  async headers() {
    return [
      {
        source: '/uploads/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },
  // Experimental features for better upload handling
  experimental: {
    // Set server actions body size limit
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
};

export default nextConfig;
