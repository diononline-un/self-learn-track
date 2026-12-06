"use client";

import { useMemo, useState } from "react";
import {
  Award,
  Bookmark,
  BookOpen,
  Check,
  ChevronRight,
  Circle,
  Clock,
  Download,
  Flame,
  FolderOpen,
  FolderPlus,
  Globe,
  Link2,
  Play,
  Trash2,
  Upload,
} from "lucide-react";
import {
  computeStreakDays,
  computeTrackStats,
  formatHumanDuration,
  toLocalDateKey,
} from "@/lib/course-parser";
import type { LearningTrack, TopicCluster } from "@/lib/types";
import { CLUSTER_ICONS, ClusterSymbol } from "./ClusterIcon";

interface TrackDashboardProps {
  clusters: TopicCluster[];
  tracks: LearningTrack[];
  activeClusterId: string | null;
  onSelectCluster: (clusterId: string | null) => void;
  onCreateCluster: (input: {
    parentId: string | null;
    title: string;
    description?: string;
    icon: string;
    relatedClusterIds: string[];
  }) => void;
  onDeleteCluster: (clusterId: string) => void;
  onAssignTrackCluster: (trackId: string, clusterId: string | null) => void;
  studySecondsByDay: Record<string, number>;
  connectedTrackIds: Set<string>;
  savedHandleIds: Set<string>;
  onOpenTrack: (trackId: string) => void;
  onLinkNewFolder: () => void;
  onOpenSourceEnabler: () => void;
  onCreateAiPreset: () => void;
  onImportJsonClick: () => void;
  onExportSingleTrack: (track: LearningTrack) => void;
  onDeleteTrack: (trackId: string) => void;
}

