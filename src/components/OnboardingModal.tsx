"use client";

import { FolderOpen, HardDriveDownload, Keyboard, Layers, ShieldCheck, X } from "lucide-react";

interface OnboardingModalProps {
  open: boolean;
  onClose: () => void;
  onQuickStartAiCourse: () => void;
  onLinkFolder: () => void;
}

export function OnboardingModal({
  open,
  onClose,
  onQuickStartAiCourse,
  onLinkFolder,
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
              Workspace guide · Keyboard shortcuts
            </p>
            <h2 id="onboarding-title" className="mt-0.5 text-lg font-semibold">
              Local study &amp; research workbench with zero uploads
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

        <div className="min-h-0 flex-1 overflow-y-auto divide-y text-sm">
          <div className="grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="p-4 space-y-1.5">
              <FolderOpen className="h-4 w-4 text-[var(--accent)]" />
              <h3 className="font-semibold">1. Link local files</h3>
              <p className="text-xs leading-relaxed text-[var(--fg-muted)]">
                Point to any local folder of videos, PDFs, audio, or Markdown. Media
                streams straight from your disk and is never uploaded.
              </p>
            </div>

            <div className="p-4 space-y-1.5">
              <Layers className="h-4 w-4 text-[var(--accent)]" />
              <h3 className="font-semibold">2. Choose focus mode</h3>
              <p className="text-xs leading-relaxed text-[var(--fg-muted)]">
                Switch between <strong>Zen</strong> (player only),{" "}
                <strong>Standard</strong>, and <strong>Studio</strong> (takeaways,
                timestamp pins, and transcript search).
              </p>
            </div>

            <div className="p-4 space-y-1.5">
              <HardDriveDownload className="h-4 w-4 text-[var(--accent)]" />
              <h3 className="font-semibold">3. Portable state &amp; E2E sync</h3>
              <p className="text-xs leading-relaxed text-[var(--fg-muted)]">
                Progress and notes live in your browser&apos;s <code>IndexedDB</code>.
                Export a portable <code>.track.json</code> file anytime or mirror
                encrypted state via the sync vault.
              </p>
            </div>
          </div>

          <div className="bg-[var(--bg-muted)] px-6 py-4 space-y-2.5">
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
              className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>Select local folder</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onQuickStartAiCourse();
              }}
              className="btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium"
            >
              <span>Load sample track (AI Coding · 70 parts)</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-ghost px-3 py-1.5 text-xs font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
