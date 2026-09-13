import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@vercel/blob"],
  webpack(config) {
    config.module.rules.push({
      test: /[\\/]@vercel[\\/]blob[\\/].*\.js$/,
      resolve: {alias: {undici: require.resolve("./lib/blob-native-fetch.cjs")}},
    });
    return config;
  },
  images: {
    localPatterns: [
      {
        pathname: "/portada-rahy-rocas.png",
        search: "",
      },
      {
        pathname: "/catalog/**",
      },
    ],
  },
};

export default nextConfig;
