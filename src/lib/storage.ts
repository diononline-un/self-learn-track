import type { LearningTrack, WorkspaceState } from "./types";

const DB_NAME = "self-learn-track-db";
const DB_VERSION = 1;
const STORE_STATE = "workspace";
const STORE_HANDLES = "dirHandles";
const STATE_KEY = "main";

// Minimal typed shapes for Chromium File System Access API
export interface DirectoryHandleLike {
  name: string;
  values?: () => AsyncIterable<FileSystemHandleLike>;
  getFileHandle: (
    name: string,
    options?: { create?: boolean }
  ) => Promise<FileHandleLike>;
  queryPermission?: (opts?: { mode?: "read" | "readwrite" }) => Promise<PermissionState>;
  requestPermission?: (opts?: { mode?: "read" | "readwrite" }) => Promise<PermissionState>;
}

interface FileSystemHandleLike {
  kind: "file" | "directory";
  name: string;
  getFile?: () => Promise<File>;
}

interface FileHandleLike {
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (data: string | Blob | Uint8Array) => Promise<void>;
    close: () => Promise<void>;
  }>;
}

export const DEFAULT_WORKSPACE: WorkspaceState = {
  schemaVersion: 1,
  clusters: [],
  tracks: [],
  settings: {
    theme: "dark",
    density: "standard",
    onboardingSeen: false,
  },
  studySecondsByDay: {},
  dirtySinceExport: false,
  lastSavedAt: new Date().toISOString(),
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_STATE)) {
        db.createObjectStore(STORE_STATE);
      }
      if (!db.objectStoreNames.contains(STORE_HANDLES)) {
        db.createObjectStore(STORE_HANDLES);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadWorkspaceState(): Promise<WorkspaceState> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return DEFAULT_WORKSPACE;
  }
  try {
    const db = await openDb();
    return await new Promise<WorkspaceState>((resolve) => {
      const tx = db.transaction(STORE_STATE, "readonly");
      const req = tx.objectStore(STORE_STATE).get(STATE_KEY);
      req.onsuccess = () => {
        const stored = req.result as WorkspaceState | undefined;
        if (!stored || typeof stored !== "object") {
          resolve(DEFAULT_WORKSPACE);
          return;
        }
        resolve({
          ...DEFAULT_WORKSPACE,
          ...stored,
          settings: { ...DEFAULT_WORKSPACE.settings, ...stored.settings },
        });
      };
      req.onerror = () => resolve(DEFAULT_WORKSPACE);
    });
  } catch {
    return DEFAULT_WORKSPACE;
  }
}

export async function saveWorkspaceState(state: WorkspaceState): Promise<void> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_STATE, "readwrite");
    tx.objectStore(STORE_STATE).put(state, STATE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveDirectoryHandle(
  trackId: string,
  handle: DirectoryHandleLike
): Promise<void> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_HANDLES, "readwrite");
      tx.objectStore(STORE_HANDLES).put(handle, trackId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-Chromium or private browsing may disallow structured cloning handles
  }
}

export async function loadDirectoryHandle(
  trackId: string
): Promise<DirectoryHandleLike | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return null;
  try {
    const db = await openDb();
    return await new Promise<DirectoryHandleLike | null>((resolve) => {
      const tx = db.transaction(STORE_HANDLES, "readonly");
      const req = tx.objectStore(STORE_HANDLES).get(trackId);
      req.onsuccess = () => resolve((req.result as DirectoryHandleLike) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function removeDirectoryHandle(trackId: string): Promise<void> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_HANDLES, "readwrite");
      tx.objectStore(STORE_HANDLES).delete(trackId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore cleanup errors
  }
}

export function supportsDirectoryPicker(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker ===
      "function"
  );
}

export async function pickLocalDirectory(
  mode: "read" | "readwrite" = "read"
): Promise<DirectoryHandleLike> {
  const picker = (
    window as unknown as {
      showDirectoryPicker: (opts?: { mode?: "read" | "readwrite" }) => Promise<DirectoryHandleLike>;
    }
  ).showDirectoryPicker;
  return picker({ mode });
}

export async function saveDirectItemsToFolder(
  handle: DirectoryHandleLike,
  items: { fileName: string; directMediaUrl?: string }[],
  onProgress?: (done: number, total: number, currentFile: string) => void
): Promise<{ savedCount: number; blockedCount: number }> {
  const targets = items.filter((i) => Boolean(i.directMediaUrl));
  let savedCount = 0;
  let blockedCount = 0;

  for (let idx = 0; idx < targets.length; idx += 1) {
    const item = targets[idx];
    onProgress?.(idx, targets.length, item.fileName);
    try {
      const res = await fetch(item.directMediaUrl!);
      if (!res.ok) {
        blockedCount += 1;
        continue;
      }
      const blob = await res.blob();
      const fh = await handle.getFileHandle(item.fileName, { create: true });
      const writable = await fh.createWritable();
      await writable.write(blob);
      await writable.close();
      savedCount += 1;
    } catch {
      blockedCount += 1;
    }
  }
  onProgress?.(targets.length, targets.length, "");
  return { savedCount, blockedCount };
}

export async function ensureHandlePermission(
  handle: DirectoryHandleLike,
  mode: "read" | "readwrite" = "read",
  promptIfNeeded = true
): Promise<boolean> {
  try {
    if (handle.queryPermission) {
      const current = await handle.queryPermission({ mode });
      if (current === "granted") return true;
    }
    if (promptIfNeeded && handle.requestPermission) {
      const next = await handle.requestPermission({ mode });
      return next === "granted";
    }
    return true;
  } catch {
    return false;
  }
}

export async function readAllFilesFromHandle(
  handle: DirectoryHandleLike
): Promise<Map<string, File>> {
  const map = new Map<string, File>();
  if (!handle.values) return map;
  for await (const entry of handle.values()) {
    if (entry.kind === "file" && entry.getFile) {
      try {
        const file = await entry.getFile();
        map.set(file.name, file);
      } catch {
        // Skip unreadable temporary/system files
      }
    }
  }
  return map;
}

export async function writeTrackBackupIntoFolder(
  handle: DirectoryHandleLike,
  track: LearningTrack
): Promise<boolean> {
  const ok = await ensureHandlePermission(handle, "readwrite", true);
  if (!ok) return false;
  try {
    const fileName = `${track.slug || "course"}.track.json`;
    const fileHandle = await handle.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(track, null, 2));
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

export function triggerJsonDownload(fileName: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
