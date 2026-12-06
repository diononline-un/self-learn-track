import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LearnTrack — Local-First Study & Research Workbench",
    short_name: "LearnTrack",
    description:
      "Turn local video courses, academic PDFs, and Markdown repos into indexed study tracks with zero media uploads and optional E2E-encrypted sync.",
    start_url: "/app",
    display: "standalone",
    background_color: "#0b0f17",
    theme_color: "#0b0f17",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
