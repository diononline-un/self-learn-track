export type ThemeMode = "light" | "dark" | "paper" | "mono";
export type DensityMode = "zen" | "standard" | "studio";
export type ItemKind = "video" | "audio" | "pdf" | "markdown" | "embed";

export type SourcePlatform =
  | "local-folder"
  | "bilibili"
  | "youtube"
  | "pubmed-doi"
  | "arxiv-preprint"
  | "bibtex"
  | "pdf-page"
  | "podcast-rss"
  | "spotify-embed"
  | "github-md"
  | "media-ccc";

export interface TopicCluster {
  id: string;
  parentId: string | null;
  title: string;
  description?: string;
  icon: string;
  relatedClusterIds: string[];
  createdAt: string;
}

export interface TimestampNote {
  id: string;
  timestampSec: number; // Seconds for video/audio, or page number for PDF
  unit?: "time" | "page";
  text: string;
  revisit: boolean;
  snapshotDataUrl?: string;
  createdAt: string;
}

export interface CitationMeta {
  authors?: string;
  year?: string;
  venue?: string;
  doi?: string;
  pmid?: string;
  abstractText?: string;
  openAccessPdfUrl?: string;
}

export interface TrackItem {
  id: string;
  kind: ItemKind;
  order: number;
  code: string;
  title: string;
  fileName: string;
  fileSize?: number;
  subtitleFileName?: string;
  sourceUrl?: string;
  directMediaUrl?: string;
  embedUrl?: string;
  citation?: CitationMeta;
  acquisitionStatus?: "local" | "remote-stream" | "pending-download";
  durationSec: number;
  watchedSec: number;
  pageNumber?: number;
  completed: boolean;
  groupRole?: "problem" | "solution";
  pairName?: string;
  takeaway: string;
  notes: TimestampNote[];
  lastOpenedAt?: string;
}

export interface LearningTrack {
  id: string;
  slug: string;
  title: string;
  folderName: string;
  sourcePlatform?: SourcePlatform;
  sourceOriginUrl?: string;
  description?: string;
  icon?: string;
  clusterId?: string | null;
  items: TrackItem[];
  activeItemId: string | null;
  playbackRate: number;
  autoSyncFolderFile: boolean;
  createdAt: string;
  updatedAt: string;
  lastExportedAt?: string;
}

export interface AppSettings {
  theme: ThemeMode;
  density: DensityMode;
  onboardingSeen: boolean;
  disclaimerAcceptedAt?: string;
  vaultUsername?: string;
  lastVaultSyncedAt?: string;
  telemetryClientId?: string;
}

export interface WorkspaceState {
  schemaVersion: 1;
  clusters: TopicCluster[];
  tracks: LearningTrack[];
  settings: AppSettings;
  studySecondsByDay: Record<string, number>;
  dirtySinceExport: boolean;
  lastSavedAt: string;
}

export interface PortableExportFile {
  schemaVersion: 1;
  app: "self-learn-track";
  exportedAt: string;
  clusters: TopicCluster[];
  tracks: LearningTrack[];
  settings: AppSettings;
  studySecondsByDay: Record<string, number>;
}
