import { NextResponse } from "next/server";
import { getPublicPlatformStats } from "@/lib/server-db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(getPublicPlatformStats());
  } catch {
    return NextResponse.json({
      totalUsers: 0,
      vaultUsers: 0,
      localOnlyUsers: 0,
      vaultAdoptionPct: 0,
      activeLast30Days: 0,
      totalTracks: 0,
      totalClusters: 0,
      totalSources: 0,
      completedSources: 0,
      completionRatePct: 0,
      sourcesByKind: { video: 0, pdf: 0, audio: 0, markdown: 0 },
      inviteRequired: false,
    });
  }
}
