import { buildTrackFromFiles, parseM3u8 } from "./course-parser";
import type { LearningTrack } from "./types";

const AI_CODING_CRASH_COURSE_M3U8 = `#EXTM3U
#PLAYLIST:AI Coding Crash Course
#EXTINF:219,001 Where We're Going
001 Where We're Going.mp4
#EXTINF:206,002 Choosing Your Plan and Model
002 Choosing Your Plan and Model.mp4
#EXTINF:465,003 Setting Up the Project
003 Setting Up the Project.mp4
#EXTINF:141,004 Installing Claude Code
004 Installing Claude Code.mp4
#EXTINF:337,005 How To Run the Exercises
005 How To Run the Exercises.mp4
#EXTINF:316,006 Database Migrations
006 Database Migrations.mp4
#EXTINF:149,007 Resetting to a Clean Slate
007 Resetting to a Clean Slate.mp4
#EXTINF:240,008 Installing The Request Logger
008 Installing The Request Logger.mp4
#EXTINF:156,009 Navigating The Discord
009 Navigating The Discord.mp4
#EXTINF:221,010 Models, Harnesses, Agents, Environments
010 Models, Harnesses, Agents, Environments.mp4
#EXTINF:277,011 Non-Determinism
011 Non-Determinism.mp4
#EXTINF:470,012 Turns And Model Provider Requests
012 Turns And Model Provider Requests.mp4
#EXTINF:230,013 Sessions And The Context
013 Sessions And The Context.mp4
#EXTINF:372,014 Smart Zone _ Dumb Zone
014 Smart Zone _ Dumb Zone.mp4
#EXTINF:184,015 Statelessness
015 Statelessness.mp4
#EXTINF:332,016 How Much Did It Cost_
016 How Much Did It Cost_.mp4
#EXTINF:441,017 Hallucination
017 Hallucination.mp4
#EXTINF:460,018 Effort
018 Effort.mp4
#EXTINF:345,019 Choosing A Model
019 Choosing A Model.mp4
#EXTINF:137,020 Subagents
020 Subagents.mp4
#EXTINF:48,021 Intro
021 Intro.mp4
#EXTINF:290,022 Managing Your Claude Code Session
022 Managing Your Claude Code Session.mp4
#EXTINF:157,023 Prompting in the Terminal
023 Prompting in the Terminal.mp4
#EXTINF:117,024 Claude and Your IDE
024 Claude and Your IDE.mp4
#EXTINF:170,025 Going Forwards and Backwards in Time
025 Going Forwards and Backwards in Time.mp4
#EXTINF:227,026 Running Bash Commands
026 Running Bash Commands.mp4
#EXTINF:375,027 Permissions
027 Permissions.mp4
#EXTINF:230,028 Your Starting Context
028 Your Starting Context.mp4
#EXTINF:129,029 Killing Bloat - problem
029 Killing Bloat - problem.mp4
#EXTINF:268,030 Killing Bloat - solution
030 Killing Bloat - solution.mp4
#EXTINF:93,031 Showing Context in the Status Line
031 Showing Context in the Status Line.mp4
#EXTINF:170,032 Codebase Exploration - problem
032 Codebase Exploration - problem.mp4
#EXTINF:419,033 Codebase Exploration - solution
033 Codebase Exploration - solution.mp4
#EXTINF:158,034 The _teach Skill - problem
034 The _teach Skill - problem.mp4
#EXTINF:269,035 The _teach Skill - solution
035 The _teach Skill - solution.mp4
#EXTINF:136,036 Build a Feature - problem
036 Build a Feature - problem.mp4
#EXTINF:338,037 Build a Feature - solution
037 Build a Feature - solution.mp4
#EXTINF:284,038 Why Plan Mode Sucks
038 Why Plan Mode Sucks.mp4
#EXTINF:153,039 The Grill-Execute-Clear Loop - problem
039 The Grill-Execute-Clear Loop - problem.mp4
#EXTINF:691,040 The Grill-Execute-Clear Loop - solution
040 The Grill-Execute-Clear Loop - solution.mp4
#EXTINF:400,041 Compaction
041 Compaction.mp4
#EXTINF:245,042 Handing Off
042 Handing Off.mp4
#EXTINF:377,043 Clear, Compact, Handoff, Or Subagent
043 Clear, Compact, Handoff, Or Subagent.mp4
#EXTINF:281,044 Auto-Compaction
044 Auto-Compaction.mp4
#EXTINF:351,045 The Steering Map
045 The Steering Map.mp4
#EXTINF:332,046 Steering With A Pointer - problem
046 Steering With A Pointer - problem.mp4
#EXTINF:243,047 Steering With A Pointer - solution
047 Steering With A Pointer - solution.mp4
#EXTINF:289,048 What Are Agent Skills_
048 What Are Agent Skills_.mp4
#EXTINF:49,049 Write A Skill - problem
049 Write A Skill - problem.mp4
#EXTINF:221,050 Write A Skill - solution
050 Write A Skill - solution.mp4
#EXTINF:103,051 User Vs Project Skills
051 User Vs Project Skills.mp4
#EXTINF:293,052 Navigation Pointers
052 Navigation Pointers.mp4
#EXTINF:290,053 Pruning
053 Pruning.mp4
#EXTINF:122,054 Trying Out Pruning - problem
054 Trying Out Pruning - problem.mp4
#EXTINF:921,055 Trying Out Pruning - solution
055 Trying Out Pruning - solution.mp4
#EXTINF:140,056 Claude Code's Automatic Memory
056 Claude Code's Automatic Memory.mp4
#EXTINF:126,057 How to Tackle Massive Tasks
057 How to Tackle Massive Tasks.mp4
#EXTINF:282,058 Set Up Your Issue Tracker
058 Set Up Your Issue Tracker.mp4
#EXTINF:89,059 Write Great Specs With This Skill - problem
059 Write Great Specs With This Skill - problem.mp4
#EXTINF:797,060 Write Great Specs With This Skill - solution
060 Write Great Specs With This Skill - solution.mp4
#EXTINF:286,061 Split Features Across Context Windows With Tickets - problem
061 Split Features Across Context Windows With Tickets - problem.mp4
#EXTINF:200,062 Split Features Across Context Windows With Tickets - solution
062 Split Features Across Context Windows With Tickets - solution.mp4
#EXTINF:311,063 Executing Your Tickets - problem
063 Executing Your Tickets - problem.mp4
#EXTINF:993,064 Executing Your Tickets - solution
064 Executing Your Tickets - solution.mp4
#EXTINF:206,065 Should You Keep Your Specs_
065 Should You Keep Your Specs_.mp4
#EXTINF:124,066 Rerouting_ When The Destination Changes
066 Rerouting_ When The Destination Changes.mp4
#EXTINF:119,067 The Goal Command
067 The Goal Command.mp4
#EXTINF:305,068 Enforcing Your Coding Standards
068 Enforcing Your Coding Standards.mp4
#EXTINF:127,069 Ask Matt
069 Ask Matt.mp4
#EXTINF:154,070 Where You Go From Here
070 Where You Go From Here.mp4`;

export function createAiCodingPresetTrack(): LearningTrack {
  const parsed = parseM3u8(AI_CODING_CRASH_COURSE_M3U8);
  return buildTrackFromFiles({
    folderName: "AI-Coding-Crash-Course",
    files: parsed.orderedFiles.map((name) => ({ name, size: 0 })),
    m3u8Text: AI_CODING_CRASH_COURSE_M3U8,
    readmeText: "70 parts · 1080p H.264 · Local folder: ~/Videos/AI-Coding-Crash-Course",
  });
}
