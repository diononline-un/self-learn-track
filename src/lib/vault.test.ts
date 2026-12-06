import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
import {
  decryptVaultJson,
  deriveVaultCredentials,
  encryptVaultJson,
} from "./vault-crypto.ts";
import {
  deleteVaultAccount,
  getPublicPlatformStats,
  getVaultDb,
  pullVaultAccount,
  pushVaultAccount,
  recordWorkspaceTelemetry,
  registerVaultAccount,
} from "./server-db.ts";
import { buildScriptForSource } from "./sources.ts";

test("WebCrypto derive + AES-256-GCM encrypt/decrypt roundtrip and wrong passcode rejection", async () => {
  const creds = await deriveVaultCredentials("Dion_01", "correct-horse-battery");
  assert.equal(creds.username, "dion_01");

  const secretPayload = JSON.stringify({ tracks: [{ title: "AI Crash Course" }] });
  const encrypted = await encryptVaultJson(secretPayload, creds.encryptionKey);
  assert.notEqual(encrypted.ciphertext, secretPayload);

  const decrypted = await decryptVaultJson(
    encrypted.ciphertext,
    encrypted.iv,
    creds.encryptionKey
  );
  assert.equal(decrypted, secretPayload);

  const wrongCreds = await deriveVaultCredentials("Dion_01", "wrong-passcode-123");
  await assert.rejects(() =>
    decryptVaultJson(encrypted.ciphertext, encrypted.iv, wrongCreds.encryptionKey)
  );
});

test("SQLite Zero-Knowledge Vault + Local/Vault telemetry split and completion rate", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "tracklocal-vault-test-"));
  const dbPath = path.join(tmpDir, "test.sqlite");
  const db = getVaultDb(dbPath);

  // 1 local-only user + 1 vault-synced user -> 2 total users, 50% vault adoption
  recordWorkspaceTelemetry(
    {
      clientId: "ws_local_user_0001",
      vaultLinked: false,
      trackCount: 1,
      clusterCount: 2,
      sourceCount: 60,
      completedSourceCount: 30,
      videoCount: 50,
      pdfCount: 10,
      audioCount: 0,
      markdownCount: 0,
    },
    db
  );

  recordWorkspaceTelemetry(
    {
      clientId: "ws_vault_user_0002",
      vaultLinked: true,
      trackCount: 2,
      clusterCount: 4,
      sourceCount: 40,
      completedSourceCount: 20,
      videoCount: 20,
      pdfCount: 20,
      audioCount: 0,
      markdownCount: 0,
    },
    db
  );

  process.env.TRACKLOCAL_INVITE_CODES = "VIP-2026";
  const creds = await deriveVaultCredentials("researcher", "super-secret-pass");
  const enc1 = await encryptVaultJson('{"tracks":[]}', creds.encryptionKey);

  assert.throws(() =>
    registerVaultAccount(
      {
        username: creds.username,
        authToken: creds.authToken,
        ciphertext: enc1.ciphertext,
        iv: enc1.iv,
        stats: { trackCount: 2, completedItemsCount: 20, totalItemsCount: 40 },
        inviteCode: "WRONG",
      },
      db
    )
  );

  const reg = registerVaultAccount(
    {
      username: creds.username,
      authToken: creds.authToken,
      ciphertext: enc1.ciphertext,
      iv: enc1.iv,
      stats: { trackCount: 2, clusterCount: 4, completedItemsCount: 20, totalItemsCount: 40 },
      inviteCode: "VIP-2026",
    },
    db
  );
  assert.equal(reg.version, 1);

  const pulled = pullVaultAccount(
    { username: creds.username, authToken: creds.authToken },
    db
  );
  assert.equal(pulled.ciphertext, enc1.ciphertext);

  const enc2 = await encryptVaultJson('{"tracks":[1]}', creds.encryptionKey);
  const pushed = pushVaultAccount(
    {
      username: creds.username,
      authToken: creds.authToken,
      ciphertext: enc2.ciphertext,
      iv: enc2.iv,
      stats: { trackCount: 2, clusterCount: 4, completedItemsCount: 20, totalItemsCount: 40 },
    },
    db
  );
  assert.equal(pushed.version, 2);

  const stats = getPublicPlatformStats(db);
  assert.equal(stats.totalUsers, 2);
  assert.equal(stats.vaultUsers, 1);
  assert.equal(stats.localOnlyUsers, 1);
  assert.equal(stats.vaultAdoptionPct, 50);
  assert.equal(stats.totalTracks, 3); // 1 local + 2 vault (not double-counted!)
  assert.equal(stats.totalSources, 100); // 60 local + 40 vault
  assert.equal(stats.completedSources, 50); // 30 local + 20 vault -> 50%
  assert.equal(stats.completionRatePct, 50);
  assert.equal(stats.sourcesByKind.video, 70);
  assert.equal(stats.sourcesByKind.pdf, 30);
  assert.equal(stats.inviteRequired, true);

  deleteVaultAccount({ username: creds.username, authToken: creds.authToken }, db);
  assert.equal(getPublicPlatformStats(db).vaultUsers, 0);

  delete process.env.TRACKLOCAL_INVITE_CODES;
  db.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("Generated Python PDF Harvester script executes end-to-end against an HTTP page", async () => {
  const srv = http.createServer((req, res) => {
    if (req.url === "/paper-one.pdf") {
      res.writeHead(200, { "Content-Type": "application/pdf" });
      res.end("%PDF-1.4 dummy study");
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end('<a href="/paper-one.pdf">Study 1</a><a href="/other.html">Ignore</a>');
  });

  await new Promise<void>((resolve) => srv.listen(0, "127.0.0.1", resolve));
  const port = (srv.address() as { port: number }).port;

  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), "tl-py-test-"));
  try {
    const generated = buildScriptForSource({
      platform: "pdf-page",
      rawUrl: `http://127.0.0.1:${port}/`,
      folderSlug: "seminar-pdfs",
      title: "Seminar PDFs",
    });
    // Avoid 0.8s rate-limit sleep in unit test
    const fastScript = generated.script.replace("time.sleep(0.8)", "pass");
    const scriptFile = path.join(tmpHome, generated.fileName);
    fs.writeFileSync(scriptFile, fastScript);

    await execFileAsync("python3", [scriptFile], {
      env: { ...process.env, HOME: tmpHome },
    });

    const saved = fs.readdirSync(path.join(tmpHome, "Documents/LearnTrack/seminar-pdfs"));
    assert.deepEqual(saved, ["001_paper-one.pdf"]);
  } finally {
    srv.closeAllConnections();
    srv.close();
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }
});

test("SSRF guard rejects loopback, RFC1918, link-local, and IPv6-mapped private IPs", async () => {
  const { isPrivateOrReservedIp } = await import("./net-safety.ts");
  assert.equal(isPrivateOrReservedIp("127.0.0.1"), true);
  assert.equal(isPrivateOrReservedIp("10.0.0.5"), true);
  assert.equal(isPrivateOrReservedIp("172.20.1.9"), true);
  assert.equal(isPrivateOrReservedIp("192.168.178.30"), true);
  assert.equal(isPrivateOrReservedIp("169.254.169.254"), true);
  assert.equal(isPrivateOrReservedIp("::1"), true);
  assert.equal(isPrivateOrReservedIp("::ffff:127.0.0.1"), true);
  assert.equal(isPrivateOrReservedIp("fd00::1"), true);
  assert.equal(isPrivateOrReservedIp("93.184.216.34"), false);
  assert.equal(isPrivateOrReservedIp("2606:2800:220:1:248:1893:25c8:1946"), false);
});
