"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  FolderSync,
  Headphones,
  ListVideo,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import {
  computeTrackStats,
  formatHumanDuration,
  formatTimestamp,
} from "@/lib/course-parser";
import type {
  DensityMode,
  LearningTrack,
  TimestampNote,
  TrackItem,
} from "@/lib/types";
import { parseVttOrSrt, type TranscriptCue } from "@/lib/vtt-parser";
import {
  extractYoutubeVideoId,
  loadYoutubeIframeApi,
  type YTPlayerInstance,
} from "@/lib/youtube-browser";
import { SimpleMarkdown } from "./SimpleMarkdown";

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 1.75, 2];

interface CourseWorkspaceProps {
  track: LearningTrack;
  density: DensityMode;
  onChangeDensity: (d: DensityMode) => void;
  filesMap?: Map<string, File>;
  hasSavedHandle: boolean;
  canUseDirectoryPicker: boolean;
  onReconnectSavedHandle: () => Promise<void>;
  onSelectFolderForTrack: () => void;
  onDropFilesForTrack: (files: File[]) => void;
  onUpdateTrack: (updater: (prev: LearningTrack) => LearningTrack) => void;
  onAddStudySeconds: (sec: number) => void;
  onToggleFolderAutoSync: () => Promise<void>;
  onExportTrack: () => void;
}

