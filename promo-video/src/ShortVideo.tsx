import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import {
  Bookmark,
  Brain,
  Check,
  Dna,
  HardDrive,
  Lock,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { LayoutProvider, useLayout } from "./LayoutContext";

// Verified: 141 + 195 + 183 + 171 + 96 = 786 frames
// Minus 4 * 9 frame transitions (-36) = 750 frames (25.0s @ 30fps)
export const SHORT_TOTAL_FRAMES = 750;
const SHORT_TRANSITION = 9;

const C = {
  bg: "#0B0F17",
  elevated: "#121826",
  muted: "#1A2234",
  border: "#243047",
  fg: "#E2E8F0",
  fgMuted: "#CBD5E1",
  fgSubtle: "#94A3B8",
  accent: "#60A5FA",
  accentSoft: "#1E3A5F",
  success: "#4ADE80",
  successSoft: "#143524",
  warn: "#FBBF24",
  warnSoft: "#3B2A0E",
};

const Fonts: React.FC = () => (
  <style>{`
    @font-face {
      font-family: "Adwaita Sans";
      src: url("${staticFile("fonts/AdwaitaSans-Regular.ttf")}") format("truetype");
      font-weight: 100 900;
    }
    @font-face {
      font-family: "Adwaita Mono";
      src: url("${staticFile("fonts/AdwaitaMono-Regular.ttf")}") format("truetype");
      font-weight: 400;
    }
    @font-face {
      font-family: "Adwaita Mono";
      src: url("${staticFile("fonts/AdwaitaMono-Bold.ttf")}") format("truetype");
      font-weight: 700;
    }
  `}</style>
);

const TopPillBar: React.FC<{ tag: string }> = ({ tag }) => {
  const { isPortrait } = useLayout();
  const pad = isPortrait ? 56 : 84;
  return (
    <div
      style={{
        position: "absolute",
        top: isPortrait ? 72 : 44,
        left: pad,
        right: pad,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Img
          src={staticFile("logo.svg")}
          style={{ width: 44, height: 44, borderRadius: 10 }}
        />
        <span style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-0.02em" }}>
          LearnTrack
        </span>
      </div>
      <div
        style={{
          backgroundColor: C.elevated,
          border: `1px solid ${C.border}`,
          borderRadius: 999,
          padding: "8px 18px",
          fontFamily: '"Adwaita Mono", monospace',
          fontSize: 18,
          color: C.accent,
          fontWeight: 700,
        }}
      >
        {tag}
      </div>
    </div>
  );
};

// BEAT 1 (141f, 0.0-4.7s): "We built LearnTrack because your study files belong on your disk — not in a cloud."
const Beat1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { isPortrait } = useLayout();
  const pad = isPortrait ? 56 : 84;

  const pop = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });
  const badgePop = spring({ frame: frame - 28, fps, config: { damping: 15, stiffness: 150 } });

  return (
    <AbsoluteFill style={{ backgroundColor: C.bg, padding: pad }}>
      <TopPillBar tag="LOCAL-FIRST" />
      <div
        style={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 34,
          paddingTop: isPortrait ? 60 : 30,
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignSelf: "flex-start",
            alignItems: "center",
            gap: 12,
            backgroundColor: C.muted,
            border: `1px solid ${C.border}`,
            borderRadius: 10,
            padding: "12px 20px",
            fontFamily: '"Adwaita Mono", monospace',
            fontSize: isPortrait ? 24 : 22,
            color: C.fgSubtle,
            textDecoration: "line-through",
          }}
        >
          Uploading 2 GB of courses to a cloud
        </div>

        <h1
          style={{
            margin: 0,
            fontSize: isPortrait ? 82 : 88,
            fontWeight: 800,
            lineHeight: 1.06,
            letterSpacing: "-0.03em",
            transform: `scale(${interpolate(pop, [0, 1], [0.9, 1])})`,
            transformOrigin: "left center",
          }}
        >
          Your study files belong{" "}
          <span style={{ color: C.accent }}>on your disk.</span>
        </h1>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 16,
            transform: `scale(${interpolate(badgePop, [0, 1], [0.85, 1])})`,
            opacity: interpolate(frame, [24, 38], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            transformOrigin: "left center",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              backgroundColor: C.successSoft,
              border: `1px solid ${C.success}`,
              borderRadius: 12,
              padding: "16px 26px",
              fontFamily: '"Adwaita Mono", monospace',
              fontSize: 28,
              fontWeight: 700,
              color: C.success,
            }}
          >
            <HardDrive size={28} color={C.success} />
            <span>0 Bytes Uploaded</span>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// BEAT 2 (195f, 4.4-10.9s): "Link local video courses or PDFs. Zero bytes uploaded, exact auto-resume, and frame pins."
