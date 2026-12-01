import type { MetadataRoute } from "next";

/** Lets people "Add to Home Screen" on their phone (needed on iPhone for notifications). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Felixia Hub",
    short_name: "Felixia Hub",
    description: "Content, approvals and recruitment workspace for Felixia Recruitment",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f5f6f8",
    theme_color: "#f5f6f8",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
