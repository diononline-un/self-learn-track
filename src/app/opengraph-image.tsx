import { ImageResponse } from "next/og";

export const alt = "LearnTrack — Local-First Study & Research Workbench";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0B0F17",
          color: "#E2E8F0",
          padding: "64px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "12px",
                backgroundColor: "#121826",
                border: "2px solid #243047",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="44" height="44" viewBox="0 0 64 64" fill="none">
                <line x1="22" y1="13" x2="22" y2="51" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
                <circle cx="14" cy="20" r="3.5" fill="#4ADE80" />
                <rect x="28" y="17.5" width="22" height="5" rx="2.5" fill="#94A3B8" />
                <path d="M12 29L18 32L12 35V29Z" fill="#60A5FA" />
                <rect x="28" y="29" width="24" height="6" rx="3" fill="#60A5FA" />
                <rect x="45" y="29" width="4" height="9" rx="1" fill="#FBBF24" />
                <circle cx="14" cy="44" r="3" stroke="#94A3B8" strokeWidth="2" />
                <rect x="28" y="41.5" width="17" height="5" rx="2.5" fill="#E2E8F0" />
              </svg>
            </div>
            <span style={{ fontSize: "34px", fontWeight: 700, color: "#E2E8F0" }}>
              LearnTrack
            </span>
          </div>
          <div
            style={{
              padding: "10px 20px",
              borderRadius: "8px",
              backgroundColor: "#121826",
              border: "1px solid #243047",
              color: "#94A3B8",
              fontSize: "20px",
            }}
          >
            learntrack.diononline.de
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", width: "92%" }}>
          <div style={{ fontSize: "62px", fontWeight: 700, lineHeight: 1.12, color: "#E2E8F0" }}>
            Local video courses, papers, and docs as indexed study tracks.
          </div>
          <div style={{ fontSize: "28px", lineHeight: 1.4, color: "#CBD5E1" }}>
            Zero media uploads · Auto-resume &amp; timestamp pins · Nested research clusters · Optional AES-256-GCM sync vault.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: "24px",
            borderTop: "1px solid #243047",
            fontSize: "20px",
            color: "#94A3B8",
          }}
        >
          <div style={{ display: "flex", gap: "32px" }}>
            <span style={{ color: "#4ADE80" }}>0 bytes uploaded</span>
            <span>Portable .track.json</span>
            <span>Open source (MIT)</span>
          </div>
          <span>Dion Otto · Handschlag Digital</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
