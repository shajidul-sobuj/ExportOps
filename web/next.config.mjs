/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      { source: '/compliance', destination: '/app/compliance', permanent: true },
      { source: '/roi', destination: '/app/roi', permanent: true },
    ];
  },
};

export default nextConfig;
