import type {
  AppSettings,
  CitationMeta,
  ItemKind,
  LearningTrack,
  PortableExportFile,
  SourcePlatform,
  TimestampNote,
  TopicCluster,
  TrackItem,
} from "./types.ts";

const VIDEO_EXT_RE = /\.(mp4|webm|mkv|mov|m4v)$/i;
const AUDIO_EXT_RE = /\.(mp3|m4a|ogg|opus|wav|flac)$/i;
const PDF_EXT_RE = /\.pdf$/i;
const MD_EXT_RE = /\.(md|markdown|txt)$/i;
const SUBTITLE_EXT_RE = /\.(vtt|srt)$/i;
const ANY_CONTENT_EXT_RE = /\.(mp4|webm|mkv|mov|m4v|mp3|m4a|ogg|opus|wav|flac|pdf|md|markdown|txt)$/i;

export function detectItemKindFromFile(fileName: string): ItemKind | null {
  if (VIDEO_EXT_RE.test(fileName)) return "video";
  if (AUDIO_EXT_RE.test(fileName)) return "audio";
  if (PDF_EXT_RE.test(fileName)) return "pdf";
  if (MD_EXT_RE.test(fileName)) return "markdown";
  return null;
}

export interface ParsedM3u8 {
  playlistTitle?: string;
  entries: Map<string, { durationSec: number; rawTitle: string }>;
  orderedFiles: string[];
}

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "track"
  );
}

export function parseM3u8(content: string): ParsedM3u8 {
  const lines = content.split(/\r?\n/).map((l) => l.trim());
  let playlistTitle: string | undefined;
  const entries = new Map<string, { durationSec: number; rawTitle: string }>();
  const orderedFiles: string[] = [];

  let pendingInfo: { durationSec: number; rawTitle: string } | null = null;

  for (const line of lines) {
    if (!line) continue;
    if (line.startsWith("#PLAYLIST:")) {
      playlistTitle = line.slice("#PLAYLIST:".length).trim() || undefined;
      continue;
    }
    if (line.startsWith("#EXTINF:")) {
      const rest = line.slice("#EXTINF:".length);
      const commaIdx = rest.indexOf(",");
      const secStr = commaIdx >= 0 ? rest.slice(0, commaIdx) : rest;
      const rawTitle = commaIdx >= 0 ? rest.slice(commaIdx + 1).trim() : "";
      const parsedSec = Number.parseFloat(secStr);
      pendingInfo = {
        durationSec: Number.isFinite(parsedSec) && parsedSec > 0 ? Math.round(parsedSec) : 0,
        rawTitle,
      };
      continue;
    }
    if (line.startsWith("#")) continue;

    const baseName = line.split(/[\\/]/).pop() || line;
    orderedFiles.push(baseName);
    if (pendingInfo) {
      entries.set(baseName, pendingInfo);
      pendingInfo = null;
    }
  }

  return { playlistTitle, entries, orderedFiles };
}

export function cleanLessonLabel(
  fileNameOrTitle: string,
  fallbackIndex: number
): {
  code: string;
  title: string;
  groupRole?: "problem" | "solution";
  pairName?: string;
} {
  const withoutExt = fileNameOrTitle.replace(ANY_CONTENT_EXT_RE, "").trim();
  const numMatch = withoutExt.match(/^(\d{1,4})[\s._-]+(.*)$/);
  const code = numMatch
    ? numMatch[1].padStart(3, "0")
    : String(fallbackIndex + 1).padStart(3, "0");
  let title = (numMatch ? numMatch[2] : withoutExt).trim();

  // Restore common yt-dlp sanitized characters
  title = title
    .replace(/\s_\s/g, " / ")
    .replace(/(^|\s)_([a-zA-Z])/g, "$1/$2")
    .replace(/([a-zA-Z])_\s/g, "$1: ")
    .replace(/_$/g, "?");

  let groupRole: "problem" | "solution" | undefined;
  let pairName: string | undefined;
  const pairMatch = title.match(/^(.*?)\s*-\s*(problem|solution)$/i);
  if (pairMatch) {
    pairName = pairMatch[1].trim();
    groupRole = pairMatch[2].toLowerCase() as "problem" | "solution";
    title = pairName;
  }

  return { code, title: title || withoutExt, groupRole, pairName };
}

export interface RawCourseFile {
  name: string;
  size: number;
}

