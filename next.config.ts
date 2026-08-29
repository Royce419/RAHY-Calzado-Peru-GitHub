import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    localPatterns: [
      {
        pathname: "/catalog/**",
      },
    ],
  },
};

export default nextConfig;
