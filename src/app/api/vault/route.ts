import { type NextRequest, NextResponse } from "next/server";
import {
  deleteVaultAccount,
  pullVaultAccount,
  pushVaultAccount,
  registerVaultAccount,
} from "@/lib/server-db";

export const dynamic = "force-dynamic";

// shortcut: single-node in-memory sliding-window rate limiter, move to Redis if running multiple replicas
const hitsByIp = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 20;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = (hitsByIp.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (prev.length >= MAX_REQUESTS_PER_WINDOW) {
    hitsByIp.set(ip, prev);
    return false;
  }
  prev.push(now);
  hitsByIp.set(ip, prev);
  if (hitsByIp.size > 2000) {
    for (const [key, times] of hitsByIp.entries()) {
      if (times.every((t) => now - t >= WINDOW_MS)) hitsByIp.delete(key);
    }
  }
  return true;
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";

  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  let body: Record<string, unknown>;
  try {
    const rawText = await req.text();
    if (rawText.length > 3_800_000) {
      return NextResponse.json(
        { error: "Encrypted payload exceeds the 2.5 MB limit." },
        { status: 413 }
      );
    }
    body = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const action = String(body.action || "");
  const username = String(body.username || "");
  const authToken = String(body.authToken || "");

  try {
    if (action === "register") {
      const result = registerVaultAccount({
        username,
        authToken,
        ciphertext: String(body.ciphertext || ""),
        iv: String(body.iv || ""),
        stats: (body.stats as Record<string, number>) || {},
        inviteCode: typeof body.inviteCode === "string" ? body.inviteCode : undefined,
      });
      return NextResponse.json({ ok: true, ...result }, { status: 201 });
    }

    if (action === "pull") {
      const result = pullVaultAccount({ username, authToken });
      return NextResponse.json({ ok: true, ...result });
    }

    if (action === "push") {
      const result = pushVaultAccount({
        username,
        authToken,
        ciphertext: String(body.ciphertext || ""),
        iv: String(body.iv || ""),
        stats: (body.stats as Record<string, number>) || {},
      });
      return NextResponse.json({ ok: true, ...result });
    }

    if (action === "delete") {
      deleteVaultAccount({ username, authToken });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown vault action." }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Vault request failed.";
    const status =
      message.includes("Invalid username or passcode") ||
      message.includes("invite code")
        ? 401
        : message.includes("already taken")
          ? 409
          : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
