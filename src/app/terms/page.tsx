import Link from "next/link";
import { Footer } from "@/components/Footer";

export default function TermsPage() {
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

        <h1 className="mt-3 text-2xl font-bold">Terms of use &amp; disclaimer</h1>
        <p className="mt-1 text-xs text-[var(--fg-muted)]">
          Learn enabler policy, authorized content, and self-custody responsibility
        </p>

        <div className="surface-card mt-6 space-y-5 p-6 text-sm leading-relaxed">
          <section>
            <h2 className="font-semibold">
              1. Technical learning tool only (&ldquo;Learn enabler&rdquo;)
            </h2>
            <p className="mt-1 text-[var(--fg-muted)]">
              LearnTrack is an open-source workspace and technical organization tool for
              self-directed study and academic research. Our server never hosts, mirrors,
              proxies, or distributes third-party media files.
            </p>
          </section>

          <section>
            <h2 className="font-semibold">
              2. No unlawful acquisition · Use strictly at your own risk
            </h2>
            <p className="mt-1 text-[var(--fg-muted)]">
              We explicitly advise against downloading copyrighted works without
              authorization, violating third-party platform terms of service, or
              circumventing effective technical protection measures / DRM (§§ 53, 95a
              German Copyright Act / UrhG). Running any generated local archival script or
              optional local companion process on your own machine occurs strictly at your
              own initiative, responsibility, and risk — and is intended solely for
              authorized content (such as Open-Access publications, Creative Commons
              lectures, your own recordings, or lawful private copies).
            </p>
          </section>

          <section>
            <h2 className="font-semibold">
              3. Free tool · No email · No password recovery
            </h2>
            <p className="mt-1 text-[var(--fg-muted)]">
              LearnTrack is provided free of charge. Because we do not collect email
              addresses and encrypt vault mirrors end-to-end in your browser,{" "}
              <strong>there is no password reset mechanism</strong>. Safeguarding your
              passcode and exporting periodic <code>.track.json</code> backups is
              exclusively your own responsibility. Browser resets, private browsing modes,
              or forgotten passcodes will result in permanent loss of unexported progress.
            </p>
          </section>

          <section>
            <h2 className="font-semibold">4. Warranty and limitation of liability</h2>
            <p className="mt-1 text-[var(--fg-muted)]">
              This software and hosted instance are provided &ldquo;as is&rdquo; without
              any guarantee of continuous availability. For gratuitous provision under
              German law (§ 599 BGB analog), liability is limited to intent and gross
              negligence. Any liability for user-executed local scripts or local files is
              excluded.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
