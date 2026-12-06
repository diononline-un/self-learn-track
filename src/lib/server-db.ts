import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export interface VaultAnonymousStats {
  trackCount: number;
  clusterCount: number;
  completedItemsCount: number;
  totalItemsCount: number;
}

export interface WorkspaceTelemetryInput {
  clientId: string;
  vaultLinked: boolean;
  trackCount: number;
  clusterCount: number;
  sourceCount: number;
  completedSourceCount: number;
  videoCount: number;
  pdfCount: number;
  audioCount: number;
  markdownCount: number;
}

export interface PlatformPublicStats {
  totalUsers: number;
  vaultUsers: number;
  localOnlyUsers: number;
  vaultAdoptionPct: number;
  activeLast30Days: number;
  totalTracks: number;
  totalClusters: number;
  totalSources: number;
  completedSources: number;
  completionRatePct: number;
  sourcesByKind: {
    video: number;
    pdf: number;
    audio: number;
    markdown: number;
  };
  inviteRequired: boolean;
}

const MAX_CIPHERTEXT_CHARS = 3_400_000; // ~2.5 MB encrypted JSON limit per user

function clampStat(val: unknown, max = 5000): number {
  if (typeof val !== "number" || !Number.isFinite(val) || val < 0) return 0;
  return Math.min(max, Math.floor(val));
}

function configuredInviteCodes(): Set<string> {
  const raw =
    process.env.LEARNTRACK_INVITE_CODES || process.env.TRACKLOCAL_INVITE_CODES || "";
  const codes = raw
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);
  return new Set(codes);
}

export function isInviteCodeRequired(): boolean {
  return configuredInviteCodes().size > 0;
}

function hashAuthToken(authToken: string, saltHex: string): string {
  return crypto.scryptSync(authToken, saltHex, 32).toString("hex");
}

