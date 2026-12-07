import { slugify } from "./course-parser.ts";
import type { CitationMeta, LearningTrack, SourcePlatform, TrackItem } from "./types.ts";

export type VideoQualityPreset = "1080p-h264" | "1080p-av1" | "720p-h264";

export interface ResolvedSourcePreview {
  platform: SourcePlatform;
  title: string;
  folderSlug: string;
  description?: string;
  originUrl?: string;
  items: TrackItem[];
  warnings?: string[];
  needsLocalScript: boolean;
}

function shellQuote(val: string): string {
  return `'${val.replace(/'/g, `'\\''`)}'`;
}

function reconstructOpenAlexAbstract(
  inverted: Record<string, number[]> | undefined | null
): string | undefined {
  if (!inverted || typeof inverted !== "object") return undefined;
  const words: string[] = [];
  for (const [word, positions] of Object.entries(inverted)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      if (typeof pos === "number" && pos >= 0 && pos < 5000) {
        words[pos] = word;
      }
    }
  }
  const joined = words.filter(Boolean).join(" ").trim();
  return joined || undefined;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .trim();
}

export function extractBilibiliBvid(input: string): string | null {
  const m = input.match(/\b(BV[0-9A-Za-z]{10})\b/);
  return m ? m[1] : null;
}

export function resolveBilibiliInBrowser(
  rawInput: string,
  customTitle?: string
): ResolvedSourcePreview {
  const entries: { bvid: string; page: number; sourceUrl: string }[] = [];
  const seen = new Set<string>();

  for (const token of rawInput.split(/[\r\n,\s]+/)) {
    const trimmed = token.trim();
    if (!trimmed) continue;
    const bvid = extractBilibiliBvid(trimmed);
    if (!bvid) continue;
    const pageMatch = trimmed.match(/[?&]p=(\d+)/i);
    const page = pageMatch ? Math.max(1, Number(pageMatch[1]) || 1) : 1;
    const key = `${bvid}:p${page}`;
    if (!seen.has(key)) {
      seen.add(key);
      entries.push({
        bvid,
        page,
        sourceUrl: `https://www.bilibili.com/video/${bvid}/${page > 1 ? `?p=${page}` : ""}`,
      });
    }
  }

  if (entries.length === 0) {
    throw new Error(
      "Please paste at least one Bilibili video URL or BV ID (e.g. https://www.bilibili.com/video/BV1MGbZ6HEYT/)."
    );
  }

  const baseTitle =
    customTitle?.trim() ||
    (entries.length === 1
      ? `Bilibili lecture (${entries[0].bvid})`
      : `Bilibili anthology (${entries.length} parts)`);

  const items: TrackItem[] = entries.map((entry, idx) => {
    const code = String(idx + 1).padStart(3, "0");
    const partLabel =
      entries.length > 1 || entry.page > 1
        ? `${baseTitle} · Part ${entry.page > 1 ? entry.page : idx + 1}`
        : baseTitle;
    return {
      id: `bili-${entry.bvid}-p${entry.page}`,
      kind: "video",
      order: idx,
      code,
      title: partLabel,
      fileName: `${code}_${entry.bvid}_p${entry.page}.mp4`,
      sourceUrl: entry.sourceUrl,
      embedUrl: `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(
        entry.bvid
      )}&page=${entry.page}&high_quality=1&autoplay=0`,
      citation: { venue: "Bilibili" },
      acquisitionStatus: "remote-stream",
      durationSec: 0,
      watchedSec: 0,
      completed: false,
      takeaway: "",
      notes: [],
    };
  });

  return {
    platform: "bilibili",
    title: baseTitle,
    folderSlug: slugify(baseTitle).slice(0, 40) || `bilibili-${entries[0].bvid.toLowerCase()}`,
    originUrl: entries[0].sourceUrl,
    description: `${items.length} ${
      items.length === 1 ? "video" : "videos"
    } ready via embedded player (or link downloaded .mp4 folder anytime)`,
    items,
    needsLocalScript: true,
  };
}

