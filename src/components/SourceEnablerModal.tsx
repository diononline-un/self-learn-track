"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileCode2,
  FolderDown,
  Globe,
  Headphones,
  Loader2,
  Microscope,
  Play,
  RefreshCw,
  Server,
  ShieldAlert,
  Video,
  X,
} from "lucide-react";
import { bibEntriesToTrackItems, parseBibtex } from "@/lib/bibtex-parser";
import { formatTimestamp, slugify } from "@/lib/course-parser";
import {
  buildScriptForSource,
  buildTrackFromResolvedPreview,
  type ResolvedSourcePreview,
  resolveArxivPreprints,
  resolveBilibiliInBrowser,
  resolveGithubMarkdownCourse,
  resolveMediaCcc,
  resolvePdfWebpageInBrowser,
  resolvePodcastRssOrSearch,
  resolvePubmedAndDois,
  resolveSpotifyEmbeds,
  type ScriptOsTarget,
  type VideoQualityPreset,
} from "@/lib/sources";
import {
  type DirectoryHandleLike,
  pickLocalDirectory,
  readAllFilesFromHandle,
  saveDirectItemsToFolder,
  supportsDirectoryPicker,
  writeTrackBackupIntoFolder,
} from "@/lib/storage";
import type { LearningTrack, SourcePlatform } from "@/lib/types";
import { resolveYoutubeInBrowser } from "@/lib/youtube-browser";

const COMPANION_URL = "http://127.0.0.1:4317";

interface CompanionHealth {
  ok: boolean;
  tools: { ytDlp: boolean; ffprobe: boolean; git: boolean };
  videosBase: string;
  docsBase: string;
}

interface CompanionJobPart {
  index: number;
  title: string;
  fileName: string;
  status: "pending" | "downloading" | "verifying" | "done" | "failed";
  progressPct: number;
  error: string | null;
}

interface CompanionJob {
  id: string;
  title: string;
  targetDir: string;
  status: "queued" | "running" | "done" | "completed_with_errors";
  parts: CompanionJobPart[];
}

export interface LinkedFolderBootstrap {
  handle: DirectoryHandleLike;
  files: Map<string, File>;
  notice?: string;
}

interface SourceEnablerModalProps {
  open: boolean;
  activeClusterId: string | null;
  disclaimerAlreadyAccepted: boolean;
  onAcceptDisclaimer: () => void;
  onClose: () => void;
  onCreateTrack: (track: LearningTrack, linkedFolder?: LinkedFolderBootstrap) => void;
}

type CategoryTab = "science" | "video" | "audio" | "dev";

const SOURCES_BY_CATEGORY: Record<
  CategoryTab,
  { id: SourcePlatform; label: string; placeholder: string; hint: string }[]
