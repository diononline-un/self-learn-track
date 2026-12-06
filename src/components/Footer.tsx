import Link from "next/link";

export const GITHUB_REPO_URL = "https://github.com/diononline-un/self-learn-track";
export const GITHUB_ISSUES_URL =
  "https://github.com/diononline-un/self-learn-track/issues";
export const GITHUB_PROFILE_URL = "https://github.com/diononline-un";
export const HANDSCHLAG_URL = "https://handschlag-digital.de";

export function Footer() {
  return (
    <footer className="mt-auto border-t bg-[var(--bg-elevated)] py-4 text-xs text-[var(--fg-subtle)]">
      <div className="mx-auto flex max-w-[1600px] flex-col justify-between gap-2 px-4 sm:flex-row sm:items-center sm:px-6">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="font-medium text-[var(--fg-muted)]">LearnTrack</span>
          <span aria-hidden="true">·</span>
          <a
            href={HANDSCHLAG_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-8 items-center text-[var(--fg-muted)] underline decoration-[var(--border)] hover:text-[var(--fg)]"
          >
            Dion Otto (Handschlag Digital)
          </a>
          <span aria-hidden="true">·</span>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-8 items-center text-[var(--fg-muted)] hover:text-[var(--fg)]"
          >
            Clone / fork on GitHub
          </a>
          <span aria-hidden="true">·</span>
          <a
            href={GITHUB_ISSUES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-8 items-center text-[var(--accent)] hover:underline"
          >
            Feedback &amp; issues
          </a>
        </div>

        <nav className="flex flex-wrap items-center gap-4" aria-label="Legal">
          <Link
            href="/imprint"
            className="inline-flex min-h-8 items-center transition-colors hover:text-[var(--fg)]"
          >
            Imprint
          </Link>
          <Link
            href="/privacy"
            className="inline-flex min-h-8 items-center transition-colors hover:text-[var(--fg)]"
          >
            Privacy policy
          </Link>
          <Link
            href="/terms"
            className="inline-flex min-h-8 items-center transition-colors hover:text-[var(--fg)]"
          >
            Terms &amp; disclaimer
          </Link>
        </nav>
      </div>
    </footer>
  );
}