export async function resolvePdfWebpageInBrowser(
  rawInput: string,
  customTitle?: string
): Promise<ResolvedSourcePreview> {
  const tokens = rawInput
    .split(/[\r\n,\s]+/)
    .map((s) => s.trim())
    .filter((s) => /^https?:\/\//i.test(s));

  if (tokens.length === 0) {
    throw new Error("Please paste a webpage URL or direct .pdf / .mp4 / .md links.");
  }

  const discovered = new Set<string>();
  const pageUrls: string[] = [];

  for (const url of tokens) {
    const cleanPath = url.split("#")[0].split("?")[0].toLowerCase();
    if (/\.(pdf|mp4|md|markdown)$/i.test(cleanPath)) {
      discovered.add(url.split("#")[0]);
    } else {
      pageUrls.push(url);
    }
  }

  const warnings: string[] = [];
  for (const pageUrl of pageUrls) {
    try {
      const res = await fetch(pageUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const html = await res.text();
      for (const m of html.matchAll(/href=["']([^"'#]+)["']/gi)) {
        try {
          const resolved = new URL(m[1], pageUrl).toString();
          const path = new URL(resolved).pathname.toLowerCase();
          if (/\.(pdf|mp4|md|markdown)$/i.test(path)) {
            discovered.add(resolved);
          }
        } catch {
          // Ignore malformed relative href
        }
      }
    } catch {
      warnings.push(
        `The host for ${pageUrl} blocks direct browser scanning. Tip: Right-click and paste direct .pdf links here (one per line), or save the PDFs into a local folder and click Link local folder.`
      );
    }
  }

  const urls = Array.from(discovered);
  const items: TrackItem[] = urls.map((url, idx) => {
    const code = String(idx + 1).padStart(3, "0");
    let rawName = `document-${idx + 1}.pdf`;
    try {
      const p = decodeURIComponent(new URL(url).pathname);
      rawName = p.split("/").filter(Boolean).pop() || rawName;
    } catch {
      // Keep fallback name
    }
    const extMatch = rawName.match(/\.(pdf|mp4|md|markdown)$/i);
    const ext = (extMatch?.[1] || "pdf").toLowerCase();
    const kind = ext === "mp4" ? "video" : ext === "md" || ext === "markdown" ? "markdown" : "pdf";
    const cleanStem = rawName
      .replace(/\.(pdf|mp4|md|markdown)$/i, "")
      .replace(/[-_]+/g, " ")
      .trim();
    const safeFile = `${code}_${slugify(cleanStem || "doc").slice(0, 42)}.${
      ext === "markdown" ? "md" : ext
    }`;
    return {
      id: `doc-${idx + 1}-${slugify(cleanStem).slice(0, 18)}`,
      kind,
      order: idx,
      code,
      title: cleanStem || rawName,
      fileName: safeFile,
      sourceUrl: url,
      directMediaUrl: url,
      acquisitionStatus: "remote-stream",
      durationSec: 0,
      watchedSec: 0,
      completed: false,
      takeaway: "",
      notes: [],
    };
  });

  const title =
    customTitle?.trim() ||
    (items.length > 0 ? `Document track (${items.length} files)` : "Document collection");

  return {
    platform: "pdf-page",
    title,
    folderSlug: slugify(title).slice(0, 40) || "document-collection",
    originUrl: pageUrls[0] || urls[0],
    description:
      items.length > 0
        ? `${items.length} direct documents ready to open or save into a local folder`
        : "Paste direct .pdf links above to open them straight in your browser",
    items,
    warnings: warnings.length > 0 ? warnings : undefined,
    needsLocalScript: pageUrls.length > 0 || items.length > 0,
  };
}

export function parseSpotifyUrls(input: string): {
  kind: "episode" | "show" | "track";
  id: string;
  originalUrl: string;
}[] {
  const results: { kind: "episode" | "show" | "track"; id: string; originalUrl: string }[] = [];
  const re =
    /https?:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}\/)?(episode|show|track)\/([A-Za-z0-9]+)/gi;
  let m: RegExpExecArray | null;
  const seen = new Set<string>();
  while ((m = re.exec(input)) !== null) {
    const kind = m[1].toLowerCase() as "episode" | "show" | "track";
    const id = m[2];
    const key = `${kind}:${id}`;
    if (!seen.has(key)) {
      seen.add(key);
      results.push({ kind, id, originalUrl: m[0] });
    }
  }
  return results;
}

