"use client";

import {
  FolderOpen,
  Globe,
  HardDriveDownload,
  Keyboard,
  Layers,
  ShieldCheck,
  X,
} from "lucide-react";

interface OnboardingModalProps {
  open: boolean;
  onClose: () => void;
  onQuickStartAiCourse: () => void;
  onLinkFolder: () => void;
  onOpenSourceEnabler?: () => void;
}

export function OnboardingModal({
  open,
  onClose,
  onQuickStartAiCourse,
  onLinkFolder,
  onOpenSourceEnabler,
}: OnboardingModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="surface-card animate-in-soft flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b px-6 py-4">
          <div>
            <p className="font-mono-num text-xs text-[var(--fg-subtle)]">
              How it works · Keyboard shortcuts
            </p>
            <h2 id="onboarding-title" className="mt-0.5 text-lg font-semibold">
              Study local folders or online sources directly in your browser
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-ghost inline-flex min-h-8 min-w-8 items-center justify-center p-1.5"
            aria-label="Close guide"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 divide-y overflow-y-auto text-sm">
          <div className="grid divide-y sm:grid-cols-2 sm:divide-y-0">
            <div className="space-y-1.5 p-4 sm:border-b sm:border-r">
              <FolderOpen className="h-4 w-4 text-[var(--accent)]" />
              <h3 className="font-semibold">1. Link a local folder</h3>
              <p className="text-xs leading-relaxed text-[var(--fg-muted)]">
                Point to any folder of videos, PDFs, audio, or Markdown on your disk.
                Files stream locally with frame snapshots and <code>0 bytes</code>{" "}
                uploaded.
              </p>
            </div>

            <div className="space-y-1.5 p-4 sm:border-b">
              <Globe className="h-4 w-4 text-[var(--accent)]" />
              <h3 className="font-semibold">2. Or open URLs in browser</h3>
              <p className="text-xs leading-relaxed text-[var(--fg-muted)]">
                Paste YouTube playlists, PubMed/DOIs, arXiv PDFs, podcasts, or GitHub
                courses — play immediately with timestamp notes or save open files to a
                local folder in one click.
              </p>
            </div>

            <div className="space-y-1.5 p-4 sm:border-r">
              <Layers className="h-4 w-4 text-[var(--accent)]" />
              <h3 className="font-semibold">3. Choose focus mode</h3>
              <p className="text-xs leading-relaxed text-[var(--fg-muted)]">
                Switch between <strong>Zen</strong> (player only),{" "}
                <strong>Standard</strong>, and <strong>Studio</strong> (takeaways,
                timestamp/page pins, and transcript search).
              </p>
            </div>

            <div className="space-y-1.5 p-4">
              <HardDriveDownload className="h-4 w-4 text-[var(--accent)]" />
              <h3 className="font-semibold">4. Portable state &amp; E2E sync</h3>
              <p className="text-xs leading-relaxed text-[var(--fg-muted)]">
                Progress and notes live in your browser&apos;s <code>IndexedDB</code>.
                Export a portable <code>.track.json</code> file anytime or mirror
                encrypted state via the sync vault.
              </p>
            </div>
          </div>

          <div className="space-y-2.5 bg-[var(--bg-muted)] px-6 py-4">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Keyboard className="h-4 w-4 text-[var(--fg-muted)]" />
              <span>Player keyboard shortcuts</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-[var(--fg-muted)] sm:grid-cols-3">
              <div>
                <kbd className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5">Space</kbd>{" "}
                Play / pause
              </div>
              <div>
                <kbd className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5">J</kbd> /{" "}
                <kbd className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5">L</kbd> ±10s
              </div>
              <div>
                <kbd className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5">N</kbd>{" "}
                Timestamp note
              </div>
              <div>
                <kbd className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5">B</kbd>{" "}
                Revisit pin
              </div>
              <div>
                <kbd className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5">M</kbd>{" "}
                Mark complete
              </div>
              <div>
                <kbd className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5">1</kbd>{" "}
                <kbd className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5">2</kbd>{" "}
                <kbd className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5">3</kbd>{" "}
                Zen / Std / Studio
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2 px-6 py-4 text-xs text-[var(--fg-muted)]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" />
            <span>
              Clearing browser storage or switching machines wipes local-only browser
              data. Export your <code>.track.json</code> or connect an E2E sync vault.
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-[var(--bg)] px-6 py-3.5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onLinkFolder();
              }}
              className="btn-primary inline-flex min-h-8 items-center gap-1.5 px-3.5 py-2 text-xs font-medium"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>Select local folder</span>
            </button>
            {onOpenSourceEnabler && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSourceEnabler();
                }}
                className="btn-ghost inline-flex min-h-8 items-center gap-1.5 px-3 py-2 text-xs font-medium"
              >
                <Globe className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>From URL / playlist / DOI</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onQuickStartAiCourse();
              }}
              className="btn-ghost inline-flex min-h-8 items-center gap-1.5 px-3 py-2 text-xs font-medium"
            >
              <span>Load sample track</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-ghost min-h-8 px-3 py-1.5 text-xs font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
