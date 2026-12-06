export interface TranscriptCue {
  startSec: number;
  endSec: number;
  text: string;
}

function parseTimecode(raw: string): number {
  const cleaned = raw.trim().replace(",", ".");
  const parts = cleaned.split(":");
  if (parts.length === 3) {
    return (
      Number(parts[0]) * 3600 +
      Number(parts[1]) * 60 +
      Number.parseFloat(parts[2])
    );
  }
  if (parts.length === 2) {
    return Number(parts[0]) * 60 + Number.parseFloat(parts[1]);
  }
  return 0;
}

export function parseVttOrSrt(content: string): TranscriptCue[] {
  const blocks = content
    .replace(/\r\n/g, "\n")
    .replace(/^WEBVTT[^\n]*\n+/, "")
    .split(/\n{2,}/);

  const cues: TranscriptCue[] = [];

  for (const block of blocks) {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    const arrowIdx = lines.findIndex((l) => l.includes("-->"));
    if (arrowIdx < 0) continue;

    const timeLine = lines[arrowIdx];
    const [startRaw, endPart] = timeLine.split("-->");
    const endRaw = (endPart || "").trim().split(/\s+/)[0] || "";
    const startSec = parseTimecode(startRaw);
    const endSec = parseTimecode(endRaw);

    if (!Number.isFinite(startSec)) continue;

    // Strip inline VTT tags like <00:00:01.200><c>word</c>
    const rawText = lines
      .slice(arrowIdx + 1)
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();

    if (!rawText) continue;

    // Deduplicate rolling YouTube auto-captions when identical to previous cue
    const prev = cues[cues.length - 1];
    if (prev && prev.text === rawText) {
      prev.endSec = Math.max(prev.endSec, endSec);
      continue;
    }

    cues.push({
      startSec: Math.floor(startSec),
      endSec: Math.ceil(endSec || startSec + 2),
      text: rawText,
    });
  }

  return cues;
}