export async function resolvePubmedAndDois(rawInput: string): Promise<ResolvedSourcePreview> {
  const pmids = new Set<string>();
  const dois = new Set<string>();

  for (const m of rawInput.matchAll(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d{6,9})/gi)) {
    pmids.add(m[1]);
  }
  for (const m of rawInput.matchAll(/\bPMID:\s*(\d{6,9})\b/gi)) {
    pmids.add(m[1]);
  }
  for (const line of rawInput.split(/[\r\n,;]+/)) {
    const trimmed = line.trim();
    if (/^\d{7,9}$/.test(trimmed)) pmids.add(trimmed);
  }

  for (const m of rawInput.matchAll(/\b(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)\b/g)) {
    dois.add(m[1].replace(/[.,;)\]]+$/, ""));
  }

  const items: TrackItem[] = [];
  const warnings: string[] = [];

  if (pmids.size > 0) {
    const idList = Array.from(pmids).join(",");
    const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${encodeURIComponent(
      idList
    )}&retmode=json`;
    const res = await fetch(url);
    if (res.ok) {
      const data = (await res.json()) as {
        result?: Record<
          string,
          {
            uid?: string;
            title?: string;
            pubdate?: string;
            fulljournalname?: string;
            source?: string;
            authors?: { name?: string }[];
            articleids?: { idtype?: string; value?: string }[];
          }
        >;
      };
      for (const pmid of pmids) {
        const rec = data.result?.[pmid];
        if (!rec || !rec.title) continue;
        const foundDoi = rec.articleids
          ?.find((a) => a.idtype === "doi")
          ?.value?.trim();
        const pmcId = rec.articleids
          ?.find((a) => a.idtype === "pmc")
          ?.value?.trim();

        if (foundDoi) dois.delete(foundDoi);

        const year = rec.pubdate?.match(/\b(19|20)\d{2}\b/)?.[0];
        const authors = rec.authors
          ?.map((a) => a.name)
          .filter(Boolean)
          .slice(0, 4)
          .join(", ");
        const oaPdf = pmcId
          ? `https://pmc.ncbi.nlm.nih.gov/articles/${pmcId}/pdf/`
          : undefined;

        let abstractText: string | undefined;
        let resolvedOaPdf = oaPdf;

        if (foundDoi) {
          try {
            const oaRes = await fetch(
              `https://api.openalex.org/works/https://doi.org/${encodeURIComponent(foundDoi)}`
            );
            if (oaRes.ok) {
              const oaJson = (await oaRes.json()) as {
                abstract_inverted_index?: Record<string, number[]>;
                open_access?: { oa_url?: string | null };
                best_oa_location?: { pdf_url?: string | null } | null;
              };
              abstractText = reconstructOpenAlexAbstract(oaJson.abstract_inverted_index);
              resolvedOaPdf =
                oaJson.best_oa_location?.pdf_url ||
                oaJson.open_access?.oa_url ||
                resolvedOaPdf;
            }
          } catch {
            // Optional OpenAlex enrichment
          }
        }

        const idx = items.length;
        const code = String(idx + 1).padStart(3, "0");
        const cleanTitle = rec.title.replace(/\.$/, "").trim();
        const expectedFile = `${code}_PMID-${pmid}_${slugify(cleanTitle).slice(0, 38)}.pdf`;

        const citation: CitationMeta = {
          authors,
          year,
          venue: rec.fulljournalname || rec.source,
          doi: foundDoi,
          pmid,
          abstractText,
          openAccessPdfUrl: resolvedOaPdf,
        };

        items.push({
          id: `pmid-${pmid}`,
          kind: "pdf",
          order: idx,
          code,
          title: cleanTitle,
          fileName: expectedFile,
          sourceUrl: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
          directMediaUrl: resolvedOaPdf,
          citation,
          acquisitionStatus: "pending-download",
          durationSec: 0,
          watchedSec: 0,
          completed: false,
          takeaway: "",
          notes: [],
        });
      }
    } else {
      warnings.push("PubMed API returned an unexpected response.");
    }
  }

  for (const doi of dois) {
    try {
      const oaRes = await fetch(
        `https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}`
      );
      if (!oaRes.ok) {
        warnings.push(`DOI not found in OpenAlex: ${doi}`);
        continue;
      }
      const work = (await oaRes.json()) as {
        display_name?: string;
        publication_year?: number;
        authorships?: { author?: { display_name?: string } }[];
        primary_location?: { source?: { display_name?: string } | null } | null;
        open_access?: { oa_url?: string | null };
        best_oa_location?: { pdf_url?: string | null } | null;
        abstract_inverted_index?: Record<string, number[]>;
      };

      const title = work.display_name || `Study ${doi}`;
      const authors = work.authorships
        ?.map((a) => a.author?.display_name)
        .filter(Boolean)
        .slice(0, 4)
        .join(", ");
      const year = work.publication_year ? String(work.publication_year) : undefined;
      const pdfUrl =
        work.best_oa_location?.pdf_url || work.open_access?.oa_url || undefined;
      const idx = items.length;
      const code = String(idx + 1).padStart(3, "0");
      const fileName = `${code}_${year || "paper"}_${slugify(title).slice(0, 40)}.pdf`;

      items.push({
        id: `doi-${slugify(doi)}`,
        kind: "pdf",
        order: idx,
        code,
        title,
        fileName,
        sourceUrl: `https://doi.org/${doi}`,
        directMediaUrl: pdfUrl,
        citation: {
          authors,
          year,
          venue: work.primary_location?.source?.display_name,
          doi,
          abstractText: reconstructOpenAlexAbstract(work.abstract_inverted_index),
          openAccessPdfUrl: pdfUrl,
        },
        acquisitionStatus: "pending-download",
        durationSec: 0,
        watchedSec: 0,
        completed: false,
        takeaway: "",
        notes: [],
      });
    } catch {
      warnings.push(`Network error resolving DOI ${doi}`);
    }
  }

  if (items.length === 0) {
    throw new Error(
      "No valid PubMed URLs, PMIDs, or DOIs (e.g. 10.1038/...) detected in input."
    );
  }

  const oaCount = items.filter((i) => i.directMediaUrl).length;
  if (oaCount < items.length) {
    warnings.push(
      `${oaCount} of ${items.length} papers have a direct Open-Access PDF link. The remaining ${
        items.length - oaCount
      } are listed as placeholders and can be saved into your local folder manually (e.g. via institutional access).`
    );
  }

  return {
    platform: "pubmed-doi",
    title: `Research Track (${items.length} Papers)`,
    folderSlug: `studies-${slugify(items[0].title).slice(0, 24)}`,
    description: `${items.length} academic papers · ${oaCount} Open-Access PDFs detected`,
    items,
    warnings,
    needsLocalScript: oaCount > 0,
  };
}