function matchSubtitleForMedia(mediaName: string, subtitleNames: string[]): string | undefined {
  const stem = mediaName.replace(ANY_CONTENT_EXT_RE, "").toLowerCase();
  // Exact stem.vtt or stem.<lang>.vtt (e.g. "001 Intro.en.vtt")
  return subtitleNames.find((sub) => {
    const subLower = sub.toLowerCase();
    return subLower === `${stem}.vtt` || subLower === `${stem}.srt` || subLower.startsWith(`${stem}.`);
  });
}

export function buildTrackFromFiles(opts: {
  folderName: string;
  files: RawCourseFile[];
  m3u8Text?: string;
  readmeText?: string;
  existingTrack?: LearningTrack;
}): LearningTrack {
  const { folderName, files, m3u8Text, readmeText, existingTrack } = opts;
  const parsedM3u = m3u8Text ? parseM3u8(m3u8Text) : null;

  const subtitleNames = files
    .filter((f) => SUBTITLE_EXT_RE.test(f.name))
    .map((f) => f.name);

  const hasNonMarkdownMedia = files.some(
    (f) => VIDEO_EXT_RE.test(f.name) || AUDIO_EXT_RE.test(f.name) || PDF_EXT_RE.test(f.name)
  );

  // Exclude boilerplate README.md / archive.txt when folder is primarily video/audio/pdf
  const contentFiles = files.filter((f) => {
    const kind = detectItemKindFromFile(f.name);
    if (!kind) return false;
    if (f.name.toLowerCase() === "archive.txt") return false;
    if (hasNonMarkdownMedia && /^readme\.md$/i.test(f.name)) return false;
    return true;
  });

  const orderLookup = new Map<string, number>();
  parsedM3u?.orderedFiles.forEach((f, idx) => orderLookup.set(f, idx));

  const sorted = [...contentFiles].sort((a, b) => {
    const idxA = orderLookup.get(a.name);
    const idxB = orderLookup.get(b.name);
    if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
    if (idxA !== undefined) return -1;
    if (idxB !== undefined) return 1;
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
  });

  const existingByFile = new Map<string, TrackItem>();
  existingTrack?.items.forEach((item) => existingByFile.set(item.fileName, item));

  const matchedExistingIds = new Set<string>();
  const now = new Date().toISOString();

  const items: TrackItem[] = sorted.map((f, idx) => {
    const prev = existingByFile.get(f.name);
    if (prev) matchedExistingIds.add(prev.id);

    const kind = detectItemKindFromFile(f.name) ?? "video";
    const m3uEntry = parsedM3u?.entries.get(f.name);
    const cleaned = cleanLessonLabel(m3uEntry?.rawTitle || f.name, idx);
    const subtitleFileName =
      kind === "video" || kind === "audio"
        ? matchSubtitleForMedia(f.name, subtitleNames) ?? prev?.subtitleFileName
        : undefined;

    return {
      id: prev?.id ?? `item-${slugify(f.name)}-${idx}`,
      kind: prev?.kind ?? kind,
      order: idx,
      code: prev?.code ?? cleaned.code,
      title: prev?.title ?? cleaned.title,
      fileName: f.name,
      fileSize: f.size || prev?.fileSize,
      subtitleFileName,
      sourceUrl: prev?.sourceUrl,
      directMediaUrl: prev?.directMediaUrl,
      embedUrl: prev?.embedUrl,
      citation: prev?.citation,
      acquisitionStatus: "local",
      durationSec: m3uEntry?.durationSec || prev?.durationSec || 0,
      watchedSec: prev?.watchedSec ?? 0,
      pageNumber: prev?.pageNumber,
      completed: prev?.completed ?? false,
      groupRole: cleaned.groupRole,
      pairName: cleaned.pairName,
      takeaway: prev?.takeaway ?? "",
      notes: prev?.notes ?? [],
      lastOpenedAt: prev?.lastOpenedAt,
    };
  });

  // Preserve planned/pending items (e.g. from PubMed/BibTeX/Playlist) not yet downloaded into folder
  if (existingTrack) {
    for (const prevItem of existingTrack.items) {
      if (!matchedExistingIds.has(prevItem.id)) {
        items.push({
          ...prevItem,
          order: items.length,
        });
      }
    }
  }

  const cleanFolderTitle = folderName.replace(/[-_]+/g, " ").trim();
  const derivedTitle =
    existingTrack?.title || parsedM3u?.playlistTitle || cleanFolderTitle || "New Learning Track";

  let description = existingTrack?.description;
  if (!description && readmeText) {
    const summaryLine = readmeText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith("#") && !l.startsWith("Quelle:") && !l.startsWith("Uploader:"));
    if (summaryLine) description = summaryLine;
  }

  return {
    id: existingTrack?.id ?? `track-${slugify(folderName)}-${Date.now().toString(36)}`,
    slug: existingTrack?.slug ?? slugify(folderName),
    title: derivedTitle,
    folderName,
    sourcePlatform: existingTrack?.sourcePlatform ?? "local-folder",
    sourceOriginUrl: existingTrack?.sourceOriginUrl,
    description,
    icon: existingTrack?.icon ?? "Code2",
    clusterId: existingTrack?.clusterId ?? null,
    items,
    activeItemId: existingTrack?.activeItemId ?? items[0]?.id ?? null,
    playbackRate: existingTrack?.playbackRate ?? 1,
    autoSyncFolderFile: existingTrack?.autoSyncFolderFile ?? false,
    createdAt: existingTrack?.createdAt ?? now,
    updatedAt: now,
    lastExportedAt: existingTrack?.lastExportedAt,
  };
}