export function CourseWorkspace({
  track,
  density,
  onChangeDensity,
  filesMap,
  hasSavedHandle,
  onReconnectSavedHandle,
  onSelectFolderForTrack,
  onDropFilesForTrack,
  onUpdateTrack,
  onAddStudySeconds,
  onToggleFolderAutoSync,
  onExportTrack,
}: CourseWorkspaceProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ytMountRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const noteInputRef = useRef<HTMLTextAreaElement | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const lastPlayTickRef = useRef<number | null>(null);
  const [ytApiFallbackIframe, setYtApiFallbackIframe] = useState(false);
  const [ytEmbedBlocked, setYtEmbedBlocked] = useState(false);

  const [editorOverride, setEditorOverride] = useState<boolean | null>(null);
  const [playlistOverride, setPlaylistOverride] = useState<boolean | null>(null);

  useEffect(() => {
    setEditorOverride(null);
    setPlaylistOverride(null);
  }, [density]);

  const showEditor = editorOverride ?? density === "studio";
  const showPlaylist = playlistOverride ?? density !== "zen";

  const [playlistQuery, setPlaylistQuery] = useState("");
  const [playlistFilter, setPlaylistFilter] = useState<
    "all" | "open" | "done" | "revisit"
  >("all");
  const [notesTab, setNotesTab] = useState<"lesson" | "transcript" | "course-revisit">(
    "lesson"
  );

  const [noteDraft, setNoteDraft] = useState("");
  const [noteTimestamp, setNoteTimestamp] = useState(0);
  const [pdfPageInput, setPdfPageInput] = useState(1);
  const [noteRevisit, setNoteRevisit] = useState(false);
  const [noteSnapshot, setNoteSnapshot] = useState<string | undefined>(undefined);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [showAbstract, setShowAbstract] = useState(true);

  const [markdownContent, setMarkdownContent] = useState<string | null>(null);
  const [transcriptCues, setTranscriptCues] = useState<TranscriptCue[]>([]);
  const [transcriptQuery, setTranscriptQuery] = useState("");

  const activeItem: TrackItem | undefined = useMemo(
    () =>
      track.items.find((i) => i.id === track.activeItemId) ?? track.items[0],
    [track.items, track.activeItemId]
  );

  const activeIndex = useMemo(
    () =>
      activeItem ? track.items.findIndex((i) => i.id === activeItem.id) : -1,
    [track.items, activeItem]
  );

  const activeFile = activeItem ? filesMap?.get(activeItem.fileName) : undefined;
  const activeSubtitleFile =
    activeItem?.subtitleFileName && filesMap
      ? filesMap.get(activeItem.subtitleFileName)
      : undefined;

  const [localObjectUrl, setLocalObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!activeFile) {
      setLocalObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(activeFile);
    setLocalObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [activeFile]);

  useEffect(() => {
    let cancelled = false;
    if (activeItem?.kind !== "markdown") {
      setMarkdownContent(null);
      return;
    }
    (async () => {
      if (activeFile) {
        const txt = await activeFile.text().catch(() => "");
        if (!cancelled) setMarkdownContent(txt);
      } else if (activeItem.directMediaUrl) {
        try {
          const r = await fetch(activeItem.directMediaUrl);
          if (r.ok && !cancelled) setMarkdownContent(await r.text());
        } catch {
          if (!cancelled) setMarkdownContent(null);
        }
      } else {
        setMarkdownContent(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeItem, activeFile]);

  useEffect(() => {
    let cancelled = false;
    if (!activeSubtitleFile) {
      setTranscriptCues([]);
      if (notesTab === "transcript") setNotesTab("lesson");
      return;
    }
    (async () => {
      const txt = await activeSubtitleFile.text().catch(() => "");
      if (!cancelled) setTranscriptCues(parseVttOrSrt(txt));
    })();
    return () => {
      cancelled = true;
    };
  }, [activeSubtitleFile, notesTab]);

  useEffect(() => {
    if (activeItem?.kind === "pdf") {
      setPdfPageInput(activeItem.pageNumber || 1);
    }
  }, [activeItem?.id, activeItem?.kind, activeItem?.pageNumber]);

  const playableUrl = localObjectUrl || activeItem?.directMediaUrl || null;
  const isPdf = activeItem?.kind === "pdf";
  const isAudio = activeItem?.kind === "audio";
  const isMarkdown = activeItem?.kind === "markdown";
  const isEmbed = activeItem?.kind === "embed";
  const isVideo = !isPdf && !isAudio && !isMarkdown && !isEmbed;
  const youtubeVideoId =
    isVideo && !playableUrl && activeItem?.embedUrl
      ? extractYoutubeVideoId(activeItem.embedUrl) ||
        extractYoutubeVideoId(activeItem.sourceUrl)
      : null;

  const stats = useMemo(() => computeTrackStats(track), [track]);

  const getActiveMediaEl = (): HTMLMediaElement | null =>
    videoRef.current || audioRef.current;

  const getCurrentPlaybackSecond = useCallback((): number => {
    const media = videoRef.current || audioRef.current;
    if (media) return Math.floor(media.currentTime || 0);
    const ytCur = ytPlayerRef.current?.getCurrentTime?.();
    if (typeof ytCur === "number" && Number.isFinite(ytCur)) {
      return Math.floor(ytCur);
    }
    return Math.floor(activeItem?.watchedSec ?? 0);
  }, [activeItem?.watchedSec]);

  const selectItem = useCallback(
    (itemId: string, seekOrPage?: number) => {
      if (typeof seekOrPage === "number") {
        pendingSeekRef.current = seekOrPage;
      } else {
        pendingSeekRef.current = null;
      }
      onUpdateTrack((prev) => ({
        ...prev,
        activeItemId: itemId,
        updatedAt: new Date().toISOString(),
        items: prev.items.map((it) =>
          it.id === itemId
            ? {
                ...it,
                pageNumber:
                  it.kind === "pdf" && typeof seekOrPage === "number"
                    ? seekOrPage
                    : it.pageNumber,
                lastOpenedAt: new Date().toISOString(),
              }
            : it
        ),
      }));
    },
    [onUpdateTrack]
  );

  const jumpToPosition = useCallback(
    (pos: number, unit?: "time" | "page") => {
      if (unit === "page" || isPdf) {
        const page = Math.max(1, Math.round(pos));
        setPdfPageInput(page);
        if (activeItem) {
          onUpdateTrack((prev) => ({
            ...prev,
            items: prev.items.map((it) =>
              it.id === activeItem.id ? { ...it, pageNumber: page } : it
            ),
          }));
        }
        return;
      }
      const media = getActiveMediaEl();
      if (media) {
        media.currentTime = Math.max(0, pos);
        media.play().catch(() => {});
        return;
      }
      if (ytPlayerRef.current?.seekTo) {
        ytPlayerRef.current.seekTo(Math.max(0, pos), true);
        ytPlayerRef.current.playVideo?.();
        setNoteTimestamp(Math.floor(Math.max(0, pos)));
        return;
      }
      pendingSeekRef.current = pos;
    },
    [activeItem, isPdf, onUpdateTrack]
  );

  const toggleItemCompleted = useCallback(
    (itemId: string) => {
      onUpdateTrack((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        items: prev.items.map((it) =>
          it.id === itemId ? { ...it, completed: !it.completed } : it
        ),
      }));
    },
    [onUpdateTrack]
  );

  const captureVideoSnapshot = useCallback((): string | undefined => {
    const v = videoRef.current;
    if (!v || v.videoWidth === 0 || v.videoHeight === 0) return undefined;
    try {
      const targetWidth = Math.min(480, v.videoWidth);
      const scale = targetWidth / v.videoWidth;
      const targetHeight = Math.round(v.videoHeight * scale);
      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return undefined;
      ctx.drawImage(v, 0, 0, targetWidth, targetHeight);
      return canvas.toDataURL("image/jpeg", 0.72);
    } catch {
      return undefined;
    }
  }, []);

  const startPinDraft = useCallback(
    (opts?: { revisit?: boolean; withSnapshot?: boolean }) => {
      const currentPos = isPdf ? pdfPageInput : getCurrentPlaybackSecond();
      setEditorOverride(true);
      setNotesTab("lesson");
      setNoteTimestamp(currentPos);
      if (opts?.revisit) setNoteRevisit(true);
      if (opts?.withSnapshot) {
        const snap = captureVideoSnapshot();
        if (snap) setNoteSnapshot(snap);
      }
      setTimeout(() => noteInputRef.current?.focus(), 30);
    },
    [captureVideoSnapshot, getCurrentPlaybackSecond, isPdf, pdfPageInput]
  );

  const quickBookmarkNow = useCallback(() => {
    if (!activeItem) return;
    const currentPos = isPdf ? pdfPageInput : getCurrentPlaybackSecond();
    const newNote: TimestampNote = {
      id: `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      timestampSec: currentPos,
      unit: isPdf ? "page" : "time",
      text: "Revisit later",
      revisit: true,
      createdAt: new Date().toISOString(),
    };
    onUpdateTrack((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      items: prev.items.map((it) =>
        it.id === activeItem.id
          ? {
              ...it,
              notes: [...it.notes, newNote].sort(
                (a, b) => a.timestampSec - b.timestampSec
              ),
            }
          : it
      ),
    }));
    setEditorOverride(true);
  }, [activeItem, getCurrentPlaybackSecond, isPdf, onUpdateTrack, pdfPageInput]);

  const handleSaveNote = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!activeItem || (!noteDraft.trim() && !noteSnapshot)) return;
      const pos = isPdf ? pdfPageInput : noteTimestamp;
      const newNote: TimestampNote = {
        id: `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        timestampSec: pos,
        unit: isPdf ? "page" : "time",
        text:
          noteDraft.trim() ||
          (noteRevisit ? "Revisit later" : isPdf ? `Page ${pos}` : "Pinned moment"),
        revisit: noteRevisit,
        snapshotDataUrl: noteSnapshot,
        createdAt: new Date().toISOString(),
      };

      onUpdateTrack((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        items: prev.items.map((it) =>
          it.id === activeItem.id
            ? {
                ...it,
                notes: [...it.notes, newNote].sort(
                  (a, b) => a.timestampSec - b.timestampSec
                ),
              }
            : it
        ),
      }));

      setNoteDraft("");
      setNoteRevisit(false);
      setNoteSnapshot(undefined);
    },
    [
      activeItem,
      isPdf,
      noteDraft,
      noteRevisit,
      noteSnapshot,
      noteTimestamp,
      onUpdateTrack,
      pdfPageInput,
    ]
  );

  const toggleNoteRevisit = useCallback(
    (itemId: string, noteId: string) => {
      onUpdateTrack((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        items: prev.items.map((it) =>
          it.id === itemId
            ? {
                ...it,
                notes: it.notes.map((n) =>
                  n.id === noteId ? { ...n, revisit: !n.revisit } : n
                ),
              }
            : it
        ),
      }));
    },
    [onUpdateTrack]
  );

  const deleteNote = useCallback(
    (itemId: string, noteId: string) => {
      onUpdateTrack((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        items: prev.items.map((it) =>
          it.id === itemId
            ? { ...it, notes: it.notes.filter((n) => n.id !== noteId) }
            : it
        ),
      }));
    },
    [onUpdateTrack]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const media = getActiveMediaEl();
      const yt = ytPlayerRef.current;
      if (e.key === " ") {
        if (media && target !== media) {
          e.preventDefault();
          if (media.paused) media.play().catch(() => {});
          else media.pause();
        } else if (yt?.getPlayerState) {
          e.preventDefault();
          if (yt.getPlayerState() === 1) yt.pauseVideo?.();
          else yt.playVideo?.();
        }
      } else if (e.key.toLowerCase() === "j") {
        if (media) {
          media.currentTime = Math.max(0, media.currentTime - 10);
        } else if (yt?.seekTo && yt.getCurrentTime) {
          yt.seekTo(Math.max(0, yt.getCurrentTime() - 10), true);
        }
      } else if (e.key.toLowerCase() === "l") {
        if (media) {
          media.currentTime = Math.min(media.duration || Infinity, media.currentTime + 10);
        } else if (yt?.seekTo && yt.getCurrentTime) {
          yt.seekTo(yt.getCurrentTime() + 10, true);
        }
      } else if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        startPinDraft();
      } else if (e.key.toLowerCase() === "b") {
        e.preventDefault();
        quickBookmarkNow();
      } else if (e.key.toLowerCase() === "m" && activeItem) {
        e.preventDefault();
        toggleItemCompleted(activeItem.id);
      } else if (e.key === "1") {
        onChangeDensity("zen");
      } else if (e.key === "2") {
        onChangeDensity("standard");
      } else if (e.key === "3") {
        onChangeDensity("studio");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeItem,
    onChangeDensity,
    quickBookmarkNow,
    startPinDraft,
    toggleItemCompleted,
  ]);

  useEffect(() => {
    const media = getActiveMediaEl();
    if (media) media.playbackRate = track.playbackRate || 1;
    ytPlayerRef.current?.setPlaybackRate?.(track.playbackRate || 1);
  }, [track.playbackRate, playableUrl]);

  useEffect(() => {
    setYtEmbedBlocked(false);
    setYtApiFallbackIframe(false);
    if (!youtubeVideoId || !activeItem) {
      ytPlayerRef.current = null;
      return;
    }

    let cancelled = false;
    let player: YTPlayerInstance | null = null;
    let tickTimer = 0;
    const itemId = activeItem.id;
    const initialStart =
      pendingSeekRef.current !== null
        ? Math.floor(Math.max(0, pendingSeekRef.current))
        : activeItem.watchedSec > 3 && !activeItem.completed
          ? Math.floor(activeItem.watchedSec)
          : 0;
    pendingSeekRef.current = null;

    (async () => {
      const YT = await loadYoutubeIframeApi();
      if (cancelled) return;
      if (!YT?.Player || !ytMountRef.current) {
        setYtApiFallbackIframe(true);
        return;
      }

      ytMountRef.current.innerHTML = "";
      const targetDiv = document.createElement("div");
      ytMountRef.current.appendChild(targetDiv);

      player = new YT.Player(targetDiv, {
        host: "https://www.youtube-nocookie.com",
        width: "100%",
        height: "100%",
        videoId: youtubeVideoId,
        playerVars: {
          rel: 0,
          playsinline: 1,
          modestbranding: 1,
          ...(initialStart > 0 ? { start: initialStart } : {}),
        },
        events: {
          onReady: (ev) => {
            if (cancelled) return;
            ytPlayerRef.current = ev.target;
            ev.target.setPlaybackRate?.(track.playbackRate || 1);
            const dur = Math.round(ev.target.getDuration?.() || 0);
            if (dur > 0) {
              onUpdateTrack((prev) => ({
                ...prev,
                items: prev.items.map((it) =>
                  it.id === itemId && Math.abs(it.durationSec - dur) > 1
                    ? { ...it, durationSec: dur }
                    : it
                ),
              }));
            }
          },
          onStateChange: (ev) => {
            if (cancelled) return;
            if (ev.data === 1) {
              lastPlayTickRef.current = Date.now();
            } else {
              lastPlayTickRef.current = null;
            }
            if (ev.data === 0) {
              onUpdateTrack((prev) => ({
                ...prev,
                updatedAt: new Date().toISOString(),
                items: prev.items.map((it) =>
                  it.id === itemId ? { ...it, completed: true } : it
                ),
              }));
            }
          },
          onError: (ev) => {
            if (cancelled) return;
            if (ev.data === 101 || ev.data === 150 || ev.data === 100) {
              setYtEmbedBlocked(true);
            }
          },
        },
      });

      tickTimer = window.setInterval(() => {
        const p = ytPlayerRef.current;
        if (!p || cancelled) return;
        const curSec = Math.floor(p.getCurrentTime?.() || 0);
        const state = p.getPlayerState?.();
        if (state === 1 || curSec > 0) {
          setNoteTimestamp(curSec);
        }
        if (state === 1) {
          const nowMs = Date.now();
          if (lastPlayTickRef.current !== null) {
            const elapsed = (nowMs - lastPlayTickRef.current) / 1000;
            if (elapsed >= 2 && elapsed < 15) {
              onAddStudySeconds(Math.round(elapsed));
              lastPlayTickRef.current = nowMs;
            }
          } else {
            lastPlayTickRef.current = nowMs;
          }

          if (Math.abs(curSec - lastSavedWatchRef.current) >= 3) {
            lastSavedWatchRef.current = curSec;
            const dur = Math.round(p.getDuration?.() || 0);
            const autoDone = dur > 0 && curSec / dur >= 0.9;
            onUpdateTrack((prev) => ({
              ...prev,
              updatedAt: new Date().toISOString(),
              items: prev.items.map((it) =>
                it.id === itemId
                  ? {
                      ...it,
                      watchedSec: curSec,
                      durationSec: dur || it.durationSec,
                      completed: it.completed || autoDone,
                    }
                  : it
              ),
            }));
          }
        }
      }, 1000);
    })();

    return () => {
      cancelled = true;
      if (tickTimer) window.clearInterval(tickTimer);
      ytPlayerRef.current = null;
      try {
        player?.destroy();
      } catch {
        // Ignore teardown race
      }
    };
  }, [activeItem?.id, youtubeVideoId]);

  const handleLoadedMetadata = () => {
    const media = getActiveMediaEl();
    if (!media || !activeItem) return;
    media.playbackRate = track.playbackRate || 1;

    const realDuration = Math.round(media.duration || 0);
    if (realDuration > 0 && Math.abs(realDuration - activeItem.durationSec) > 1) {
      onUpdateTrack((prev) => ({
        ...prev,
        items: prev.items.map((it) =>
          it.id === activeItem.id ? { ...it, durationSec: realDuration } : it
        ),
      }));
    }

    const targetSeek =
      pendingSeekRef.current !== null
        ? pendingSeekRef.current
        : activeItem.watchedSec > 3 &&
            (!realDuration || activeItem.watchedSec < realDuration - 5)
          ? activeItem.watchedSec
          : 0;

    if (targetSeek > 0) media.currentTime = targetSeek;
    pendingSeekRef.current = null;
  };

  const lastSavedWatchRef = useRef<number>(0);

  const handleTimeUpdate = () => {
    const media = getActiveMediaEl();
    if (!media || !activeItem) return;
    const nowMs = Date.now();
    const curSec = Math.floor(media.currentTime || 0);
    setNoteTimestamp(curSec);

    if (!media.paused && lastPlayTickRef.current !== null) {
      const elapsedSec = (nowMs - lastPlayTickRef.current) / 1000;
      if (elapsedSec >= 2 && elapsedSec < 15) {
        onAddStudySeconds(Math.round(elapsedSec));
        lastPlayTickRef.current = nowMs;
      }
    } else if (!media.paused) {
      lastPlayTickRef.current = nowMs;
    }

    if (Math.abs(curSec - lastSavedWatchRef.current) >= 2) {
      lastSavedWatchRef.current = curSec;
      const dur = Math.round(media.duration || activeItem.durationSec || 0);
      const autoDone = dur > 0 && curSec / dur >= 0.9;

      onUpdateTrack((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        items: prev.items.map((it) =>
          it.id === activeItem.id
            ? {
                ...it,
                watchedSec: curSec,
                durationSec: dur || it.durationSec,
                completed: it.completed || autoDone,
              }
            : it
        ),
      }));
    }
  };

  const filteredPlaylist = useMemo(() => {
    const q = playlistQuery.trim().toLowerCase();
    return track.items.filter((it) => {
      if (playlistFilter === "open" && it.completed) return false;
      if (playlistFilter === "done" && !it.completed) return false;
      if (playlistFilter === "revisit" && !it.notes.some((n) => n.revisit)) {
        return false;
      }
      if (!q) return true;
      return (
        it.title.toLowerCase().includes(q) ||
        it.code.toLowerCase().includes(q) ||
        it.takeaway.toLowerCase().includes(q) ||
        (it.citation?.authors?.toLowerCase().includes(q) ?? false) ||
        it.notes.some((n) => n.text.toLowerCase().includes(q))
      );
    });
  }, [track.items, playlistQuery, playlistFilter]);

  const filteredTranscript = useMemo(() => {
    const q = transcriptQuery.trim().toLowerCase();
    if (!q) return transcriptCues;
    return transcriptCues.filter((c) => c.text.toLowerCase().includes(q));
  }, [transcriptCues, transcriptQuery]);

  const allRevisitEntries = useMemo(() => {
    const list: { item: TrackItem; note: TimestampNote }[] = [];
    for (const item of track.items) {
      for (const note of item.notes) {
        if (note.revisit) list.push({ item, note });
      }
    }
    return list;
  }, [track.items]);

  const prevItem = activeIndex > 0 ? track.items[activeIndex - 1] : undefined;
  const nextItem =
    activeIndex >= 0 && activeIndex < track.items.length - 1
      ? track.items[activeIndex + 1]
      : undefined;

  const formatNoteBadge = (n: TimestampNote) =>
    n.unit === "page" ? `Page ${n.timestampSec}` : formatTimestamp(n.timestampSec);

  const hasVideoStream = Boolean(isVideo && playableUrl && activeItem);
  const hasVideoEmbed = Boolean(isVideo && !playableUrl && activeItem?.embedUrl);

  return (
    <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-4 sm:px-6">
      {density !== "zen" && (
        <div className="surface-card mb-4 flex flex-wrap items-center justify-between gap-4 px-4 py-2.5 text-xs">
          <div className="flex min-w-[200px] flex-1 items-center gap-3">
            <span className="font-mono-num font-bold text-[var(--accent)]">
              {stats.percentComplete}%
            </span>
            <div className="h-2 max-w-xs flex-1 overflow-hidden rounded-full bg-[var(--bg-muted)]">
              <div
                className="h-full rounded-full transition-[width]"
                style={{
                  width: `${stats.percentComplete}%`,
                  backgroundColor:
                    stats.percentComplete === 100
                      ? "var(--success)"
                      : "var(--accent)",
                }}
              />
            </div>
            <span className="text-[var(--fg-muted)]">
              {stats.completedItems}/{stats.totalItems} completed
              {stats.totalDurationSec > 0 && (
                <>
                  {" "}
                  · Remaining{" "}
                  <strong className="text-[var(--fg)]">
                    {formatHumanDuration(stats.remainingAtSpeedSec)}
                  </strong>
                </>
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(!filesMap || filesMap.size === 0) &&
              track.items.some((i) => Boolean(i.embedUrl || i.directMediaUrl)) && (
                <button
                  type="button"
                  onClick={onSelectFolderForTrack}
                  className="btn-ghost inline-flex min-h-8 items-center gap-1.5 px-2.5 py-1 font-medium"
                  title="Optionally connect a folder of downloaded offline files"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>Link offline folder</span>
                </button>
              )}
            {filesMap && filesMap.size > 0 && hasSavedHandle && (
              <button
                type="button"
                onClick={onToggleFolderAutoSync}
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2.5 py-1 font-medium transition-colors ${
                  track.autoSyncFolderFile
                    ? "border-transparent bg-[var(--success-soft)] text-[var(--success)]"
                    : "btn-ghost"
                }`}
                title="Writes updates directly into a .track.json file inside your linked local folder"
              >
                <FolderSync className="h-3.5 w-3.5" />
                <span>
                  {track.autoSyncFolderFile
                    ? "Live folder sync on"
                    : "Auto-save in folder"}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onExportTrack}
              className="btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1 font-medium"
            >
              <Download className="h-3.5 w-3.5" />
              <span>.track.json</span>
            </button>
          </div>
        </div>
      )}

      <div
        className={`grid items-start gap-4 ${
          showEditor && showPlaylist
            ? "lg:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.9fr)_minmax(300px,0.75fr)]"
            : showEditor
              ? "lg:grid-cols-[minmax(0,1.5fr)_minmax(340px,1fr)]"
              : showPlaylist
                ? "lg:grid-cols-[minmax(0,1.65fr)_minmax(320px,0.85fr)]"
                : "mx-auto max-w-5xl grid-cols-1"
        }`}
      >
        <section className="min-w-0 space-y-3">
          {activeItem?.citation && (
            <div className="surface-card space-y-2 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-medium text-[var(--fg-muted)]">
                  {activeItem.citation.authors && (
                    <span>{activeItem.citation.authors}</span>
                  )}
                  {activeItem.citation.year && (
                    <span> ({activeItem.citation.year})</span>
                  )}
                  {activeItem.citation.venue && (
                    <span className="italic"> · {activeItem.citation.venue}</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {activeItem.sourceUrl && (
                    <a
                      href={activeItem.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-8 items-center gap-1 text-[var(--accent)] hover:underline"
                    >
                      <span>Source URL</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  {activeItem.citation.abstractText && (
                    <button
                      type="button"
                      onClick={() => setShowAbstract((v) => !v)}
                      className="btn-ghost px-2.5 py-1 text-xs"
                    >
                      {showAbstract ? "Hide abstract" : "Show abstract"}
                    </button>
                  )}
                </div>
              </div>
              {showAbstract && activeItem.citation.abstractText && (
                <p className="border-t pt-2 leading-relaxed text-[var(--fg)]">
                  {activeItem.citation.abstractText}
                </p>
              )}
            </div>
          )}

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingOver(true);
            }}
            onDragLeave={() => setIsDraggingOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingOver(false);
              const dropped = Array.from(e.dataTransfer.files);
              if (dropped.length > 0) onDropFilesForTrack(dropped);
            }}
            className={`relative overflow-hidden rounded-lg border ${
              isPdf && playableUrl
                ? "h-[72vh] bg-[var(--bg-elevated)]"
                : isMarkdown && markdownContent !== null
                  ? "min-h-[55vh] bg-[var(--bg-elevated)] p-6 sm:p-8"
                  : (isEmbed && activeItem?.embedUrl) || (isAudio && playableUrl)
                    ? "bg-[var(--bg-elevated)] p-6"
                    : hasVideoStream || hasVideoEmbed
                      ? "flex aspect-video items-center justify-center bg-black"
                      : "flex aspect-video items-center justify-center bg-[var(--bg-elevated)]"
            } ${isDraggingOver ? "ring-2 ring-[var(--accent)]" : ""}`}
          >
            {isEmbed && activeItem?.embedUrl ? (
              <iframe
                src={activeItem.embedUrl}
                title={activeItem.title}
                className={`${
                  activeItem.embedUrl.includes("youtube")
                    ? "aspect-video w-full"
                    : "h-[352px] w-full"
                } rounded-lg border-0`}
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
              />
            ) : hasVideoEmbed && activeItem ? (
              ytEmbedBlocked ? (
                <div className="mx-auto flex max-w-md flex-col items-center justify-center p-6 text-center text-[var(--fg)]">
                  <Play className="mb-3 h-8 w-8 text-[var(--accent)]" />
                  <h2 className="text-base font-semibold">
                    External embedding disabled by uploader
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--fg-muted)]">
                    The channel owner restricts embedded playback on external sites. You
                    can watch directly on the source platform while keeping your notes
                    here, or link a local offline file.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {activeItem.sourceUrl && (
                      <a
                        href={activeItem.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-primary inline-flex min-h-8 items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
                      >
                        <span>Watch on source platform</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={onSelectFolderForTrack}
                      className="btn-ghost inline-flex min-h-8 items-center gap-1.5 bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      <span>Link local folder</span>
                    </button>
                  </div>
                </div>
              ) : youtubeVideoId && !ytApiFallbackIframe ? (
                <div ref={ytMountRef} className="h-full w-full" />
              ) : (
                <iframe
                  key={activeItem.id}
                  src={activeItem.embedUrl}
                  title={activeItem.title}
                  className="h-full w-full border-0"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  allowFullScreen
                />
              )
            ) : isMarkdown && markdownContent !== null ? (
              <div className="max-h-[70vh] overflow-y-auto pr-2">
                <SimpleMarkdown content={markdownContent} />
              </div>
            ) : isPdf && playableUrl ? (
              <iframe
                key={`${activeItem?.id}-p${pdfPageInput}`}
                src={`${playableUrl}#page=${pdfPageInput}`}
                title={activeItem?.title || "PDF document"}
                className="h-full w-full border-0"
              />
            ) : isAudio && playableUrl && activeItem ? (
              <div className="flex flex-col items-center justify-center space-y-4 py-6">
                <Headphones className="h-7 w-7 text-[var(--accent)]" />
                <div className="text-center">
                  <div className="text-sm font-semibold">{activeItem.title}</div>
                  <div className="text-xs text-[var(--fg-muted)]">{track.title}</div>
                </div>
                <audio
                  key={activeItem.id}
                  ref={audioRef}
                  src={playableUrl}
                  controls
                  onLoadedMetadata={handleLoadedMetadata}
                  onPlay={() => {
                    lastPlayTickRef.current = Date.now();
                  }}
                  onPause={() => {
                    lastPlayTickRef.current = null;
                  }}
                  onTimeUpdate={handleTimeUpdate}
                  onEnded={() => {
                    if (!activeItem.completed) toggleItemCompleted(activeItem.id);
                  }}
                  className="w-full max-w-xl"
                />
              </div>
            ) : hasVideoStream && activeItem ? (
              <video
                key={activeItem.id}
                ref={videoRef}
                src={playableUrl!}
                controls
                playsInline
                onLoadedMetadata={handleLoadedMetadata}
                onPlay={() => {
                  lastPlayTickRef.current = Date.now();
                }}
                onPause={() => {
                  lastPlayTickRef.current = null;
                }}
                onTimeUpdate={handleTimeUpdate}
                onEnded={() => {
                  if (!activeItem.completed) toggleItemCompleted(activeItem.id);
                }}
                className="h-full w-full bg-black object-contain"
              />
            ) : (
              <div className="mx-auto flex h-full min-h-[280px] max-w-md flex-col items-center justify-center p-6 text-center">
                <FolderOpen className="mb-3 h-8 w-8 text-[var(--accent)]" />
                <h2 className="text-base font-semibold text-[var(--fg)]">
                  Connect local media folder
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--fg-muted)]">
                  {activeItem ? (
                    <>
                      Expected file: <code>{activeItem.fileName}</code> inside{" "}
                      <code>{track.folderName}</code>.
                    </>
                  ) : (
                    "Select your local course or paper directory."
                  )}{" "}
                  Files stream directly from your local drive.
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  {hasSavedHandle && (
                    <button
                      type="button"
                      onClick={onReconnectSavedHandle}
                      className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>1-click reconnect &ldquo;{track.folderName}&rdquo;</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onSelectFolderForTrack}
                    className="btn-ghost inline-flex items-center gap-2 bg-[var(--bg)] px-3.5 py-2 text-xs font-medium"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>Select local folder</span>
                  </button>
                </div>
                <p className="mt-3 text-xs text-[var(--fg-subtle)]">
                  Or drag &amp; drop the local files directly onto this frame.
                </p>
              </div>
            )}
          </div>

          {activeItem && (
            <div className="surface-card space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--fg-muted)]">
                    <span className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5 font-mono-num font-semibold text-[var(--fg)]">
                      #{activeItem.code}
                    </span>
                    <span className="rounded bg-[var(--bg-muted)] px-2 py-0.5 text-xs font-medium">
                      {activeItem.kind}
                    </span>
                    {activeItem.groupRole && (
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-semibold ${
                          activeItem.groupRole === "problem"
                            ? "bg-[var(--warn-soft)] text-[var(--warn)]"
                            : "bg-[var(--success-soft)] text-[var(--success)]"
                        }`}
                      >
                        {activeItem.groupRole === "problem" ? "Problem" : "Solution"}
                      </span>
                    )}
                    {activeItem.watchedSec > 0 && !activeItem.completed && !isPdf && (
                      <span className="font-mono-num">
                        Position: {formatTimestamp(activeItem.watchedSec)} /{" "}
                        {formatTimestamp(activeItem.durationSec)}
                      </span>
                    )}
                  </div>
                  <h1 className="mt-1.5 text-lg font-semibold leading-snug sm:text-xl">
                    {activeItem.title}
                  </h1>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!prevItem}
                    onClick={() => prevItem && selectItem(prevItem.id)}
                    className="btn-ghost inline-flex min-h-8 min-w-8 items-center justify-center p-2 disabled:opacity-40"
                    title={prevItem ? `Previous: ${prevItem.title}` : "First item"}
                    aria-label="Previous item"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleItemCompleted(activeItem.id)}
                    className={`inline-flex min-h-8 items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                      activeItem.completed
                        ? "border-transparent bg-[var(--success-soft)] text-[var(--success)]"
                        : "btn-ghost"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{activeItem.completed ? "Completed" : "Mark complete"}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!nextItem}
                    onClick={() => nextItem && selectItem(nextItem.id)}
                    className="btn-ghost inline-flex min-h-8 min-w-8 items-center justify-center p-2 disabled:opacity-40"
                    title={nextItem ? `Next: ${nextItem.title}` : "Last item"}
                    aria-label="Next item"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  {isPdf && (
                    <label className="inline-flex items-center gap-1.5 text-xs text-[var(--fg-muted)]">
                      <span>Page:</span>
                      <input
                        type="number"
                        min={1}
                        value={pdfPageInput}
                        onChange={(e) =>
                          setPdfPageInput(Math.max(1, Number(e.target.value) || 1))
                        }
                        className="min-h-8 w-16 rounded-md border bg-[var(--bg)] px-2 py-1 font-mono-num text-xs text-[var(--fg)]"
                      />
                    </label>
                  )}

                  <button
                    type="button"
                    onClick={() => startPinDraft()}
                    className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>
                      {isPdf
                        ? `Note @ page ${pdfPageInput}`
                        : `Note @ ${formatTimestamp(noteTimestamp)}`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={quickBookmarkNow}
                    className="btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium"
                    title="Flag current position to revisit later (Key B)"
                  >
                    <Bookmark className="h-3.5 w-3.5 text-[var(--warn)]" />
                    <span>Revisit later</span>
                  </button>

                  {isVideo && localObjectUrl && (
                    <button
                      type="button"
                      onClick={() => startPinDraft({ withSnapshot: true })}
                      className="btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium"
                      title="Capture current video frame into note"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Frame pin</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(isVideo || isAudio) && (
                    <label className="inline-flex items-center gap-1 text-xs text-[var(--fg-muted)]">
                      <span className="sr-only">Playback speed</span>
                      <select
                        value={track.playbackRate}
                        onChange={(e) => {
                          const rate = Number(e.target.value) || 1;
                          onUpdateTrack((prev) => ({
                            ...prev,
                            playbackRate: rate,
                          }));
                        }}
                        className="min-h-8 rounded-md border bg-[var(--bg)] px-2 py-1 font-mono-num text-xs text-[var(--fg)]"
                      >
                        {SPEED_OPTIONS.map((r) => (
                          <option key={r} value={r}>
                            {r}× speed
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <button
                    type="button"
                    onClick={() => setEditorOverride(!showEditor)}
                    className={`inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      showEditor
                        ? "border-transparent bg-[var(--accent-soft)] text-[var(--fg)]"
                        : "btn-ghost"
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>{showEditor ? "Hide editor" : "Show editor"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPlaylistOverride(!showPlaylist)}
                    className={`inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      showPlaylist
                        ? "border-transparent bg-[var(--accent-soft)] text-[var(--fg)]"
                        : "btn-ghost"
                    }`}
                  >
                    <ListVideo className="h-3.5 w-3.5" />
                    <span>{showPlaylist ? "Hide playlist" : "Playlist"}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* COLUMN 2: Notes, Takeaways, Transcript Search & Course Revisit */}
        {showEditor && activeItem && (
          <aside className="surface-card animate-in-soft flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b px-3 py-2.5">
              <div className="flex flex-wrap items-center gap-1 rounded-md bg-[var(--bg-muted)] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setNotesTab("lesson")}
                  className={`min-h-8 rounded px-2.5 py-1 font-medium transition-colors ${
                    notesTab === "lesson"
                      ? "bg-[var(--bg-elevated)] text-[var(--fg)]"
                      : "text-[var(--fg-muted)]"
                  }`}
                >
                  Notes ({activeItem.notes.length})
                </button>
                {transcriptCues.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setNotesTab("transcript")}
                    className={`min-h-8 rounded px-2.5 py-1 font-medium transition-colors ${
                      notesTab === "transcript"
                        ? "bg-[var(--bg-elevated)] text-[var(--fg)]"
                        : "text-[var(--fg-muted)]"
                    }`}
                  >
                    Transcript ({transcriptCues.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotesTab("course-revisit")}
                  className={`inline-flex min-h-8 items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors ${
                    notesTab === "course-revisit"
                      ? "bg-[var(--bg-elevated)] text-[var(--fg)]"
                      : "text-[var(--fg-muted)]"
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5 text-[var(--warn)]" />
                  <span>Revisit ({allRevisitEntries.length})</span>
                </button>
              </div>
            </div>

            {notesTab === "lesson" ? (
              <div className="max-h-[75vh] space-y-4 overflow-y-auto p-4">
                <div>
                  <label
                    htmlFor="lesson-takeaway"
                    className="block text-xs font-semibold text-[var(--fg-muted)]"
                  >
                    Key takeaways (what to remember)
                  </label>
                  <textarea
                    id="lesson-takeaway"
                    rows={3}
                    value={activeItem.takeaway}
                    onChange={(e) => {
                      const val = e.target.value;
                      onUpdateTrack((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        items: prev.items.map((it) =>
                          it.id === activeItem.id ? { ...it, takeaway: val } : it
                        ),
                      }));
                    }}
                    placeholder="Core takeaway, command, mental model, or finding…"
                    className="mt-1.5 w-full rounded-md border bg-[var(--bg)] p-2.5 text-xs leading-relaxed text-[var(--fg)] placeholder:text-[var(--fg-subtle)]"
                  />
                </div>

                <form
                  onSubmit={handleSaveNote}
                  className="space-y-2.5 rounded-md bg-[var(--bg-muted)] p-3"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 font-mono-num font-semibold text-[var(--fg)]">
                      {isPdf
                        ? `Page ${pdfPageInput}`
                        : `@ ${formatTimestamp(noteTimestamp)}`}
                    </span>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--fg-muted)]">
                      <input
                        type="checkbox"
                        checked={noteRevisit}
                        onChange={(e) => setNoteRevisit(e.target.checked)}
                        className="rounded"
                      />
                      <span>Revisit later</span>
                    </label>
                  </div>

                  {noteSnapshot && (
                    <div className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={noteSnapshot}
                        alt="Video frame preview"
                        className="max-h-36 w-full rounded object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setNoteSnapshot(undefined)}
                        className="btn-ghost absolute top-1.5 right-1.5 bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                      >
                        Remove
                      </button>
                    </div>
                  )}

                  <textarea
                    ref={noteInputRef}
                    rows={2}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Note, quote, or open question for this timestamp/page…"
                    className="w-full rounded-md border bg-[var(--bg-elevated)] p-2 text-xs text-[var(--fg)] placeholder:text-[var(--fg-subtle)]"
                  />

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={!noteDraft.trim() && !noteSnapshot}
                      className="btn-primary px-3 py-1.5 text-xs font-medium disabled:opacity-40"
                    >
                      Save pin
                    </button>
                  </div>
                </form>

                <div className="divide-y">
                  {activeItem.notes.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[var(--fg-subtle)]">
                      No pins yet. Press <kbd>N</kbd> for a timestamp note or{" "}
                      <kbd>B</kbd> for a quick revisit flag.
                    </p>
                  ) : (
                    activeItem.notes.map((n) => (
                      <div key={n.id} className="space-y-2 py-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => jumpToPosition(n.timestampSec, n.unit)}
                            className="inline-flex min-h-8 items-center gap-1.5 rounded-md bg-[var(--accent-soft)] px-2.5 py-1 font-mono-num font-semibold text-[var(--fg)] hover:opacity-85"
                          >
                            <Play className="h-3 w-3 fill-current" />
                            <span>{formatNoteBadge(n)}</span>
                          </button>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => toggleNoteRevisit(activeItem.id, n.id)}
                              className={`inline-flex min-h-8 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${
                                n.revisit
                                  ? "bg-[var(--warn-soft)] text-[var(--warn)]"
                                  : "text-[var(--fg-subtle)] hover:text-[var(--fg)]"
                              }`}
                            >
                              <Bookmark className="h-3.5 w-3.5" />
                              <span>{n.revisit ? "Revisit" : "Flag"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteNote(activeItem.id, n.id)}
                              className="inline-flex min-h-8 min-w-8 items-center justify-center p-1.5 text-[var(--fg-subtle)] hover:text-[var(--danger)]"
                              aria-label="Delete note"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {n.snapshotDataUrl && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={n.snapshotDataUrl}
                            alt={formatNoteBadge(n)}
                            onClick={() => jumpToPosition(n.timestampSec, n.unit)}
                            className="max-h-36 w-full cursor-pointer rounded object-cover"
                          />
                        )}

                        <p className="whitespace-pre-wrap leading-relaxed text-[var(--fg)]">
                          {n.text}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : notesTab === "transcript" ? (
              <div className="max-h-[75vh] space-y-3 overflow-y-auto p-4">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[var(--fg-subtle)]" />
                  <input
                    type="search"
                    value={transcriptQuery}
                    onChange={(e) => setTranscriptQuery(e.target.value)}
                    placeholder="Search spoken transcript…"
                    className="min-h-8 w-full rounded-md border bg-[var(--bg)] py-1.5 pr-2.5 pl-8 text-xs text-[var(--fg)]"
                  />
                </div>
                <div className="divide-y">
                  {filteredTranscript.map((cue, idx) => (
                    <button
                      key={`${cue.startSec}-${idx}`}
                      type="button"
                      onClick={() => jumpToPosition(cue.startSec, "time")}
                      className="flex min-h-9 w-full items-start gap-2 py-2 text-left text-xs hover:text-[var(--accent)]"
                    >
                      <span className="shrink-0 rounded bg-[var(--bg-muted)] px-1.5 py-0.5 font-mono-num text-xs font-medium text-[var(--accent)]">
                        {formatTimestamp(cue.startSec)}
                      </span>
                      <span className="leading-relaxed text-[var(--fg)]">{cue.text}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="max-h-[75vh] divide-y overflow-y-auto px-4 py-2">
                {allRevisitEntries.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--fg-subtle)]">
                    No open revisit pins across this track.
                  </p>
                ) : (
                  allRevisitEntries.map(({ item, note }) => (
                    <div key={note.id} className="space-y-1.5 py-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (item.id === activeItem.id) {
                              jumpToPosition(note.timestampSec, note.unit);
                            } else {
                              selectItem(item.id, note.timestampSec);
                            }
                          }}
                          className="min-h-8 truncate text-left font-semibold hover:text-[var(--accent)]"
                        >
                          #{item.code} {item.title}
                        </button>
                        <span className="shrink-0 rounded bg-[var(--warn-soft)] px-1.5 py-0.5 font-mono-num font-semibold text-[var(--warn)]">
                          {formatNoteBadge(note)}
                        </span>
                      </div>
                      <p className="text-[var(--fg-muted)]">{note.text}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </aside>
        )}

        {/* COLUMN 3: Playlist / Literature Queue */}
        {showPlaylist && (
          <aside className="surface-card animate-in-soft flex flex-col overflow-hidden">
            <div className="space-y-2.5 border-b p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[var(--fg-subtle)]" />
                <input
                  type="search"
                  value={playlistQuery}
                  onChange={(e) => setPlaylistQuery(e.target.value)}
                  placeholder="Filter by title, author, or note…"
                  className="min-h-8 w-full rounded-md border bg-[var(--bg)] py-1.5 pr-2.5 pl-8 text-xs text-[var(--fg)] placeholder:text-[var(--fg-subtle)]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 text-xs">
                {(
                  [
                    { id: "all", label: `All (${track.items.length})` },
                    {
                      id: "open",
                      label: `Open (${stats.totalItems - stats.completedItems})`,
                    },
                    { id: "done", label: `Done (${stats.completedItems})` },
                    { id: "revisit", label: "Revisit" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPlaylistFilter(tab.id)}
                    className={`inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
                      playlistFilter === tab.id
                        ? "bg-[var(--accent-soft)] text-[var(--fg)]"
                        : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                    }`}
                  >
                    {tab.id === "revisit" && (
                      <Bookmark className="h-3 w-3 text-[var(--warn)]" />
                    )}
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[72vh] divide-y overflow-y-auto">
              {filteredPlaylist.map((item) => {
                const isActive = item.id === activeItem?.id;
                const itemPct = item.completed
                  ? 100
                  : item.durationSec > 0
                    ? Math.min(100, Math.round((item.watchedSec / item.durationSec) * 100))
                    : 0;
                const hasRevisit = item.notes.some((n) => n.revisit);
                const hasLocalFile = Boolean(filesMap?.has(item.fileName));

                return (
                  <div
                    key={item.id}
                    className={`flex items-start gap-2 px-3 py-2.5 text-xs transition-colors ${
                      isActive ? "bg-[var(--bg-muted)]" : "hover:bg-[var(--bg-muted)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleItemCompleted(item.id)}
                      className="inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center rounded-md hover:bg-[var(--bg)]"
                      aria-label={`Toggle source ${item.code} complete`}
                    >
                      {item.completed ? (
                        <Check className="h-4 w-4 text-[var(--success)]" />
                      ) : (
                        <Circle className="h-4 w-4 text-[var(--fg-subtle)]" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => selectItem(item.id)}
                      className="min-w-0 flex-1 py-0.5 text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num text-xs text-[var(--fg-muted)]">
                          #{item.code}
                          {item.groupRole && (
                            <span
                              className={`ml-1.5 rounded px-1.5 py-0.5 text-xs font-semibold ${
                                item.groupRole === "problem"
                                  ? "bg-[var(--warn-soft)] text-[var(--warn)]"
                                  : "bg-[var(--success-soft)] text-[var(--success)]"
                              }`}
                            >
                              {item.groupRole === "problem" ? "Prob" : "Sol"}
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 font-mono-num text-xs text-[var(--fg-subtle)]">
                          {item.durationSec > 0
                            ? formatTimestamp(item.durationSec)
                            : item.citation?.year || ""}
                        </span>
                      </div>

                      <div
                        className={`mt-0.5 line-clamp-2 font-medium ${
                          isActive ? "font-semibold text-[var(--fg)]" : ""
                        }`}
                      >
                        {item.title}
                      </div>

                      {item.citation?.authors && (
                        <div className="mt-0.5 truncate text-xs text-[var(--fg-muted)]">
                          {item.citation.authors}
                        </div>
                      )}

                      {(itemPct > 0 ||
                        hasLocalFile ||
                        item.subtitleFileName ||
                        item.takeaway ||
                        item.notes.length > 0 ||
                        hasRevisit) && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                          {itemPct > 0 && itemPct < 100 && (
                            <div className="h-1 min-w-[40px] flex-1 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                              <div
                                className="h-full bg-[var(--accent)]"
                                style={{ width: `${itemPct}%` }}
                              />
                            </div>
                          )}
                          {hasLocalFile && (
                            <span className="text-[var(--success)]">Local</span>
                          )}
                          {item.subtitleFileName && (
                            <span className="text-[var(--fg-subtle)]">CC</span>
                          )}
                          {item.takeaway && (
                            <span className="inline-flex items-center gap-1 text-[var(--fg-subtle)]">
                              <Check className="h-3 w-3" />
                              <span>Takeaway</span>
                            </span>
                          )}
                          {item.notes.length > 0 && (
                            <span className="text-[var(--fg-subtle)]">
                              {item.notes.length} pin{item.notes.length > 1 ? "s" : ""}
                            </span>
                          )}
                          {hasRevisit && (
                            <Bookmark
                              className="h-3.5 w-3.5 text-[var(--warn)]"
                              aria-label="Flagged for revisit"
                            />
                          )}
                        </div>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </aside>
        )}
      </div>
    </main>
  );
}
