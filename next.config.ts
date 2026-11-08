import type { NextConfig } from "next";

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
    ] }, {
      source: "/admin-pedidos/llamadas",
      headers: [
        { key: "Permissions-Policy", value: 'geolocation=(), camera=(self "https://meet.jit.si"), microphone=(self "https://meet.jit.si"), display-capture=(self "https://meet.jit.si"), payment=()' },
        { key: "Cache-Control", value: "private, no-store" },
      ],
    }];
  },
  transpilePackages: ["@vercel/blob"],
  webpack(config) {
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