export interface TrackStats {
  totalItems: number;
  completedItems: number;
  localReadyItems: number;
  pendingDownloadItems: number;
  totalDurationSec: number;
  watchedDurationSec: number;
  remainingAtSpeedSec: number;
  percentComplete: number;
  totalNotes: number;
  revisitCount: number;
}

export function computeTrackStats(track: LearningTrack): TrackStats {
  let completedItems = 0;
  let localReadyItems = 0;
  let pendingDownloadItems = 0;
  let totalDurationSec = 0;
  let watchedDurationSec = 0;
  let totalNotes = 0;
  let revisitCount = 0;

  for (const item of track.items) {
    if (item.completed) completedItems += 1;
    if (item.acquisitionStatus === "pending-download") pendingDownloadItems += 1;
    else localReadyItems += 1;

    totalDurationSec += item.durationSec;
    const effectiveWatched = item.completed
      ? Math.max(item.durationSec, item.watchedSec)
      : Math.min(item.durationSec || item.watchedSec, item.watchedSec);
    watchedDurationSec += effectiveWatched;
    totalNotes += item.notes.length;
    revisitCount += item.notes.filter((n) => n.revisit).length;
  }

  const remainingSec = Math.max(0, totalDurationSec - watchedDurationSec);
  const rate = track.playbackRate > 0 ? track.playbackRate : 1;
  const remainingAtSpeedSec = Math.round(remainingSec / rate);

  const percentComplete =
    totalDurationSec > 0
      ? Math.min(100, Math.round((watchedDurationSec / totalDurationSec) * 100))
      : track.items.length > 0
        ? Math.round((completedItems / track.items.length) * 100)
        : 0;

  return {
    totalItems: track.items.length,
    completedItems,
    localReadyItems,
    pendingDownloadItems,
    totalDurationSec,
    watchedDurationSec,
    remainingAtSpeedSec,
    percentComplete,
    totalNotes,
    revisitCount,
  };
}

