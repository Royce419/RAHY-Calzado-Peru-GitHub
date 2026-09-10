import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
