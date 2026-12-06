import Link from "next/link";
import {
  Footer,
  GITHUB_ISSUES_URL,
  GITHUB_PROFILE_URL,
  GITHUB_REPO_URL,
  HANDSCHLAG_URL,
} from "@/components/Footer";

export default function ImprintPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <div className="flex items-center gap-4 text-xs font-medium text-[var(--accent)]">
          <Link href="/" className="inline-flex min-h-8 items-center hover:underline">
            ← Home
          </Link>
          <Link href="/app" className="inline-flex min-h-8 items-center hover:underline">
            Open workspace →
          </Link>
        </div>

        <h1 className="mt-3 text-2xl font-bold">Imprint (legal notice)</h1>
        <p className="mt-1 text-xs text-[var(--fg-muted)]">
          Information pursuant to Section 5 of the German Digital Services Act (§ 5 DDG)
        </p>

        <div className="surface-card mt-6 space-y-5 p-6 text-sm leading-relaxed">
          <section>
            <h2 className="font-semibold">Operator and legal form</h2>
            <p className="mt-1 text-[var(--fg-muted)]">
              Dion Otto
              <br />
              Handschlag Digital (sole proprietorship / Einzelunternehmen)
              <br />
              Heinrich-Heine-Str. 5
              <br />
              30173 Hannover
              <br />
              Germany
            </p>
          </section>

          <section>
            <h2 className="font-semibold">Contact and web</h2>
            <p className="mt-1 text-[var(--fg-muted)]">
              Email:{" "}
              <a
                href="mailto:kontakt@handschlag-digital.de"
                className="text-[var(--accent)] hover:underline"
              >
                kontakt@handschlag-digital.de
              </a>
              <br />
              Phone: +49 170 4416579
              <br />
              Website:{" "}
              <a
                href={HANDSCHLAG_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--accent)] hover:underline"
              >
                https://handschlag-digital.de
              </a>
            </p>
          </section>

          <section>
            <h2 className="font-semibold">VAT identification number (§ 27a UStG)</h2>
            <p className="mt-1 font-mono-num text-xs text-[var(--fg-muted)]">DE332752596</p>
          </section>

          <section>
            <h2 className="font-semibold">
              Person responsible for editorial content (§ 18 Abs. 2 MStV)
            </h2>
            <p className="mt-1 text-[var(--fg-muted)]">
              Dion Otto, Heinrich-Heine-Str. 5, 30173 Hannover, Germany
            </p>
          </section>

          <section className="border-t pt-4">
            <h2 className="font-semibold">Open source, self-hosting, and feedback</h2>
            <p className="mt-1 text-[var(--fg-muted)]">
              LearnTrack is open source. You are welcome to inspect the source code,
              clone or fork the repository, self-host your own instance via Docker, or
              submit feedback and bug reports:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[var(--fg-muted)]">
              <li>
                Repository (clone / fork / self-host):{" "}
                <a
                  href={GITHUB_REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--accent)] hover:underline"
                >
                  {GITHUB_REPO_URL}
                </a>
              </li>
              <li>
                Feedback and issue tracker:{" "}
                <a
                  href={GITHUB_ISSUES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--accent)] hover:underline"
                >
                  {GITHUB_ISSUES_URL}
                </a>
              </li>
              <li>
                GitHub profile:{" "}
                <a
                  href={GITHUB_PROFILE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--accent)] hover:underline"
                >
                  {GITHUB_PROFILE_URL}
                </a>
              </li>
            </ul>
          </section>

          <section>
            <h2 className="font-semibold">Consumer dispute resolution</h2>
            <p className="mt-1 text-xs text-[var(--fg-muted)]">
              We are neither obligated nor willing to participate in dispute resolution
              proceedings before a consumer arbitration board.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
