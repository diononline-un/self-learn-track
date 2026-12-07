import Link from "next/link";
import {
  Bookmark,
  Brain,
  Check,
  ChevronRight,
  ExternalLink,
  FolderOpen,
  GitFork,
  Globe,
  HardDrive,
  Lock,
  MessageSquarePlus,
  Microscope,
  Play,
  Server,
  ShieldCheck,
} from "lucide-react";
import {
  Footer,
  GITHUB_ISSUES_URL,
  GITHUB_PROFILE_URL,
  GITHUB_REPO_URL,
  HANDSCHLAG_URL,
} from "@/components/Footer";
import { LandingThemeToggle } from "@/components/LandingThemeToggle";
import { getPublicPlatformStats } from "@/lib/server-db";

export const dynamic = "force-dynamic";

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "LearnTrack",
      url: "https://learntrack.diononline.de",
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web Browser, Linux, macOS, Windows",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "EUR",
      },
      author: {
        "@type": "Person",
        name: "Dion Otto",
        url: "https://handschlag-digital.de",
      },
      license: "https://opensource.org/licenses/MIT",
      codeRepository: "https://github.com/diononline-un/self-learn-track",
      description:
        "Local-first study and academic research workbench for video courses, PDFs, PubMed/DOIs, and Markdown repositories with zero media uploads and optional client-side AES-256-GCM sync.",
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Does LearnTrack upload my local videos or PDFs to a server?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "No. Media files stay in ordinary folders on your disk and stream locally in your browser (0 bytes uploaded). Watch timestamps, pins, and clusters live in local IndexedDB and portable .track.json files.",
          },
        },
        {
          "@type": "Question",
          name: "How does cross-device sync protect privacy?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "The optional sync vault derives an AES-256-GCM key locally in your browser via PBKDF2-SHA256 (210,000 rounds) before uploading ciphertext. No email address is collected and server mirrors can be erased in one click.",
          },
        },
        {
          "@type": "Question",
          name: "Do I need terminal commands to import YouTube playlists, PDFs, or GitHub courses?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "No. YouTube playlists, Bilibili talks, PubMed/DOI lookups, arXiv preprints, podcasts, and GitHub Markdown courses open directly in your browser with synced timestamp notes, and Open-Access files can be saved straight into a local folder via the browser File System Access API.",
          },
        },
      ],
    },
  ],
};