export function computeStreakDays(
  studySecondsByDay: Record<string, number>,
  todayIsoDate: string = toLocalDateKey(new Date())
): number {
  const hasStudy = (dateKey: string) => (studySecondsByDay[dateKey] ?? 0) >= 30;
  let cursor = parseDateKey(todayIsoDate);

  if (!hasStudy(formatDateKey(cursor))) {
    cursor = addDays(cursor, -1);
    if (!hasStudy(formatDateKey(cursor))) return 0;
  }

  let streak = 0;
  while (hasStudy(formatDateKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

function formatDateKey(date: Date): string {
  return toLocalDateKey(date);
}

function addDays(date: Date, delta: number): Date {
  const next = new Date(date.getTime());
  next.setDate(next.getDate() + delta);
  return next;
}

export function formatTimestamp(sec: number): string {
  const safe = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatHumanDuration(sec: number): string {
  const safe = Math.max(0, Math.round(sec || 0));
  if (safe < 60) return `${safe}s`;
  const h = Math.floor(safe / 3600);
  const m = Math.round((safe % 3600) / 60);
  if (h === 0) return `${m}m`;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

const VALID_THEMES = new Set(["light", "dark", "paper", "mono"]);
const VALID_DENSITIES = new Set(["zen", "standard", "studio"]);
const VALID_KINDS = new Set<ItemKind>(["video", "audio", "pdf", "markdown", "embed"]);

function sanitizeNote(raw: unknown): TimestampNote | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string" || typeof r.text !== "string") return null;
  const ts =
    typeof r.timestampSec === "number" && Number.isFinite(r.timestampSec)
      ? Math.max(0, r.timestampSec)
      : 0;
  return {
    id: r.id,
    timestampSec: ts,
    unit: r.unit === "page" ? "page" : "time",
    text: r.text,
    revisit: Boolean(r.revisit),
    snapshotDataUrl: typeof r.snapshotDataUrl === "string" ? r.snapshotDataUrl : undefined,
    createdAt: typeof r.createdAt === "string" ? r.createdAt : new Date().toISOString(),
  };
}

function sanitizeCitation(raw: unknown): CitationMeta | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  return {
    authors: typeof r.authors === "string" ? r.authors : undefined,
    year: typeof r.year === "string" ? r.year : undefined,
    venue: typeof r.venue === "string" ? r.venue : undefined,
    doi: typeof r.doi === "string" ? r.doi : undefined,
    pmid: typeof r.pmid === "string" ? r.pmid : undefined,
    abstractText: typeof r.abstractText === "string" ? r.abstractText : undefined,
    openAccessPdfUrl: typeof r.openAccessPdfUrl === "string" ? r.openAccessPdfUrl : undefined,
  };
}

function sanitizeTrack(raw: unknown): LearningTrack | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string" || typeof r.title !== "string" || !Array.isArray(r.items)) {
    return null;
  }

  const items: TrackItem[] = [];
  for (let i = 0; i < r.items.length; i++) {
    const it = r.items[i];
    if (!it || typeof it !== "object") continue;
    const itemObj = it as Record<string, unknown>;
    if (typeof itemObj.fileName !== "string" || typeof itemObj.title !== "string") continue;

    const rawNotes = Array.isArray(itemObj.notes) ? itemObj.notes : [];
    const notes = rawNotes.map(sanitizeNote).filter((n): n is TimestampNote => n !== null);
    const kind: ItemKind =
      typeof itemObj.kind === "string" && VALID_KINDS.has(itemObj.kind as ItemKind)
        ? (itemObj.kind as ItemKind)
        : "video";

    items.push({
      id: typeof itemObj.id === "string" ? itemObj.id : `item-${i}`,
      kind,
      order: typeof itemObj.order === "number" ? itemObj.order : i,
      code: typeof itemObj.code === "string" ? itemObj.code : String(i + 1).padStart(3, "0"),
      title: itemObj.title,
      fileName: itemObj.fileName,
      fileSize: typeof itemObj.fileSize === "number" ? itemObj.fileSize : undefined,
      subtitleFileName:
        typeof itemObj.subtitleFileName === "string" ? itemObj.subtitleFileName : undefined,
      sourceUrl: typeof itemObj.sourceUrl === "string" ? itemObj.sourceUrl : undefined,
      directMediaUrl:
        typeof itemObj.directMediaUrl === "string" ? itemObj.directMediaUrl : undefined,
      embedUrl: typeof itemObj.embedUrl === "string" ? itemObj.embedUrl : undefined,
      citation: sanitizeCitation(itemObj.citation),
      acquisitionStatus:
        itemObj.acquisitionStatus === "pending-download" ||
        itemObj.acquisitionStatus === "remote-stream"
          ? itemObj.acquisitionStatus
          : "local",
      durationSec:
        typeof itemObj.durationSec === "number" && itemObj.durationSec >= 0
          ? itemObj.durationSec
          : 0,
      watchedSec:
        typeof itemObj.watchedSec === "number" && itemObj.watchedSec >= 0
          ? itemObj.watchedSec
          : 0,
      pageNumber: typeof itemObj.pageNumber === "number" ? itemObj.pageNumber : undefined,
      completed: Boolean(itemObj.completed),
      groupRole:
        itemObj.groupRole === "problem" || itemObj.groupRole === "solution"
          ? itemObj.groupRole
          : undefined,
      pairName: typeof itemObj.pairName === "string" ? itemObj.pairName : undefined,
      takeaway: typeof itemObj.takeaway === "string" ? itemObj.takeaway : "",
      notes,
      lastOpenedAt:
        typeof itemObj.lastOpenedAt === "string" ? itemObj.lastOpenedAt : undefined,
    });
  }

  const folderName =
    typeof r.folderName === "string" && r.folderName ? r.folderName : r.title;

  return {
    id: r.id,
    slug: typeof r.slug === "string" && r.slug ? r.slug : slugify(r.title),
    title: r.title,
    folderName,
    sourcePlatform:
      typeof r.sourcePlatform === "string"
        ? (r.sourcePlatform as SourcePlatform)
        : undefined,
    sourceOriginUrl:
      typeof r.sourceOriginUrl === "string" ? r.sourceOriginUrl : undefined,
    description: typeof r.description === "string" ? r.description : undefined,
    icon: typeof r.icon === "string" ? r.icon : undefined,
    clusterId: typeof r.clusterId === "string" ? r.clusterId : null,
    items,
    activeItemId:
      typeof r.activeItemId === "string" ? r.activeItemId : items[0]?.id ?? null,
    playbackRate:
      typeof r.playbackRate === "number" && r.playbackRate >= 0.5 && r.playbackRate <= 3
        ? r.playbackRate
        : 1,
    autoSyncFolderFile: Boolean(r.autoSyncFolderFile),
    createdAt: typeof r.createdAt === "string" ? r.createdAt : new Date().toISOString(),
    updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : new Date().toISOString(),
    lastExportedAt:
      typeof r.lastExportedAt === "string" ? r.lastExportedAt : undefined,
  };
}

function sanitizeCluster(raw: unknown): TopicCluster | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string" || typeof r.title !== "string") return null;
  return {
    id: r.id,
    parentId: typeof r.parentId === "string" ? r.parentId : null,
    title: r.title,
    description: typeof r.description === "string" ? r.description : undefined,
    icon: typeof r.icon === "string" && r.icon ? r.icon : "FolderTree",
    relatedClusterIds: Array.isArray(r.relatedClusterIds)
      ? r.relatedClusterIds.filter((x): x is string => typeof x === "string")
      : [],
    createdAt: typeof r.createdAt === "string" ? r.createdAt : new Date().toISOString(),
  };
}

