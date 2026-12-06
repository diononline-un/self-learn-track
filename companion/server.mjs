#!/usr/bin/env node
/**
 * LearnTrack — Optional Local Companion Server (127.0.0.1:4317)
 * Runs ONLY on the user's own machine. Never expose publicly.
 * Zero external dependencies (Node.js stdlib only).
 */
import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { EventEmitter } from "node:events";

const HOST = "127.0.0.1";
const PORT = Number(
  process.env.LEARNTRACK_COMPANION_PORT ||
    process.env.TRACKLOCAL_COMPANION_PORT ||
    4317
);
const HOME = os.homedir();
const VIDEOS_BASE = path.join(HOME, "Videos");
const DOCS_BASE = path.join(HOME, "Documents", "LearnTrack");

const BROWSER_UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function hasBinary(bin) {
  try {
    execFileSync("which", [bin], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function isSafePublicHttpUrl(raw) {
  try {
    const str = String(raw || "").trim();
    if (!str || str.startsWith("-")) return false;
    const u = new URL(str);
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    if (u.username || u.password) return false;
    const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host === "::" ||
      host.startsWith("::ffff:127.") ||
      host.startsWith("::ffff:10.") ||
      host.startsWith("::ffff:192.168.") ||
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      host.startsWith("fe80") ||
      host.startsWith("169.254.") ||
      host.startsWith("127.") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function safeSlug(input) {
  const cleaned = String(input || "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return cleaned || "track";
}

function resolveSafeTargetDir(baseDir, slug) {
  const resolvedBase = path.resolve(baseDir);
  const target = path.resolve(resolvedBase, safeSlug(slug));
  if (!target.startsWith(resolvedBase + path.sep)) {
    throw new Error("Invalid target directory.");
  }
  return target;
}

const EXTRA_ORIGINS = new Set(
  String(process.env.LEARNTRACK_ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
);

function isAllowedOrigin(origin) {
  if (!origin) return true; // Non-browser curl/CLI on localhost
  if (
    origin === "https://learntrack.diononline.de" ||
    EXTRA_ORIGINS.has(origin) ||
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
  ) {
    return true;
  }
  return false;
}

function isAllowedHostHeader(hostHeader) {
  if (!hostHeader) return false;
  return /^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(hostHeader.trim());
}

function setCors(req, res) {
  const origin = req.headers.origin;
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

async function readJsonBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 2 * 1024 * 1024) throw new Error("Payload exceeds 2 MB limit.");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf-8") || "{}");
}

function execArgs(bin, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { cwd, shell: false });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(stderr.trim() || `${bin} exited with ${code}`));
    });
  });
}

// Active Jobs Registry
const jobs = new Map();
const jobEvents = new EventEmitter();
jobEvents.setMaxListeners(100);

function emitJobUpdate(job) {
  jobEvents.emit(`job:${job.id}`, job);
}

async function verifyWithFfprobe(filePath) {
  if (!hasBinary("ffprobe")) return { ok: true, durationSec: 0 };
  try {
    const { stdout } = await execArgs(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration:stream=codec_type",
        "-of",
        "json",
        filePath,
      ],
      path.dirname(filePath)
    );
    const parsed = JSON.parse(stdout);
    const dur = Math.round(Number.parseFloat(parsed?.format?.duration || "0") || 0);
    const streams = Array.isArray(parsed?.streams) ? parsed.streams : [];
    return {
      ok: dur > 0 || streams.length > 0,
      durationSec: dur,
    };
  } catch {
    return { ok: true, durationSec: 0 };
  }
}

