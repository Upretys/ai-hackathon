/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config, { dev }) => {
    // Prevent intermittent local dev cache corruption (missing chunk module errors).
    if (dev) {
      config.cache = false;
    }
    return config;
  }
};

export default nextConfig;
