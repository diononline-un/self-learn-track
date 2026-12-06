import type { Metadata } from "next";
import "./globals.css";

const SITE_URL = "https://learntrack.diononline.de";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "LearnTrack — Local-First Study & Academic Research Workbench",
    template: "%s · LearnTrack",
  },
  description:
    "Turn local video courses, academic PDFs, podcast feeds, and Markdown repos into indexed study tracks and nested research clusters. Zero media uploads, portable .track.json files, and optional client-side AES-256-GCM sync.",
  applicationName: "LearnTrack",
  keywords: [
    "local-first learning",
    "self-hosted study tracker",
    "local video course player",
    "academic research organizer",
    "PubMed PDF reader",
    "BibTeX manager",
    "zero-knowledge sync",
    "AES-256-GCM",
    "IndexedDB workspace",
    "open-source study tool",
  ],
  authors: [{ name: "Dion Otto", url: "https://handschlag-digital.de" }],
  creator: "Dion Otto (Handschlag Digital)",
  publisher: "Handschlag Digital",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "LearnTrack",
    title: "LearnTrack — Local-First Study & Academic Research Workbench",
    description:
      "Stream local video folders and annotate academic PDFs in your browser with zero media uploads, nested topic clusters, portable .track.json backups, and optional E2E-encrypted sync.",
  },
  twitter: {
    card: "summary_large_image",
    title: "LearnTrack — Local-First Study & Research Workbench",
    description:
      "0 bytes uploaded. Indexed local video courses, PDF page pins, PubMed/DOI lookup, and optional client-side AES-256-GCM sync.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body className="min-h-screen flex flex-col selection:bg-[var(--accent)] selection:text-[var(--accent-fg)]">
        {children}
      </body>
    </html>
  );
}