> = {
  science: [
    {
      id: "pubmed-doi",
      label: "PubMed / DOI (OpenAlex)",
      placeholder:
        "Paste multiple PubMed URLs, PMIDs, or DOIs (one per line):\nhttps://pubmed.ncbi.nlm.nih.gov/31452104/\n10.1038/s41586-021-03819-2",
      hint: "Fetches titles, authors, year, and abstracts in your browser and detects legal Open-Access PDFs.",
    },
    {
      id: "arxiv-preprint",
      label: "arXiv / bioRxiv / medRxiv",
      placeholder:
        "arXiv URLs, IDs, or preprint DOIs:\nhttps://arxiv.org/abs/2303.08774\n10.1101/2024.01.01.573821",
      hint: "Open-Access preprints ready to read immediately in your browser or save directly into a local folder.",
    },
    {
      id: "bibtex",
      label: "BibTeX (.bib / Zotero)",
      placeholder:
        "@article{smith2025addiction,\n  title={Neurobiology of Behavioral Addiction},\n  author={Smith, Jane and Doe, John},\n  journal={Nature Neuroscience},\n  year={2025},\n  doi={10.1038/nn.2025.01}\n}",
      hint: "Paste BibTeX entries exported from Zotero, Google Scholar, or PubMed (or load a .bib file below).",
    },
    {
      id: "pdf-page",
      label: "Direct PDFs / webpage",
      placeholder:
        "Paste direct .pdf / .md links (one per line) or an open lecture webpage:\nhttps://arxiv.org/pdf/2303.08774.pdf",
      hint: "Opens direct PDF or Markdown links right in LearnTrack and can save CORS-open files straight into a folder.",
    },
  ],
  video: [
    {
      id: "youtube",
      label: "YouTube playlist / lecture",
      placeholder:
        "https://www.youtube.com/playlist?list=PL...\nhttps://www.youtube.com/watch?v=...",
      hint: "Loads playlist episodes directly in your browser with synced timestamp notes and revisit pins — zero install required.",
    },
    {
      id: "bilibili",
      label: "Bilibili anthology",
      placeholder: "https://www.bilibili.com/video/BV1MGbZ6HEYT/",
      hint: "Opens directly in LearnTrack via embedded player, or optionally downloads offline .mp4 files.",
    },
    {
      id: "media-ccc",
      label: "media.ccc.de talks",
      placeholder: "https://media.ccc.de/v/38c3-...",
      hint: "Official Chaos Computer Club API — Creative Commons HD talks ready for instant browser streaming or local saving.",
    },
  ],
  audio: [
    {
      id: "podcast-rss",
      label: "Open podcast RSS / search",
      placeholder:
        "Podcast name (e.g. Huberman Lab) OR direct RSS feed URL:\nhttps://feeds.megaphone.fm/...",
      hint: "Resolves open RSS feeds with direct DRM-free .mp3 episodes for immediate browser playback.",
    },
    {
      id: "spotify-embed",
      label: "Spotify embed (DRM-safe)",
      placeholder: "https://open.spotify.com/episode/...",
      hint: "Embeds Spotify's official web player beside your local takeaways and notes (zero DRM circumvention).",
    },
  ],
  dev: [
    {
      id: "github-md",
      label: "GitHub Markdown course",
      placeholder: "https://github.com/owner/repo/tree/main/docs",
      hint: "Imports all .md chapters from a public repository folder — read immediately or save straight to a local folder.",
    },
  ],
};

function detectDefaultOs(): ScriptOsTarget {
  if (typeof navigator === "undefined") return "linux";
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("win")) return "windows";
  if (ua.includes("mac")) return "mac";
  return "linux";
}

