import test from "node:test";
import assert from "node:assert/strict";
import {
  buildTrackFromFiles,
  cleanLessonLabel,
  computeStreakDays,
  computeTrackStats,
  parseM3u8,
  validatePortableImport,
} from "./course-parser.ts";

const SAMPLE_M3U8 = `#EXTM3U
#PLAYLIST:AI Coding Crash Course
#EXTINF:219,001 Where We're Going
001 Where We're Going.mp4
#EXTINF:372,014 Smart Zone _ Dumb Zone
014 Smart Zone _ Dumb Zone.mp4
#EXTINF:332,016 How Much Did It Cost_
016 How Much Did It Cost_.mp4
#EXTINF:129,029 Killing Bloat - problem
029 Killing Bloat - problem.mp4
#EXTINF:268,030 Killing Bloat - solution
030 Killing Bloat - solution.mp4
`;

test("parseM3u8 extracts playlist title, durations, and file order", () => {
  const parsed = parseM3u8(SAMPLE_M3U8);
  assert.equal(parsed.playlistTitle, "AI Coding Crash Course");
  assert.equal(parsed.orderedFiles.length, 5);
  assert.equal(parsed.entries.get("029 Killing Bloat - problem.mp4")?.durationSec, 129);
});

test("cleanLessonLabel strips numeric prefix, fixes yt-dlp underscores, and tags problem/solution pairs", () => {
  assert.deepEqual(cleanLessonLabel("014 Smart Zone _ Dumb Zone.mp4", 1), {
    code: "014",
    title: "Smart Zone / Dumb Zone",
    groupRole: undefined,
    pairName: undefined,
  });

  assert.deepEqual(cleanLessonLabel("016 How Much Did It Cost_.mp4", 2), {
    code: "016",
    title: "How Much Did It Cost?",
    groupRole: undefined,
    pairName: undefined,
  });

  assert.deepEqual(cleanLessonLabel("029 Killing Bloat - problem.mp4", 3), {
    code: "029",
    title: "Killing Bloat",
    groupRole: "problem",
    pairName: "Killing Bloat",
  });
});

test("buildTrackFromFiles + computeTrackStats calculate progress and playback-speed remaining time", () => {
  const track = buildTrackFromFiles({
    folderName: "AI-Coding-Crash-Course",
    files: [
      { name: "030 Killing Bloat - solution.mp4", size: 200 },
      { name: "001 Where We're Going.mp4", size: 100 },
      { name: "029 Killing Bloat - problem.mp4", size: 150 },
      { name: "README.md", size: 50 },
    ],
    m3u8Text: SAMPLE_M3U8,
  });

  // Follows m3u8 order rather than raw unsorted array order
  assert.equal(track.items.length, 3);
  assert.equal(track.items[0].code, "001");
  assert.equal(track.items[1].groupRole, "problem");
  assert.equal(track.items[2].groupRole, "solution");

  track.items[0].completed = true;
  track.items[1].watchedSec = 60;
  track.playbackRate = 1.5;

  const stats = computeTrackStats(track);
  // Total = 219 + 129 + 268 = 616, watched = 219 + 60 = 279, remaining = 337, at 1.5x = 225
  assert.equal(stats.totalDurationSec, 616);
  assert.equal(stats.watchedDurationSec, 279);
  assert.equal(stats.remainingAtSpeedSec, 225);
});

test("computeStreakDays counts consecutive active days and tolerates today not started yet", () => {
  const log = {
    "2026-12-04": 600,
    "2026-12-05": 900,
  };
  assert.equal(computeStreakDays(log, "2026-12-06"), 2);
  assert.equal(computeStreakDays({ ...log, "2026-12-06": 120 }, "2026-12-06"), 3);
  assert.equal(computeStreakDays(log, "2026-12-07"), 0);
});

test("validatePortableImport rejects malformed input and accepts valid workspace exports", () => {
  assert.throws(() => validatePortableImport("nope"));
  assert.throws(() => validatePortableImport({ foo: "bar" }));

  const valid = validatePortableImport({
    schemaVersion: 1,
    clusters: [
      {
        id: "c1",
        parentId: null,
        title: "Suchtforschung",
        icon: "Brain",
        relatedClusterIds: [],
      },
    ],
    tracks: [
      {
        id: "t1",
        title: "Crash Course",
        clusterId: "c1",
        items: [{ id: "i1", title: "Intro", fileName: "001 Intro.mp4", durationSec: 120 }],
      },
    ],
    settings: { theme: "paper", density: "studio" },
    studySecondsByDay: { "2026-12-06": 300 },
  });

  assert.equal(valid.clusters?.length, 1);
  assert.equal(valid.clusters?.[0].icon, "Brain");
  assert.equal(valid.tracks.length, 1);
  assert.equal(valid.tracks[0].clusterId, "c1");
  assert.equal(valid.settings?.theme, "paper");
  assert.equal(valid.studySecondsByDay?.["2026-12-06"], 300);
});
