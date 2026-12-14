import type { MetadataRoute } from "next";

/** "Add to Home screen" on Android / Chrome — name, colours and the Lura icon. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Lura Matrimony",
    short_name: "Lura",
    description: "A matrimonial information center for Indians across the globe.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#faf7f2",
    theme_color: "#7a1f2b",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
