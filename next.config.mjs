/** @type {import('next').NextConfig} */
const nextConfig = {
  // "npm run dev:test" builds into its own folder so it can run beside "npm run dev"
  distDir: process.env.NEXT_DIST_DIR || ".next",
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
};

export default nextConfig;
