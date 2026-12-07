"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CourseWorkspace } from "@/components/CourseWorkspace";
import { Footer } from "@/components/Footer";
import { OnboardingModal } from "@/components/OnboardingModal";
import { SourceEnablerModal } from "@/components/SourceEnablerModal";
import { TopNav } from "@/components/TopNav";
import { TrackDashboard } from "@/components/TrackDashboard";
import { type ActiveVaultSession, VaultModal } from "@/components/VaultModal";
import {
  buildTrackFromFiles,
  serializeWorkspaceExport,
  toLocalDateKey,
  validatePortableImport,
} from "@/lib/course-parser";
import { createAiCodingPresetTrack } from "@/lib/presets";
import {
  DEFAULT_WORKSPACE,
  type DirectoryHandleLike,
  ensureHandlePermission,
  loadDirectoryHandle,
  loadWorkspaceState,
  pickLocalDirectory,
  readAllFilesFromHandle,
  removeDirectoryHandle,
  saveDirectoryHandle,
  saveWorkspaceState,
  supportsDirectoryPicker,
  triggerJsonDownload,
  writeTrackBackupIntoFolder,
} from "@/lib/storage";
import type {
  DensityMode,
  LearningTrack,
  ThemeMode,
  TopicCluster,
  WorkspaceState,
} from "@/lib/types";
import {
  decryptVaultJson,
  deriveVaultCredentials,
  encryptVaultJson,
} from "@/lib/vault-crypto";

function computeAnonymousStats(ws: WorkspaceState) {
  let completedItemsCount = 0;
  let totalItemsCount = 0;
  let videoCount = 0;
  let pdfCount = 0;
  let audioCount = 0;
  let markdownCount = 0;

  for (const t of ws.tracks) {
    totalItemsCount += t.items.length;
    for (const it of t.items) {
      if (it.completed) completedItemsCount += 1;
      if (it.kind === "pdf") pdfCount += 1;
      else if (it.kind === "audio" || it.kind === "embed") audioCount += 1;
      else if (it.kind === "markdown") markdownCount += 1;
      else videoCount += 1;
    }
  }
  return {
    trackCount: ws.tracks.length,
    clusterCount: ws.clusters.length,
    completedItemsCount,
    totalItemsCount,
    videoCount,
    pdfCount,
    audioCount,
    markdownCount,
  };
}

function serializeForCloudMirror(ws: WorkspaceState): string {
  const payload = serializeWorkspaceExport(
    ws.clusters,
    ws.tracks,
    ws.settings,
    ws.studySecondsByDay
  );
  const raw = JSON.stringify(payload);
  if (raw.length <= 1_800_000) return raw;
  const slimTracks = payload.tracks.map((t) => ({
    ...t,
    items: t.items.map((it) => ({
      ...it,
      notes: it.notes.map(({ snapshotDataUrl: _snap, ...rest }) => rest),
    })),
  }));
  return JSON.stringify({ ...payload, tracks: slimTracks });
}