export async function resolveArxivPreprints(rawInput: string): Promise<ResolvedSourcePreview> {
  const arxivIds = new Set<string>();
  for (const m of rawInput.matchAll(/\b(\d{4}\.\d{4,5})(?:v\d+)?\b/g)) {
    arxivIds.add(m[1]);
  }

  if (arxivIds.size === 0 && /10\.\d{4,9}\//.test(rawInput)) {
    const viaDoi = await resolvePubmedAndDois(rawInput);
    return { ...viaDoi, platform: "arxiv-preprint" };
  }

  if (arxivIds.size === 0) {
    throw new Error(
      "No arXiv ID (e.g. 2303.08774 or https://arxiv.org/abs/...) detected."
    );
  }

  const items: TrackItem[] = [];
  for (const shortId of arxivIds) {
    const pdfUrl = `https://arxiv.org/pdf/${shortId}.pdf`;
    let title = `arXiv:${shortId}`;
    let authors: string | undefined;
    let year: string | undefined;
    let abstractText: string | undefined;

    // Resolve via CORS-enabled OpenAlex DOI mirror (10.48550/arXiv.<id>)
    try {
      const oaRes = await fetch(
        `https://api.openalex.org/works/https://doi.org/10.48550/arXiv.${encodeURIComponent(
          shortId
        )}`
      );
      if (oaRes.ok) {
        const work = (await oaRes.json()) as {
          display_name?: string;
          publication_year?: number;
          authorships?: { author?: { display_name?: string } }[];
          abstract_inverted_index?: Record<string, number[]>;
        };
        if (work.display_name) title = work.display_name;
        authors = work.authorships
          ?.map((a) => a.author?.display_name)
          .filter(Boolean)
          .slice(0, 4)
          .join(", ");
        if (work.publication_year) year = String(work.publication_year);
        abstractText = reconstructOpenAlexAbstract(work.abstract_inverted_index);
      }
    } catch {
      // Fallback to bare arXiv ID if offline
    }

    const idx = items.length;
    const code = String(idx + 1).padStart(3, "0");
    const fileName = `${code}_arXiv-${shortId.replace(/[^0-9a-zA-Z._-]/g, "_")}_${slugify(
      title
    ).slice(0, 32)}.pdf`;

    items.push({
      id: `arxiv-${slugify(shortId)}`,
      kind: "pdf",
      order: idx,
      code,
      title,
      fileName,
      sourceUrl: `https://arxiv.org/abs/${shortId}`,
      directMediaUrl: pdfUrl,
      citation: {
        authors,
        year,
        venue: "arXiv Preprint",
        doi: `10.48550/arXiv.${shortId}`,
        abstractText,
        openAccessPdfUrl: pdfUrl,
      },
      acquisitionStatus: "pending-download",
      durationSec: 0,
      watchedSec: 0,
      completed: false,
      takeaway: "",
      notes: [],
    });
  }

  return {
    platform: "arxiv-preprint",
    title: items.length === 1 ? items[0].title : `Preprint Collection (${items.length})`,
    folderSlug: `preprints-${slugify(items[0]?.title || "arxiv").slice(0, 24)}`,
    description: `${items.length} Open-Access preprints (direct PDF download ready)`,
    items,
    needsLocalScript: true,
  };
}

export async function resolveMediaCcc(rawInput: string): Promise<ResolvedSourcePreview> {
  const slugs = new Set<string>();
  for (const m of rawInput.matchAll(/media\.ccc\.de\/v\/([A-Za-z0-9_-]+)/gi)) {
    slugs.add(m[1]);
  }
  if (slugs.size === 0) {
    throw new Error("Please enter at least one URL matching https://media.ccc.de/v/<slug>.");
  }

  const items: TrackItem[] = [];
  for (const slug of slugs) {
    const res = await fetch(
      `https://api.media.ccc.de/public/events/${encodeURIComponent(slug)}`
    );
    if (!res.ok) continue;
    const ev = (await res.json()) as {
      title?: string;
      description?: string;
      length?: number;
      persons?: string[];
      frontend_link?: string;
      recordings?: {
        mime_type?: string;
        height?: number;
        recording_url?: string;
      }[];
    };

    const mp4Rec =
      ev.recordings
        ?.filter((r) => r.mime_type === "video/mp4" && r.recording_url)
        .sort((a, b) => (b.height ?? 0) - (a.height ?? 0))[0] ??
      ev.recordings?.find((r) => r.recording_url);

    const idx = items.length;
    const code = String(idx + 1).padStart(3, "0");
    const title = ev.title || slug;
    const fileName = `${code}_${slugify(title).slice(0, 44)}.mp4`;

    items.push({
      id: `ccc-${slug}`,
      kind: "video",
      order: idx,
      code,
      title,
      fileName,
      sourceUrl: ev.frontend_link || `https://media.ccc.de/v/${slug}`,
      directMediaUrl: mp4Rec?.recording_url,
      citation: {
        authors: ev.persons?.join(", "),
        venue: "media.ccc.de",
        abstractText: ev.description,
      },
      acquisitionStatus: mp4Rec?.recording_url ? "remote-stream" : "pending-download",
      durationSec: ev.length ?? 0,
      watchedSec: 0,
      completed: false,
      takeaway: "",
      notes: [],
    });
  }

  if (items.length === 0) {
    throw new Error("Could not resolve talks from api.media.ccc.de.");
  }

  return {
    platform: "media-ccc",
    title: items.length === 1 ? items[0].title : `CCC Talks (${items.length})`,
    folderSlug: `ccc-${slugify(items[0].title).slice(0, 24)}`,
    description: `${items.length} talks from media.ccc.de (Creative Commons)`,
    items,
    needsLocalScript: true,
  };
}

