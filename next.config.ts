import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    formats: ["image/webp"],
    localPatterns: [
      {
        pathname: "/portada-seguridad.png",
        search: "",
      },
      {
        pathname: "/portada-seguridad.webp",
        search: "",
      },
      {
        pathname: "/catalog/**",
      },
    ],
  },
};

export default nextConfig;
