"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Cloud,
  CloudDownload,
  CloudUpload,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";

export interface ActiveVaultSession {
  username: string;
  authToken: string;
  encryptionKey: CryptoKey;
  version?: number;
  lastSyncedAt?: string;
}

interface VaultModalProps {
  open: boolean;
  savedUsername?: string;
  session: ActiveVaultSession | null;
  onClose: () => void;
  onRegisterVault: (opts: {
    username: string;
    passcode: string;
    inviteCode?: string;
  }) => Promise<void>;
  onUnlockAndPull: (opts: {
    username: string;
    passcode: string;
    mergeMode: "merge" | "replace";
  }) => Promise<void>;
  onPushNow: () => Promise<void>;
  onPullNow: (mergeMode: "merge" | "replace") => Promise<void>;
  onDisconnectLocal: () => void;
  onDeleteServerVault: () => Promise<void>;
}

export function VaultModal({
  open,
  savedUsername,
  session,
  onClose,
  onRegisterVault,
  onUnlockAndPull,
  onPushNow,
  onPullNow,
  onDisconnectLocal,
  onDeleteServerVault,
}: VaultModalProps) {
  const [mode, setMode] = useState<"login" | "register">(
    savedUsername ? "login" : "register"
  );
  const [username, setUsername] = useState(savedUsername || "");
  const [passcode, setPasscode] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [mergeMode, setMergeMode] = useState<"merge" | "replace">("merge");
  const [inviteRequired, setInviteRequired] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (savedUsername) {
      setUsername(savedUsername);
      setMode("login");
    }
  }, [savedUsername]);

  useEffect(() => {
    if (!open) return;
    fetch("/api/stats")
      .then((r) => r.json())
      .then((d) => setInviteRequired(Boolean(d?.inviteRequired)))
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === "register") {
        await onRegisterVault({ username, passcode, inviteCode });
      } else {
        await onUnlockAndPull({ username, passcode, mergeMode });
      }
      setPasscode("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Vault operation failed.");
    } finally {
      setBusy(false);
    }
  };

  const runConnectedAction = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sync failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vault-modal-title"
    >
      <div className="surface-card animate-in-soft flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b px-6 py-4">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono-num text-xs text-[var(--fg-subtle)]">
              <Lock className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Zero-knowledge sync vault</span>
            </p>
            <h2 id="vault-modal-title" className="mt-0.5 text-lg font-semibold">
              {session
                ? `Connected as @${session.username}`
                : "Mirror your workspace JSON across devices"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-ghost inline-flex min-h-8 min-w-8 items-center justify-center p-1.5"
            aria-label="Close sync vault dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-6 space-y-4 text-sm">
          {session ? (
            <>
              <div className="rounded-md bg-[var(--bg-muted)] p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--success)]">
                    <Cloud className="h-4 w-4" />
                    <span>Active E2E session (@{session.username})</span>
                  </span>
                  {session.version && (
                    <span className="font-mono-num text-[var(--fg-subtle)]">
                      Rev #{session.version}
                    </span>
                  )}
                </div>
                <p className="text-[var(--fg-muted)]">
                  Changes to tracks, clusters, and notes are encrypted locally via{" "}
                  <code>AES-256-GCM</code> before leaving your browser. Local media files
                  always stay on disk.
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-md bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runConnectedAction(onPushNow)}
                  className="btn-primary inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold disabled:opacity-40"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CloudUpload className="h-4 w-4" />
                  )}
                  <span>Push mirror now</span>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runConnectedAction(() => onPullNow("merge"))}
                  className="btn-ghost inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold disabled:opacity-40"
                >
                  <CloudDownload className="h-4 w-4" />
                  <span>Pull &amp; merge from server</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    onDisconnectLocal();
                    onClose();
                  }}
                  className="btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Lock session on this device</span>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runConnectedAction(async () => {
                      if (
                        window.confirm(
                          "Permanently delete your encrypted mirror from the server? Your local browser data will remain untouched."
                        )
                      ) {
                        await onDeleteServerVault();
                        onClose();
                      }
                    })
                  }
                  className="inline-flex min-h-8 items-center gap-1 px-2 text-[var(--danger)] hover:opacity-80"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete server mirror (GDPR)</span>
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 rounded-md bg-[var(--bg-muted)] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                  className={`min-h-8 rounded-md py-1.5 font-semibold transition-colors ${
                    mode === "login"
                      ? "bg-[var(--bg-elevated)] text-[var(--fg)]"
                      : "text-[var(--fg-muted)]"
                  }`}
                >
                  Load existing vault
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError(null);
                  }}
                  className={`min-h-8 rounded-md py-1.5 font-semibold transition-colors ${
                    mode === "register"
                      ? "bg-[var(--bg-elevated)] text-[var(--fg)]"
                      : "text-[var(--fg-muted)]"
                  }`}
                >
                  Create new vault
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--fg-muted)]">
                    Username (handle)
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. dion"
                    className="mt-1 min-h-9 w-full rounded-md border bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--fg-muted)]">
                    Passcode (min. 8 chars · decrypts locally in your browser)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete={
                      mode === "register" ? "new-password" : "current-password"
                    }
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="••••••••••••"
                    className="mt-1 min-h-9 w-full rounded-md border bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)]"
                  />
                </div>

                {mode === "register" && inviteRequired && (
                  <div>
                    <label className="block text-xs font-medium text-[var(--fg-muted)]">
                      Invite code (required on this instance)
                    </label>
                    <input
                      type="text"
                      required
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                      placeholder="Enter invite code"
                      className="mt-1 min-h-9 w-full rounded-md border bg-[var(--bg)] px-3 py-2 font-mono-num text-sm text-[var(--fg)]"
                    />
                  </div>
                )}

                {mode === "login" && (
                  <div>
                    <label className="block text-xs font-medium text-[var(--fg-muted)]">
                      When loading onto this device:
                    </label>
                    <select
                      value={mergeMode}
                      onChange={(e) =>
                        setMergeMode(e.target.value as "merge" | "replace")
                      }
                      className="mt-1 min-h-8 w-full rounded-md border bg-[var(--bg)] px-3 py-1.5 text-xs text-[var(--fg)]"
                    >
                      <option value="merge">
                        Merge with existing local tracks (recommended)
                      </option>
                      <option value="replace">
                        Replace local browser state with server mirror
                      </option>
                    </select>
                  </div>
                )}
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-md bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex items-start gap-2 rounded-md bg-[var(--bg-muted)] p-3 text-xs leading-relaxed text-[var(--fg-muted)]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" />
                <span>
                  <strong>No email · No password reset:</strong> LearnTrack is free of
                  charge and never collects an email address. Your passcode derives your{" "}
                  <code>AES-256-GCM</code> key locally via{" "}
                  <code>PBKDF2 (210,000 rounds)</code>. Keep your passcode and{" "}
                  <code>.track.json</code> exports safe — lost passcodes cannot be
                  recovered.
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-ghost px-3.5 py-2 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold disabled:opacity-40"
                >
                  {busy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <KeyRound className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {mode === "register" ? "Create encrypted vault" : "Decrypt & sync"}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