export async function resolveGithubMarkdownCourse(
  rawUrl: string
): Promise<ResolvedSourcePreview> {
  const m = rawUrl
    .trim()
    .match(/github\.com\/([^/\s]+)\/([^/\s#?]+)(?:\/tree\/([^/\s]+)(?:\/([^\s#?]*))?)?/i);
  if (!m) {
    throw new Error(
      "Please enter a GitHub URL such as https://github.com/owner/repo or .../tree/main/docs."
    );
  }
  const owner = m[1];
  const repo = m[2].replace(/\.git$/, "");
  const branch = m[3] || "";
  const subpath = (m[4] || "").replace(/^\/+|\/+$/g, "");

  const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${subpath}${
    branch ? `?ref=${encodeURIComponent(branch)}` : ""
  }`;
  const res = await fetch(apiUrl);
  if (!res.ok) {
    throw new Error(`GitHub API error (${res.status}). Is the repository public?`);
  }

  const data = (await res.json()) as
    | {
        name: string;
        path: string;
        type: string;
        size?: number;
        download_url?: string | null;
        html_url?: string;
      }[]
    | { name: string; type: string; download_url?: string | null; html_url?: string };

  const list = Array.isArray(data) ? data : [data];
  const mdFiles = list
    .filter((entry) => entry.type === "file" && /\.(md|markdown|txt)$/i.test(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

  if (mdFiles.length === 0) {
    throw new Error(
      "No Markdown (.md) files found directly in that folder. Tip: Point directly to the docs/lessons subfolder (e.g. .../tree/main/docs)."
    );
  }

  const items: TrackItem[] = mdFiles.map((f, idx) => {
    const code = String(idx + 1).padStart(3, "0");
    const cleanTitle = f.name
      .replace(/\.(md|markdown|txt)$/i, "")
      .replace(/^\d+[-_.\s]+/, "")
      .replace(/[-_]+/g, " ")
      .trim();
    return {
      id: `gh-${slugify(f.name)}-${idx}`,
      kind: "markdown",
      order: idx,
      code,
      title: cleanTitle || f.name,
      fileName: f.name,
      sourceUrl: f.html_url,
      directMediaUrl: f.download_url ?? undefined,
      acquisitionStatus: f.download_url ? "remote-stream" : "pending-download",
      durationSec: 0,
      watchedSec: 0,
      completed: false,
      takeaway: "",
      notes: [],
    };
  });

  return {
    platform: "github-md",
    title: `${repo}${subpath ? ` · ${subpath}` : ""}`,
    folderSlug: `${slugify(repo)}${subpath ? `-${slugify(subpath)}` : ""}`,
    description: `${items.length} Markdown chapters from ${owner}/${repo}`,
    originUrl: rawUrl.trim(),
    items,
    needsLocalScript: true,
  };
}

export function parsePodcastRssXml(xmlText: string, feedUrl: string): ResolvedSourcePreview {
  const channelHeader = xmlText.split(/<item[\s>]/i)[0] || xmlText;
  const channelTitle = decodeXmlEntities(
    channelHeader.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "Podcast Track"
  );
  const channelDesc = decodeXmlEntities(
    channelHeader.match(/<description[^>]*>([\s\S]*?)<\/description>/i)?.[1] || ""
  ).replace(/<[^>]+>/g, "");

  const itemBlocks = xmlText.match(/<item[\s>][\s\S]*?<\/item>/gi)?.slice(0, 40) || [];
  if (itemBlocks.length === 0) {
    throw new Error("No podcast episodes found in RSS feed.");
  }

  const items: TrackItem[] = [];
  itemBlocks.forEach((block, idx) => {
    const title = decodeXmlEntities(
      block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || `Episode ${idx + 1}`
    );
    const enclosure =
      block.match(/<enclosure[^>]*\burl=["']([^"']+)["']/i)?.[1] || undefined;
    if (!enclosure) return;

    const durText = decodeXmlEntities(
      block.match(/<itunes:duration[^>]*>([\s\S]*?)<\/itunes:duration>/i)?.[1] || ""
    );
    let durationSec = 0;
    if (/^\d+$/.test(durText)) {
      durationSec = Number(durText);
    } else if (durText.includes(":")) {
      const parts = durText.split(":").map(Number);
      durationSec =
        parts.length === 3
          ? parts[0] * 3600 + parts[1] * 60 + parts[2]
          : parts[0] * 60 + (parts[1] || 0);
    }

    const order = items.length;
    const code = String(order + 1).padStart(3, "0");
    const ext = enclosure.match(/\.(mp3|m4a|ogg|opus)(\?|$)/i)?.[1] || "mp3";
    const fileName = `${code}_${slugify(title).slice(0, 42)}.${ext}`;
    const epLink = decodeXmlEntities(
      block.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1] || feedUrl
    );

    items.push({
      id: `pod-${order}-${slugify(title).slice(0, 20)}`,
      kind: "audio",
      order,
      code,
      title,
      fileName,
      sourceUrl: epLink || feedUrl,
      directMediaUrl: enclosure,
      acquisitionStatus: "remote-stream",
      durationSec: Number.isFinite(durationSec) ? durationSec : 0,
      watchedSec: 0,
      completed: false,
      takeaway: "",
      notes: [],
    });
  });

  if (items.length === 0) {
    throw new Error("No playable audio enclosures found in this RSS feed.");
  }

  return {
    platform: "podcast-rss",
    title: channelTitle,
    folderSlug: `podcast-${slugify(channelTitle).slice(0, 28)}`,
    description: channelDesc.slice(0, 180),
    originUrl: feedUrl,
    items,
    needsLocalScript: true,
  };
}

export async function resolvePodcastRssOrSearch(
  input: string,
  companionBaseUrl?: string | null
): Promise<ResolvedSourcePreview> {
  let feedUrl = input.trim();

  if (!/^https?:\/\//i.test(feedUrl)) {
    const searchRes = await fetch(
      `https://itunes.apple.com/search?media=podcast&limit=1&term=${encodeURIComponent(
        feedUrl
      )}`
    );
    if (!searchRes.ok) throw new Error("Podcast directory search failed.");
    const searchData = (await searchRes.json()) as {
      results?: { feedUrl?: string }[];
    };
    const found = searchData.results?.[0]?.feedUrl;
    if (!found) {
      throw new Error(`No open podcast RSS feed found for "${feedUrl}".`);
    }
    feedUrl = found;
  }

  let xmlText = "";
  try {
    const res = await fetch(feedUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    xmlText = await res.text();
  } catch {
    // Fallback 1: Next.js RSS metadata helper (/api/rss)
    try {
      const apiRes = await fetch(`/api/rss?url=${encodeURIComponent(feedUrl)}`);
      if (apiRes.ok) xmlText = await apiRes.text();
    } catch {
      // Ignore if running outside browser
    }
    // Fallback 2: Local 127.0.0.1 companion
    if (!xmlText && companionBaseUrl) {
      const proxyRes = await fetch(
        `${companionBaseUrl}/api/fetch-text?url=${encodeURIComponent(feedUrl)}`
      );
      if (proxyRes.ok) xmlText = await proxyRes.text();
    }
    if (!xmlText) {
      throw new Error("Could not fetch RSS feed XML.");
    }
  }

  return parsePodcastRssXml(xmlText, feedUrl);
}

export function resolveSpotifyEmbeds(rawInput: string): ResolvedSourcePreview {
  const parsed = parseSpotifyUrls(rawInput);
  if (parsed.length === 0) {
    throw new Error(
      "Please paste a Spotify URL such as https://open.spotify.com/episode/... or .../show/..."
    );
  }

  const items: TrackItem[] = parsed.map((entry, idx) => {
    const code = String(idx + 1).padStart(3, "0");
    return {
      id: `spotify-${entry.kind}-${entry.id}`,
      kind: "embed",
      order: idx,
      code,
      title: `Spotify ${entry.kind === "show" ? "Show" : "Episode"} (${entry.id.slice(
        0,
        8
      )})`,
      fileName: `spotify-${entry.id}.embed`,
      sourceUrl: entry.originalUrl,
      embedUrl: `https://open.spotify.com/embed/${entry.kind}/${entry.id}?utm_source=generator`,
      acquisitionStatus: "remote-stream",
      durationSec: 0,
      watchedSec: 0,
      completed: false,
      takeaway: "",
      notes: [],
    };
  });

  return {
    platform: "spotify-embed",
    title: `Spotify Study Notes (${items.length})`,
    folderSlug: `spotify-notes-${parsed[0].id.slice(0, 8)}`,
    description:
      "Official Spotify embed player paired with local takeaways & notes (zero DRM circumvention).",
    originUrl: parsed[0].originalUrl,
    items,
    warnings: [
      "DRM Notice: Spotify streams are protected by DRM and are intentionally embedded via Spotify's official player rather than ripped. Tip: Use 'Open Podcast RSS' for DRM-free MP3 podcasts.",
    ],
    needsLocalScript: false,
  };
}

