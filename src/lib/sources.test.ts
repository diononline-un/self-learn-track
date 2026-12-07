import test from "node:test";
import assert from "node:assert/strict";
import { parseVttOrSrt } from "./vtt-parser.ts";
import { bibEntriesToTrackItems, parseBibtex } from "./bibtex-parser.ts";
import {
  buildScriptForSource,
  extractBilibiliBvid,
  resolveBilibiliInBrowser,
  resolveSpotifyEmbeds,
} from "./sources.ts";
import { extractYoutubeVideoId, parseYoutubeInput } from "./youtube-browser.ts";
import { buildTrackFromFiles } from "./course-parser.ts";

test("parseVttOrSrt strips inline VTT tags, deduplicates rolling cues, and parses timestamps", () => {
  const sampleVtt = `WEBVTT

00:00:02.000 --> 00:00:04.500
<c>Welcome</c> to the <b>compaction</b> lesson.

00:00:04.500 --> 00:00:06.000
Welcome to the compaction lesson.

00:01:15.200 --> 00:01:19.800
Use subagents for isolated context windows.
`;
  const cues = parseVttOrSrt(sampleVtt);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].startSec, 2);
  assert.equal(cues[0].endSec, 6);
  assert.equal(cues[0].text, "Welcome to the compaction lesson.");
  assert.equal(cues[1].startSec, 75);
});

test("parseBibtex extracts articles and converts them to PDF TrackItems", () => {
  const bib = `
@article{koob2024neurobiology,
  title = {Neurobiology of Addiction and Executive Control},
  author = {Koob, George F. and Volkow, Nora D.},
  journal = {Lancet Psychiatry},
  year = {2024},
  doi = {10.1016/S2215-0366(24)00001-X},
  abstract = {Addiction involves three recurring stages.}
}
`;
  const parsed = parseBibtex(bib);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].citation.year, "2024");
  assert.equal(parsed[0].citation.authors, "Koob, George F., Volkow, Nora D.");

  const items = bibEntriesToTrackItems(parsed);
  assert.equal(items[0].kind, "pdf");
  assert.ok(items[0].fileName.endsWith(".pdf"));
  assert.equal(items[0].acquisitionStatus, "pending-download");
});

test("buildTrackFromFiles attaches matching .vtt subtitles and supports PDFs/Audio", () => {
  const built = buildTrackFromFiles({
    folderName: "Mixed-Study-Folder",
    files: [
      { name: "001 Lecture Intro.mp4", size: 1000 },
      { name: "001 Lecture Intro.en.vtt", size: 120 },
      { name: "002 Study Paper.pdf", size: 500 },
      { name: "003 Interview.mp3", size: 800 },
    ],
  });

  assert.equal(built.items.length, 3);
  assert.equal(built.items[0].kind, "video");
  assert.equal(built.items[0].subtitleFileName, "001 Lecture Intro.en.vtt");
  assert.equal(built.items[1].kind, "pdf");
  assert.equal(built.items[2].kind, "audio");
});

test("Bilibili script generator includes --http-chunk-size 10M range fix and Spotify resolves as official embed", () => {
  assert.equal(
    extractBilibiliBvid("https://www.bilibili.com/video/BV1MGbZ6HEYT/?p=3"),
    "BV1MGbZ6HEYT"
  );

  const scriptOut = buildScriptForSource({
    platform: "bilibili",
    rawUrl: "https://www.bilibili.com/video/BV1MGbZ6HEYT/",
    folderSlug: "ai-crash-course",
    title: "AI Coding Crash Course",
    quality: "1080p-h264",
  });
  assert.ok(scriptOut.script.includes("--http-chunk-size 10M"));
  assert.ok(scriptOut.script.includes("ai-crash-course.m3u8"));

  const spotify = resolveSpotifyEmbeds(
    "https://open.spotify.com/intl-de/episode/4rOoJ6Egrf8K2IrywzwOMk"
  );
  assert.equal(spotify.items.length, 1);
  assert.equal(spotify.items[0].kind, "embed");
  assert.equal(
    spotify.items[0].embedUrl,
    "https://open.spotify.com/embed/episode/4rOoJ6Egrf8K2IrywzwOMk?utm_source=generator"
  );
});

test("YouTube and Bilibili browser resolvers parse watch+playlist URLs and cross-OS scripts", () => {
  const parsed = parseYoutubeInput(
    "https://www.youtube.com/watch?v=t1URTKw_450&list=PLFZtry6b0WR7o6UF9_7jZwW-YtptlDm8P"
  );
  assert.deepEqual(parsed.videoIds, ["t1URTKw_450"]);
  assert.deepEqual(parsed.playlistIds, ["PLFZtry6b0WR7o6UF9_7jZwW-YtptlDm8P"]);

  assert.equal(
    extractYoutubeVideoId("https://www.youtube-nocookie.com/embed/t1URTKw_450?enablejsapi=1"),
    "t1URTKw_450"
  );
  assert.equal(
    extractYoutubeVideoId("https://www.youtube-nocookie.com/embed/videoseries?list=PL1234567890"),
    null
  );

  const bili = resolveBilibiliInBrowser(
    "https://www.bilibili.com/video/BV1MGbZ6HEYT/?p=2",
    "AI Crash Course"
  );
  assert.equal(bili.items.length, 1);
  assert.ok(bili.items[0].embedUrl?.includes("player.bilibili.com"));
  assert.ok(bili.items[0].embedUrl?.includes("page=2"));

  const winBat = buildScriptForSource({
    platform: "youtube",
    rawUrl: "https://www.youtube.com/watch?v=t1URTKw_450",
    folderSlug: "yt-course",
    title: "YT Course",
    osTarget: "windows",
  });
  assert.equal(winBat.fileName, "fetch-yt-course.bat");
  assert.ok(winBat.script.includes("yt-dlp"));

  const macCmd = buildScriptForSource({
    platform: "youtube",
    rawUrl: "https://www.youtube.com/watch?v=t1URTKw_450",
    folderSlug: "yt-course",
    title: "YT Course",
    osTarget: "mac",
  });
  assert.equal(macCmd.fileName, "fetch-yt-course.command");
});
