/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  agentRules: false,
  output: 'standalone',
  transpilePackages: ['@ai-course/db', '@ai-course/core'],
  serverExternalPackages: ['@prisma/adapter-pg', 'pg'],
};

export default nextConfig;
