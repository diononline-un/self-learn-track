import { slugify } from "./course-parser.ts";
import type { ResolvedSourcePreview } from "./sources.ts";
import type { TrackItem } from "./types.ts";

export interface YTPlayerInstance {
  destroy: () => void;
  getPlaylist?: () => string[] | null;
  getCurrentTime?: () => number;
  getDuration?: () => number;
  getPlayerState?: () => number;
  seekTo?: (seconds: number, allowSeekAhead?: boolean) => void;
  playVideo?: () => void;
  pauseVideo?: () => void;
  setPlaybackRate?: (suggestedRate: number) => void;
  cueVideoById?: (videoId: string, startSeconds?: number) => void;
  loadVideoById?: (videoId: string, startSeconds?: number) => void;
}

export interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      host?: string;
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (ev: { target: YTPlayerInstance }) => void;
        onStateChange?: (ev: { data: number; target: YTPlayerInstance }) => void;
        onError?: (ev: { data: number; target: YTPlayerInstance }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    CUED: number;
  };
}

let ytApiPromise: Promise<YTNamespace | null> | null = null;

export function loadYoutubeIframeApi(): Promise<YTNamespace | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  const w = window as unknown as {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  };
  if (w.YT?.Player) return Promise.resolve(w.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace | null>((resolve) => {
    let settled = false;
    const finish = (val: YTNamespace | null) => {
      if (settled) return;
      settled = true;
      if (!val) ytApiPromise = null;
      resolve(val);
    };

    const timer = window.setTimeout(() => {
      finish(w.YT?.Player ? w.YT : null);
    }, 5000);

    const prevCallback = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      window.clearTimeout(timer);
      finish(w.YT?.Player ? w.YT : null);
    };

    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timer);
        finish(null);
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

export function parseYoutubeInput(rawInput: string): {
  videoIds: string[];
  playlistIds: string[];
} {
  const videoIds = new Set<string>();
  const playlistIds = new Set<string>();

  for (const m of rawInput.matchAll(/[?&]list=([A-Za-z0-9_-]{10,})/g)) {
    playlistIds.add(m[1]);
  }
  for (const m of rawInput.matchAll(
    /(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/|youtube-nocookie\.com\/embed\/)([A-Za-z0-9_-]{11})\b/g
  )) {
    if (m[1] !== "videoseries") videoIds.add(m[1]);
  }
  for (const line of rawInput.split(/[\r\n,\s]+/)) {
    const t = line.trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(t)) videoIds.add(t);
  }

  return {
    videoIds: Array.from(videoIds),
    playlistIds: Array.from(playlistIds),
  };
}

export function extractYoutubeVideoId(url?: string): string | null {
  if (!url || url.includes("/embed/videoseries")) return null;
  const m = url.match(
    /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})\b/
  );
  return m ? m[1] : null;
}

async function expandPlaylistIdsInBrowser(playlistId: string): Promise<string[]> {
  // Radio/Mix playlists (RD...) are dynamic personalized feeds and cannot be enumerated statically
  if (playlistId.startsWith("RD")) return [];
  const YT = await loadYoutubeIframeApi();
  if (!YT?.Player || typeof document === "undefined") return [];

  const wrapper = document.createElement("div");
  wrapper.style.cssText =
    "position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;";
  const mount = document.createElement("div");
  wrapper.appendChild(mount);
  document.body.appendChild(wrapper);

  let player: YTPlayerInstance | null = null;
  const destroyPlayer = () => {
    player?.destroy();
  };
  try {
    return await new Promise<string[]>((resolve) => {
      let done = false;
      let pollId = 0;
      const finish = (ids: string[]) => {
        if (done) return;
        done = true;
        if (pollId) window.clearInterval(pollId);
        resolve(ids);
      };

      const timeout = window.setTimeout(() => finish([]), 4200);

      player = new YT.Player(mount, {
        host: "https://www.youtube-nocookie.com",
        width: 1,
        height: 1,
        playerVars: {
          listType: "playlist",
          list: playlistId,
          autoplay: 0,
          controls: 0,
        },
        events: {
          onReady: (ev) => {
            const check = () => {
              const list = ev.target.getPlaylist?.();
              if (Array.isArray(list) && list.length > 0) {
                window.clearTimeout(timeout);
                finish(list);
              }
            };
            check();
            pollId = window.setInterval(check, 180);
          },
          onError: () => {
            window.clearTimeout(timeout);
            finish([]);
          },
        },
      });
    });
  } catch {
    return [];
  } finally {
    try {
      destroyPlayer();
    } catch {
      // Ignore cleanup error
    }
    wrapper.remove();
  }
}

