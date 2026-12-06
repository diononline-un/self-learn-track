import type { CitationMeta, TrackItem } from "./types.ts";
import { slugify } from "./course-parser.ts";

export interface ParsedBibEntry {
  key: string;
  entryType: string;
  title: string;
  citation: CitationMeta;
  url?: string;
}

function cleanBibValue(val: string): string {
  return val
    .replace(/^[{"]+|["}]+$/g, "")
    .replace(/[{}]/g, "")
    .replace(/\\&/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseBibtex(content: string): ParsedBibEntry[] {
  const entries: ParsedBibEntry[] = [];
  const entryRegex = /@(\w+)\s*\{\s*([^,\s]+)\s*,([\s\S]*?)\n\s*\}/g;

  // Normalize closing braces on single-line entries too
  const normalized = content.replace(/\r\n/g, "\n").replace(/\}\s*(?=@|$)/g, "\n}\n");

  let match: RegExpExecArray | null;
  while ((match = entryRegex.exec(normalized)) !== null) {
    const entryType = match[1].toLowerCase();
    if (entryType === "comment" || entryType === "preamble" || entryType === "string") {
      continue;
    }
    const key = match[2].trim();
    const body = match[3];

    const fields: Record<string, string> = {};
    const fieldRegex =
      /(\w+)\s*=\s*(\{(?:[^{}]|\{[^{}]*\})*\}|"(?:[^"\\]|\\.)*"|[^,\n]+)/g;
    let fm: RegExpExecArray | null;
    while ((fm = fieldRegex.exec(body)) !== null) {
      fields[fm[1].toLowerCase()] = cleanBibValue(fm[2]);
    }

    const title = fields.title;
    if (!title) continue;

    const doi = fields.doi?.replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").trim();
    const url = fields.url || (doi ? `https://doi.org/${doi}` : undefined);

    entries.push({
      key,
      entryType,
      title,
      url,
      citation: {
        authors: fields.author?.replace(/\s+and\s+/gi, ", "),
        year: fields.year,
        venue: fields.journal || fields.booktitle || fields.publisher,
        doi,
        pmid: fields.pmid,
        abstractText: fields.abstract,
      },
    });
  }

  return entries;
}

export function bibEntriesToTrackItems(entries: ParsedBibEntry[]): TrackItem[] {
  return entries.map((e, idx) => {
    const code = String(idx + 1).padStart(3, "0");
    const yearPart = e.citation.year ? `_${e.citation.year}` : "";
    const firstAuthor = e.citation.authors
      ? slugify(e.citation.authors.split(",")[0] || "paper").slice(0, 18)
      : "study";
    const expectedPdf = `${code}_${firstAuthor}${yearPart}_${slugify(e.title).slice(0, 36)}.pdf`;

    return {
      id: `bib-${slugify(e.key)}-${idx}`,
      kind: "pdf",
      order: idx,
      code,
      title: e.title,
      fileName: expectedPdf,
      sourceUrl: e.url,
      citation: e.citation,
      acquisitionStatus: "pending-download",
      durationSec: 0,
      watchedSec: 0,
      completed: false,
      takeaway: "",
      notes: [],
    };
  });
}