async function rebuildM3u8Playlist(targetDir, slug, playlistTitle) {
  const entries = await fsp.readdir(targetDir);
  const mp4s = entries
    .filter((f) => /\.(mp4|webm|mkv|m4v)$/i.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (mp4s.length === 0) return null;

  const lines = ["#EXTM3U", `#PLAYLIST:${playlistTitle}`];
  for (const file of mp4s) {
    const probe = await verifyWithFfprobe(path.join(targetDir, file));
    const stem = file.replace(/\.(mp4|webm|mkv|m4v)$/i, "");
    lines.push(`#EXTINF:${probe.durationSec},${stem}`);
    lines.push(file);
  }
  const m3uName = `${slug}.m3u8`;
  await fsp.writeFile(path.join(targetDir, m3uName), lines.join("\n") + "\n", "utf-8");
  return m3uName;
}

async function runJob(job, retryOnly = false) {
  job.status = "running";
  emitJobUpdate(job);

  await fsp.mkdir(path.join(job.targetDir, ".metadata"), { recursive: true });

  const formatSelector =
    job.quality === "1080p-av1"
      ? "bv*[height<=1080][vcodec^=av01]+ba[ext=m4a]/bv*+ba/b"
      : job.quality === "720p-h264"
        ? "bv*[height<=720][vcodec^=avc1]+ba[ext=m4a]/bv*[height<=720]+ba/b"
        : "bv*[height<=1080][vcodec^=avc1]+ba[ext=m4a]/bv*+ba/b";

  for (const part of job.parts) {
    if (retryOnly && part.status !== "failed") continue;
    if (part.status === "done") continue;

    part.status = "downloading";
    part.progressPct = 0;
    part.error = null;
    emitJobUpdate(job);

    try {
      if (job.platform === "bilibili" || job.platform === "youtube") {
        if (!hasBinary("yt-dlp")) {
          throw new Error("yt-dlp is not installed locally.");
        }
        const targetMediaUrl = part.sourceUrl || job.sourceUrl;
        if (!isSafePublicHttpUrl(targetMediaUrl)) {
          throw new Error("Invalid or blocked media URL.");
        }
        const outTemplate = `${String(part.index).padStart(3, "0")} ${part.cleanTitle}.%(ext)s`;
        const args = [
          "--newline",
          "--download-archive",
          path.join(job.targetDir, ".metadata", "archive.txt"),
          "-f",
          formatSelector,
          "--merge-output-format",
          "mp4",
          "--embed-metadata",
          "--no-mtime",
          "--retries",
          "5",
          "-o",
          outTemplate,
        ];

        if (job.platform === "bilibili") {
          // Crucial HTTP 567/403 fix from BILIBILI-DOWNLOAD-SPEC.md
          args.push("--http-chunk-size", "10M");
        } else if (job.platform === "youtube") {
          args.push(
            "--write-subs",
            "--write-auto-subs",
            "--sub-langs",
            "de.*,en.*",
            "--sub-format",
            "vtt"
          );
        }

        if (job.totalParts > 1 && part.sourceUrl === job.sourceUrl) {
          args.push("--playlist-items", String(part.index));
        }

        args.push("--", targetMediaUrl);

        await new Promise((resolve, reject) => {
          const proc = spawn("yt-dlp", args, { cwd: job.targetDir, shell: false });
          let errTail = "";
          proc.stdout.on("data", (chunk) => {
            const line = chunk.toString();
            const pctMatch = line.match(/\[download\]\s+(\d+(?:\.\d+)?)%/);
            if (pctMatch) {
              part.progressPct = Math.min(99, Math.round(Number(pctMatch[1])));
              emitJobUpdate(job);
            }
          });
          proc.stderr.on("data", (chunk) => {
            errTail = (errTail + chunk.toString()).slice(-500);
          });
          proc.on("error", reject);
          proc.on("close", (code) => {
            if (code === 0) resolve();
            else reject(new Error(errTail.trim() || `yt-dlp Code ${code}`));
          });
        });

        // Locate output file matching prefix
        const dirFiles = await fsp.readdir(job.targetDir);
        const prefix = `${String(part.index).padStart(3, "0")} `;
        const produced = dirFiles.find(
          (f) => f.startsWith(prefix) && /\.(mp4|webm|mkv|m4v)$/i.test(f)
        );
        if (produced) {
          part.fileName = produced;
          part.status = "verifying";
          emitJobUpdate(job);
          const check = await verifyWithFfprobe(path.join(job.targetDir, produced));
          if (!check.ok) throw new Error("ffprobe integrity check failed.");
          if (check.durationSec > 0) part.durationSec = check.durationSec;
        }
      } else if (part.directUrl) {
        if (!isSafePublicHttpUrl(part.directUrl)) {
          throw new Error("Invalid or blocked source URL.");
        }
        const destPath = path.join(job.targetDir, path.basename(part.fileName));
        const res = await fetch(part.directUrl, {
          headers: { "User-Agent": BROWSER_UA },
        });
        if (!res.ok || !res.body) {
          throw new Error(`HTTP ${res.status}`);
        }
        const totalBytes = Number(res.headers.get("content-length") || 0);
        let received = 0;
        const fileStream = fs.createWriteStream(destPath);
        for await (const chunk of res.body) {
          received += chunk.length;
          fileStream.write(chunk);
          if (totalBytes > 0) {
            part.progressPct = Math.min(99, Math.round((received / totalBytes) * 100));
            emitJobUpdate(job);
          }
        }
        fileStream.end();
      } else {
        throw new Error("No direct Open-Access link available (place file manually in folder).");
      }

      part.progressPct = 100;
      part.status = "done";
      emitJobUpdate(job);

      // Polite pause between parts against CDN rate limits
      await new Promise((r) => setTimeout(r, 650));
    } catch (err) {
      part.status = "failed";
      part.error = err instanceof Error ? err.message : String(err);
      emitJobUpdate(job);
    }
  }

  if (job.platform === "bilibili" || job.platform === "youtube") {
    job.playlistFile = await rebuildM3u8Playlist(job.targetDir, job.slug, job.title);
  }

  const anyFailed = job.parts.some((p) => p.status === "failed");
  job.status = anyFailed ? "completed_with_errors" : "done";
  emitJobUpdate(job);
}

async function previewSource({ platform, url }) {
  if (!isSafePublicHttpUrl(url)) {
    throw new Error("Please provide a valid public http(s) URL.");
  }

  if (platform === "bilibili") {
    const m = url.match(/\b(BV[0-9A-Za-z]{10})\b/);
    if (!m) throw new Error("No Bilibili BVID (BV...) found in URL.");
    const bvid = m[1];

    // Fetch guest session cookies first so Bilibili's anti-bot gate returns JSON instead of HTML
    let cookieHeader = "";
    try {
      const pageRes = await fetch(`https://www.bilibili.com/video/${bvid}/`, {
        headers: {
          "User-Agent": BROWSER_UA,
          Accept: "text/html,application/xhtml+xml",
        },
      });
      if (typeof pageRes.headers.getSetCookie === "function") {
        cookieHeader = pageRes.headers
          .getSetCookie()
          .map((c) => c.split(";")[0])
          .join("; ");
      }
    } catch {
      // Proceed without guest cookie if page preflight fails
    }

    const apiRes = await fetch(
      `https://api.bilibili.com/x/web-interface/view?bvid=${encodeURIComponent(bvid)}`,
      {
        headers: {
          "User-Agent": BROWSER_UA,
          Referer: `https://www.bilibili.com/video/${bvid}/`,
          Accept: "application/json, text/plain, */*",
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        },
      }
    );
    const text = await apiRes.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error("Bilibili API returned HTML instead of JSON (rate limit).");
    }
    const data = parsed?.data;
    if (!data || !Array.isArray(data.pages)) {
      throw new Error(parsed?.message || "Could not load Bilibili metadata.");
    }

    return {
      title: data.title || bvid,
      uploader: data.owner?.name,
      parts: data.pages.map((p, idx) => {
        const rawPart = String(p.part || `Part ${idx + 1}`).trim();
        const stripped = rawPart.replace(/^\d{1,4}[\s._-]+/, "").trim() || rawPart;
        const code = String(p.page || idx + 1).padStart(3, "0");
        return {
          index: p.page || idx + 1,
          code,
          title: stripped,
          fileName: `${code} ${stripped.replace(/[\\/:*?"<>|]/g, "_")}.mp4`,
          durationSec: Number(p.duration || 0),
          sourceUrl: `https://www.bilibili.com/video/${bvid}?p=${p.page || idx + 1}`,
        };
      }),
    };
  }

  if (platform === "youtube") {
    if (!hasBinary("yt-dlp")) {
      throw new Error("yt-dlp is not installed locally.");
    }
    const { stdout } = await execArgs(
      "yt-dlp",
      ["--flat-playlist", "-J", url],
      HOME
    );
    const info = JSON.parse(stdout);
    const entries = Array.isArray(info.entries) ? info.entries : [info];
    return {
      title: info.title || "YouTube Course",
      uploader: info.uploader || info.channel,
      parts: entries.map((e, idx) => {
        const code = String(idx + 1).padStart(3, "0");
        const t = String(e.title || `Video ${idx + 1}`).trim();
        const itemUrl = e.url?.startsWith("http")
          ? e.url
          : e.id
            ? `https://www.youtube.com/watch?v=${e.id}`
            : url;
        return {
          index: idx + 1,
          code,
          title: t,
          fileName: `${code} ${t.replace(/[\\/:*?"<>|]/g, "_")}.mp4`,
          durationSec: Math.round(Number(e.duration || 0)),
          sourceUrl: itemUrl,
        };
      }),
    };
  }

  if (platform === "pdf-page") {
    const res = await fetch(url, { headers: { "User-Agent": BROWSER_UA } });
    if (!res.ok) throw new Error(`Webpage responded with HTTP ${res.status}`);
    const html = await res.text();
    const hrefRegex = /href\s*=\s*["']([^"'#]+)["']/gi;
    const seen = new Set();
    const parts = [];
    let m;
    while ((m = hrefRegex.exec(html)) !== null) {
      try {
        const resolved = new URL(m[1], url).toString();
        const pathname = new URL(resolved).pathname.toLowerCase();
        if (
          (pathname.endsWith(".pdf") ||
            pathname.endsWith(".mp4") ||
            pathname.endsWith(".md")) &&
          !seen.has(resolved)
        ) {
          seen.add(resolved);
          const idx = parts.length + 1;
          const code = String(idx).padStart(3, "0");
          const rawBase = decodeURIComponent(path.basename(new URL(resolved).pathname));
          const safeBase = rawBase.replace(/[^A-Za-z0-9._ -]+/g, "_");
          parts.push({
            index: idx,
            code,
            title: rawBase.replace(/\.(pdf|mp4|md)$/i, ""),
            fileName: `${code}_${safeBase}`,
            durationSec: 0,
            directUrl: resolved,
          });
        }
      } catch {
        // Ignore malformed href
      }
    }
    if (parts.length === 0) {
      throw new Error("No direct .pdf, .mp4, or .md links found on this webpage.");
    }
    return {
      title: `Document Collection (${new URL(url).hostname})`,
      parts,
    };
  }

  throw new Error(`Unsupported preview platform: ${platform}`);
}