async function fetchYoutubeOembedMeta(
  videoId: string
): Promise<{ title: string; author?: string }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${videoId}`
      )}&format=json`,
      { signal: ctrl.signal }
    );
    if (!res.ok) return { title: `YouTube lecture (${videoId})` };
    const data = (await res.json()) as { title?: string; author_name?: string };
    return {
      title: data.title?.trim() || `YouTube lecture (${videoId})`,
      author: data.author_name?.trim() || undefined,
    };
  } catch {
    return { title: `YouTube lecture (${videoId})` };
  } finally {
    clearTimeout(timer);
  }
}

export async function resolveYoutubeInBrowser(
  rawInput: string,
  customTitle?: string
): Promise<ResolvedSourcePreview> {
  const { videoIds, playlistIds } = parseYoutubeInput(rawInput);
  if (videoIds.length === 0 && playlistIds.length === 0) {
    throw new Error(
      "Please paste a YouTube video or playlist URL (e.g. https://www.youtube.com/watch?v=... or .../playlist?list=PL...)."
    );
  }

  const orderedIds: string[] = [];
  const seen = new Set<string>();
  const warnings: string[] = [];
  const unexpandedPlaylists: string[] = [];

  for (const plId of playlistIds) {
    const expanded = await expandPlaylistIdsInBrowser(plId);
    if (expanded.length > 0) {
      for (const id of expanded) {
        if (!seen.has(id)) {
          seen.add(id);
          orderedIds.push(id);
        }
      }
    } else {
      unexpandedPlaylists.push(plId);
    }
  }

  for (const id of videoIds) {
    if (!seen.has(id)) {
      seen.add(id);
      orderedIds.push(id);
    }
  }

  // shortcut: batches of 8 concurrent oEmbed calls, switch to sequential queue if playlists exceed 200 items
  const metas = new Map<string, { title: string; author?: string }>();
  for (let i = 0; i < orderedIds.length; i += 8) {
    const slice = orderedIds.slice(i, i + 8);
    const results = await Promise.all(slice.map((id) => fetchYoutubeOembedMeta(id)));
    slice.forEach((id, idx) => metas.set(id, results[idx]));
  }

  const items: TrackItem[] = orderedIds.map((vid, idx) => {
    const meta = metas.get(vid) || { title: `YouTube lecture (${vid})` };
    const code = String(idx + 1).padStart(3, "0");
    return {
      id: `yt-${vid}`,
      kind: "video",
      order: idx,
      code,
      title: meta.title,
      fileName: `${code}_${slugify(meta.title).slice(0, 44)}.mp4`,
      sourceUrl: `https://www.youtube.com/watch?v=${vid}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${vid}?enablejsapi=1&rel=0`,
      citation: meta.author ? { authors: meta.author, venue: "YouTube" } : undefined,
      acquisitionStatus: "remote-stream",
      durationSec: 0,
      watchedSec: 0,
      completed: false,
      takeaway: "",
      notes: [],
    };
  });

  if (items.length === 0 && unexpandedPlaylists.length > 0) {
    unexpandedPlaylists.forEach((plId, idx) => {
      const code = String(idx + 1).padStart(3, "0");
      items.push({
        id: `yt-pl-${plId}`,
        kind: "embed",
        order: idx,
        code,
        title: customTitle?.trim() || `YouTube playlist (${plId.slice(0, 12)})`,
        fileName: `${code}_playlist-${plId.slice(0, 12)}.mp4`,
        sourceUrl: `https://www.youtube.com/playlist?list=${plId}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(
          plId
        )}&rel=0`,
        acquisitionStatus: "remote-stream",
        durationSec: 0,
        watchedSec: 0,
        completed: false,
        takeaway: "",
        notes: [],
      });
    });
    warnings.push(
      "Playlist episodes could not be listed individually in the browser (the playlist may be private, unavailable, or blocked by an ad-blocker). Embedded the playlist player directly."
    );
  } else if (unexpandedPlaylists.length > 0 && items.length > 0) {
    warnings.push(
      "The playlist parameter in this URL could not be expanded (private, unavailable, or personalized mix), so the linked video was loaded directly."
    );
  }

  const firstAuthor = items[0]?.citation?.authors;
  const autoTitle =
    customTitle?.trim() ||
    (items.length === 1
      ? items[0].title
      : firstAuthor
        ? `${firstAuthor} (${items.length} lectures)`
        : `YouTube course (${items.length} lectures)`);

  return {
    platform: "youtube",
    title: autoTitle,
    folderSlug: slugify(autoTitle).slice(0, 42) || "youtube-course",
    originUrl: rawInput.trim(),
    description: `${items.length} ${
      items.length === 1 ? "video" : "videos"
    } ready to stream in browser with timestamp notes`,
    items,
    warnings: warnings.length > 0 ? warnings : undefined,
    needsLocalScript: true,
  };
}
