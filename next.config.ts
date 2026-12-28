import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'export',
  basePath: process.env.BASE_PATH ?? '',
  reactStrictMode: true,
};

export default config;
