import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Fotos de pisos subidas desde el panel (ya reducidas en el navegador).
    serverActions: { bodySizeLimit: "8mb" },
  },
  images: {
    remotePatterns: [
      // Fotos provisionales de Unsplash (licencia gratuita) hasta tener fotos propias.
      { protocol: "https", hostname: "images.unsplash.com", pathname: "/**" },
      // Fotos de los pisos subidas al almacenamiento de Supabase.
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
  },
};

export default nextConfig;
