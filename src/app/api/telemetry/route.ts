import { type NextRequest, NextResponse } from "next/server";
import { recordWorkspaceTelemetry } from "@/lib/server-db";

export const dynamic = "force-dynamic";

// shortcut: single-node in-memory sliding-window rate limiter, move to Redis if running multiple replicas
const telemetryHitsByIp = new Map<string, number[]>();
function allowTelemetry(ip: string): boolean {
  const now = Date.now();
  const prev = (telemetryHitsByIp.get(ip) || []).filter((t) => now - t < 60_000);
  if (prev.length >= 30) {
    telemetryHitsByIp.set(ip, prev);
    return false;
  }
  prev.push(now);
  telemetryHitsByIp.set(ip, prev);
  if (telemetryHitsByIp.size > 2000) {
    for (const [k, times] of telemetryHitsByIp.entries()) {
      if (times.every((t) => now - t >= 60_000)) telemetryHitsByIp.delete(k);
    }
  }
  return true;
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";

  if (!allowTelemetry(ip)) {
    return NextResponse.json({ error: "Too many telemetry updates." }, { status: 429 });
  }

  try {
    const raw = await req.text();
    if (raw.length > 4096) {
      return NextResponse.json({ error: "Payload too large." }, { status: 413 });
    }
    const body = JSON.parse(raw) as Record<string, unknown>;
    recordWorkspaceTelemetry({
      clientId: String(body.clientId || ""),
      vaultLinked: Boolean(body.vaultLinked),
      trackCount: Number(body.trackCount || 0),
      clusterCount: Number(body.clusterCount || 0),
      sourceCount: Number(body.sourceCount || 0),
      completedSourceCount: Number(body.completedSourceCount || 0),
      videoCount: Number(body.videoCount || 0),
      pdfCount: Number(body.pdfCount || 0),
      audioCount: Number(body.audioCount || 0),
      markdownCount: Number(body.markdownCount || 0),
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Telemetry rejected." },
      { status: 400 }
    );
  }
}