function verifyAuthToken(
  authToken: string,
  saltHex: string,
  expectedHashHex: string
): boolean {
  const computed = Buffer.from(hashAuthToken(authToken, saltHex), "hex");
  const expected = Buffer.from(expectedHashHex, "hex");
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

let singletonDb: DatabaseSync | null = null;
let singletonDbPath: string | null = null;

export function getVaultDb(customPath?: string): DatabaseSync {
  const resolvedPath =
    customPath ||
    process.env.LEARNTRACK_DB_PATH ||
    process.env.TRACKLOCAL_DB_PATH ||
    path.join(process.cwd(), "data", "learntrack.sqlite");

  if (singletonDb && singletonDbPath === resolvedPath) {
    return singletonDb;
  }

  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  const db = new DatabaseSync(resolvedPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS vault_users (
      username TEXT PRIMARY KEY,
      auth_salt TEXT NOT NULL,
      auth_hash TEXT NOT NULL,
      ciphertext TEXT NOT NULL,
      iv TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      track_count INTEGER NOT NULL DEFAULT 0,
      cluster_count INTEGER NOT NULL DEFAULT 0,
      completed_items_count INTEGER NOT NULL DEFAULT 0,
      total_items_count INTEGER NOT NULL DEFAULT 0,
      invite_code_used TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS workspace_telemetry (
      client_id TEXT PRIMARY KEY,
      vault_linked INTEGER NOT NULL DEFAULT 0,
      track_count INTEGER NOT NULL DEFAULT 0,
      cluster_count INTEGER NOT NULL DEFAULT 0,
      source_count INTEGER NOT NULL DEFAULT 0,
      completed_source_count INTEGER NOT NULL DEFAULT 0,
      video_count INTEGER NOT NULL DEFAULT 0,
      pdf_count INTEGER NOT NULL DEFAULT 0,
      audio_count INTEGER NOT NULL DEFAULT 0,
      markdown_count INTEGER NOT NULL DEFAULT 0,
      first_seen_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  if (!customPath) {
    singletonDb = db;
    singletonDbPath = resolvedPath;
  }
  return db;
}

export function recordWorkspaceTelemetry(
  input: WorkspaceTelemetryInput,
  db = getVaultDb()
): void {
  const clientId = String(input.clientId || "").trim();
  if (!/^ws_[a-zA-Z0-9_-]{8,64}$/.test(clientId)) {
    throw new Error("Invalid anonymous workspace clientId.");
  }

  const now = new Date().toISOString();
  const sourceCount = clampStat(input.sourceCount, 50000);
  const completedSourceCount = Math.min(
    sourceCount,
    clampStat(input.completedSourceCount, 50000)
  );

  db.prepare(
    `INSERT INTO workspace_telemetry (
      client_id, vault_linked, track_count, cluster_count,
      source_count, completed_source_count,
      video_count, pdf_count, audio_count, markdown_count,
      first_seen_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(client_id) DO UPDATE SET
      vault_linked = excluded.vault_linked,
      track_count = excluded.track_count,
      cluster_count = excluded.cluster_count,
      source_count = excluded.source_count,
      completed_source_count = excluded.completed_source_count,
      video_count = excluded.video_count,
      pdf_count = excluded.pdf_count,
      audio_count = excluded.audio_count,
      markdown_count = excluded.markdown_count,
      updated_at = excluded.updated_at`
  ).run(
    clientId,
    input.vaultLinked ? 1 : 0,
    clampStat(input.trackCount, 500),
    clampStat(input.clusterCount, 500),
    sourceCount,
    completedSourceCount,
    clampStat(input.videoCount, 50000),
    clampStat(input.pdfCount, 50000),
    clampStat(input.audioCount, 50000),
    clampStat(input.markdownCount, 50000),
    now,
    now
  );
}

export function getPublicPlatformStats(db = getVaultDb()): PlatformPublicStats {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400_000).toISOString();

  const vaultRow = db
    .prepare(
      `SELECT
        COUNT(*) AS vaultUsers,
        COALESCE(SUM(CASE WHEN updated_at >= ? THEN 1 ELSE 0 END), 0) AS vaultActive30d,
        COALESCE(SUM(track_count), 0) AS vaultTracks,
        COALESCE(SUM(cluster_count), 0) AS vaultClusters,
        COALESCE(SUM(completed_items_count), 0) AS vaultCompleted,
        COALESCE(SUM(total_items_count), 0) AS vaultSources
      FROM vault_users`
    )
    .get(thirtyDaysAgo) as Record<string, number>;

  // Sum local-only workspaces separately from vault_users so synced users are never double-counted
  const localRow = db
    .prepare(
      `SELECT
        COUNT(*) AS localOnlyCount,
        COALESCE(SUM(CASE WHEN updated_at >= ? THEN 1 ELSE 0 END), 0) AS localActive30d,
        COALESCE(SUM(track_count), 0) AS localTracks,
        COALESCE(SUM(cluster_count), 0) AS localClusters,
        COALESCE(SUM(completed_source_count), 0) AS localCompleted,
        COALESCE(SUM(source_count), 0) AS localSources
      FROM workspace_telemetry
      WHERE vault_linked = 0`
    )
    .get(thirtyDaysAgo) as Record<string, number>;

  const kindRow = db
    .prepare(
      `SELECT
        COALESCE(SUM(video_count), 0) AS video,
        COALESCE(SUM(pdf_count), 0) AS pdf,
        COALESCE(SUM(audio_count), 0) AS audio,
        COALESCE(SUM(markdown_count), 0) AS markdown
      FROM workspace_telemetry`
    )
    .get() as Record<string, number>;

  const vaultUsers = Number(vaultRow?.vaultUsers ?? 0);
  const localOnlyUsers = Number(localRow?.localOnlyCount ?? 0);
  const totalUsers = vaultUsers + localOnlyUsers;

  const totalTracks = Number(vaultRow?.vaultTracks ?? 0) + Number(localRow?.localTracks ?? 0);
  const totalClusters =
    Number(vaultRow?.vaultClusters ?? 0) + Number(localRow?.localClusters ?? 0);
  const totalSources =
    Number(vaultRow?.vaultSources ?? 0) + Number(localRow?.localSources ?? 0);
  const completedSources =
    Number(vaultRow?.vaultCompleted ?? 0) + Number(localRow?.localCompleted ?? 0);

  const vaultAdoptionPct =
    totalUsers > 0 ? Math.min(100, Math.round((vaultUsers / totalUsers) * 100)) : 0;
  const completionRatePct =
    totalSources > 0
      ? Math.min(100, Math.round((completedSources / totalSources) * 100))
      : 0;

  return {
    totalUsers,
    vaultUsers,
    localOnlyUsers,
    vaultAdoptionPct,
    activeLast30Days:
      Number(vaultRow?.vaultActive30d ?? 0) + Number(localRow?.localActive30d ?? 0),
    totalTracks,
    totalClusters,
    totalSources,
    completedSources,
    completionRatePct,
    sourcesByKind: {
      video: Number(kindRow?.video ?? 0),
      pdf: Number(kindRow?.pdf ?? 0),
      audio: Number(kindRow?.audio ?? 0),
      markdown: Number(kindRow?.markdown ?? 0),
    },
    inviteRequired: isInviteCodeRequired(),
  };
}

function validateVaultInputs(
  username: string,
  authToken: string,
  ciphertext?: string,
  iv?: string
) {
  if (!/^[a-z0-9][a-z0-9_-]{2,31}$/.test(username)) {
    throw new Error("Invalid username (3–32 chars: a-z, 0-9, -, _).");
  }
  if (!authToken || authToken.length < 20 || authToken.length > 128) {
    throw new Error("Invalid authentication token.");
  }
  if (ciphertext !== undefined) {
    if (!ciphertext || ciphertext.length > MAX_CIPHERTEXT_CHARS) {
      throw new Error("Encrypted vault mirror exceeds the 2.5 MB limit.");
    }
    if (!iv || iv.length < 12 || iv.length > 64) {
      throw new Error("Invalid initialization vector (IV).");
    }
  }
}

export function registerVaultAccount(
  input: {
    username: string;
    authToken: string;
    ciphertext: string;
    iv: string;
    stats: Partial<VaultAnonymousStats>;
    inviteCode?: string;
  },
  db = getVaultDb()
): { version: number; updatedAt: string } {
  const username = input.username.trim().toLowerCase();
  validateVaultInputs(username, input.authToken, input.ciphertext, input.iv);

  const validCodes = configuredInviteCodes();
  if (validCodes.size > 0) {
    const provided = (input.inviteCode || "").trim();
    if (!provided || !validCodes.has(provided)) {
      throw new Error("Valid invite code required.");
    }
  }

  const existing = db
    .prepare("SELECT username FROM vault_users WHERE username = ?")
    .get(username);
  if (existing) {
    throw new Error("This username is already taken.");
  }

  const saltHex = crypto.randomBytes(16).toString("hex");
  const hashHex = hashAuthToken(input.authToken, saltHex);
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO vault_users (
      username, auth_salt, auth_hash, ciphertext, iv, version,
      track_count, cluster_count, completed_items_count, total_items_count,
      invite_code_used, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    username,
    saltHex,
    hashHex,
    input.ciphertext,
    input.iv,
    clampStat(input.stats.trackCount, 500),
    clampStat(input.stats.clusterCount, 500),
    clampStat(input.stats.completedItemsCount, 50000),
    clampStat(input.stats.totalItemsCount, 50000),
    input.inviteCode?.trim() || null,
    now,
    now
  );

  return { version: 1, updatedAt: now };
}

export function pullVaultAccount(
  input: { username: string; authToken: string },
  db = getVaultDb()
): { ciphertext: string; iv: string; version: number; updatedAt: string } {
  const username = input.username.trim().toLowerCase();
  validateVaultInputs(username, input.authToken);

  const row = db
    .prepare(
      "SELECT auth_salt, auth_hash, ciphertext, iv, version, updated_at FROM vault_users WHERE username = ?"
    )
    .get(username) as
    | {
        auth_salt: string;
        auth_hash: string;
        ciphertext: string;
        iv: string;
        version: number;
        updated_at: string;
      }
    | undefined;

  if (!row || !verifyAuthToken(input.authToken, row.auth_salt, row.auth_hash)) {
    throw new Error("Invalid username or passcode.");
  }

  return {
    ciphertext: row.ciphertext,
    iv: row.iv,
    version: Number(row.version),
    updatedAt: row.updated_at,
  };
}

export function pushVaultAccount(
  input: {
    username: string;
    authToken: string;
    ciphertext: string;
    iv: string;
    stats: Partial<VaultAnonymousStats>;
  },
  db = getVaultDb()
): { version: number; updatedAt: string } {
  const username = input.username.trim().toLowerCase();
  validateVaultInputs(username, input.authToken, input.ciphertext, input.iv);

  const row = db
    .prepare("SELECT auth_salt, auth_hash, version FROM vault_users WHERE username = ?")
    .get(username) as
    | { auth_salt: string; auth_hash: string; version: number }
    | undefined;

  if (!row || !verifyAuthToken(input.authToken, row.auth_salt, row.auth_hash)) {
    throw new Error("Invalid username or passcode.");
  }

  const nextVersion = Number(row.version) + 1;
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE vault_users
     SET ciphertext = ?, iv = ?, version = ?,
         track_count = ?, cluster_count = ?,
         completed_items_count = ?, total_items_count = ?,
         updated_at = ?
     WHERE username = ?`
  ).run(
    input.ciphertext,
    input.iv,
    nextVersion,
    clampStat(input.stats.trackCount, 500),
    clampStat(input.stats.clusterCount, 500),
    clampStat(input.stats.completedItemsCount, 50000),
    clampStat(input.stats.totalItemsCount, 50000),
    now,
    username
  );

  return { version: nextVersion, updatedAt: now };
}

export function deleteVaultAccount(
  input: { username: string; authToken: string },
  db = getVaultDb()
): void {
  const username = input.username.trim().toLowerCase();
  validateVaultInputs(username, input.authToken);

  const row = db
    .prepare("SELECT auth_salt, auth_hash FROM vault_users WHERE username = ?")
    .get(username) as { auth_salt: string; auth_hash: string } | undefined;

  if (!row || !verifyAuthToken(input.authToken, row.auth_salt, row.auth_hash)) {
    throw new Error("Invalid username or passcode.");
  }

  db.prepare("DELETE FROM vault_users WHERE username = ?").run(username);
}