export default function LandingPage() {
  const stats = getPublicPlatformStats();

  return (
    <div className="flex min-h-screen flex-col">
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: static schema.org JSON-LD
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <header className="sticky top-0 z-30 border-b bg-[var(--bg-elevated)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icon.svg"
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 shrink-0 rounded-md"
            />
            <span className="shrink-0 text-sm font-semibold tracking-tight sm:text-base">
              LearnTrack
            </span>
            <span className="hidden shrink-0 rounded-md bg-[var(--bg-muted)] px-2 py-0.5 text-xs text-[var(--fg-muted)] lg:inline-block">
              Local-first study workbench
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <LandingThemeToggle />
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost hidden items-center gap-1.5 px-3 py-1.5 text-xs font-medium md:inline-flex"
            >
              <GitFork className="h-3.5 w-3.5" />
              <span>GitHub</span>
            </a>
            <Link
              href="/app?vault=1"
              className="btn-ghost hidden items-center gap-1.5 px-3 py-1.5 text-xs font-medium sm:inline-flex"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Sync vault</span>
            </Link>
            <Link
              href="/app"
              className="btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
            >
              <span>Open workspace</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-14 px-4 py-10 sm:px-6 sm:py-14">
        {/* Hero + Indexed Track Specimen */}
        <section className="grid gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
          <div className="space-y-5">
            <p className="font-mono-num text-xs text-[var(--fg-subtle)]">
              001 · Media stays on your disk · Progress travels encrypted
            </p>

            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl sm:leading-[1.1]">
              Turn local video courses, papers, and docs into indexed study tracks.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[var(--fg-muted)]">
              A local-first workbench for self-directed study and academic literature.
              Point your browser directly at video folders, PDF studies, podcast feeds, or
              Markdown repos, with exact auto-resume, timestamp pins, nested topic
              clusters, portable <code>.track.json</code> backups, and an optional{" "}
              <strong className="font-semibold text-[var(--fg)]">
                end-to-end encrypted sync vault
              </strong>{" "}
              across machines.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/app"
                className="btn-primary inline-flex min-h-10 items-center gap-2 px-5 py-2.5 text-sm font-semibold"
              >
                <span>Start locally (no login)</span>
                <ChevronRight className="h-4 w-4" />
              </Link>
              <Link
                href="/app?vault=1"
                className="btn-ghost inline-flex min-h-10 items-center gap-2 bg-[var(--bg-elevated)] px-4 py-2.5 text-sm font-medium"
              >
                <Lock className="h-4 w-4 text-[var(--accent)]" />
                <span>
                  {stats.inviteRequired
                    ? "Sign in with invite code"
                    : "Connect E2E sync vault"}
                </span>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-[var(--fg-subtle)]">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                <span>0 bytes of media uploaded</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                <span>
                  Portable <code>.track.json</code> export
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                <span>Zen, Standard, and Studio modes</span>
              </span>
            </div>
          </div>

          {/* Signature Specimen: Indexed Workbench Preview */}
          <aside
            aria-label="Indexed track specimen"
            className="surface-card overflow-hidden divide-y"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-muted)] px-4 py-3 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <FolderOpen className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                <span className="truncate font-mono-num font-semibold text-[var(--fg)]">
                  ~/Videos/AI-Coding-Crash-Course
                </span>
              </div>
              <span className="font-mono-num text-[var(--fg-subtle)]">
                70 lessons · Studio view
              </span>
            </div>

            <div className="divide-y text-xs">
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-10 shrink-0 font-mono-num text-[var(--fg-subtle)]">
                    001
                  </span>
                  <Check className="h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                  <span className="truncate text-[var(--fg-muted)]">
                    Where We&apos;re Going
                  </span>
                </div>
                <span className="shrink-0 font-mono-num text-[var(--fg-subtle)]">
                  03:39
                </span>
              </div>

              <div className="bg-[var(--bg-muted)] px-4 py-3.5 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-10 shrink-0 font-mono-num font-bold text-[var(--accent)]">
                      029
                    </span>
                    <Play className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                    <span className="truncate font-semibold text-[var(--fg)]">
                      Killing Bloat · Problem
                    </span>
                  </div>
                  <span className="shrink-0 font-mono-num text-[var(--fg)]">
                    01:14 / 02:09
                  </span>
                </div>
                <div className="flex items-start gap-2 pl-12 text-[var(--fg-muted)]">
                  <Bookmark className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warn)]" />
                  <span>
                    <strong className="font-mono-num text-[var(--fg)]">@ 01:14</strong>{" "}
                    Isolate pure parser before wiring IndexedDB handles.
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-10 shrink-0 font-mono-num text-[var(--fg-subtle)]">
                    030
                  </span>
                  <span className="inline-block h-3.5 w-3.5 shrink-0 rounded-full border" />
                  <span className="truncate text-[var(--fg)]">
                    Killing Bloat · Solution
                  </span>
                </div>
                <span className="shrink-0 font-mono-num text-[var(--fg-subtle)]">
                  04:28
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-[var(--fg-muted)]">
              <div className="flex min-w-0 items-center gap-2">
                <Microscope className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                <span className="truncate">
                  Cluster: <strong className="text-[var(--fg)]">Addiction Research</strong>{" "}
                  / Behavioral Studies
                </span>
              </div>
              <span className="font-mono-num text-[var(--fg-subtle)]">
                PMID 31452104 · PDF p. 14
              </span>
            </div>
          </aside>
        </section>

        {/* Live Platform Telemetry Ledger */}
        <section aria-labelledby="telemetry-heading" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-2 w-2 rounded-full bg-[var(--success)]"
                aria-hidden="true"
              />
              <h2 id="telemetry-heading" className="text-base font-semibold">
                Live instance ledger
              </h2>
            </div>
            <p className="flex items-center gap-1.5 text-xs text-[var(--fg-subtle)]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
              <span>
                Anonymous SQLite item counters only. Titles, notes, and URLs stay local
                or <code>AES-256-GCM</code> encrypted.
              </span>
            </p>
          </div>

          <div className="surface-card grid divide-y sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            <div className="flex flex-col justify-between gap-2 p-4 sm:border-b lg:border-b-0">
              <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
                <span>Total workspaces</span>
                <span className="font-mono-num text-[var(--fg-subtle)]">
                  {stats.activeLast30Days} active (30d)
                </span>
              </div>
              <div className="font-mono-num text-2xl font-bold text-[var(--fg)]">
                {stats.totalUsers}
              </div>
              <div className="text-xs text-[var(--fg-subtle)]">
                Official browser &amp; synced workspaces
              </div>
            </div>

            <div className="flex flex-col justify-between gap-2 p-4 sm:border-b sm:border-l lg:border-b-0 lg:border-l-0">
              <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
                <span>Online sync adoption</span>
                <span className="font-mono-num text-[var(--accent)]">
                  {stats.vaultAdoptionPct}%
                </span>
              </div>
              <div className="space-y-2">
                <div className="font-mono-num text-2xl font-bold text-[var(--fg)]">
                  {stats.vaultUsers}{" "}
                  <span className="text-sm font-normal text-[var(--fg-muted)]">
                    vault / {stats.localOnlyUsers} local
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                  <div
                    className="h-full bg-[var(--accent)] transition-[width]"
                    style={{ width: `${stats.vaultAdoptionPct}%` }}
                  />
                </div>
              </div>
              <div className="text-xs text-[var(--fg-subtle)]">
                E2E vault vs. local-only split
              </div>
            </div>

            <div className="flex flex-col justify-between gap-2 p-4">
              <div className="text-xs text-[var(--fg-muted)]">Tracks &amp; clusters</div>
              <div className="font-mono-num text-2xl font-bold text-[var(--fg)]">
                {stats.totalTracks}
              </div>
              <div className="font-mono-num text-xs text-[var(--fg-subtle)]">
                Organized in {stats.totalClusters} topic clusters
              </div>
            </div>

            <div className="flex flex-col justify-between gap-2 p-4 sm:border-l lg:border-l-0">
              <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
                <span>Linked sources</span>
                <span className="font-mono-num font-semibold text-[var(--success)]">
                  {stats.completionRatePct}% done
                </span>
              </div>
              <div className="font-mono-num text-2xl font-bold text-[var(--fg)]">
                {stats.totalSources}
              </div>
              <div className="font-mono-num text-xs text-[var(--fg-subtle)]">
                {stats.sourcesByKind.video} video · {stats.sourcesByKind.pdf} PDF ·{" "}
                {stats.sourcesByKind.audio} audio · {stats.sourcesByKind.markdown} MD
              </div>
            </div>
          </div>
        </section>

        {/* Two Core Study Workflows */}
        <section className="space-y-5">
          <div>
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              Built for two study workflows
            </h2>
            <p className="mt-1 text-sm text-[var(--fg-muted)]">
              Direct local tools for multi-part video courses and academic literature
              trees.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="surface-card flex flex-col justify-between p-6">
              <div className="flex-1 space-y-4">
                <div className="flex items-baseline gap-2.5 border-b pb-3">
                  <span className="font-mono-num text-xs font-bold text-[var(--accent)]">
                    01
                  </span>
                  <h3 className="text-lg font-semibold">
                    Local video courses and engineering talks
                  </h3>
                </div>
                <ul className="space-y-2.5 text-sm text-[var(--fg-muted)]">
                  <li className="flex items-start gap-2.5">
                    <FolderOpen className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                    <span>
                      Streams local <code>001…070.mp4</code> and <code>.m3u8</code>{" "}
                      folders straight from disk, pairs <code>problem</code> and{" "}
                      <code>solution</code> exercises, and saves your exact second.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Bookmark className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warn)]" />
                    <span>
                      Clickable timestamp pins (<kbd>N</kbd>), revisit flags (<kbd>B</kbd>
                      ), frame snapshots, and instant search across local{" "}
                      <code>.vtt</code> subtitles.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                    <span>
                      Opens YouTube playlists, Bilibili lectures, <code>media.ccc.de</code>{" "}
                      talks, and GitHub Markdown courses straight in your browser with live
                      timestamp sync (plus optional offline downloaders for Windows, macOS,
                      and Linux).
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="surface-card flex flex-col justify-between p-6">
              <div className="flex-1 space-y-4">
                <div className="flex items-baseline gap-2.5 border-b pb-3">
                  <span className="font-mono-num text-xs font-bold text-[var(--accent)]">
                    02
                  </span>
                  <h3 className="text-lg font-semibold">
                    Academic research and nested topic clusters
                  </h3>
                </div>
                <ul className="space-y-2.5 text-sm text-[var(--fg-muted)]">
                  <li className="flex items-start gap-2.5">
                    <Brain className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                    <span>
                      Structure multi-level research trees (root question → sub-studies →
                      cross-references) with open-source domain symbols.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Microscope className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                    <span>
                      Live metadata lookup for PubMed, DOIs (OpenAlex and Unpaywall),
                      arXiv, bioRxiv, medRxiv, and BibTeX — open immediately or save
                      Open-Access PDFs directly into a local folder in one browser click.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Bookmark className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warn)]" />
                    <span>
                      Built-in PDF reader with page-number pins, structured takeaways, and
                      cross-cluster review queues.
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Zero-Knowledge Sync Architecture (Ruled Strip — No Nested Cards) */}
        <section className="surface-card overflow-hidden divide-y">
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
            <div>
              <p className="font-mono-num text-xs text-[var(--fg-subtle)]">
                Privacy architecture · Zero media upload
              </p>
              <h2 className="mt-0.5 text-xl font-bold">
                Move between machines without uploading gigabytes of files
              </h2>
            </div>
            <Link
              href="/privacy"
              className="inline-flex min-h-8 items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
            >
              <span>Read privacy policy</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid divide-y md:grid-cols-3 md:divide-x md:divide-y-0 text-xs leading-relaxed">
            <div className="flex flex-col justify-between gap-3 p-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
                  <HardDrive className="h-4 w-4 text-[var(--accent)]" />
                  <span>1. Machine A (local disk)</span>
                </div>
                <p className="text-[var(--fg-muted)]">
                  Videos and PDFs remain in ordinary folders. LearnTrack stores relative
                  filenames (<code>001 Intro.mp4</code>), watch timestamps, clusters, and
                  notes inside <code>IndexedDB</code>.
                </p>
              </div>
              <div className="font-mono-num text-xs text-[var(--fg-subtle)]">
                Storage: IndexedDB + FileSystemHandle
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 p-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
                  <Lock className="h-4 w-4 text-[var(--success)]" />
                  <span>2. Zero-knowledge vault</span>
                </div>
                <p className="text-[var(--fg-muted)]">
                  Optionally encrypt your <code>.track.json</code> in the browser with{" "}
                  <code>WebCrypto AES-256-GCM</code> derived from your passcode. No email
                  address, no password reset, and no plaintext on the server.
                </p>
              </div>
              <div className="font-mono-num text-xs text-[var(--fg-subtle)]">
                Cipher: PBKDF2-SHA256 · AES-256-GCM
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 p-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
                  <Server className="h-4 w-4 text-[var(--accent)]" />
                  <span>3. Machine B (re-link folder)</span>
                </div>
                <p className="text-[var(--fg-muted)]">
                  Decrypt your vault on a second computer: every cluster, note, and
                  timestamp loads right away. Stream online playlists directly in your
                  browser, save open files to a folder in one click, or re-link your local
                  media folder.
                </p>
              </div>
              <div className="font-mono-num text-xs text-[var(--fg-subtle)]">
                Restore: Encrypted JSON + local folder
              </div>
            </div>
          </div>
        </section>

        {/* Open Source, Self-Hosting & Feedback */}
        <section className="surface-card flex flex-col justify-between gap-6 p-6 sm:p-8 md:flex-row md:items-center">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono-num text-xs text-[var(--fg-subtle)]">
              Open source · Self-hostable via Docker
            </p>
            <h2 className="text-xl font-bold">
              Clone it, fork it, self-host it, or send feedback
            </h2>
            <p className="text-sm leading-relaxed text-[var(--fg-muted)]">
              LearnTrack is an open portfolio project by{" "}
              <a
                href={HANDSCHLAG_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--fg)] underline decoration-[var(--accent)]"
              >
                Dion Otto (Handschlag Digital)
              </a>
              . Run your own Docker container in one command, fork the code on{" "}
              <a
                href={GITHUB_PROFILE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--fg)] hover:underline"
              >
                GitHub
              </a>
              , or open an issue with suggestions and bug reports.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary inline-flex min-h-9 items-center gap-2 px-4 py-2 text-xs font-semibold"
            >
              <GitFork className="h-4 w-4" />
              <span>Clone / fork on GitHub</span>
            </a>
            <a
              href={GITHUB_ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost inline-flex min-h-9 items-center gap-2 bg-[var(--bg)] px-4 py-2 text-xs font-semibold"
            >
              <MessageSquarePlus className="h-4 w-4 text-[var(--accent)]" />
              <span>Send feedback</span>
            </a>
            <a
              href={HANDSCHLAG_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost inline-flex min-h-9 items-center gap-1.5 px-3.5 py-2 text-xs font-medium"
            >
              <span>handschlag-digital.de</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