export type ScriptOsTarget = "linux" | "mac" | "windows";

export function buildScriptForSource(opts: {
  platform: SourcePlatform;
  rawUrl: string;
  folderSlug: string;
  title: string;
  quality?: VideoQualityPreset;
  items?: TrackItem[];
  osTarget?: ScriptOsTarget;
}): { fileName: string; script: string; summary: string } {
  const {
    platform,
    rawUrl,
    folderSlug,
    title,
    quality = "1080p-h264",
    items = [],
    osTarget = "linux",
  } = opts;
  const targetDir = `$HOME/Videos/${folderSlug}`;
  const docsDir = `$HOME/Documents/LearnTrack/${folderSlug}`;

  const formatSelector =
    quality === "1080p-av1"
      ? "bv*[height<=1080][vcodec^=av01]+ba[ext=m4a]/bv*+ba/b"
      : quality === "720p-h264"
        ? "bv*[height<=720][vcodec^=avc1]+ba[ext=m4a]/bv*[height<=720]+ba/b"
        : "bv*[height<=1080][vcodec^=avc1]+ba[ext=m4a]/bv*+ba/b";

  if (osTarget === "windows") {
    const cleanUrl = rawUrl.trim().replace(/"/g, "");
    if (platform === "youtube" || platform === "bilibili") {
      const extraBili = platform === "bilibili" ? "--http-chunk-size 10M " : "--write-subs --write-auto-subs --sub-langs \"en.*,de.*\" --sub-format vtt ";
      return {
        fileName: `fetch-${folderSlug}.bat`,
        summary: "Double-clickable Windows script (requires yt-dlp installed, e.g. via `winget install yt-dlp`).",
        script: `@echo off
setlocal
set "TARGET_DIR=%USERPROFILE%\\Videos\\${folderSlug}"
if not exist "%TARGET_DIR%\\.metadata" mkdir "%TARGET_DIR%\\.metadata"
cd /d "%TARGET_DIR%"
echo Downloading into %TARGET_DIR% ...
yt-dlp --newline ${extraBili}--download-archive ".metadata\\archive.txt" -f "${formatSelector}" --merge-output-format mp4 -o "%%(playlist_index&{:03d} |)s%%(title)s.%%(ext)s" "${cleanUrl}"
echo.
echo Done! Open LearnTrack and link folder: %TARGET_DIR%
pause
`,
      };
    }
    const downloadable = items.filter((i) => Boolean(i.directMediaUrl));
    const winLines = downloadable.map(
      (it) =>
        `if not exist "${it.fileName}" curl.exe -fL --retry 3 -A "Mozilla/5.0" -o "${it.fileName}" "${(
          it.directMediaUrl || ""
        ).replace(/"/g, "")}"`
    );
    return {
      fileName: `download-${folderSlug}.bat`,
      summary: "Double-clickable Windows downloader using built-in curl.exe.",
      script: `@echo off
setlocal
set "TARGET_DIR=%USERPROFILE%\\Documents\\LearnTrack\\${folderSlug}"
if not exist "%TARGET_DIR%" mkdir "%TARGET_DIR%"
cd /d "%TARGET_DIR%"
${winLines.join("\r\n")}
echo.
echo Done! Link folder in LearnTrack: %TARGET_DIR%
pause
`,
    };
  }

  const unixExt = osTarget === "mac" ? "command" : "sh";

  if (platform === "bilibili") {
    const cleanUrl = rawUrl.trim();
    return {
      fileName: `fetch-${folderSlug}.${unixExt}`,
      summary:
        "Downloads Bilibili anthology/series using HTTP range chunking (--http-chunk-size 10M against HTTP 567/403), resume archive, embedded metadata, and generates the .m3u8 playlist.",
      script: `#!/usr/bin/env bash
# LearnTrack — Local Archival Script (Bilibili Anthology Spec)
# Use strictly for authorized content at your own responsibility.
set -euo pipefail

TARGET_DIR="${targetDir}"
mkdir -p "$TARGET_DIR/.metadata"
cd "$TARGET_DIR"

echo "==> Downloading into $TARGET_DIR ..."
yt-dlp \\
  --newline \\
  --http-chunk-size 10M \\
  --download-archive ".metadata/archive.txt" \\
  -f ${shellQuote(formatSelector)} \\
  --merge-output-format mp4 \\
  -o "%(playlist_index&{:03d} |)s%(title)s.%(ext)s" \\
  --write-info-json \\
  --embed-metadata \\
  --embed-thumbnail \\
  --convert-thumbnails jpg \\
  --no-mtime \\
  --sleep-requests 0.7 \\
  --retries 5 \\
  ${shellQuote(cleanUrl)}

mv -f *.info.json .metadata/ 2>/dev/null || true

python3 - <<'PY'
import subprocess, pathlib
files = sorted(pathlib.Path('.').glob('*.mp4'))
lines = ['#EXTM3U', ${shellQuote(`#PLAYLIST:${title}`)}]
for f in files:
    try:
        out = subprocess.check_output([
            'ffprobe', '-v', 'error',
            '-show_entries', 'format=duration',
            '-of', 'csv=p=0', str(f)
        ], text=True).strip()
        dur = round(float(out)) if out else 0
    except Exception:
        dur = 0
    lines.append(f'#EXTINF:{dur},{f.stem}')
    lines.append(f.name)
pathlib.Path('${folderSlug}.m3u8').write_text('\\n'.join(lines) + '\\n', encoding='utf-8')
print(f"==> Playlist written: ${folderSlug}.m3u8 ({len(files)} videos)")
PY
`,
    };
  }

  if (platform === "youtube") {
    const cleanUrl = rawUrl.trim();
    return {
      fileName: `fetch-${folderSlug}.${unixExt}`,
      summary:
        "Downloads YouTube lecture/playlist as H.264 MP4 along with time-coded .vtt subtitles (enabling instant local transcript search) and a .m3u8 playlist.",
      script: `#!/usr/bin/env bash
# LearnTrack — Local Archival Script (YouTube + VTT Transcripts)
# Use strictly for authorized content at your own responsibility.
set -euo pipefail

TARGET_DIR="${targetDir}"
mkdir -p "$TARGET_DIR/.metadata"
cd "$TARGET_DIR"

yt-dlp \\
  --newline \\
  --download-archive ".metadata/archive.txt" \\
  -f ${shellQuote(formatSelector)} \\
  --merge-output-format mp4 \\
  --write-subs \\
  --write-auto-subs \\
  --sub-langs "en.*,de.*" \\
  --sub-format vtt \\
  --embed-chapters \\
  --embed-metadata \\
  --write-info-json \\
  --no-mtime \\
  --sleep-requests 0.5 \\
  --retries 5 \\
  -o "%(playlist_index&{:03d} |)s%(title)s.%(ext)s" \\
  ${shellQuote(cleanUrl)}

mv -f *.info.json .metadata/ 2>/dev/null || true

python3 - <<'PY'
import subprocess, pathlib
files = sorted(pathlib.Path('.').glob('*.mp4'))
lines = ['#EXTM3U', ${shellQuote(`#PLAYLIST:${title}`)}]
for f in files:
    try:
        out = subprocess.check_output([
            'ffprobe', '-v', 'error',
            '-show_entries', 'format=duration',
            '-of', 'csv=p=0', str(f)
        ], text=True).strip()
        dur = round(float(out)) if out else 0
    except Exception:
        dur = 0
    lines.append(f'#EXTINF:{dur},{f.stem}')
    lines.append(f.name)
pathlib.Path('${folderSlug}.m3u8').write_text('\\n'.join(lines) + '\\n', encoding='utf-8')
print(f"==> Done: {len(files)} videos + .vtt transcripts in $PWD")
PY
`,
    };
  }

  if (platform === "pdf-page") {
    const pageUrl = rawUrl.trim();
    return {
      fileName: `harvest-pdfs-${folderSlug}.py`,
      summary:
        "Zero-dependency Python 3 stdlib script: scans a public lecture/report webpage for direct .pdf/.mp4/.md links and downloads them sequentially with polite rate-limiting.",
      script: `#!/usr/bin/env python3
"""LearnTrack — Public Document Harvester (authorized/open-access sources only)."""
import os, re, time, urllib.parse, urllib.request
from html.parser import HTMLParser

SOURCE_URL = ${JSON.stringify(pageUrl)}
TARGET_DIR = os.path.expanduser(${JSON.stringify(`~/Documents/LearnTrack/${folderSlug}`)})
os.makedirs(TARGET_DIR, exist_ok=True)

class LinkCollector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
    def handle_starttag(self, tag, attrs):
        if tag.lower() == "a":
            href = dict(attrs).get("href")
            if href:
                self.links.append(href)

req = urllib.request.Request(SOURCE_URL, headers={"User-Agent": "Mozilla/5.0 LearnTrack-Archiver/1.0"})
with urllib.request.urlopen(req, timeout=20) as resp:
    html = resp.read().decode("utf-8", errors="ignore")

parser = LinkCollector()
parser.feed(html)

seen = set()
media_urls = []
for raw in parser.links:
    full = urllib.parse.urljoin(SOURCE_URL, raw.split("#")[0])
    path = urllib.parse.urlparse(full).path.lower()
    if path.endswith((".pdf", ".mp4", ".md")) and full not in seen:
        seen.add(full)
        media_urls.append(full)

print(f"Discovered documents/media: {len(media_urls)}")
for idx, url in enumerate(media_urls, start=1):
    base = os.path.basename(urllib.parse.unquote(urllib.parse.urlparse(url).path))
    safe = re.sub(r"[^A-Za-z0-9._ -]+", "_", base).strip() or f"doc_{idx}.pdf"
    dest = os.path.join(TARGET_DIR, f"{idx:03d}_{safe}")
    if os.path.exists(dest):
        print(f"[{idx}/{len(media_urls)}] Skipping existing: {dest}")
        continue
    print(f"[{idx}/{len(media_urls)}] Fetching {url} -> {dest}")
    try:
        r = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Referer": SOURCE_URL})
        with urllib.request.urlopen(r, timeout=45) as src, open(dest, "wb") as out:
            out.write(src.read())
        time.sleep(0.8)
    except Exception as err:
        print(f"  ! Failed {url}: {err}")

print(f"Done. Link this folder in LearnTrack: {TARGET_DIR}")
`,
    };
  }

  if (platform === "github-md") {
    const m = rawUrl
      .trim()
      .match(/github\.com\/([^/\s]+)\/([^/\s#?]+)(?:\/tree\/([^/\s]+)(?:\/([^\s#?]*))?)?/i);
    const repoUrl = m ? `https://github.com/${m[1]}/${m[2].replace(/\.git$/, "")}.git` : rawUrl.trim();
    const subpath = m?.[4]?.replace(/^\/+|\/+$/g, "") || "";

    return {
      fileName: `clone-${folderSlug}.${unixExt}`,
      summary:
        "Performs a lightweight git sparse-checkout of the selected docs/course subfolder.",
      script: `#!/usr/bin/env bash
set -euo pipefail
TARGET_DIR="${docsDir}"
mkdir -p "$TARGET_DIR"
rm -rf "$TARGET_DIR/repo"

git clone --depth 1 --filter=blob:none ${subpath ? "--sparse" : ""} ${shellQuote(repoUrl)} "$TARGET_DIR/repo"
${
  subpath
    ? `cd "$TARGET_DIR/repo" && git sparse-checkout set ${shellQuote(subpath)}
cp -rn "$TARGET_DIR/repo/${subpath}/"* "$TARGET_DIR/" 2>/dev/null || true`
    : `cp -rn "$TARGET_DIR/repo/"*.md "$TARGET_DIR/" 2>/dev/null || true`
}
echo "==> Ready: $TARGET_DIR"
`,
    };
  }

  const downloadable = items.filter((i) => Boolean(i.directMediaUrl));
  const lines = downloadable.map(
    (item) =>
      `if [ ! -f ${shellQuote(item.fileName)} ]; then
  echo "Downloading ${item.code}: ${item.title.replace(/"/g, "'").slice(0, 60)} ..."
  curl -fL --retry 3 -A "Mozilla/5.0" -o ${shellQuote(item.fileName)} ${shellQuote(
        item.directMediaUrl!
      )} || echo "  ! Skipped (save manually if gated): ${item.fileName}"
  sleep 0.8
fi`
  );

  return {
    fileName: `download-${folderSlug}.${unixExt}`,
    summary: `Downloads ${downloadable.length} directly accessible files (Open-Access PDFs / episodes / talks) using exact LearnTrack filenames.`,
    script: `#!/usr/bin/env bash
# LearnTrack — Batch Downloader for Open-Access / Authorized Sources
set -euo pipefail

TARGET_DIR="${docsDir}"
mkdir -p "$TARGET_DIR"
cd "$TARGET_DIR"

${lines.join("\n\n")}

echo "==> Done! Link this folder in LearnTrack: $TARGET_DIR"
`,
  };
}

export function buildTrackFromResolvedPreview(
  preview: ResolvedSourcePreview,
  clusterId: string | null
): LearningTrack {
  const now = new Date().toISOString();
  const iconByPlatform: Record<SourcePlatform, string> = {
    "local-folder": "FolderTree",
    bilibili: "Code2",
    youtube: "GraduationCap",
    "pubmed-doi": "Microscope",
    "arxiv-preprint": "FlaskConical",
    bibtex: "BookOpen",
    "pdf-page": "FileText",
    "podcast-rss": "HeartPulse",
    "spotify-embed": "Users",
    "github-md": "Terminal",
    "media-ccc": "Cpu",
  };

  return {
    id: `track-${preview.folderSlug}-${Date.now().toString(36)}`,
    slug: preview.folderSlug,
    title: preview.title,
    folderName: preview.folderSlug,
    sourcePlatform: preview.platform,
    sourceOriginUrl: preview.originUrl,
    description: preview.description,
    icon: iconByPlatform[preview.platform] || "BookOpen",
    clusterId,
    items: preview.items,
    activeItemId: preview.items[0]?.id ?? null,
    playbackRate: 1,
    autoSyncFolderFile: false,
    createdAt: now,
    updatedAt: now,
  };
}