const server = http.createServer(async (req, res) => {
  if (!isAllowedHostHeader(req.headers.host)) {
    sendJson(res, 403, { error: "Forbidden Host header (DNS rebinding protection)." });
    return;
  }
  if (!isAllowedOrigin(req.headers.origin)) {
    sendJson(res, 403, { error: "Origin not permitted by local companion." });
    return;
  }
  setCors(req, res);
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || "/", `http://${HOST}:${PORT}`);
  const pathname = parsedUrl.pathname;

  try {
    if (req.method === "GET" && pathname === "/health") {
      sendJson(res, 200, {
        ok: true,
        service: "learntrack-companion",
        tools: {
          ytDlp: hasBinary("yt-dlp"),
          ffprobe: hasBinary("ffprobe"),
          git: hasBinary("git"),
        },
        videosBase: VIDEOS_BASE,
        docsBase: DOCS_BASE,
      });
      return;
    }

    if (req.method === "GET" && pathname === "/api/fetch-text") {
      const target = parsedUrl.searchParams.get("url") || "";
      if (!isSafePublicHttpUrl(target)) {
        sendJson(res, 400, { error: "Invalid public URL." });
        return;
      }
      const r = await fetch(target, {
        headers: { "User-Agent": BROWSER_UA },
        redirect: "follow",
      });
      const text = (await r.text()).slice(0, 2_500_000);
      res.writeHead(r.ok ? 200 : r.status, {
        "Content-Type": "text/plain; charset=utf-8",
      });
      res.end(text);
      return;
    }

    if (req.method === "POST" && pathname === "/api/preview") {
      const body = await readJsonBody(req);
      const result = await previewSource(body);
      sendJson(res, 200, result);
      return;
    }

    if (req.method === "POST" && pathname === "/api/jobs") {
      const body = await readJsonBody(req);
      if (!body.disclaimerAccepted) {
        sendJson(res, 400, {
          error: "Legal disclaimer must be accepted before starting a job.",
        });
        return;
      }

      const platform = String(body.platform || "bilibili");
      const slug = safeSlug(body.folderSlug || body.title || "track");
      const isVideoCourse = platform === "bilibili" || platform === "youtube";
      const targetDir = resolveSafeTargetDir(
        isVideoCourse ? VIDEOS_BASE : DOCS_BASE,
        slug
      );

      const rawParts = Array.isArray(body.parts) ? body.parts : [];
      if (rawParts.length === 0 && !body.sourceUrl) {
        sendJson(res, 400, { error: "No source URL or entries provided." });
        return;
      }

      const parts =
        rawParts.length > 0
          ? rawParts.map((p, idx) => ({
              index: idx + 1,
              title: String(p.title || `Teil ${idx + 1}`),
              cleanTitle: String(p.title || `Teil ${idx + 1}`)
                .replace(/[\\/:*?"<>|]/g, "_")
                .slice(0, 90),
              fileName: String(p.fileName || `${String(idx + 1).padStart(3, "0")}.mp4`),
              sourceUrl: p.sourceUrl ? String(p.sourceUrl) : undefined,
              directUrl: p.directUrl ? String(p.directUrl) : undefined,
              durationSec: Number(p.durationSec || 0),
              status: "pending",
              progressPct: 0,
              error: null,
            }))
          : [
              {
                index: 1,
                title: String(body.title || slug),
                cleanTitle: String(body.title || slug)
                  .replace(/[\\/:*?"<>|]/g, "_")
                  .slice(0, 90),
                fileName: `001_${slug}.mp4`,
                sourceUrl: String(body.sourceUrl),
                durationSec: 0,
                status: "pending",
                progressPct: 0,
                error: null,
              },
            ];

      const job = {
        id: `job_${Date.now().toString(36)}`,
        platform,
        slug,
        title: String(body.title || slug),
        sourceUrl: body.sourceUrl ? String(body.sourceUrl) : "",
        quality: body.quality || "1080p-h264",
        targetDir,
        totalParts: parts.length,
        status: "queued",
        parts,
        playlistFile: null,
      };

      jobs.set(job.id, job);
      runJob(job, false).catch(() => {});
      sendJson(res, 201, job);
      return;
    }

    const eventsMatch = pathname.match(/^\/api\/jobs\/([A-Za-z0-9_-]+)\/events$/);
    if (req.method === "GET" && eventsMatch) {
      const job = jobs.get(eventsMatch[1]);
      if (!job) {
        sendJson(res, 404, { error: "Job nicht gefunden" });
        return;
      }

      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });

      const sendSnapshot = (j) => {
        res.write(`data: ${JSON.stringify(j)}\n\n`);
      };
      sendSnapshot(job);

      const onUpdate = (updated) => sendSnapshot(updated);
      jobEvents.on(`job:${job.id}`, onUpdate);
      req.on("close", () => {
        jobEvents.off(`job:${job.id}`, onUpdate);
      });
      return;
    }

    const retryMatch = pathname.match(/^\/api\/jobs\/([A-Za-z0-9_-]+)\/retry$/);
    if (req.method === "POST" && retryMatch) {
      const job = jobs.get(retryMatch[1]);
      if (!job) {
        sendJson(res, 404, { error: "Job nicht gefunden" });
        return;
      }
      if (job.status !== "running") {
        runJob(job, true).catch(() => {});
      }
      sendJson(res, 200, job);
      return;
    }

    // HTTP Range Media Streaming (206 Partial Content as required by BILIBILI-DOWNLOAD-SPEC.md)
    if (req.method === "GET" && pathname === "/api/media") {
      const jobId = parsedUrl.searchParams.get("jobId") || "";
      const fileName = path.basename(parsedUrl.searchParams.get("file") || "");
      const job = jobs.get(jobId);
      if (!job || !fileName) {
        sendJson(res, 404, { error: "Datei nicht gefunden" });
        return;
      }
      const filePath = path.join(job.targetDir, fileName);
      const stat = await fsp.stat(filePath).catch(() => null);
      if (!stat || !stat.isFile()) {
        sendJson(res, 404, { error: "Datei noch nicht lokal vorhanden" });
        return;
      }

      const ext = path.extname(fileName).toLowerCase();
      const mime =
        ext === ".pdf"
          ? "application/pdf"
          : ext === ".mp3"
            ? "audio/mpeg"
            : ext === ".vtt"
              ? "text/vtt; charset=utf-8"
              : ext === ".md"
                ? "text/markdown; charset=utf-8"
                : "video/mp4";

      const range = req.headers.range;
      if (range) {
        const [startStr, endStr] = range.replace(/bytes=/, "").split("-");
        const start = Number.parseInt(startStr, 10) || 0;
        const end = endStr ? Number.parseInt(endStr, 10) : stat.size - 1;
        const chunkSize = end - start + 1;

        res.writeHead(206, {
          "Content-Range": `bytes ${start}-${end}/${stat.size}`,
          "Accept-Ranges": "bytes",
          "Content-Length": chunkSize,
          "Content-Type": mime,
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
      } else {
        res.writeHead(200, {
          "Accept-Ranges": "bytes",
          "Content-Length": stat.size,
          "Content-Type": mime,
        });
        fs.createReadStream(filePath).pipe(res);
      }
      return;
    }

    sendJson(res, 404, { error: "Unbekannter Endpunkt" });
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : "Interner Fehler im Companion",
    });
  }
});

server.listen(PORT, HOST, () => {
  console.log(
    `[LearnTrack Companion] Listening on http://${HOST}:${PORT} (localhost only)`
  );
  console.log(`  Videos base: ${VIDEOS_BASE}`);
  console.log(`  Docs base:   ${DOCS_BASE}`);
});
