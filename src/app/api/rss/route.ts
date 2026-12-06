import dns from "node:dns/promises";
import net from "node:net";
import { type NextRequest, NextResponse } from "next/server";
import { isPrivateOrReservedIp } from "@/lib/net-safety";

export const dynamic = "force-dynamic";

const MAX_RSS_BYTES = 2_500_000;
const MAX_REDIRECTS = 3;

// shortcut: single-node in-memory sliding-window rate limiter, move to Redis if running multiple replicas
const rssHitsByIp = new Map<string, number[]>();
function allowRssRequest(ip: string): boolean {
  const now = Date.now();
  const prev = (rssHitsByIp.get(ip) || []).filter((t) => now - t < 60_000);
  if (prev.length >= 30) {
    rssHitsByIp.set(ip, prev);
    return false;
  }
  prev.push(now);
  rssHitsByIp.set(ip, prev);
  if (rssHitsByIp.size > 2000) {
    for (const [k, times] of rssHitsByIp.entries()) {
      if (times.every((t) => now - t >= 60_000)) rssHitsByIp.delete(k);
    }
  }
  return true;
}

async function assertSafePublicUrl(raw: string): Promise<URL> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error("Invalid RSS URL.");
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    throw new Error("Only http and https RSS URLs are allowed.");
  }
  if (u.username || u.password) {
    throw new Error("Credentials in RSS URLs are not allowed.");
  }

  const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new Error("Local hostnames are blocked.");
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error("Private or loopback IP addresses are blocked.");
    }
    return u;
  }

  const records = await dns.lookup(host, { all: true, verbatim: true });
  if (records.length === 0) {
    throw new Error("Could not resolve RSS hostname.");
  }
  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error("RSS hostname resolves to a private or reserved address.");
    }
  }
  return u;
}

async function readBoundedText(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("RSS_TOO_LARGE");
      }
      chunks.push(value);
    }
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder("utf-8").decode(merged);
}

export async function GET(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";

  if (!allowRssRequest(ip)) {
    return NextResponse.json(
      { error: "Too many RSS requests. Please wait a minute." },
      { status: 429 }
    );
  }

  let currentUrl = req.nextUrl.searchParams.get("url") || "";

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const validated = await assertSafePublicUrl(currentUrl);
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      const res = await fetch(validated.toString(), {
        signal: ctrl.signal,
        redirect: "manual",
        headers: {
          "User-Agent": "LearnTrack-RSS-Reader/1.0",
          Accept: "application/rss+xml, application/xml, text/xml, */*",
        },
      });
      clearTimeout(timer);

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location || hop === MAX_REDIRECTS) {
          return NextResponse.json(
            { error: "Too many or invalid RSS redirects." },
            { status: 502 }
          );
        }
        currentUrl = new URL(location, validated).toString();
        continue;
      }

      if (!res.ok) {
        return NextResponse.json(
          { error: `RSS upstream HTTP ${res.status}` },
          { status: 502 }
        );
      }

      const text = await readBoundedText(res, MAX_RSS_BYTES);
      return new NextResponse(text, {
        status: 200,
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    return NextResponse.json({ error: "RSS redirect limit reached." }, { status: 502 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to fetch RSS feed.";
    if (msg === "RSS_TOO_LARGE") {
      return NextResponse.json(
        { error: "RSS feed exceeds size limit." },
        { status: 413 }
      );
    }
    const isValidationError =
      msg.includes("Invalid") ||
      msg.includes("blocked") ||
      msg.includes("allowed") ||
      msg.includes("private");
    return NextResponse.json(
      { error: msg },
      { status: isValidationError ? 400 : 502 }
    );
  }
}
