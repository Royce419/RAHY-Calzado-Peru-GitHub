import type { NextConfig } from "next";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "geolocation=(), microphone=(), payment=()" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
      ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
    ] }];
  },
  transpilePackages: ["@vercel/blob"],
  webpack(config) {
    const onnxPackage = resolve(dirname(require.resolve("onnxruntime-web")), "../package.json");
    const { version: onnxVersion } = JSON.parse(readFileSync(onnxPackage, "utf8"));
    // Transformers already loads this runtime from its versioned CDN. Avoid
    // emitting a redundant WASM asset above Cloudflare's 25 MiB limit.
    config.module.rules.push({
      test: /[\\/]onnxruntime-web[\\/].*\.wasm$/,
      type: "asset/resource",
      generator: {
        emit: false,
        filename: "[name][ext]",
        publicPath: `https://cdn.jsdelivr.net/npm/onnxruntime-web@${onnxVersion}/dist/`,
      },
    });
    config.module.rules.push({
      test: /[\\/]@vercel[\\/]blob[\\/].*\.js$/,
      resolve: {alias: {undici: require.resolve("./lib/blob-native-fetch.cjs")}},
    });
    return config;
  },
  images: {
    qualities: [75, 100],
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