export function validatePortableImport(raw: unknown): {
  clusters?: TopicCluster[];
  tracks: LearningTrack[];
  settings?: Partial<AppSettings>;
  studySecondsByDay?: Record<string, number>;
} {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid file format: expected a JSON object.");
  }
  const obj = raw as Record<string, unknown>;

  if (Array.isArray(obj.tracks)) {
    const clusters = Array.isArray(obj.clusters)
      ? obj.clusters.map(sanitizeCluster).filter((c): c is TopicCluster => c !== null)
      : [];
    const tracks = obj.tracks
      .map(sanitizeTrack)
      .filter((t): t is LearningTrack => t !== null);
    if (tracks.length === 0 && obj.tracks.length > 0 && clusters.length === 0) {
      throw new Error("No valid tracks found in file.");
    }

    const settings: Partial<AppSettings> = {};
    if (obj.settings && typeof obj.settings === "object") {
      const s = obj.settings as Record<string, unknown>;
      if (typeof s.theme === "string" && VALID_THEMES.has(s.theme)) {
        settings.theme = s.theme as AppSettings["theme"];
      }
      if (typeof s.density === "string" && VALID_DENSITIES.has(s.density)) {
        settings.density = s.density as AppSettings["density"];
      }
    }

    const studySecondsByDay: Record<string, number> = {};
    if (obj.studySecondsByDay && typeof obj.studySecondsByDay === "object") {
      for (const [k, v] of Object.entries(obj.studySecondsByDay as Record<string, unknown>)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === "number" && v >= 0) {
          studySecondsByDay[k] = Math.round(v);
        }
      }
    }

    return { clusters, tracks, settings, studySecondsByDay };
  }

  const single = sanitizeTrack(obj);
  if (single) {
    return { tracks: [single] };
  }

  throw new Error("File does not contain a valid LearnTrack workspace or track.");
}

export function serializeWorkspaceExport(
  clusters: TopicCluster[],
  tracks: LearningTrack[],
  settings: AppSettings,
  studySecondsByDay: Record<string, number>
): PortableExportFile {
  // Never export sensitive user flags beyond UI preferences
  const cleanSettings: AppSettings = {
    theme: settings.theme,
    density: settings.density,
    onboardingSeen: settings.onboardingSeen,
  };
  return {
    schemaVersion: 1,
    app: "self-learn-track",
    exportedAt: new Date().toISOString(),
    clusters,
    tracks,
    settings: cleanSettings,
    studySecondsByDay,
  };
}