export function SourceEnablerModal({
  open,
  activeClusterId,
  disclaimerAlreadyAccepted,
  onAcceptDisclaimer,
  onClose,
  onCreateTrack,
}: SourceEnablerModalProps) {
  const [category, setCategory] = useState<CategoryTab>("science");
  const [platform, setPlatform] = useState<SourcePlatform>("pubmed-doi");
  const [rawInput, setRawInput] = useState("");
  const [customTitle, setCustomTitle] = useState("");
  const [quality, setQuality] = useState<VideoQualityPreset>("1080p-h264");
  const [osTarget, setOsTarget] = useState<ScriptOsTarget>("linux");
  const [disclaimerChecked, setDisclaimerChecked] = useState(disclaimerAlreadyAccepted);

  const [companion, setCompanion] = useState<CompanionHealth | null>(null);
  const [loading, setLoading] = useState(false);
  const [savingFolder, setSavingFolder] = useState<{
    done: number;
    total: number;
    file: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ResolvedSourcePreview | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);

  const [activeJob, setActiveJob] = useState<CompanionJob | null>(null);

  useEffect(() => {
    setOsTarget(detectDefaultOs());
  }, []);

  useEffect(() => {
    setDisclaimerChecked(disclaimerAlreadyAccepted);
  }, [disclaimerAlreadyAccepted]);

  const checkCompanion = useCallback(async () => {
    if (typeof window !== "undefined") {
      const host = window.location.hostname;
      if (host !== "localhost" && host !== "127.0.0.1") {
        setCompanion(null);
        return;
      }
    }
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 900);
      const res = await fetch(`${COMPANION_URL}/health`, { signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) {
        setCompanion((await res.json()) as CompanionHealth);
        return;
      }
    } catch {
      // Pure browser mode
    }
    setCompanion(null);
  }, []);

  useEffect(() => {
    if (open) checkCompanion();
  }, [open, checkCompanion]);

  useEffect(() => {
    if (!activeJob) return;
    const es = new EventSource(`${COMPANION_URL}/api/jobs/${activeJob.id}/events`);
    es.onmessage = (ev) => {
      try {
        setActiveJob(JSON.parse(ev.data) as CompanionJob);
      } catch {
        // Ignore malformed frame
      }
    };
    es.onerror = () => es.close();
    return () => es.close();
  }, [activeJob?.id]);

  if (!open) return null;

  const activeSourceDef =
    SOURCES_BY_CATEGORY[category].find((s) => s.id === platform) ??
    SOURCES_BY_CATEGORY[category][0];

  const handleCategorySwitch = (nextCat: CategoryTab) => {
    setCategory(nextCat);
    setPlatform(SOURCES_BY_CATEGORY[nextCat][0].id);
    setPreview(null);
    setError(null);
  };

  const handleAnalyze = async () => {
    if (!rawInput.trim()) return;
    setLoading(true);
    setError(null);
    setPreview(null);

    try {
      let resolved: ResolvedSourcePreview;

      if (platform === "pubmed-doi") {
        resolved = await resolvePubmedAndDois(rawInput);
      } else if (platform === "arxiv-preprint") {
        resolved = await resolveArxivPreprints(rawInput);
      } else if (platform === "bibtex") {
        const parsed = parseBibtex(rawInput);
        if (parsed.length === 0) {
          throw new Error("No valid BibTeX entries (@article{...}) detected.");
        }
        const items = bibEntriesToTrackItems(parsed);
        resolved = {
          platform: "bibtex",
          title: customTitle.trim() || `BibTeX collection (${items.length} papers)`,
          folderSlug: slugify(customTitle.trim() || `bibtex-${parsed[0].key}`),
          description: `${items.length} literature entries imported from BibTeX`,
          items,
          needsLocalScript: items.some((i) => Boolean(i.directMediaUrl)),
        };
      } else if (platform === "media-ccc") {
        resolved = await resolveMediaCcc(rawInput);
      } else if (platform === "github-md") {
        resolved = await resolveGithubMarkdownCourse(rawInput);
      } else if (platform === "podcast-rss") {
        resolved = await resolvePodcastRssOrSearch(
          rawInput,
          companion ? COMPANION_URL : null
        );
      } else if (platform === "spotify-embed") {
        resolved = resolveSpotifyEmbeds(rawInput);
      } else if (
        (platform === "bilibili" || platform === "youtube" || platform === "pdf-page") &&
        companion
      ) {
        const res = await fetch(`${COMPANION_URL}/api/preview`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ platform, url: rawInput.trim() }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Preview failed.");

        const title = customTitle.trim() || data.title || "New track";
        const kind = platform === "pdf-page" ? "pdf" : "video";
        resolved = {
          platform,
          title,
          folderSlug: slugify(title).slice(0, 42),
          originUrl: rawInput.trim(),
          description: `${data.parts.length} parts detected${
            data.uploader ? ` · ${data.uploader}` : ""
          }`,
          items: data.parts.map(
            (
              p: {
                index: number;
                code: string;
                title: string;
                fileName: string;
                durationSec?: number;
                sourceUrl?: string;
                directUrl?: string;
              },
              idx: number
            ) => {
              const src = p.sourceUrl || rawInput.trim();
              const ytMatch = src.match(/[?&]v=([A-Za-z0-9_-]{11})/);
              const biliMatch = src.match(/\b(BV[0-9A-Za-z]{10})\b/);
              const embedUrl =
                platform === "youtube" && ytMatch
                  ? `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?enablejsapi=1&rel=0`
                  : platform === "bilibili" && biliMatch
                    ? `https://player.bilibili.com/player.html?bvid=${biliMatch[1]}&page=${idx + 1}&high_quality=1&autoplay=0`
                    : undefined;
              return {
                id: `part-${idx + 1}`,
                kind: p.fileName?.toLowerCase().endsWith(".pdf") ? "pdf" : kind,
                order: idx,
                code: p.code || String(idx + 1).padStart(3, "0"),
                title: p.title,
                fileName: p.fileName,
                sourceUrl: src,
                directMediaUrl: p.directUrl,
                embedUrl,
                acquisitionStatus: p.directUrl || embedUrl ? "remote-stream" : "pending-download",
                durationSec: p.durationSec || 0,
                watchedSec: 0,
                completed: false,
                takeaway: "",
                notes: [],
              };
            }
          ),
          needsLocalScript: true,
        };
      } else if (platform === "youtube") {
        resolved = await resolveYoutubeInBrowser(rawInput, customTitle);
      } else if (platform === "bilibili") {
        resolved = resolveBilibiliInBrowser(rawInput, customTitle);
      } else {
        resolved = await resolvePdfWebpageInBrowser(rawInput, customTitle);
      }

      if (customTitle.trim()) {
        resolved.title = customTitle.trim();
        resolved.folderSlug = slugify(customTitle.trim()).slice(0, 42);
      }

      setPreview(resolved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Source analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  const generatedScript = preview
    ? buildScriptForSource({
        platform: preview.platform,
        rawUrl: preview.originUrl || rawInput.trim(),
        folderSlug: preview.folderSlug,
        title: preview.title,
        quality,
        items: preview.items,
        osTarget,
      })
    : null;

  const directDownloadableItems =
    preview?.items.filter((i) => Boolean(i.directMediaUrl)) ?? [];
  const canBrowserSaveToFolder =
    supportsDirectoryPicker() && directDownloadableItems.length > 0;

  const handleCopyScript = async () => {
    if (!generatedScript || !disclaimerChecked) return;
    onAcceptDisclaimer();
    await navigator.clipboard.writeText(generatedScript.script);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2200);
  };

  const handleDownloadScript = () => {
    if (!generatedScript || !disclaimerChecked) return;
    onAcceptDisclaimer();
    const mime =
      osTarget === "windows" ? "application/x-bat" : "text/x-shellscript";
    const blob = new Blob([generatedScript.script], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = generatedScript.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleStartCompanionJob = async () => {
    if (!preview || !companion || !disclaimerChecked) return;
    onAcceptDisclaimer();
    setError(null);
    try {
      const res = await fetch(`${COMPANION_URL}/api/jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          disclaimerAccepted: true,
          platform: preview.platform,
          folderSlug: preview.folderSlug,
          title: preview.title,
          sourceUrl: preview.originUrl || rawInput.trim(),
          quality,
          parts: preview.items.map((it) => ({
            title: it.title,
            fileName: it.fileName,
            sourceUrl: it.sourceUrl,
            directUrl: it.directMediaUrl,
            durationSec: it.durationSec,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start job.");
      setActiveJob(data as CompanionJob);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Local download start failed.");
    }
  };

  const handleRetryFailedParts = async () => {
    if (!activeJob) return;
    await fetch(`${COMPANION_URL}/api/jobs/${activeJob.id}/retry`, { method: "POST" });
  };

  const handleOpenTrackInBrowser = () => {
    if (!preview || preview.items.length === 0 || !disclaimerChecked) return;
    onAcceptDisclaimer();
    const built = buildTrackFromResolvedPreview(preview, activeClusterId);
    onCreateTrack(built);
    onClose();
  };

  const handleBrowserSaveToFolder = async () => {
    if (!preview || !disclaimerChecked || !canBrowserSaveToFolder) return;
    onAcceptDisclaimer();
    setError(null);
    try {
      const handle = await pickLocalDirectory("readwrite");
      setSavingFolder({
        done: 0,
        total: directDownloadableItems.length,
        file: directDownloadableItems[0]?.fileName || "",
      });

      const { savedCount, blockedCount } = await saveDirectItemsToFolder(
        handle,
        preview.items,
        (done, total, file) => setSavingFolder({ done, total, file })
      );

      const files = await readAllFilesFromHandle(handle);
      const builtBase = buildTrackFromResolvedPreview(preview, activeClusterId);
      const built: LearningTrack = {
        ...builtBase,
        folderName: handle.name || builtBase.folderName,
        autoSyncFolderFile: savedCount > 0,
        items: builtBase.items.map((it) =>
          files.has(it.fileName) ? { ...it, acquisitionStatus: "local" } : it
        ),
      };

      if (savedCount > 0) {
        await writeTrackBackupIntoFolder(handle, built);
      }

      const notice =
        blockedCount === 0
          ? `Saved ${savedCount} ${savedCount === 1 ? "file" : "files"} directly into "${handle.name}".`
          : savedCount > 0
            ? `Saved ${savedCount} files to "${handle.name}" (${blockedCount} host-restricted — available via stream/link).`
            : `Upstream host blocked direct file writing — opened "${built.title}" in browser mode instead.`;

      onCreateTrack(built, { handle, files, notice });
      onClose();
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        // User cancelled folder picker
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Could not save files into the selected folder."
        );
      }
    } finally {
      setSavingFolder(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="source-enabler-title"
    >
      <div className="surface-card animate-in-soft flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-num text-xs text-[var(--fg-subtle)]">
                Import external sources
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  companion
                    ? "bg-[var(--success-soft)] text-[var(--success)]"
                    : "bg-[var(--accent-soft)] text-[var(--accent)]"
                }`}
              >
                {companion ? (
                  <>
                    <Server className="h-3 w-3" />
                    <span>Local helper active</span>
                  </>
                ) : (
                  <>
                    <Globe className="h-3 w-3" />
                    <span>Runs directly in your browser</span>
                  </>
                )}
              </span>
            </div>
            <h2 id="source-enabler-title" className="mt-0.5 text-lg font-semibold">
              Open a playlist, paper set, or course in LearnTrack
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="btn-ghost inline-flex min-h-8 min-w-8 items-center justify-center p-1.5"
            aria-label="Close source studio"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-6 text-sm">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                { id: "science", label: "Science & PDFs", Icon: Microscope },
                { id: "video", label: "Video courses", Icon: Video },
                { id: "audio", label: "Audio & podcasts", Icon: Headphones },
                { id: "dev", label: "Code & Markdown", Icon: FileCode2 },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => handleCategorySwitch(id)}
                className={`flex min-h-9 items-center gap-2 rounded-md border p-2.5 text-xs font-semibold transition-colors ${
                  category === id
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)]"
                    : "bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SOURCES_BY_CATEGORY[category].map((src) => (
              <button
                key={src.id}
                type="button"
                onClick={() => {
                  setPlatform(src.id);
                  setPreview(null);
                  setError(null);
                }}
                className={`min-h-8 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  platform === src.id
                    ? "border-transparent bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                }`}
              >
                {src.label}
              </button>
            ))}
          </div>

          <p className="text-xs text-[var(--fg-muted)]">{activeSourceDef.hint}</p>

          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[var(--fg-muted)]">
                  Optional custom track title
                </label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Auto-detected from source metadata if left blank"
                  className="mt-1 min-h-9 w-full rounded-md border bg-[var(--bg)] px-3 py-1.5 text-xs text-[var(--fg)]"
                />
              </div>

              {platform === "bibtex" && (
                <div>
                  <label className="block text-xs font-medium text-[var(--fg-muted)]">
                    Or load a .bib file
                  </label>
                  <input
                    type="file"
                    accept=".bib,.bibtex,.txt"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setRawInput(await f.text());
                    }}
                    className="mt-1 min-h-8 w-full text-xs text-[var(--fg-muted)]"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--fg-muted)]">
                Paste URL(s), DOIs, PMIDs, or BibTeX
              </label>
              <textarea
                rows={4}
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                placeholder={activeSourceDef.placeholder}
                className="mt-1 w-full rounded-md border bg-[var(--bg)] p-3 font-mono-num text-xs text-[var(--fg)] placeholder:text-[var(--fg-subtle)]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={!rawInput.trim() || loading}
                onClick={handleAnalyze}
                className="btn-primary inline-flex min-h-9 items-center gap-2 px-4 py-2 text-xs font-semibold disabled:opacity-40"
              >
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <BookOpen className="h-3.5 w-3.5" />
                )}
                <span>{loading ? "Loading source in browser…" : "Load source preview"}</span>
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-md bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {preview && (
            <div className="space-y-4 rounded-md bg-[var(--bg-muted)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold">{preview.title}</h3>
                  {preview.description && (
                    <p className="text-xs text-[var(--fg-muted)]">{preview.description}</p>
                  )}
                </div>
                <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 font-mono-num text-xs font-semibold">
                  {preview.items.length} {preview.items.length === 1 ? "item" : "items"}
                </span>
              </div>

              {preview.warnings?.map((w, idx) => (
                <div
                  key={idx}
                  className="rounded-md bg-[var(--warn-soft)] px-3 py-2 text-xs text-[var(--warn)]"
                >
                  {w}
                </div>
              ))}

              {preview.items.length > 0 && (
                <div className="max-h-52 divide-y overflow-y-auto rounded-md bg-[var(--bg-elevated)] text-xs">
                  {preview.items.map((it) => (
                    <div
                      key={it.id}
                      className="flex items-center justify-between gap-3 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <span className="mr-2 font-mono-num text-[var(--fg-subtle)]">
                          {it.code}
                        </span>
                        <span className="font-medium">{it.title}</span>
                        {it.citation?.authors && (
                          <span className="ml-2 text-[var(--fg-muted)]">
                            ({it.citation.authors}
                            {it.citation.year ? `, ${it.citation.year}` : ""})
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {it.durationSec > 0 && (
                          <span className="font-mono-num text-[var(--fg-subtle)]">
                            {formatTimestamp(it.durationSec)}
                          </span>
                        )}
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-medium ${
                            it.directMediaUrl || it.embedUrl
                              ? "bg-[var(--success-soft)] text-[var(--success)]"
                              : "bg-[var(--bg-muted)] text-[var(--fg-muted)]"
                          }`}
                        >
                          {it.embedUrl
                            ? "Browser player"
                            : it.directMediaUrl
                              ? "Direct stream / save"
                              : "Citation entry"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Mandatory Legal Enabler Disclaimer */}
              <div className="rounded-md bg-[var(--warn-soft)] p-3.5 text-xs">
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={disclaimerChecked}
                    onChange={(e) => setDisclaimerChecked(e.target.checked)}
                    className="mt-0.5 rounded"
                  />
                  <span className="leading-relaxed text-[var(--fg)]">
                    <strong className="inline-flex items-center gap-1 text-[var(--warn)]">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      <span>Learn enabler disclaimer:</span>
                    </strong>{" "}
                    LearnTrack provides client-side study organization only and never
                    downloads or hosts third-party media on its server. We advise against
                    acquiring copyrighted material unlawfully or circumventing DRM. I
                    confirm that I am authorized to study or archive this source locally
                    (Open Access, CC, official embed, own material, or lawful private copy)
                    and act at my own risk.
                  </span>
                </label>
              </div>

              {savingFolder && (
                <div className="space-y-1.5 rounded-md bg-[var(--bg-elevated)] p-3 text-xs">
                  <div className="flex items-center justify-between font-mono-num">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--accent)]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>
                        Saving files directly into your folder ({savingFolder.done}/
                        {savingFolder.total})…
                      </span>
                    </span>
                    <span className="truncate text-[var(--fg-subtle)]">
                      {savingFolder.file}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                    <div
                      className="h-full bg-[var(--accent)] transition-[width]"
                      style={{
                        width: `${Math.round(
                          (savingFolder.done / Math.max(1, savingFolder.total)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {preview.items.length > 0 && (
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  {canBrowserSaveToFolder && (
                    <button
                      type="button"
                      disabled={!disclaimerChecked || Boolean(savingFolder)}
                      onClick={handleBrowserSaveToFolder}
                      className="btn-ghost inline-flex min-h-9 items-center gap-1.5 bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold disabled:opacity-40"
                    >
                      <FolderDown className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>
                        Save {directDownloadableItems.length}{" "}
                        {directDownloadableItems.length === 1 ? "file" : "files"} to local
                        folder &amp; open
                      </span>
                    </button>
                  )}

                  {companion && preview.needsLocalScript && (
                    <button
                      type="button"
                      disabled={!disclaimerChecked || activeJob?.status === "running"}
                      onClick={handleStartCompanionJob}
                      className="btn-ghost inline-flex min-h-9 items-center gap-1.5 bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold disabled:opacity-40"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Download offline via local helper</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!disclaimerChecked || Boolean(savingFolder)}
                    onClick={handleOpenTrackInBrowser}
                    className="btn-primary inline-flex min-h-9 items-center gap-1.5 px-4 py-2 text-xs font-semibold disabled:opacity-40"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>
                      Open track in browser ({preview.items.length}{" "}
                      {preview.items.length === 1 ? "item" : "items"})
                    </span>
                  </button>
                </div>
              )}

              {preview.needsLocalScript && generatedScript && (
                <details className="rounded-md bg-[var(--bg-elevated)] text-xs">
                  <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2 font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]">
                    <span>
                      Optional: Download offline files onto your computer (Windows / Mac /
                      Linux)
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                  </summary>
                  <div className="space-y-3 border-t px-3.5 py-3">
                    <p className="text-[var(--fg-muted)]">
                      You can already study immediately in your browser above. If you also
                      want offline <code>.mp4</code> or <code>.pdf</code> files on disk
                      (for frame snapshots &amp; offline travel), download a helper script
                      for your system and link the folder afterwards:
                    </p>

                    <div className="flex flex-wrap items-center gap-2">
                      {(
                        [
                          { id: "windows", label: "Windows (.bat)" },
                          { id: "mac", label: "macOS (.command)" },
                          { id: "linux", label: "Linux (.sh)" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setOsTarget(opt.id)}
                          className={`min-h-8 rounded-md border px-2.5 py-1 text-xs font-medium ${
                            osTarget === opt.id
                              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)]"
                              : "bg-[var(--bg)] text-[var(--fg-muted)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}

                      {(platform === "bilibili" || platform === "youtube") && (
                        <select
                          aria-label="Offline video quality"
                          value={quality}
                          onChange={(e) => setQuality(e.target.value as VideoQualityPreset)}
                          className="min-h-8 rounded-md border bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--fg)]"
                        >
                          <option value="1080p-h264">1080p H.264</option>
                          <option value="1080p-av1">1080p AV1</option>
                          <option value="720p-h264">720p H.264</option>
                        </select>
                      )}
                    </div>

                    <p className="text-[var(--fg-subtle)]">{generatedScript.summary}</p>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={!disclaimerChecked}
                        onClick={handleDownloadScript}
                        className="btn-ghost inline-flex min-h-8 items-center gap-1.5 bg-[var(--bg)] px-3 py-1.5 text-xs font-medium disabled:opacity-40"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download {generatedScript.fileName}</span>
                      </button>

                      <button
                        type="button"
                        disabled={!disclaimerChecked}
                        onClick={handleCopyScript}
                        className="btn-ghost inline-flex min-h-8 items-center gap-1.5 bg-[var(--bg)] px-3 py-1.5 text-xs font-medium disabled:opacity-40"
                      >
                        {copiedScript ? (
                          <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedScript ? "Copied" : "Copy commands"}</span>
                      </button>
                    </div>
                  </div>
                </details>
              )}
            </div>
          )}

          {activeJob && (
            <div className="space-y-3 rounded-md bg-[var(--bg-muted)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono-num text-xs font-semibold text-[var(--accent)]">
                    Local download job · {activeJob.status}
                  </div>
                  <div className="text-xs text-[var(--fg-muted)]">
                    Target folder: <code>{activeJob.targetDir}</code>
                  </div>
                </div>

                {activeJob.parts.some((p) => p.status === "failed") &&
                  activeJob.status !== "running" && (
                    <button
                      type="button"
                      onClick={handleRetryFailedParts}
                      className="btn-ghost inline-flex min-h-8 items-center gap-1.5 bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Retry failed parts</span>
                    </button>
                  )}
              </div>

              <div className="max-h-52 space-y-2 overflow-y-auto">
                {activeJob.parts.map((part) => (
                  <div
                    key={part.index}
                    className="rounded-md bg-[var(--bg-elevated)] p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">
                        #{String(part.index).padStart(3, "0")} {part.title}
                      </span>
                      <span className="shrink-0 font-mono-num text-xs text-[var(--fg-muted)]">
                        {part.status === "done"
                          ? "Done"
                          : part.status === "failed"
                            ? "Failed"
                            : part.status === "verifying"
                              ? "Verifying…"
                              : `${part.progressPct}%`}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                      <div
                        className="h-full transition-[width]"
                        style={{
                          width: `${part.progressPct}%`,
                          backgroundColor:
                            part.status === "failed"
                              ? "var(--danger)"
                              : part.status === "done"
                                ? "var(--success)"
                                : "var(--accent)",
                        }}
                      />
                    </div>
                    {part.error && (
                      <p className="mt-1 text-xs text-[var(--danger)]">{part.error}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