function ensureClientTelemetryId(existing?: string): string {
  if (existing && /^ws_[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "")
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  return `ws_${rand}`;
}

export default function WorkspaceAppPage() {
  const [hydrated, setHydrated] = useState(false);
  const [workspace, setWorkspace] = useState<WorkspaceState>(DEFAULT_WORKSPACE);
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [activeClusterId, setActiveClusterId] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [vaultModalOpen, setVaultModalOpen] = useState(false);
  const [vaultSession, setVaultSession] = useState<ActiveVaultSession | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [filesByTrack, setFilesByTrack] = useState<Record<string, Map<string, File>>>({});
  const [handlesByTrack, setHandlesByTrack] = useState<
    Record<string, DirectoryHandleLike>
  >({});

  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const folderTargetTrackRef = useRef<string | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const showNotice = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3600);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const loaded = await loadWorkspaceState();
      if (cancelled) return;

      const withClientId: WorkspaceState = {
        ...loaded,
        settings: {
          ...loaded.settings,
          telemetryClientId: ensureClientTelemetryId(loaded.settings.telemetryClientId),
        },
      };

      setWorkspace(withClientId);
      document.documentElement.setAttribute("data-theme", withClientId.settings.theme);

      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get("vault") === "1") {
        setVaultModalOpen(true);
      }

      const handleEntries: Record<string, DirectoryHandleLike> = {};
      for (const t of withClientId.tracks) {
        const h = await loadDirectoryHandle(t.id);
        if (h) {
          handleEntries[t.id] = h;
          const alreadyGranted = await ensureHandlePermission(h, "read", false);
          if (alreadyGranted) {
            const files = await readAllFilesFromHandle(h);
            if (!cancelled && files.size > 0) {
              setFilesByTrack((prev) => ({ ...prev, [t.id]: files }));
            }
          }
        }
      }
      if (!cancelled) {
        setHandlesByTrack(handleEntries);
        setHydrated(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.setAttribute("data-theme", workspace.settings.theme);
    saveWorkspaceState(workspace).catch(() => {});
  }, [workspace, hydrated]);

  // Anonymous overall telemetry heartbeat (tracks local-only vs Vault adoption & source completion rates)
  useEffect(() => {
    if (!hydrated) return;
    const clientId = workspace.settings.telemetryClientId;
    if (!clientId) return;

    const timer = setTimeout(() => {
      const counts = computeAnonymousStats(workspace);
      fetch("/api/telemetry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          vaultLinked: Boolean(vaultSession || workspace.settings.vaultUsername),
          trackCount: counts.trackCount,
          clusterCount: counts.clusterCount,
          sourceCount: counts.totalItemsCount,
          completedSourceCount: counts.completedItemsCount,
          videoCount: counts.videoCount,
          pdfCount: counts.pdfCount,
          audioCount: counts.audioCount,
          markdownCount: counts.markdownCount,
        }),
      }).catch(() => {});
    }, 1200);

    return () => clearTimeout(timer);
  }, [
    hydrated,
    workspace.tracks,
    workspace.clusters,
    workspace.settings.telemetryClientId,
    workspace.settings.vaultUsername,
    vaultSession,
  ]);

  const activeTrack = useMemo(
    () => workspace.tracks.find((t) => t.id === activeTrackId),
    [workspace.tracks, activeTrackId]
  );

  useEffect(() => {
    if (!hydrated) return;
    const allAutoSynced =
      Boolean(vaultSession) ||
      (workspace.tracks.length > 0 &&
        workspace.tracks.every(
          (t) => t.autoSyncFolderFile && Boolean(handlesByTrack[t.id])
        ));

    if (!workspace.dirtySinceExport || allAutoSynced) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue =
        "You have unexported learning progress or notes in this browser.";
      return e.returnValue;
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hydrated, workspace.dirtySinceExport, workspace.tracks, handlesByTrack, vaultSession]);

  useEffect(() => {
    if (!hydrated || !activeTrack || !activeTrack.autoSyncFolderFile) return;
    const handle = handlesByTrack[activeTrack.id];
    if (!handle) return;

    const timer = setTimeout(() => {
      writeTrackBackupIntoFolder(handle, activeTrack).catch(() => {});
    }, 900);

    return () => clearTimeout(timer);
  }, [hydrated, activeTrack, handlesByTrack]);

  const pushToVault = useCallback(
    async (session: ActiveVaultSession, ws: WorkspaceState, silent = false) => {
      const plaintext = serializeForCloudMirror(ws);
      const { ciphertext, iv } = await encryptVaultJson(
        plaintext,
        session.encryptionKey
      );
      const counts = computeAnonymousStats(ws);
      const res = await fetch("/api/vault", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "push",
          username: session.username,
          authToken: session.authToken,
          ciphertext,
          iv,
          stats: counts,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Push failed.");

      setVaultSession((cur) =>
        cur
          ? {
              ...cur,
              version: data.version,
              lastSyncedAt: data.updatedAt,
            }
          : null
      );
      if (!silent) {
        showNotice(`Encrypted mirror pushed (@${session.username} · Rev #${data.version}).`);
      }
    },
    [showNotice]
  );

  useEffect(() => {
    if (!hydrated || !vaultSession) return;
    const timer = setTimeout(() => {
      pushToVault(vaultSession, workspace, true).catch(() => {});
    }, 1800);
    return () => clearTimeout(timer);
  }, [
    hydrated,
    vaultSession,
    workspace.tracks,
    workspace.clusters,
    workspace.studySecondsByDay,
    pushToVault,
  ]);

  const applyImportedData = useCallback(
    (
      parsed: ReturnType<typeof validatePortableImport>,
      mergeMode: "merge" | "replace",
      vaultUsername?: string
    ) => {
      setWorkspace((prev) => {
        if (mergeMode === "replace") {
          return {
            ...prev,
            clusters: parsed.clusters ?? [],
            tracks: parsed.tracks,
            studySecondsByDay: parsed.studySecondsByDay ?? {},
            settings: {
              ...prev.settings,
              ...parsed.settings,
              onboardingSeen: true,
              vaultUsername: vaultUsername ?? prev.settings.vaultUsername,
              lastVaultSyncedAt: new Date().toISOString(),
            },
            dirtySinceExport: false,
            lastSavedAt: new Date().toISOString(),
          };
        }

        const mergedClusters = [...prev.clusters];
        for (const incomingCluster of parsed.clusters ?? []) {
          const idx = mergedClusters.findIndex((c) => c.id === incomingCluster.id);
          if (idx >= 0) mergedClusters[idx] = incomingCluster;
          else mergedClusters.push(incomingCluster);
        }

        const mergedTracks = [...prev.tracks];
        for (const incomingTrack of parsed.tracks) {
          const idx = mergedTracks.findIndex(
            (t) => t.id === incomingTrack.id || t.slug === incomingTrack.slug
          );
          if (idx >= 0) {
            const existingTime = Date.parse(mergedTracks[idx].updatedAt || "") || 0;
            const incomingTime = Date.parse(incomingTrack.updatedAt || "") || 0;
            if (incomingTime >= existingTime) mergedTracks[idx] = incomingTrack;
          } else {
            mergedTracks.unshift(incomingTrack);
          }
        }

        const mergedStudy = { ...prev.studySecondsByDay };
        for (const [day, sec] of Object.entries(parsed.studySecondsByDay ?? {})) {
          mergedStudy[day] = Math.max(mergedStudy[day] ?? 0, sec);
        }

        return {
          ...prev,
          clusters: mergedClusters,
          tracks: mergedTracks,
          studySecondsByDay: mergedStudy,
          settings: {
            ...prev.settings,
            ...parsed.settings,
            onboardingSeen: true,
            vaultUsername: vaultUsername ?? prev.settings.vaultUsername,
            lastVaultSyncedAt: new Date().toISOString(),
          },
          dirtySinceExport: false,
          lastSavedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const handleRegisterVault = useCallback(
    async (opts: { username: string; passcode: string; inviteCode?: string }) => {
      const creds = await deriveVaultCredentials(opts.username, opts.passcode);
      const plaintext = serializeForCloudMirror(workspace);
      const { ciphertext, iv } = await encryptVaultJson(plaintext, creds.encryptionKey);

      const res = await fetch("/api/vault", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register",
          username: creds.username,
          authToken: creds.authToken,
          ciphertext,
          iv,
          inviteCode: opts.inviteCode,
          stats: computeAnonymousStats(workspace),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed.");

      setVaultSession({
        username: creds.username,
        authToken: creds.authToken,
        encryptionKey: creds.encryptionKey,
        version: data.version,
        lastSyncedAt: data.updatedAt,
      });
      setWorkspace((prev) => ({
        ...prev,
        dirtySinceExport: false,
        settings: {
          ...prev.settings,
          onboardingSeen: true,
          vaultUsername: creds.username,
          lastVaultSyncedAt: data.updatedAt,
        },
      }));
      showNotice(`Vault @${creds.username} created and encrypted.`);
    },
    [workspace, showNotice]
  );

  const handleUnlockAndPull = useCallback(
    async (opts: {
      username: string;
      passcode: string;
      mergeMode: "merge" | "replace";
    }) => {
      const creds = await deriveVaultCredentials(opts.username, opts.passcode);
      const res = await fetch("/api/vault", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pull",
          username: creds.username,
          authToken: creds.authToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Pull failed.");

      const decryptedJson = await decryptVaultJson(
        data.ciphertext,
        data.iv,
        creds.encryptionKey
      );
      const parsed = validatePortableImport(JSON.parse(decryptedJson));
      applyImportedData(parsed, opts.mergeMode, creds.username);

      setVaultSession({
        username: creds.username,
        authToken: creds.authToken,
        encryptionKey: creds.encryptionKey,
        version: data.version,
        lastSyncedAt: data.updatedAt,
      });
      showNotice(
        `Vault @${creds.username} decrypted (${parsed.tracks.length} tracks synced).`
      );
    },
    [applyImportedData, showNotice]
  );

  const handlePullConnected = useCallback(
    async (mergeMode: "merge" | "replace") => {
      if (!vaultSession) return;
      const res = await fetch("/api/vault", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pull",
          username: vaultSession.username,
          authToken: vaultSession.authToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Pull failed.");
      const decryptedJson = await decryptVaultJson(
        data.ciphertext,
        data.iv,
        vaultSession.encryptionKey
      );
      const parsed = validatePortableImport(JSON.parse(decryptedJson));
      applyImportedData(parsed, mergeMode, vaultSession.username);
      showNotice(`Pulled latest mirror (Rev #${data.version}).`);
    },
    [vaultSession, applyImportedData, showNotice]
  );

  const handleDeleteServerVault = useCallback(async () => {
    if (!vaultSession) return;
    const res = await fetch("/api/vault", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "delete",
        username: vaultSession.username,
        authToken: vaultSession.authToken,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Deletion failed.");

    setVaultSession(null);
    setWorkspace((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        vaultUsername: undefined,
        lastVaultSyncedAt: undefined,
      },
    }));
    showNotice("Server mirror permanently deleted.");
  }, [vaultSession, showNotice]);

  const updateTheme = useCallback((theme: ThemeMode) => {
    setWorkspace((prev) => ({
      ...prev,
      settings: { ...prev.settings, theme },
      lastSavedAt: new Date().toISOString(),
    }));
  }, []);

  const updateDensity = useCallback((density: DensityMode) => {
    setWorkspace((prev) => ({
      ...prev,
      settings: { ...prev.settings, density },
      lastSavedAt: new Date().toISOString(),
    }));
  }, []);

  const closeOnboarding = useCallback(() => {
    setGuideOpen(false);
    setWorkspace((prev) => ({
      ...prev,
      settings: { ...prev.settings, onboardingSeen: true },
    }));
  }, []);

  const ingestFilesMap = useCallback(
    async (
      filesMap: Map<string, File>,
      folderName: string,
      targetTrackId: string | null,
      dirHandle?: DirectoryHandleLike
    ) => {
      let m3u8Text: string | undefined;
      let readmeText: string | undefined;
      let embeddedTrackBackup: LearningTrack | undefined;

      for (const [name, file] of filesMap.entries()) {
        if (/\.m3u8?$/i.test(name) && !m3u8Text) {
          m3u8Text = await file.text().catch(() => undefined);
        } else if (/^readme\.md$/i.test(name)) {
          readmeText = await file.text().catch(() => undefined);
        } else if (/\.track\.json$/i.test(name) && !embeddedTrackBackup) {
          try {
            const parsed = validatePortableImport(JSON.parse(await file.text()));
            if (parsed.tracks[0]) embeddedTrackBackup = parsed.tracks[0];
          } catch {
            // Ignore invalid json
          }
        }
      }

      const rawList = Array.from(filesMap.values()).map((f) => ({
        name: f.name,
        size: f.size,
      }));

      let openedId: string | null = null;

      setWorkspace((prev) => {
        const existing =
          (targetTrackId && prev.tracks.find((t) => t.id === targetTrackId)) ||
          embeddedTrackBackup ||
          prev.tracks.find(
            (t) => t.folderName.toLowerCase() === folderName.toLowerCase()
          );

        const built = buildTrackFromFiles({
          folderName,
          files: rawList,
          m3u8Text,
          readmeText,
          existingTrack: existing,
        });

        if (!existing && activeClusterId) {
          built.clusterId = activeClusterId;
        }

        if (built.items.length === 0) {
          showNotice(
            "No supported learning files (video, audio, PDF, Markdown) found in folder."
          );
          return prev;
        }

        openedId = built.id;
        const alreadyInList = prev.tracks.some((t) => t.id === built.id);
        const nextTracks = alreadyInList
          ? prev.tracks.map((t) => (t.id === built.id ? built : t))
          : [built, ...prev.tracks];

        return {
          ...prev,
          tracks: nextTracks,
          dirtySinceExport: true,
          lastSavedAt: new Date().toISOString(),
        };
      });

      if (openedId) {
        const finalId = openedId;
        setFilesByTrack((prev) => ({ ...prev, [finalId]: filesMap }));
        if (dirHandle) {
          setHandlesByTrack((prev) => ({ ...prev, [finalId]: dirHandle }));
          await saveDirectoryHandle(finalId, dirHandle);
        }
        setActiveTrackId(finalId);
        showNotice(`Linked folder "${folderName}" (${filesMap.size} files).`);
      }
    },
    [activeClusterId, showNotice]
  );

  const openFolderFlow = useCallback(
    async (targetTrackId: string | null) => {
      if (supportsDirectoryPicker()) {
        try {
          const handle = await pickLocalDirectory();
          const files = await readAllFilesFromHandle(handle);
          await ingestFilesMap(files, handle.name, targetTrackId, handle);
          return;
        } catch (err) {
          if ((err as { name?: string })?.name === "AbortError") return;
        }
      }

      folderTargetTrackRef.current = targetTrackId;
      folderInputRef.current?.click();
    },
    [ingestFilesMap]
  );

  const handleFallbackFolderInput = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const map = new Map<string, File>();
    let detectedFolder = "Study-Folder";
    for (const f of Array.from(fileList)) {
      map.set(f.name, f);
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath;
      if (rel && rel.includes("/")) {
        detectedFolder = rel.split("/")[0] || detectedFolder;
      }
    }

    await ingestFilesMap(map, detectedFolder, folderTargetTrackRef.current);
    e.target.value = "";
  };

  const handleReconnectSavedHandle = useCallback(
    async (trackId: string) => {
      const handle = handlesByTrack[trackId];
      if (!handle) {
        await openFolderFlow(trackId);
        return;
      }
      const granted = await ensureHandlePermission(handle, "read", true);
      if (!granted) {
        showNotice("Folder read permission was not granted.");
        return;
      }
      const files = await readAllFilesFromHandle(handle);
      setFilesByTrack((prev) => ({ ...prev, [trackId]: files }));
      showNotice(`Restored access to "${handle.name}".`);
    },
    [handlesByTrack, openFolderFlow, showNotice]
  );

  const handleCreateAiPreset = useCallback(() => {
    const preset = createAiCodingPresetTrack();
    if (activeClusterId) preset.clusterId = activeClusterId;

    setWorkspace((prev) => {
      const existing = prev.tracks.find((t) => t.slug === preset.slug);
      if (existing) {
        setActiveTrackId(existing.id);
        return prev;
      }
      setActiveTrackId(preset.id);
      return {
        ...prev,
        tracks: [preset, ...prev.tracks],
        dirtySinceExport: true,
        lastSavedAt: new Date().toISOString(),
      };
    });
    showNotice("AI Coding Crash Course (70 lessons) loaded.");
  }, [activeClusterId, showNotice]);

  const handleUpdateActiveTrack = useCallback(
    (updater: (prev: LearningTrack) => LearningTrack) => {
      if (!activeTrackId) return;
      setWorkspace((prev) => ({
        ...prev,
        dirtySinceExport: true,
        lastSavedAt: new Date().toISOString(),
        tracks: prev.tracks.map((t) => (t.id === activeTrackId ? updater(t) : t)),
      }));
    },
    [activeTrackId]
  );

  const handleAddStudySeconds = useCallback((sec: number) => {
    if (sec <= 0) return;
    const today = toLocalDateKey(new Date());
    setWorkspace((prev) => ({
      ...prev,
      studySecondsByDay: {
        ...prev.studySecondsByDay,
        [today]: (prev.studySecondsByDay[today] ?? 0) + sec,
      },
    }));
  }, []);

  const handleExportAll = useCallback(() => {
    const exportedAt = new Date().toISOString();
    const payload = serializeWorkspaceExport(
      workspace.clusters,
      workspace.tracks,
      workspace.settings,
      workspace.studySecondsByDay
    );
    const dateStamp = toLocalDateKey(new Date());
    triggerJsonDownload(`tracklocal-backup-${dateStamp}.track.json`, payload);

    setWorkspace((prev) => ({
      ...prev,
      dirtySinceExport: false,
      tracks: prev.tracks.map((t) => ({ ...t, lastExportedAt: exportedAt })),
    }));
    showNotice("Full workspace exported as .track.json.");
  }, [workspace, showNotice]);

  const handleExportSingleTrack = useCallback(
    (track: LearningTrack) => {
      triggerJsonDownload(`${track.slug || "track"}.track.json`, track);
      setWorkspace((prev) => ({
        ...prev,
        dirtySinceExport: prev.tracks.length > 1 ? prev.dirtySinceExport : false,
        tracks: prev.tracks.map((t) =>
          t.id === track.id ? { ...t, lastExportedAt: new Date().toISOString() } : t
        ),
      }));
      showNotice(`Downloaded "${track.title}.track.json".`);
    },
    [showNotice]
  );

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = validatePortableImport(JSON.parse(text));
      applyImportedData(parsed, "merge");
      showNotice(`Imported ${parsed.tracks.length} track(s).`);
    } catch (err) {
      showNotice(
        err instanceof Error ? err.message : "Import failed: invalid JSON file."
      );
    } finally {
      e.target.value = "";
    }
  };

  const handleDeleteTrack = useCallback(
    async (trackId: string) => {
      const target = workspace.tracks.find((t) => t.id === trackId);
      if (!target) return;
      const confirmed = window.confirm(
        `Remove "${target.title}" from this browser? Your local media files on disk will not be touched.`
      );
      if (!confirmed) return;

      await removeDirectoryHandle(trackId);
      setFilesByTrack((prev) => {
        const copy = { ...prev };
        delete copy[trackId];
        return copy;
      });
      setHandlesByTrack((prev) => {
        const copy = { ...prev };
        delete copy[trackId];
        return copy;
      });
      setWorkspace((prev) => ({
        ...prev,
        tracks: prev.tracks.filter((t) => t.id !== trackId),
        lastSavedAt: new Date().toISOString(),
      }));
      if (activeTrackId === trackId) setActiveTrackId(null);
    },
    [workspace.tracks, activeTrackId]
  );

  const handleCreateCluster = useCallback(
    (input: {
      parentId: string | null;
      title: string;
      description?: string;
      icon: string;
      relatedClusterIds: string[];
    }) => {
      const cluster: TopicCluster = {
        id: `cluster-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        parentId: input.parentId,
        title: input.title,
        description: input.description,
        icon: input.icon,
        relatedClusterIds: input.relatedClusterIds,
        createdAt: new Date().toISOString(),
      };
      setWorkspace((prev) => ({
        ...prev,
        clusters: [...prev.clusters, cluster],
        dirtySinceExport: true,
        lastSavedAt: new Date().toISOString(),
      }));
      showNotice(`Created cluster "${cluster.title}".`);
    },
    [showNotice]
  );

  const handleDeleteCluster = useCallback(
    (clusterId: string) => {
      const target = workspace.clusters.find((c) => c.id === clusterId);
      if (!target) return;
      if (
        !window.confirm(
          `Remove cluster "${target.title}"? Assigned tracks and sub-clusters will move up one level.`
        )
      ) {
        return;
      }
      setWorkspace((prev) => ({
        ...prev,
        clusters: prev.clusters
          .filter((c) => c.id !== clusterId)
          .map((c) => ({
            ...c,
            parentId: c.parentId === clusterId ? target.parentId : c.parentId,
            relatedClusterIds: c.relatedClusterIds.filter((id) => id !== clusterId),
          })),
        tracks: prev.tracks.map((t) =>
          t.clusterId === clusterId ? { ...t, clusterId: target.parentId } : t
        ),
        dirtySinceExport: true,
      }));
      setActiveClusterId(target.parentId);
    },
    [workspace.clusters]
  );

  const handleAssignTrackCluster = useCallback(
    (trackId: string, clusterId: string | null) => {
      setWorkspace((prev) => ({
        ...prev,
        dirtySinceExport: true,
        tracks: prev.tracks.map((t) =>
          t.id === trackId ? { ...t, clusterId } : t
        ),
      }));
    },
    []
  );

  const handleToggleFolderAutoSync = useCallback(async () => {
    if (!activeTrack) return;
    const handle = handlesByTrack[activeTrack.id];
    if (!handle) return;

    if (!activeTrack.autoSyncFolderFile) {
      const ok = await writeTrackBackupIntoFolder(handle, {
        ...activeTrack,
        autoSyncFolderFile: true,
      });
      if (!ok) {
        showNotice("Write permission for folder was not granted.");
        return;
      }
      handleUpdateActiveTrack((prev) => ({ ...prev, autoSyncFolderFile: true }));
      showNotice(`Live sync active: ${activeTrack.slug}.track.json saved in folder.`);
    } else {
      handleUpdateActiveTrack((prev) => ({ ...prev, autoSyncFolderFile: false }));
      showNotice("Live folder sync disabled.");
    }
  }, [activeTrack, handlesByTrack, handleUpdateActiveTrack, showNotice]);

  const connectedTrackIds = useMemo(
    () =>
      new Set(
        Object.entries(filesByTrack)
          .filter(([, m]) => m.size > 0)
          .map(([id]) => id)
      ),
    [filesByTrack]
  );

  const savedHandleIds = useMemo(
    () => new Set(Object.keys(handlesByTrack)),
    [handlesByTrack]
  );

  const modalOpen = guideOpen || sourceModalOpen || vaultModalOpen;

  return (
    <div className="flex min-h-screen flex-col">
      <div inert={modalOpen || undefined} className="flex min-h-screen flex-col">
        <input
          ref={folderInputRef}
          type="file"
          multiple
          webkitdirectory=""
          className="hidden"
          onChange={handleFallbackFolderInput}
        />
        <input
          ref={jsonInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleImportJsonFile}
        />

        <TopNav
          activeTrackTitle={activeTrack?.title}
          onBackToDashboard={activeTrack ? () => setActiveTrackId(null) : undefined}
          theme={workspace.settings.theme}
          onChangeTheme={updateTheme}
          density={workspace.settings.density}
          onChangeDensity={updateDensity}
          dirtySinceExport={workspace.dirtySinceExport}
          folderSynced={
            Boolean(vaultSession) ||
            Boolean(
              activeTrack?.autoSyncFolderFile &&
                activeTrack &&
                handlesByTrack[activeTrack.id]
            )
          }
          vaultUsername={vaultSession?.username || workspace.settings.vaultUsername}
          vaultUnlocked={Boolean(vaultSession)}
          onOpenVault={() => setVaultModalOpen(true)}
          onExportAll={handleExportAll}
          onImportClick={() => jsonInputRef.current?.click()}
          onOpenGuide={() => setGuideOpen(true)}
        />

        {activeTrack ? (
          <CourseWorkspace
            track={activeTrack}
            density={workspace.settings.density}
            onChangeDensity={updateDensity}
            filesMap={filesByTrack[activeTrack.id]}
            hasSavedHandle={Boolean(handlesByTrack[activeTrack.id])}
            canUseDirectoryPicker={supportsDirectoryPicker()}
            onReconnectSavedHandle={() => handleReconnectSavedHandle(activeTrack.id)}
            onSelectFolderForTrack={() => openFolderFlow(activeTrack.id)}
            onDropFilesForTrack={async (files) => {
              const map = new Map<string, File>();
              for (const f of files) map.set(f.name, f);
              await ingestFilesMap(map, activeTrack.folderName, activeTrack.id);
            }}
            onUpdateTrack={handleUpdateActiveTrack}
            onAddStudySeconds={handleAddStudySeconds}
            onToggleFolderAutoSync={handleToggleFolderAutoSync}
            onExportTrack={() => handleExportSingleTrack(activeTrack)}
          />
        ) : (
          <TrackDashboard
            clusters={workspace.clusters}
            tracks={workspace.tracks}
            activeClusterId={activeClusterId}
            onSelectCluster={setActiveClusterId}
            onCreateCluster={handleCreateCluster}
            onDeleteCluster={handleDeleteCluster}
            onAssignTrackCluster={handleAssignTrackCluster}
            studySecondsByDay={workspace.studySecondsByDay}
            connectedTrackIds={connectedTrackIds}
            savedHandleIds={savedHandleIds}
            onOpenTrack={setActiveTrackId}
            onLinkNewFolder={() => openFolderFlow(null)}
            onOpenSourceEnabler={() => setSourceModalOpen(true)}
            onCreateAiPreset={handleCreateAiPreset}
            onImportJsonClick={() => jsonInputRef.current?.click()}
            onExportSingleTrack={handleExportSingleTrack}
            onDeleteTrack={handleDeleteTrack}
          />
        )}

        <Footer />
      </div>

      <OnboardingModal
        open={guideOpen}
        onClose={closeOnboarding}
        onQuickStartAiCourse={handleCreateAiPreset}
        onLinkFolder={() => openFolderFlow(null)}
        onOpenSourceEnabler={() => setSourceModalOpen(true)}
      />

      <SourceEnablerModal
        open={sourceModalOpen}
        activeClusterId={activeClusterId}
        disclaimerAlreadyAccepted={Boolean(workspace.settings.disclaimerAcceptedAt)}
        onAcceptDisclaimer={() =>
          setWorkspace((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              disclaimerAcceptedAt:
                prev.settings.disclaimerAcceptedAt || new Date().toISOString(),
            },
          }))
        }
        onClose={() => setSourceModalOpen(false)}
        onCreateTrack={(newTrack, linkedFolder) => {
          if (linkedFolder) {
            setHandlesByTrack((prev) => ({
              ...prev,
              [newTrack.id]: linkedFolder.handle,
            }));
            if (linkedFolder.files.size > 0) {
              setFilesByTrack((prev) => ({
                ...prev,
                [newTrack.id]: linkedFolder.files,
              }));
            }
            saveDirectoryHandle(newTrack.id, linkedFolder.handle).catch(() => {});
          }
          setWorkspace((prev) => ({
            ...prev,
            tracks: [newTrack, ...prev.tracks],
            dirtySinceExport: true,
            lastSavedAt: new Date().toISOString(),
          }));
          setActiveTrackId(newTrack.id);
          showNotice(linkedFolder?.notice || `Opened track "${newTrack.title}".`);
        }}
      />

      <VaultModal
        open={vaultModalOpen}
        savedUsername={workspace.settings.vaultUsername}
        session={vaultSession}
        onClose={() => setVaultModalOpen(false)}
        onRegisterVault={handleRegisterVault}
        onUnlockAndPull={handleUnlockAndPull}
        onPushNow={async () => {
          if (vaultSession) await pushToVault(vaultSession, workspace, false);
        }}
        onPullNow={handlePullConnected}
        onDisconnectLocal={() => {
          setVaultSession(null);
          showNotice("Vault session locked on this device.");
        }}
        onDeleteServerVault={handleDeleteServerVault}
      />

      {toast && (
        <div
          role="status"
          className="animate-in-soft fixed bottom-5 right-5 z-50 rounded-lg border bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
