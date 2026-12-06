"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Cloud,
  Download,
  HelpCircle,
  Layers,
  Lock,
  Maximize2,
  PanelRight,
  Upload,
} from "lucide-react";
import type { DensityMode, ThemeMode } from "@/lib/types";

interface TopNavProps {
  activeTrackTitle?: string;
  onBackToDashboard?: () => void;
  theme: ThemeMode;
  onChangeTheme: (t: ThemeMode) => void;
  density: DensityMode;
  onChangeDensity: (d: DensityMode) => void;
  dirtySinceExport: boolean;
  folderSynced?: boolean;
  vaultUsername?: string;
  vaultUnlocked?: boolean;
  onOpenVault: () => void;
  onExportAll: () => void;
  onImportClick: () => void;
  onOpenGuide: () => void;
}

const THEMES: { id: ThemeMode; label: string }[] = [
  { id: "dark", label: "Dark" },
  { id: "light", label: "Light" },
  { id: "paper", label: "Paper" },
  { id: "mono", label: "Mono" },
];

const DENSITIES: {
  id: DensityMode;
  label: string;
  hint: string;
  icon: typeof Maximize2;
}[] = [
  { id: "zen", label: "Zen", hint: "Focus player only", icon: Maximize2 },
  { id: "standard", label: "Standard", hint: "Player & playlist", icon: Layers },
  { id: "studio", label: "Studio", hint: "Player, notes editor & playlist", icon: PanelRight },
];

export function TopNav({
  activeTrackTitle,
  onBackToDashboard,
  theme,
  onChangeTheme,
  density,
  onChangeDensity,
  dirtySinceExport,
  folderSynced,
  vaultUsername,
  vaultUnlocked,
  onOpenVault,
  onExportAll,
  onImportClick,
  onOpenGuide,
}: TopNavProps) {
  const isSafe = folderSynced || !dirtySinceExport;

  return (
    <header className="sticky top-0 z-30 border-b bg-[var(--bg-elevated)]">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          {activeTrackTitle && onBackToDashboard ? (
            <button
              type="button"
              onClick={onBackToDashboard}
              className="btn-ghost inline-flex shrink-0 items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium"
              title="Back to all tracks"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Tracks</span>
            </button>
          ) : (
            <Link
              href="/"
              className="inline-flex min-h-8 items-center gap-2 hover:opacity-90"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icon.svg"
                alt=""
                width={28}
                height={28}
                className="h-7 w-7 shrink-0 rounded-md"
              />
              <span className="text-sm font-semibold tracking-tight">LearnTrack</span>
              <span className="hidden rounded-md bg-[var(--bg-muted)] px-2 py-0.5 text-xs text-[var(--fg-muted)] md:inline-block">
                Workspace
              </span>
            </Link>
          )}

          {activeTrackTitle && (
            <div
              className="min-w-0 truncate text-sm font-semibold sm:text-base"
              title={activeTrackTitle}
            >
              {activeTrackTitle}
            </div>
          )}
        </div>

        {activeTrackTitle && (
          <div
            className="flex items-center rounded-lg border bg-[var(--bg-muted)] p-0.5"
            role="group"
            aria-label="Information density"
          >
            {DENSITIES.map((d) => {
              const Icon = d.icon;
              const active = density === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onChangeDensity(d.id)}
                  title={d.hint}
                  className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[var(--bg-elevated)] text-[var(--fg)]"
                      : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{d.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenVault}
            title={
              vaultUnlocked
                ? `E2E sync vault active (@${vaultUsername})`
                : vaultUsername
                  ? `Load vault @${vaultUsername}`
                  : "Set up or load E2E-encrypted sync vault"
            }
            aria-label="Sync vault"
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              vaultUnlocked
                ? "border-transparent bg-[var(--accent-soft)] text-[var(--fg)]"
                : "btn-ghost"
            }`}
          >
            {vaultUnlocked ? (
              <Cloud className="h-3.5 w-3.5 text-[var(--accent)]" />
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {vaultUnlocked
                ? `@${vaultUsername}`
                : vaultUsername
                  ? `@${vaultUsername} (locked)`
                  : "Sync vault"}
            </span>
          </button>

          <button
            type="button"
            onClick={onExportAll}
            title={
              folderSynced
                ? "Auto-synced — click to download a .track.json backup"
                : dirtySinceExport
                  ? "Unexported changes in browser — click to download .track.json"
                  : "Saved — click to export .track.json"
            }
            aria-label="Export workspace JSON"
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              isSafe
                ? "border-transparent bg-[var(--success-soft)] text-[var(--success)]"
                : "border-transparent bg-[var(--warn-soft)] text-[var(--warn)]"
            }`}
          >
            {isSafe ? (
              <Check className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="hidden lg:inline">
              {folderSynced
                ? "Synced"
                : dirtySinceExport
                  ? "Export advised"
                  : "Backed up"}
            </span>
            <Download className="h-3.5 w-3.5 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onImportClick}
            className="btn-ghost hidden items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium sm:inline-flex"
            title="Import an existing .track.json file"
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Import</span>
          </button>

          <select
            aria-label="Color theme"
            value={theme}
            onChange={(e) => onChangeTheme(e.target.value as ThemeMode)}
            className="min-h-8 rounded-md border bg-[var(--bg-elevated)] px-2 py-1 text-xs font-medium text-[var(--fg)] transition-colors hover:bg-[var(--bg-muted)]"
          >
            {THEMES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onOpenGuide}
            className="btn-ghost inline-flex min-h-8 min-w-8 items-center justify-center px-2 py-1.5"
            title="Workspace guide & keyboard shortcuts"
            aria-label="Open workspace guide"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
