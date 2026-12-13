import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The browser's Supabase client (uploads, live updates) needs these; both
  // are public by design (the publishable key only does what RLS allows)
  env: {
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
  },
  experimental: {
    serverActions: {
      // Room for 2MB image uploads (MAX_SIZE in lib/uploadImage.ts)
      // plus multipart overhead.
      bodySizeLimit: "3mb",
    },
  },
  // Rulebook pages that were merged into others
  async redirects() {
    return [
      { source: "/rulebook/walls-and-gates", destination: "/rulebook/fortifications#walls-and-gates", permanent: true },
      { source: "/rulebook/roofs", destination: "/rulebook/fortifications#roofs", permanent: true },
    ];
  },
};

export default nextConfig;