const Beat2Workbench: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { isPortrait } = useLayout();
  const pad = isPortrait ? 56 : 84;

  const cardIn = spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const pinIn = spring({ frame: frame - 36, fps, config: { damping: 14, stiffness: 150 } });

  return (
    <AbsoluteFill style={{ backgroundColor: C.bg, padding: pad }}>
      <TopPillBar tag="001 … 070.MP4" />
      <div
        style={{
          height: "100%",
          display: "flex",
          flexDirection: isPortrait ? "column" : "row",
          alignItems: "center",
          justifyContent: "center",
          gap: isPortrait ? 32 : 48,
          paddingTop: isPortrait ? 80 : 40,
        }}
      >
        <div
          style={{
            flex: isPortrait ? "none" : 1.25,
            width: "100%",
            backgroundColor: C.elevated,
            border: `1px solid ${C.border}`,
            borderRadius: 16,
            overflow: "hidden",
            transform: `scale(${interpolate(cardIn, [0, 1], [0.92, 1])})`,
          }}
        >
          <div style={{ position: "relative", height: isPortrait ? 520 : 470 }}>
            <Img
              src={staticFile("frame-029-hd.jpg")}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
            <div
              style={{
                position: "absolute",
                bottom: 16,
                left: 16,
                right: 16,
                backgroundColor: "rgba(11, 15, 23, 0.92)",
                border: `1px solid ${C.border}`,
                borderRadius: 10,
                padding: "14px 20px",
                display: "flex",
                justifyContent: "space-between",
                fontFamily: '"Adwaita Mono", monospace',
                fontSize: 22,
              }}
            >
              <span style={{ color: C.accent, fontWeight: 700 }}>
                #029 Killing Bloat
              </span>
              <span>01:14 / 02:09</span>
            </div>
          </div>
          <div
            style={{
              padding: "18px 24px",
              display: "flex",
              justifyContent: "space-between",
              fontFamily: '"Adwaita Mono", monospace',
              fontSize: 20,
              color: C.success,
            }}
          >
            <span>Auto-resume active</span>
            <span>70 local lessons</span>
          </div>
        </div>

        <div
          style={{
            flex: isPortrait ? "none" : 0.95,
            width: "100%",
            display: "flex",
            flexDirection: "column",
            gap: 24,
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: isPortrait ? 56 : 54,
              fontWeight: 800,
              lineHeight: 1.12,
            }}
          >
            Stream straight from disk. Pin any frame.
          </h2>

          <div
            style={{
              transform: `scale(${interpolate(pinIn, [0, 1], [0.88, 1])})`,
              opacity: interpolate(frame, [30, 46], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
              backgroundColor: C.muted,
              border: `2px solid ${C.accent}`,
              borderRadius: 14,
              padding: 26,
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span
                style={{
                  backgroundColor: C.accentSoft,
                  padding: "6px 14px",
                  borderRadius: 6,
                  fontFamily: '"Adwaita Mono", monospace',
                  fontSize: 21,
                  fontWeight: 700,
                }}
              >
                @ 01:14 · Snapshot Pin
              </span>
              <span style={{ display: "flex", alignItems: "center", gap: 8, color: C.warn, fontSize: 20, fontWeight: 700 }}>
                <Bookmark size={20} color={C.warn} /> Revisit
              </span>
            </div>
            <div style={{ fontSize: 24, lineHeight: 1.38 }}>
              Isolate heavy docs behind on-demand skill pointers instead of global prompt bloat.
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// BEAT 3 (183f, 10.6-16.7s): "Nest papers into research clusters with live PubMed and DOI lookups — all saved as local JSON."
const Beat3Clusters: React.FC = () => {
  const frame = useCurrentFrame();
  const { isPortrait } = useLayout();
  const pad = isPortrait ? 56 : 84;

  return (
    <AbsoluteFill style={{ backgroundColor: C.bg, padding: pad }}>
      <TopPillBar tag="RESEARCH CLUSTERS" />
      <div
        style={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 28,
          paddingTop: isPortrait ? 80 : 40,
        }}
      >
        <h2
          style={{
            margin: 0,
            fontSize: isPortrait ? 60 : 62,
            fontWeight: 800,
            lineHeight: 1.1,
          }}
        >
          Nested study clusters +{" "}
          <span style={{ color: C.accent }}>PubMed &amp; DOI</span> lookup
        </h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: isPortrait ? "1fr" : "1fr 1.15fr",
            gap: 24,
          }}
        >
          <div
            style={{
              backgroundColor: C.elevated,
              border: `1px solid ${C.border}`,
              borderRadius: 16,
              padding: 28,
              display: "flex",
              flexDirection: "column",
              gap: 18,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <Brain size={32} color={C.accent} />
              <span style={{ fontSize: 28, fontWeight: 700 }}>
                Addiction Neuroscience
              </span>
            </div>
            <div
              style={{
                marginLeft: 20,
                paddingLeft: 20,
                borderLeft: `3px solid ${C.accent}`,
                display: "flex",
                flexDirection: "column",
                gap: 14,
              }}
            >
              <div style={{ backgroundColor: C.muted, padding: 18, borderRadius: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 24, fontWeight: 700 }}>
                  <Dna size={24} color={C.accent} /> Dopaminergic Pathways
                </div>
                <div style={{ fontSize: 19, color: C.fgSubtle, marginTop: 4 }}>
                  6 papers · Linked ↔ Behavioral Cohort
                </div>
              </div>
            </div>
          </div>

          <div
            style={{
              backgroundColor: C.elevated,
              border: `1px solid ${C.border}`,
              borderRadius: 16,
              padding: 28,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 18,
            }}
          >
            <div>
              <div style={{ fontSize: 25, fontWeight: 700 }}>
                Volkow, Koob &amp; McLellan (NEJM)
              </div>
              <div
                style={{
                  fontFamily: '"Adwaita Mono", monospace',
                  fontSize: 19,
                  color: C.fgSubtle,
                  marginTop: 6,
                }}
              >
                PMID 26816013 · Page 6 pinned
              </div>
            </div>
            <div
              style={{
                opacity: interpolate(frame, [28, 45], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
                backgroundColor: C.accentSoft,
                border: `1px solid ${C.accent}`,
                borderRadius: 10,
                padding: "14px 20px",
                fontFamily: '"Adwaita Mono", monospace',
                fontSize: 22,
                fontWeight: 700,
              }}
            >
              Portable export → .track.json
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// BEAT 4 (171f, 16.4-22.1s): "Optional AES-256 browser sync. No email, no trackers, and full Docker self-hosting."
const Beat4Privacy: React.FC = () => {
  const frame = useCurrentFrame();
  const { isPortrait } = useLayout();
  const pad = isPortrait ? 56 : 84;

  const items = [
    { Icon: Lock, color: C.accent, title: "AES-256-GCM Browser Vault", sub: "PBKDF2 210,000 rounds · Zero plaintext on server" },
    { Icon: ShieldCheck, color: C.success, title: "No Email · No Trackers", sub: "Zero analytics scripts · 1-click GDPR delete" },
    { Icon: Terminal, color: C.warn, title: "MIT Open Source + Docker", sub: "docker compose up -d --build" },
  ];

  return (
    <AbsoluteFill style={{ backgroundColor: C.bg, padding: pad }}>
      <TopPillBar tag="PRIVACY ARCHITECTURE" />
      <div
        style={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 24,
          paddingTop: isPortrait ? 80 : 40,
        }}
      >
        <h2 style={{ margin: 0, fontSize: isPortrait ? 62 : 64, fontWeight: 800 }}>
          Privacy by math, not promises.
        </h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: isPortrait ? "1fr" : "repeat(3, 1fr)",
            gap: 22,
          }}
        >
          {items.map((it, idx) => {
            const Icon = it.Icon;
            const op = interpolate(frame, [8 + idx * 14, 24 + idx * 14], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            const y = interpolate(frame, [8 + idx * 14, 24 + idx * 14], [24, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            return (
              <div
                key={it.title}
                style={{
                  opacity: op,
                  transform: `translateY(${y}px)`,
                  backgroundColor: C.elevated,
                  border: `1px solid ${C.border}`,
                  borderRadius: 16,
                  padding: 30,
                  display: "flex",
                  flexDirection: "column",
                  gap: 14,
                }}
              >
                <Icon size={36} color={it.color} />
                <div style={{ fontSize: 30, fontWeight: 700 }}>{it.title}</div>
                <div
                  style={{
                    fontFamily: '"Adwaita Mono", monospace',
                    fontSize: 20,
                    color: C.fgMuted,
                    lineHeight: 1.4,
                  }}
                >
                  {it.sub}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// BEAT 5 (96f, 21.8-25.0s): "Try it free at learntrack dot Dion online dot DE."
const Beat5Cta: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { isPortrait } = useLayout();
  const pop = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: C.bg,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: isPortrait ? 56 : 84,
        gap: 28,
        transform: `scale(${interpolate(pop, [0, 1], [0.9, 1])})`,
      }}
    >
      <Img
        src={staticFile("logo.svg")}
        style={{ width: 136, height: 136, borderRadius: 28 }}
      />
      <div style={{ fontSize: isPortrait ? 76 : 84, fontWeight: 800, letterSpacing: "-0.03em" }}>
        LearnTrack
      </div>
      <div
        style={{
          backgroundColor: C.accent,
          color: "#090D16",
          padding: isPortrait ? "24px 36px" : "22px 48px",
          borderRadius: 14,
          fontFamily: '"Adwaita Mono", monospace',
          fontSize: isPortrait ? 40 : 46,
          fontWeight: 700,
        }}
      >
        learntrack.diononline.de
      </div>
      <div style={{ fontSize: 28, color: C.fgMuted, display: "flex", alignItems: "center", gap: 12 }}>
        <Check size={28} color={C.success} />
        <span>No login needed · 0 bytes uploaded</span>
      </div>
    </AbsoluteFill>
  );
};

const ShortTimeline: React.FC = () => {
  const t = linearTiming({ durationInFrames: SHORT_TRANSITION });
  return (
    <AbsoluteFill
      style={{
        backgroundColor: C.bg,
        color: C.fg,
        fontFamily: '"Adwaita Sans", ui-sans-serif, system-ui, sans-serif',
      }}
    >
      <Fonts />
      <Audio src={staticFile("voiceover-short.m4a")} />
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={141}>
          <Beat1Hook />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: "from-bottom" })} timing={t} />

        <TransitionSeries.Sequence durationInFrames={195}>
          <Beat2Workbench />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={t} />

        <TransitionSeries.Sequence durationInFrames={183}>
          <Beat3Clusters />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={t} />

        <TransitionSeries.Sequence durationInFrames={171}>
          <Beat4Privacy />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={t} />

        <TransitionSeries.Sequence durationInFrames={96}>
          <Beat5Cta />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};

export const ShortPortrait: React.FC = () => (
  <LayoutProvider width={1080} height={1920}>
    <ShortTimeline />
  </LayoutProvider>
);

export const ShortLandscape: React.FC = () => (
  <LayoutProvider width={1920} height={1080}>
    <ShortTimeline />
  </LayoutProvider>
);