export function TrackDashboard({
  clusters,
  tracks,
  activeClusterId,
  onSelectCluster,
  onCreateCluster,
  onDeleteCluster,
  onAssignTrackCluster,
  studySecondsByDay,
  connectedTrackIds,
  savedHandleIds,
  onOpenTrack,
  onLinkNewFolder,
  onOpenSourceEnabler,
  onCreateAiPreset,
  onImportJsonClick,
  onExportSingleTrack,
  onDeleteTrack,
}: TrackDashboardProps) {
  const [showClusterForm, setShowClusterForm] = useState(false);
  const [clusterTitle, setClusterTitle] = useState("");
  const [clusterDesc, setClusterDesc] = useState("");
  const [clusterIcon, setClusterIcon] = useState("Brain");
  const [clusterRelated, setClusterRelated] = useState<string[]>([]);

  const streak = computeStreakDays(studySecondsByDay);

  let totalWatchedSec = 0;
  let totalCourseSec = 0;
  let totalCompletedLessons = 0;
  let totalLessons = 0;
  let completedTracks = 0;
  let totalRevisitPins = 0;

  const statsByTrack = new Map(
    tracks.map((t) => {
      const st = computeTrackStats(t);
      totalWatchedSec += st.watchedDurationSec;
      totalCourseSec += st.totalDurationSec;
      totalCompletedLessons += st.completedItems;
      totalLessons += st.totalItems;
      totalRevisitPins += st.revisitCount;
      if (st.totalItems > 0 && st.completedItems === st.totalItems) {
        completedTracks += 1;
      }
      return [t.id, st] as const;
    })
  );

  const clusterMap = useMemo(
    () => new Map(clusters.map((c) => [c.id, c])),
    [clusters]
  );

  const breadcrumbs = useMemo(() => {
    const chain: TopicCluster[] = [];
    let cur = activeClusterId ? clusterMap.get(activeClusterId) : undefined;
    const seen = new Set<string>();
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      chain.unshift(cur);
      cur = cur.parentId ? clusterMap.get(cur.parentId) : undefined;
    }
    return chain;
  }, [activeClusterId, clusterMap]);

  const currentCluster = activeClusterId ? clusterMap.get(activeClusterId) : undefined;

  const visibleSubClusters = useMemo(
    () => clusters.filter((c) => (c.parentId ?? null) === activeClusterId),
    [clusters, activeClusterId]
  );

  const visibleTracks = useMemo(
    () =>
      activeClusterId === null
        ? tracks
        : tracks.filter((t) => (t.clusterId ?? null) === activeClusterId),
    [tracks, activeClusterId]
  );

  const countClusterTracks = (clusterId: string): number => {
    const visited = new Set<string>();
    const collect = (id: string): number => {
      if (visited.has(id)) return 0;
      visited.add(id);
      let count = tracks.filter((t) => t.clusterId === id).length;
      for (const child of clusters) {
        if (child.parentId === id) count += collect(child.id);
      }
      return count;
    };
    return collect(clusterId);
  };

  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = toLocalDateKey(d);
    const label = d.toLocaleDateString("en-US", { weekday: "narrow" });
    const fullLabel = d.toLocaleDateString("en-US", { weekday: "short" });
    const sec = studySecondsByDay[key] ?? 0;
    return { key, label, fullLabel, sec };
  });
  const maxDaySec = Math.max(600, ...last7Days.map((d) => d.sec));

  const milestones = [
    { label: "First track", unlocked: tracks.length >= 1 },
    { label: "5 sources done", unlocked: totalCompletedLessons >= 5 },
    { label: "1h focus time", unlocked: totalWatchedSec >= 3600 },
    { label: "25 sources done", unlocked: totalCompletedLessons >= 25 },
    { label: "Track completed", unlocked: completedTracks >= 1 },
  ];

  const hasAiCourse = tracks.some((t) => t.slug.includes("ai-coding"));

  const handleSubmitCluster = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clusterTitle.trim()) return;
    onCreateCluster({
      parentId: activeClusterId,
      title: clusterTitle.trim(),
      description: clusterDesc.trim() || undefined,
      icon: clusterIcon,
      relatedClusterIds: clusterRelated,
    });
    setClusterTitle("");
    setClusterDesc("");
    setClusterRelated([]);
    setShowClusterForm(false);
  };

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Learning tracks &amp; topic clusters
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Stored locally in your browser and linked directly to folders on your disk.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLinkNewFolder}
            className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm font-medium"
          >
            <FolderOpen className="h-4 w-4" />
            <span>Link local folder</span>
          </button>
          <button
            type="button"
            onClick={onOpenSourceEnabler}
            className="btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium"
          >
            <Globe className="h-4 w-4 text-[var(--accent)]" />
            <span>From URL / sources</span>
          </button>
          <button
            type="button"
            onClick={() => setShowClusterForm((v) => !v)}
            className="btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium"
          >
            <FolderPlus className="h-4 w-4" />
            <span>{activeClusterId ? "Sub-cluster" : "New cluster"}</span>
          </button>
          <button
            type="button"
            onClick={onImportJsonClick}
            className="btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium"
          >
            <Upload className="h-4 w-4" />
            <span>Import</span>
          </button>
        </div>
      </div>

      {/* Ruled Progress & Activity Ledger */}
      <section
        aria-label="Study progress and activity"
        className="surface-card mt-6 grid divide-y sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
      >
        <div className="flex flex-col justify-between gap-2 p-4 sm:border-b lg:border-b-0">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>Watched / media time</span>
            <Clock className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <div className="font-mono-num text-2xl font-bold">
            {formatHumanDuration(totalWatchedSec)}
          </div>
          <div className="text-xs text-[var(--fg-subtle)]">
            of {formatHumanDuration(totalCourseSec)} total duration
          </div>
        </div>

        <div className="flex flex-col justify-between gap-2 p-4 sm:border-b sm:border-l lg:border-b-0 lg:border-l-0">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>Completed sources</span>
            <Check className="h-4 w-4 text-[var(--success)]" />
          </div>
          <div className="font-mono-num text-2xl font-bold">
            {totalCompletedLessons}{" "}
            <span className="text-sm font-normal text-[var(--fg-muted)]">
              / {totalLessons}
            </span>
          </div>
          <div className="text-xs text-[var(--fg-subtle)]">
            {completedTracks} {completedTracks === 1 ? "track" : "tracks"} completed
          </div>
        </div>

        <div className="flex flex-col justify-between gap-2 p-4">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>Study streak &amp; revisit</span>
            <Flame className="h-4 w-4 text-[var(--warn)]" />
          </div>
          <div className="flex items-baseline gap-3">
            <span className="font-mono-num text-2xl font-bold">
              {streak} {streak === 1 ? "day" : "days"}
            </span>
            {totalRevisitPins > 0 && (
              <span className="inline-flex items-center gap-1 rounded bg-[var(--warn-soft)] px-2 py-0.5 text-xs font-medium text-[var(--warn)]">
                <Bookmark className="h-3.5 w-3.5" />
                <span>{totalRevisitPins} flagged</span>
              </span>
            )}
          </div>
          <div className="text-xs text-[var(--fg-subtle)]">
            30s+ active playback per day
          </div>
        </div>

        <div className="flex flex-col justify-between gap-2 p-4 sm:border-l lg:border-l-0">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>Last 7 days</span>
            <span className="font-mono-num">
              {formatHumanDuration(last7Days.reduce((s, d) => s + d.sec, 0))}
            </span>
          </div>
          <div className="flex h-12 items-end justify-between gap-1.5">
            {last7Days.map((d) => {
              const pct =
                d.sec > 0 ? Math.max(16, Math.round((d.sec / maxDaySec) * 100)) : 8;
              return (
                <div
                  key={d.key}
                  className="flex flex-1 flex-col items-center gap-1"
                  title={`${d.fullLabel}: ${formatHumanDuration(d.sec)}`}
                >
                  <div className="flex h-7 w-full items-end overflow-hidden rounded-sm bg-[var(--bg-muted)]">
                    <div
                      className="w-full transition-[height]"
                      style={{
                        height: `${pct}%`,
                        backgroundColor: d.sec > 0 ? "var(--accent)" : "transparent",
                      }}
                    />
                  </div>
                  <span className="font-mono-num text-xs text-[var(--fg-subtle)]">
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Milestones Bar */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-[var(--fg-muted)]">
          <Award className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span>Milestones:</span>
        </span>
        {milestones.map((m) => (
          <span
            key={m.label}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs transition-colors ${
              m.unlocked
                ? "border-transparent bg-[var(--accent-soft)] font-medium text-[var(--fg)]"
                : "text-[var(--fg-subtle)]"
            }`}
          >
            {m.unlocked ? (
              <Check className="h-3 w-3 text-[var(--success)]" />
            ) : (
              <Circle className="h-3 w-3 text-[var(--fg-subtle)]" />
            )}
            <span>{m.label}</span>
          </span>
        ))}
      </div>

      {/* Create Cluster Drawer */}
      {showClusterForm && (
        <form
          onSubmit={handleSubmitCluster}
          className="surface-card animate-in-soft mt-6 space-y-4 p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">
              {currentCluster
                ? `Create sub-cluster inside "${currentCluster.title}"`
                : "Create root topic cluster (e.g. Addiction Research, AI Engineering)"}
            </h2>
            <button
              type="button"
              onClick={() => setShowClusterForm(false)}
              className="btn-ghost px-2.5 py-1 text-xs"
            >
              Cancel
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[var(--fg-muted)]">
                Cluster title
              </label>
              <input
                type="text"
                required
                value={clusterTitle}
                onChange={(e) => setClusterTitle(e.target.value)}
                placeholder="e.g. Behavioral addictions"
                className="mt-1 min-h-9 w-full rounded-md border bg-[var(--bg)] px-3 py-1.5 text-sm text-[var(--fg)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--fg-muted)]">
                Research question / scope (optional)
              </label>
              <input
                type="text"
                value={clusterDesc}
                onChange={(e) => setClusterDesc(e.target.value)}
                placeholder="e.g. Neurobiological pathways & clinical trials"
                className="mt-1 min-h-9 w-full rounded-md border bg-[var(--bg)] px-3 py-1.5 text-sm text-[var(--fg)]"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[var(--fg-muted)]">
              Choose symbol (open-source Lucide icons)
            </span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {CLUSTER_ICONS.map(({ id, label, Icon }) => {
                const selected = clusterIcon === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setClusterIcon(id)}
                    title={label}
                    className={`inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                      selected
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--fg)]"
                        : "bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{label.split(" / ")[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {clusters.length > 0 && (
            <div>
              <span className="block text-xs font-medium text-[var(--fg-muted)]">
                Cross-references to related clusters (optional)
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {clusters.map((c) => {
                  const checked = clusterRelated.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setClusterRelated((prev) =>
                          checked ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                        )
                      }
                      className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${
                        checked
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)]"
                          : "text-[var(--fg-muted)]"
                      }`}
                    >
                      <ClusterSymbol name={c.icon} className="h-3.5 w-3.5" />
                      <span>{c.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button type="submit" className="btn-primary px-4 py-1.5 text-xs font-medium">
              Create cluster
            </button>
          </div>
        </form>
      )}

      {/* Cluster Navigation / Drilldown */}
      {(clusters.length > 0 || activeClusterId !== null) && (
        <section className="mt-8 space-y-3" aria-label="Topic clusters">
          <nav className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => onSelectCluster(null)}
              className={`inline-flex min-h-8 items-center rounded-md px-2.5 py-1 font-medium ${
                activeClusterId === null
                  ? "bg-[var(--accent-soft)] text-[var(--fg)]"
                  : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
              }`}
            >
              All areas
            </button>
            {breadcrumbs.map((crumb) => (
              <span key={crumb.id} className="inline-flex items-center gap-1.5">
                <ChevronRight className="h-3.5 w-3.5 text-[var(--fg-subtle)]" />
                <button
                  type="button"
                  onClick={() => onSelectCluster(crumb.id)}
                  className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 py-1 font-medium ${
                    crumb.id === activeClusterId
                      ? "bg-[var(--accent-soft)] text-[var(--fg)]"
                      : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                  }`}
                >
                  <ClusterSymbol name={crumb.icon} className="h-3.5 w-3.5" />
                  <span>{crumb.title}</span>
                </button>
              </span>
            ))}
          </nav>

          {currentCluster && (
            <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-start gap-3">
                <ClusterSymbol
                  name={currentCluster.icon}
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]"
                />
                <div>
                  <h2 className="text-base font-semibold">{currentCluster.title}</h2>
                  {currentCluster.description && (
                    <p className="text-xs text-[var(--fg-muted)]">
                      {currentCluster.description}
                    </p>
                  )}
                  {currentCluster.relatedClusterIds.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="inline-flex items-center gap-1 text-[var(--fg-subtle)]">
                        <Link2 className="h-3.5 w-3.5" />
                        <span>Related:</span>
                      </span>
                      {currentCluster.relatedClusterIds.map((relId) => {
                        const rel = clusterMap.get(relId);
                        if (!rel) return null;
                        return (
                          <button
                            key={rel.id}
                            type="button"
                            onClick={() => onSelectCluster(rel.id)}
                            className="btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium"
                          >
                            <ClusterSymbol name={rel.icon} className="h-3.5 w-3.5" />
                            <span>{rel.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDeleteCluster(currentCluster.id)}
                className="btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs hover:text-[var(--danger)]"
                title="Delete cluster (tracks will move up one level)"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remove cluster</span>
              </button>
            </div>
          )}

          {visibleSubClusters.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
              {visibleSubClusters.map((cluster) => {
                const subCount = clusters.filter((c) => c.parentId === cluster.id).length;
                const trackCount = countClusterTracks(cluster.id);
                return (
                  <button
                    key={cluster.id}
                    type="button"
                    onClick={() => onSelectCluster(cluster.id)}
                    className="surface-card flex flex-col justify-between p-4 text-left hover:border-[var(--accent)]"
                  >
                    <div className="flex items-start gap-2.5">
                      <ClusterSymbol
                        name={cluster.icon}
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">
                          {cluster.title}
                        </div>
                        {cluster.description && (
                          <p className="mt-0.5 line-clamp-1 text-xs text-[var(--fg-muted)]">
                            {cluster.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-2 font-mono-num text-xs text-[var(--fg-subtle)]">
                      <span>{trackCount} tracks</span>
                      {subCount > 0 && <span>· {subCount} sub-clusters</span>}
                      {cluster.relatedClusterIds.length > 0 && (
                        <span>· {cluster.relatedClusterIds.length} links</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Track List or Empty State */}
      {visibleTracks.length === 0 ? (
        <section className="surface-card mt-8 p-8 text-center sm:p-12">
          <FolderOpen className="mx-auto h-7 w-7 text-[var(--accent)]" />
          <h2 className="mt-3 text-lg font-semibold">
            {currentCluster
              ? `No tracks inside "${currentCluster.title}" yet`
              : "Start your first learning or research track"}
          </h2>
          <p className="mx-auto mt-1.5 max-w-lg text-sm text-[var(--fg-muted)]">
            Link a local folder of videos, PDFs, or Markdown files — or build a track
            from PubMed/DOIs, playlists, BibTeX, or GitHub docs.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onLinkNewFolder}
              className="btn-primary inline-flex min-h-10 items-center gap-2 px-4 py-2.5 text-sm font-medium"
            >
              <FolderOpen className="h-4 w-4" />
              <span>Select local folder</span>
            </button>
            <button
              type="button"
              onClick={onOpenSourceEnabler}
              className="btn-ghost inline-flex min-h-10 items-center gap-2 px-4 py-2.5 text-sm font-medium"
            >
              <Globe className="h-4 w-4 text-[var(--accent)]" />
              <span>Build from URL / PubMed / playlist</span>
            </button>
            {!hasAiCourse && (
              <button
                type="button"
                onClick={onCreateAiPreset}
                className="btn-ghost inline-flex min-h-10 items-center gap-2 px-4 py-2.5 text-sm font-medium"
              >
                <BookOpen className="h-4 w-4 text-[var(--accent)]" />
                <span>Load sample track (AI Coding · 70 parts)</span>
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="mt-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--fg-muted)]">
              {currentCluster
                ? `Tracks in "${currentCluster.title}" (${visibleTracks.length})`
                : `All tracks (${visibleTracks.length})`}
            </h2>
            {!hasAiCourse && (
              <button
                type="button"
                onClick={onCreateAiPreset}
                className="inline-flex min-h-8 items-center text-xs font-medium text-[var(--accent)] hover:underline"
              >
                + Load sample track (AI Coding · 70 parts)
              </button>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {visibleTracks.map((track) => {
              const st = statsByTrack.get(track.id)!;
              const isConnected = connectedTrackIds.has(track.id);
              const hasSavedHandle = savedHandleIds.has(track.id);
              const activeItem =
                track.items.find((i) => i.id === track.activeItemId) ?? track.items[0];

              return (
                <article
                  key={track.id}
                  className="surface-card flex flex-col justify-between p-5 hover:border-[var(--accent)]"
                >
                  <div className="flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[var(--bg-muted)] px-2 py-0.5 text-xs font-medium text-[var(--fg-muted)]">
                            {track.items[0]?.kind === "pdf"
                              ? "Papers / PDF"
                              : track.items[0]?.kind === "audio"
                                ? "Podcast / audio"
                                : track.items[0]?.kind === "markdown"
                                  ? "Markdown course"
                                  : track.items[0]?.kind === "embed"
                                    ? "Embed notes"
                                    : "Video course"}{" "}
                            · {st.totalItems} sources
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-xs font-medium ${
                              isConnected
                                ? "bg-[var(--success-soft)] text-[var(--success)]"
                                : hasSavedHandle
                                  ? "bg-[var(--accent-soft)] text-[var(--fg)]"
                                  : "bg-[var(--bg-muted)] text-[var(--fg-subtle)]"
                            }`}
                          >
                            {isConnected
                              ? "Folder linked"
                              : hasSavedHandle
                                ? "1-click reconnect"
                                : "Link folder on open"}
                          </span>
                        </div>
                        <h3 className="mt-2 truncate text-lg font-semibold">
                          {track.title}
                        </h3>
                        {track.description && (
                          <p className="mt-0.5 line-clamp-1 text-xs text-[var(--fg-muted)]">
                            {track.description}
                          </p>
                        )}
                      </div>

                      <span className="font-mono-num text-lg font-bold text-[var(--accent)]">
                        {st.percentComplete}%
                      </span>
                    </div>

                    <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                      <div
                        className="h-full rounded-full transition-[width]"
                        style={{
                          width: `${st.percentComplete}%`,
                          backgroundColor:
                            st.percentComplete === 100
                              ? "var(--success)"
                              : "var(--accent)",
                        }}
                      />
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
                      <span>
                        {st.completedItems}/{st.totalItems} completed
                        {st.totalDurationSec > 0 && (
                          <>
                            {" "}
                            · {formatHumanDuration(st.watchedDurationSec)} /{" "}
                            {formatHumanDuration(st.totalDurationSec)}
                          </>
                        )}
                      </span>
                      {st.totalDurationSec > 0 && (
                        <span>
                          Left:{" "}
                          <strong className="font-medium text-[var(--fg)]">
                            {formatHumanDuration(st.remainingAtSpeedSec)}
                          </strong>
                          {track.playbackRate !== 1 && ` (${track.playbackRate}×)`}
                        </span>
                      )}
                    </div>

                    {(st.totalNotes > 0 || st.revisitCount > 0 || clusters.length > 0) && (
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--fg-subtle)]">
                        <div className="flex items-center gap-3">
                          {st.totalNotes > 0 && <span>{st.totalNotes} notes</span>}
                          {st.revisitCount > 0 && (
                            <span className="inline-flex items-center gap-1 font-medium text-[var(--warn)]">
                              <Bookmark className="h-3.5 w-3.5" />
                              <span>{st.revisitCount} revisit</span>
                            </span>
                          )}
                        </div>

                        {clusters.length > 0 && (
                          <label className="inline-flex items-center gap-1.5 text-xs">
                            <span>Cluster:</span>
                            <select
                              value={track.clusterId ?? ""}
                              onChange={(e) =>
                                onAssignTrackCluster(
                                  track.id,
                                  e.target.value || null
                                )
                              }
                              className="min-h-8 rounded-md border bg-[var(--bg)] px-2 py-1 text-xs text-[var(--fg)]"
                            >
                              <option value="">None</option>
                              {clusters.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.title}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t pt-3.5">
                    <button
                      type="button"
                      onClick={() => onOpenTrack(track.id)}
                      className="btn-primary inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>
                        {activeItem
                          ? `Resume: ${activeItem.code} ${activeItem.title.slice(0, 26)}${
                              activeItem.title.length > 26 ? "…" : ""
                            }`
                          : "Open track"}
                      </span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onExportSingleTrack(track)}
                        className="btn-ghost inline-flex min-h-8 min-w-8 items-center justify-center p-2 text-xs"
                        title="Export this track as .track.json"
                        aria-label="Export track"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTrack(track.id)}
                        className="btn-ghost inline-flex min-h-8 min-w-8 items-center justify-center p-2 text-xs hover:text-[var(--danger)]"
                        title="Remove track from browser"
                        aria-label="Delete track"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
