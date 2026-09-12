import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@vercel/blob"],
  webpack(config) {
    config.module.rules.push({
      issuer: /[\\/]@vercel[\\/]blob[\\/]/,
      resolve: {alias: {undici: require.resolve("./lib/blob-native-fetch.cjs")}},
    });
    return config;
  },
  images: {
    localPatterns: [
      {
        pathname: "/portada-seguridad.png",
        search: "",
      },
      {
        pathname: "/catalog/**",
      },
    ],
  },
};

export default nextConfig;
