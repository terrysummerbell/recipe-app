import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Allow HMR when opening the app via the LAN IP (not just localhost).
  allowedDevOrigins: ["192.168.4.205"],
  turbopack: {
    // Pin root to this project — a lockfile in the home directory
    // otherwise makes Next.js infer the wrong workspace root.
    root: path.join(__dirname),
  },
  experimental: {
    // Recipe image uploads are sent as base64 to the extract Server Action.
    serverActions: {
      bodySizeLimit: "8mb",
    },
  },
};

export default nextConfig;
