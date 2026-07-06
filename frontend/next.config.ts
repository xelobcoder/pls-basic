import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";
const internalHost = process.env.TAURI_DEV_HOST || "localhost";

const nextConfig: NextConfig = {
  // // Enable static export
  output: "standalone",

  // // 👇 Add this line — this is what tells Next.js to write files into `/out`
  // distDir: "out",
  images: { unoptimized: true },

  // Helpful during development with Tauri
  assetPrefix: isProd ? undefined : `http://${internalHost}:3000`,

};

export default nextConfig;
