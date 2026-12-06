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
import {
  Bookmark,
  Brain,
  Check,
  Dna,
  FolderOpen,
  HardDrive,
  Lock,
  Play,
  Server,
  ShieldCheck,
  Terminal,
  Users,
} from "lucide-react";
import { LayoutProvider, useLayout } from "./LayoutContext";

// Verified via timing-calculator.ts:
// Scenes: 360 + 390 + 435 + 480 + 600 + 405 + 315 = 2985 frames
// Minus 6 * 15 frame crossfades (-90) = 2895 frames (96.5s @ 30fps)
export const TOTAL_FRAMES = 2895;
const TRANSITION_FRAMES = 15;

const COLORS = {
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

const FontStyles: React.FC = () => (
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

const ArchivalBackdrop: React.FC<{
  stepCode: string;
  stepLabel: string;
  children?: React.ReactNode;
}> = ({ stepCode, stepLabel, children }) => {
  const { padding, isPortrait } = useLayout();
  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bg,
        fontFamily: '"Adwaita Sans", ui-sans-serif, system-ui, sans-serif',
        color: COLORS.fg,
      }}
    >
      {/* Subtle ruled header bar */}
      <div
        style={{
          position: "absolute",
          top: isPortrait ? 44 : 42,
          left: padding,
          right: padding,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderBottom: `1px solid ${COLORS.border}`,
          paddingBottom: 18,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Img
            src={staticFile("logo.svg")}
            style={{ width: 38, height: 38, borderRadius: 8 }}
          />
          <span style={{ fontSize: 24, fontWeight: 700, letterSpacing: "-0.02em", color: COLORS.fg }}>
            LearnTrack
          </span>
        </div>
        <div
          style={{
            fontFamily: '"Adwaita Mono", monospace',
            fontSize: 18,
            color: COLORS.fgSubtle,
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <span style={{ color: COLORS.accent, fontWeight: 700 }}>{stepCode}</span>
          <span>·</span>
          <span>{stepLabel}</span>
        </div>
      </div>
      {children}
    </AbsoluteFill>
  );
};

// SCENE 1 (0.0s -> 12.0s, 360f): Why We Built LearnTrack
const Scene1Why: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { padding, isPortrait, fontScale } = useLayout();

  const logoScale = spring({ frame, fps, config: { damping: 18, stiffness: 120 } });
  const titleOpacity = interpolate(frame, [10, 32], [0, 1], { extrapolateRight: "clamp" });
  const titleY = interpolate(frame, [10, 32], [24, 0], { extrapolateRight: "clamp" });
  const subOpacity = interpolate(frame, [42, 68], [0, 1], { extrapolateRight: "clamp" });
  const pillOpacity = interpolate(frame, [85, 115], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill>
      <ArchivalBackdrop stepCode="001" stepLabel="DESIGN PREMISE" />
      <div
        style={{
          position: "absolute",
          top: 120,
          bottom: 64,
          left: padding,
          right: padding,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 34,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 24,
            transform: `scale(${logoScale})`,
            transformOrigin: "left center",
          }}
        >
          <Img
            src={staticFile("logo.svg")}
            style={{ width: 96, height: 96, borderRadius: 20 }}
          />
          <div>
            <div
              style={{
                fontFamily: '"Adwaita Mono", monospace',
                fontSize: 20,
                color: COLORS.accent,
                marginBottom: 6,
              }}
            >
              learntrack.diononline.de
            </div>
            <div style={{ fontSize: 44 * fontScale, fontWeight: 700 }}>
              Local-First Study &amp; Research Workbench
            </div>
          </div>
        </div>

        <h1
          style={{
            fontSize: (isPortrait ? 62 : 76) * fontScale,
            fontWeight: 700,
            lineHeight: 1.12,
            letterSpacing: "-0.025em",
            maxWidth: isPortrait ? "100%" : 1460,
            opacity: titleOpacity,
            transform: `translateY(${titleY}px)`,
            margin: 0,
          }}
        >
          Organizing your own study material shouldn&apos;t require uploading your files
          to someone else&apos;s cloud.
        </h1>

        <p
          style={{
            fontSize: 32 * fontScale,
            lineHeight: 1.45,
            color: COLORS.fgMuted,
            maxWidth: 1220,
            opacity: subOpacity,
            margin: 0,
          }}
        >
          Built as a quiet, self-hostable workbench where media stays on your disk and
          progress belongs to you.
        </p>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 18,
            opacity: pillOpacity,
            marginTop: 8,
          }}
        >
          {[
            "0 bytes of media uploaded",
            "No account required",
            "Open source (MIT)",
          ].map((label) => (
            <div
              key={label}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                backgroundColor: COLORS.elevated,
                border: `1px solid ${COLORS.border}`,
                borderRadius: 10,
                padding: "14px 22px",
                fontSize: 23 * fontScale,
                color: COLORS.fg,
              }}
            >
              <Check size={24} color={COLORS.success} />
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// SCENE 2 (11.5s -> 24.5s, 390f): Local Disk Streaming (0 Bytes Uploaded)
const Scene2LocalDisk: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { padding, isPortrait, fontScale } = useLayout();

  const files = [
    { code: "001", name: "Where We're Going.mp4", size: "18 MB", done: true },
    { code: "014", name: "Smart Zone & Dumb Zone.mp4", size: "24 MB", done: true },
    { code: "029", name: "Killing Bloat - problem.mp4", size: "23 MB", active: true },
    { code: "030", name: "Killing Bloat - solution.mp4", size: "32 MB", done: false },
    { code: "PDF", name: "Volkow_2016_Addiction_NEJM.pdf", size: "4.2 MB", done: true },
  ];

  const cardSpring = spring({ frame: frame - 8, fps, config: { damping: 20 } });

  return (
    <AbsoluteFill>
      <ArchivalBackdrop stepCode="002" stepLabel="LOCAL DISK STREAMING" />
      <div
        style={{
          position: "absolute",
          top: 130,
          bottom: 64,
          left: padding,
          right: padding,
          display: "flex",
          flexDirection: isPortrait ? "column" : "row",
          alignItems: "center",
          gap: isPortrait ? 40 : 64,
        }}
      >
        {/* Left: Local Directory Card */}
        <div
          style={{
            flex: 1.25,
            width: "100%",
            backgroundColor: COLORS.elevated,
            border: `1px solid ${COLORS.border}`,
            borderRadius: 14,
            overflow: "hidden",
            transform: `scale(${interpolate(cardSpring, [0, 1], [0.95, 1])})`,
          }}
        >
          <div
            style={{
              backgroundColor: COLORS.muted,
              padding: "20px 28px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderBottom: `1px solid ${COLORS.border}`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <FolderOpen size={26} color={COLORS.accent} />
              <span
                style={{
                  fontFamily: '"Adwaita Mono", monospace',
                  fontSize: 22 * fontScale,
                  fontWeight: 700,
                }}
              >
                ~/Videos/AI-Coding-Crash-Course
              </span>
            </div>
            <span
              style={{
                fontFamily: '"Adwaita Mono", monospace',
                fontSize: 18,
                color: COLORS.fgSubtle,
              }}
            >
              70 files · 1.8 GB
            </span>
          </div>

          <div>
            {files.map((f, idx) => {
              const rowOp = interpolate(frame, [16 + idx * 10, 32 + idx * 10], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
              const rowX = interpolate(frame, [16 + idx * 10, 32 + idx * 10], [-20, 0], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
              return (
                <div
                  key={f.code + f.name}
                  style={{
                    opacity: rowOp,
                    transform: `translateX(${rowX}px)`,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "20px 28px",
                    backgroundColor: f.active ? COLORS.muted : "transparent",
                    borderBottom:
                      idx < files.length - 1 ? `1px solid ${COLORS.border}` : "none",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                    <span
                      style={{
                        fontFamily: '"Adwaita Mono", monospace',
                        fontSize: 20,
                        fontWeight: 700,
                        color: f.active ? COLORS.accent : COLORS.fgSubtle,
                        width: 52,
                      }}
                    >
                      {f.code}
                    </span>
                    {f.active ? (
                      <Play size={22} color={COLORS.accent} fill={COLORS.accent} />
                    ) : f.done ? (
                      <Check size={22} color={COLORS.success} />
                    ) : (
                      <HardDrive size={22} color={COLORS.fgSubtle} />
                    )}
                    <span
                      style={{
                        fontSize: 23 * fontScale,
                        fontWeight: f.active ? 700 : 500,
                      }}
                    >
                      {f.name}
                    </span>
                  </div>
                  <span
                    style={{
                      fontFamily: '"Adwaita Mono", monospace',
                      fontSize: 19,
                      color: COLORS.fgSubtle,
                    }}
                  >
                    {f.size}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Zero Upload Architectural Callout */}
        <div
          style={{
            flex: 0.9,
            width: "100%",
            display: "flex",
            flexDirection: "column",
            gap: 24,
          }}
        >
          <div
            style={{
              backgroundColor: COLORS.elevated,
              border: `1px solid ${COLORS.border}`,
              borderRadius: 14,
              padding: 36,
            }}
          >
            <div
              style={{
                fontFamily: '"Adwaita Mono", monospace',
                fontSize: 20,
                color: COLORS.success,
                marginBottom: 10,
              }}
            >
              NETWORK UPLOAD TRAFFIC
            </div>
            <div
              style={{
                fontFamily: '"Adwaita Mono", monospace',
                fontSize: 88 * fontScale,
                fontWeight: 700,
                color: COLORS.success,
                lineHeight: 1,
              }}
            >
              0 Bytes
            </div>
            <p
              style={{
                fontSize: 26 * fontScale,
                lineHeight: 1.45,
                color: COLORS.fgMuted,
                marginTop: 18,
                marginBottom: 0,
              }}
            >
              Every MP4, PDF, and subtitle file stays in its folder on your drive and
              streams straight into the browser via native file handles.
            </p>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// SCENE 3 (24.0s -> 38.5s, 435f): Studio Workbench + Real Frame 029 + .track.json
const Scene3Workbench: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { padding, isPortrait, fontScale } = useLayout();

  const enter = spring({ frame, fps, config: { damping: 22 } });
  const pinPop = spring({ frame: frame - 75, fps, config: { damping: 16 } });
  const exportPop = spring({ frame: frame - 210, fps, config: { damping: 18 } });

  return (
    <AbsoluteFill>
      <ArchivalBackdrop stepCode="003" stepLabel="STUDIO WORKBENCH & PORTABLE JSON" />
      <div
        style={{
          position: "absolute",
          top: 126,
          bottom: 58,
          left: padding,
          right: padding,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 26,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            flexWrap: "wrap",
            gap: 16,
          }}
        >
          <h2 style={{ fontSize: 44 * fontScale, fontWeight: 700, margin: 0 }}>
            Exact auto-resume, frame snapshots, and timestamp pins
          </h2>
          <div
            style={{
              transform: `scale(${interpolate(exportPop, [0, 1], [0.85, 1])})`,
              opacity: interpolate(frame, [205, 225], [0.35, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
              backgroundColor: COLORS.accentSoft,
              border: `1px solid ${COLORS.accent}`,
              borderRadius: 8,
              padding: "10px 20px",
              fontFamily: '"Adwaita Mono", monospace',
              fontSize: 20,
              color: COLORS.fg,
              fontWeight: 700,
            }}
          >
            IndexedDB → ai-coding-crash-course.track.json
          </div>
        </div>

        {/* 3-Column Studio Mockup with Real Local Video Frame */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: isPortrait ? "1fr" : "1.35fr 0.95fr",
            gap: 24,
            opacity: enter,
            transform: isPortrait
              ? "none"
              : "perspective(1400px) rotateY(-2deg) rotateX(1deg)",
          }}
        >
          {/* Video Stage */}
          <div
            style={{
              backgroundColor: COLORS.elevated,
              border: `1px solid ${COLORS.border}`,
              borderRadius: 14,
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div style={{ position: "relative", width: "100%", height: isPortrait ? 460 : 510 }}>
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
                  backgroundColor: "rgba(11, 15, 23, 0.88)",
                  border: `1px solid ${COLORS.border}`,
                  borderRadius: 8,
                  padding: "12px 18px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontFamily: '"Adwaita Mono", monospace',
                  fontSize: 19,
                }}
              >
                <span style={{ color: COLORS.accent, fontWeight: 700 }}>
                  #029 Killing Bloat · Problem
                </span>
                <span>01:14 / 02:09 · 1.25×</span>
              </div>
            </div>

            <div
              style={{
                padding: "18px 24px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: 20,
                color: COLORS.fgMuted,
              }}
            >
              <span>28 / 70 completed (40%) · 5-day streak</span>
              <span style={{ color: COLORS.success, fontFamily: '"Adwaita Mono", monospace' }}>
                Zen · Standard · Studio
              </span>
            </div>
          </div>

          {/* Notes & Timestamp Pins Column */}
          <div
            style={{
              backgroundColor: COLORS.elevated,
              border: `1px solid ${COLORS.border}`,
              borderRadius: 14,
              padding: 28,
              display: "flex",
              flexDirection: "column",
              gap: 20,
            }}
          >
            <div>
              <div
                style={{
                  fontSize: 18,
                  fontWeight: 700,
                  color: COLORS.fgSubtle,
                  marginBottom: 8,
                }}
              >
                Key takeaway
              </div>
              <div
                style={{
                  backgroundColor: COLORS.bg,
                  border: `1px solid ${COLORS.border}`,
                  borderRadius: 10,
                  padding: 18,
                  fontSize: 21 * fontScale,
                  lineHeight: 1.4,
                }}
              >
                Audit every startup file and MCP schema loaded into the base prompt before
                turn 1.
              </div>
            </div>

            <div
              style={{
                transform: `scale(${interpolate(pinPop, [0, 1], [0.92, 1])})`,
                opacity: interpolate(frame, [65, 85], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
                backgroundColor: COLORS.muted,
                border: `1px solid ${COLORS.accent}`,
                borderRadius: 10,
                padding: 20,
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span
                  style={{
                    backgroundColor: COLORS.accentSoft,
                    padding: "6px 14px",
                    borderRadius: 6,
                    fontFamily: '"Adwaita Mono", monospace',
                    fontSize: 19,
                    fontWeight: 700,
                  }}
                >
                  @ 01:14 · Frame Pin
                </span>
                <span
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    color: COLORS.warn,
                    fontSize: 18,
                    fontWeight: 700,
                  }}
                >
                  <Bookmark size={18} color={COLORS.warn} /> Revisit later
                </span>
              </div>
              <div style={{ fontSize: 21 * fontScale, lineHeight: 1.4, color: COLORS.fg }}>
                Isolate heavy reference docs behind on-demand skill pointers instead of
                global rules.
              </div>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// SCENE 4 (38.0s -> 54.0s, 480f): Academic Research Clusters & Source Studio
const Scene4Research: React.FC = () => {
  const frame = useCurrentFrame();
  const { padding, isPortrait, fontScale } = useLayout();

  const sources = [
    "PubMed / PMID",
    "DOI · OpenAlex",
    "arXiv / medRxiv",
    "BibTeX (.bib)",
    "Bilibili · YouTube",
    "Podcast RSS",
  ];

  return (
    <AbsoluteFill>
      <ArchivalBackdrop stepCode="004" stepLabel="RESEARCH CLUSTERS & SOURCE STUDIO" />
      <div
        style={{
          position: "absolute",
          top: 128,
          bottom: 60,
          left: padding,
          right: padding,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 28,
        }}
      >
        <h2 style={{ fontSize: 46 * fontScale, fontWeight: 700, margin: 0 }}>
          Nested topic clusters for literature &amp; cross-referenced studies
        </h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: isPortrait ? "1fr" : "0.95fr 1.25fr",
            gap: 28,
          }}
        >
          {/* Cluster Hierarchy Tree */}
          <div
            style={{
              backgroundColor: COLORS.elevated,
              border: `1px solid ${COLORS.border}`,
              borderRadius: 14,
              padding: 28,
              display: "flex",
              flexDirection: "column",
              gap: 18,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <Brain size={28} color={COLORS.accent} />
              <div>
                <div style={{ fontSize: 24 * fontScale, fontWeight: 700 }}>
                  Addiction &amp; Behavioral Neuroscience
                </div>
                <div style={{ fontSize: 18, color: COLORS.fgSubtle }}>
                  Root cluster · 10 peer-reviewed PDFs
                </div>
              </div>
            </div>

            <div
              style={{
                marginLeft: 24,
                paddingLeft: 22,
                borderLeft: `2px solid ${COLORS.border}`,
                display: "flex",
                flexDirection: "column",
                gap: 16,
              }}
            >
              <div
                style={{
                  backgroundColor: COLORS.muted,
                  border: `1px solid ${COLORS.accent}`,
                  borderRadius: 10,
                  padding: 18,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Dna size={22} color={COLORS.accent} />
                  <span style={{ fontSize: 21 * fontScale, fontWeight: 700 }}>
                    Dopaminergic Pathways &amp; Reward
                  </span>
                </div>
                <div style={{ fontSize: 17, color: COLORS.fgMuted, marginTop: 6 }}>
                  6 studies · Linked ↔ Behavioral Addictions
                </div>
              </div>

              <div
                style={{
                  backgroundColor: COLORS.bg,
                  border: `1px solid ${COLORS.border}`,
                  borderRadius: 10,
                  padding: 18,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Users size={22} color={COLORS.success} />
                  <span style={{ fontSize: 21 * fontScale, fontWeight: 700 }}>
                    Behavioral &amp; Non-Substance Addictions
                  </span>
                </div>
                <div style={{ fontSize: 17, color: COLORS.fgMuted, marginTop: 6 }}>
                  4 studies · I-PACE cohort &amp; cue-reactivity
                </div>
              </div>
            </div>
          </div>

          {/* Paper Cards + Source Pills */}
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {[
              {
                code: "001",
                title: "Neurobiologic Advances from the Brain Disease Model of Addiction",
                meta: "Volkow ND, Koob GF, McLellan AT (2016) · NEJM · PMID 26816013",
                pin: "Page 6 pin · Prefrontal executive downregulation",
              },
              {
                code: "002",
                title: "The I-PACE model of addictive behaviors (updated synthesis)",
                meta: "Brand M, Potenza MN et al. (2019) · Neurosci Biobehav Rev · DOI 10.1016",
                pin: "Page 11 pin · Inhibitory control & cue-reactivity",
              },
            ].map((p, idx) => {
              const op = interpolate(frame, [30 + idx * 24, 52 + idx * 24], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
              return (
                <div
                  key={p.code}
                  style={{
                    opacity: op,
                    backgroundColor: COLORS.elevated,
                    border: `1px solid ${COLORS.border}`,
                    borderRadius: 12,
                    padding: "20px 24px",
                  }}
                >
                  <div style={{ fontSize: 22 * fontScale, fontWeight: 700 }}>{p.title}</div>
                  <div
                    style={{
                      fontFamily: '"Adwaita Mono", monospace',
                      fontSize: 17,
                      color: COLORS.fgSubtle,
                      marginTop: 6,
                    }}
                  >
                    {p.meta}
                  </div>
                  <div
                    style={{
                      marginTop: 10,
                      display: "inline-block",
                      backgroundColor: COLORS.warnSoft,
                      color: COLORS.warn,
                      padding: "5px 12px",
                      borderRadius: 6,
                      fontFamily: '"Adwaita Mono", monospace',
                      fontSize: 17,
                      fontWeight: 700,
                    }}
                  >
                    {p.pin}
                  </div>
                </div>
              );
            })}

            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 4 }}>
              {sources.map((s, idx) => {
                const pillOp = interpolate(frame, [110 + idx * 8, 128 + idx * 8], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                });
                return (
                  <span
                    key={s}
                    style={{
                      opacity: pillOp,
                      backgroundColor: COLORS.muted,
                      border: `1px solid ${COLORS.border}`,
                      borderRadius: 999,
                      padding: "10px 18px",
                      fontFamily: '"Adwaita Mono", monospace',
                      fontSize: 17,
                      color: COLORS.accent,
                    }}
                  >
                    {s}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// SCENE 5 (53.5s -> 73.5s, 600f): Optional Zero-Knowledge Sync Vault
const Scene5Vault: React.FC = () => {
  const frame = useCurrentFrame();
  const { padding, isPortrait, fontScale } = useLayout();

  const stages = [
    {
      num: "01",
      title: "Browser Key Derivation",
      Icon: Lock,
      color: COLORS.accent,
      body: "Passcode derives a non-exportable AES-256-GCM key locally via PBKDF2-SHA256 (210,000 rounds).",
      code: "Key stays in WebCrypto memory",
    },
    {
      num: "02",
      title: "Ciphertext-Only Mirror",
      Icon: Server,
      color: COLORS.success,
      body: "Workspace JSON is encrypted before leaving your device. SQLite stores only IV + opaque ciphertext.",
      code: "0 plaintext titles or URLs on server",
    },
    {
      num: "03",
      title: "Strict Self-Custody",
      Icon: ShieldCheck,
      color: COLORS.warn,
      body: "No email collected, no trackers, and no password reset — because we never hold your key.",
      code: "1-click GDPR server erasure",
    },
  ];

  return (
    <AbsoluteFill>
      <ArchivalBackdrop stepCode="005" stepLabel="ZERO-KNOWLEDGE SYNC VAULT" />
      <div
        style={{
          position: "absolute",
          top: 130,
          bottom: 64,
          left: padding,
          right: padding,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 34,
        }}
      >
        <div>
          <h2 style={{ fontSize: 50 * fontScale, fontWeight: 700, margin: 0 }}>
            Cross-device sync without surrendering plaintext
          </h2>
          <p style={{ fontSize: 27 * fontScale, color: COLORS.fgMuted, marginTop: 10 }}>
            Optional end-to-end encrypted JSON mirror for moving between laptop and desktop.
          </p>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: isPortrait ? "1fr" : "repeat(3, 1fr)",
            gap: 24,
          }}
        >
          {stages.map((st, idx) => {
            const Icon = st.Icon;
            const op = interpolate(frame, [20 + idx * 35, 48 + idx * 35], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            const y = interpolate(frame, [20 + idx * 35, 48 + idx * 35], [24, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            return (
              <div
                key={st.num}
                style={{
                  opacity: op,
                  transform: `translateY(${y}px)`,
                  backgroundColor: COLORS.elevated,
                  border: `1px solid ${COLORS.border}`,
                  borderRadius: 14,
                  padding: 32,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 22,
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span
                      style={{
                        fontFamily: '"Adwaita Mono", monospace',
                        fontSize: 22,
                        fontWeight: 700,
                        color: st.color,
                      }}
                    >
                      {st.num}
                    </span>
                    <Icon size={30} color={st.color} />
                  </div>
                  <div style={{ fontSize: 28 * fontScale, fontWeight: 700 }}>{st.title}</div>
                  <div style={{ fontSize: 22 * fontScale, lineHeight: 1.45, color: COLORS.fgMuted }}>
                    {st.body}
                  </div>
                </div>
                <div
                  style={{
                    fontFamily: '"Adwaita Mono", monospace',
                    fontSize: 18,
                    color: st.color,
                    backgroundColor: COLORS.bg,
                    padding: "10px 14px",
                    borderRadius: 8,
                    border: `1px solid ${COLORS.border}`,
                  }}
                >
                  {st.code}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// SCENE 6 (73.0s -> 86.5s, 405f): Anonymous Ledger & Docker Self-Hosting
const Scene6OpenSource: React.FC = () => {
  const frame = useCurrentFrame();
  const { padding, isPortrait, fontScale } = useLayout();

  const cmd = "git clone https://github.com/diononline-un/self-learn-track.git\ncd self-learn-track && docker compose up -d --build";
  const chars = Math.floor(
    interpolate(frame, [45, 165], [0, cmd.length], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );

  return (
    <AbsoluteFill>
      <ArchivalBackdrop stepCode="006" stepLabel="TRANSPARENT METRICS & SELF-HOSTING" />
      <div
        style={{
          position: "absolute",
          top: 130,
          bottom: 64,
          left: padding,
          right: padding,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 32,
        }}
      >
        <h2 style={{ fontSize: 48 * fontScale, fontWeight: 700, margin: 0 }}>
          Anonymous aggregate counters &amp; one-command Docker hosting
        </h2>

        {/* Ruled Instance Ledger */}
        <div
          style={{
            backgroundColor: COLORS.elevated,
            border: `1px solid ${COLORS.border}`,
            borderRadius: 14,
            display: "grid",
            gridTemplateColumns: isPortrait ? "1fr 1fr" : "repeat(4, 1fr)",
          }}
        >
          {[
            { label: "Total workspaces", val: "2", sub: "Active in last 30d" },
            { label: "Sync split", val: "50%", sub: "1 vault / 1 local-only" },
            { label: "Tracks & clusters", val: "5 / 7", sub: "Courses & study trees" },
            { label: "Linked sources", val: "98", sub: "74 video · 22 PDF · 48% done" },
          ].map((m, idx) => (
            <div
              key={m.label}
              style={{
                padding: 28,
                borderRight: !isPortrait && idx < 3 ? `1px solid ${COLORS.border}` : "none",
              }}
            >
              <div style={{ fontSize: 19, color: COLORS.fgMuted }}>{m.label}</div>
              <div
                style={{
                  fontFamily: '"Adwaita Mono", monospace',
                  fontSize: 52 * fontScale,
                  fontWeight: 700,
                  color: idx === 1 ? COLORS.accent : idx === 3 ? COLORS.success : COLORS.fg,
                  margin: "10px 0",
                }}
              >
                {m.val}
              </div>
              <div
                style={{
                  fontFamily: '"Adwaita Mono", monospace',
                  fontSize: 17,
                  color: COLORS.fgSubtle,
                }}
              >
                {m.sub}
              </div>
            </div>
          ))}
        </div>

        {/* Self-Hosting Terminal */}
        <div
          style={{
            backgroundColor: COLORS.elevated,
            border: `1px solid ${COLORS.border}`,
            borderRadius: 14,
            padding: 30,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              marginBottom: 16,
              color: COLORS.fgSubtle,
              fontFamily: '"Adwaita Mono", monospace',
              fontSize: 18,
            }}
          >
            <Terminal size={22} color={COLORS.accent} />
            <span>Self-host on your own VPS (MIT License · Node 24 + SQLite)</span>
          </div>
          <pre
            style={{
              margin: 0,
              fontFamily: '"Adwaita Mono", monospace',
              fontSize: 23 * fontScale,
              lineHeight: 1.55,
              color: COLORS.fg,
              whiteSpace: "pre-wrap",
            }}
          >
            {cmd.slice(0, chars)}
          </pre>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// SCENE 7 (86.0s -> 96.5s, 315f): Closing Card — learntrack.diononline.de
const Scene7Closing: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { padding, fontScale } = useLayout();

  const pop = spring({ frame, fps, config: { damping: 18 } });

  return (
    <AbsoluteFill>
      <ArchivalBackdrop stepCode="007" stepLabel="OPEN IN BROWSER" />
      <div
        style={{
          position: "absolute",
          top: 120,
          bottom: 64,
          left: padding,
          right: padding,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          gap: 28,
          transform: `scale(${interpolate(pop, [0, 1], [0.94, 1])})`,
        }}
      >
        <Img
          src={staticFile("logo.svg")}
          style={{ width: 124, height: 124, borderRadius: 26 }}
        />
        <div style={{ fontSize: 72 * fontScale, fontWeight: 700, letterSpacing: "-0.025em" }}>
          LearnTrack
        </div>
        <div
          style={{
            backgroundColor: COLORS.accent,
            color: "#090D16",
            padding: "20px 44px",
            borderRadius: 12,
            fontFamily: '"Adwaita Mono", monospace',
            fontSize: 40 * fontScale,
            fontWeight: 700,
          }}
        >
          learntrack.diononline.de
        </div>
        <div style={{ fontSize: 26 * fontScale, color: COLORS.fgMuted, marginTop: 6 }}>
          No login required · Zero media uploads · Open source by Dion Otto (Handschlag Digital)
        </div>
      </div>
    </AbsoluteFill>
  );
};

const ExplainerTimeline: React.FC = () => {
  const t = linearTiming({ durationInFrames: TRANSITION_FRAMES });
  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bg,
        color: COLORS.fg,
        fontFamily: '"Adwaita Sans", ui-sans-serif, system-ui, sans-serif',
      }}
    >
      <FontStyles />
      <Audio src={staticFile("voiceover.m4a")} />
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={360}>
          <Scene1Why />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={t} />

        <TransitionSeries.Sequence durationInFrames={390}>
          <Scene2LocalDisk />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={t} />

        <TransitionSeries.Sequence durationInFrames={435}>
          <Scene3Workbench />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={t} />

        <TransitionSeries.Sequence durationInFrames={480}>
          <Scene4Research />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={t} />

        <TransitionSeries.Sequence durationInFrames={600}>
          <Scene5Vault />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={t} />

        <TransitionSeries.Sequence durationInFrames={405}>
          <Scene6OpenSource />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={t} />

        <TransitionSeries.Sequence durationInFrames={315}>
          <Scene7Closing />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};

export const ExplainerLandscape: React.FC = () => (
  <LayoutProvider width={1920} height={1080}>
    <ExplainerTimeline />
  </LayoutProvider>
);

export const ExplainerPortrait: React.FC = () => (
  <LayoutProvider width={1080} height={1920}>
    <ExplainerTimeline />
  </LayoutProvider>
);
