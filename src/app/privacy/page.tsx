import Link from "next/link";
import { Footer } from "@/components/Footer";

export default function PrivacyPage() {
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

        <h1 className="mt-3 text-2xl font-bold">Privacy policy</h1>
        <p className="mt-1 text-xs text-[var(--fg-muted)]">
          Privacy by design — local-first storage and optional zero-knowledge sync (GDPR)
        </p>

        <div className="surface-card mt-6 space-y-5 p-6 text-sm leading-relaxed">
          <section>
            <h2 className="font-semibold">1. Local-first operation (zero media upload)</h2>
            <p className="mt-1 text-[var(--fg-muted)]">
              LearnTrack operates locally in your browser without requiring an account.
              Linked media files (videos, PDFs, audio, Markdown) never leave your local
              disk. Your playlists, topic clusters, watch progress, and notes are stored
              inside your browser&apos;s local <code>IndexedDB</code> (§ 25 Abs. 2 Nr. 2
              TDDDG).
            </p>
          </section>

          <section>
            <h2 className="font-semibold">
              2. Anonymous aggregate platform telemetry (no PII)
            </h2>
            <p className="mt-1 text-[var(--fg-muted)]">
              To display public project usage metrics on our landing page without cookies
              or third-party analytics, the workspace generates a random anonymous
              workspace ID (<code>ws_…</code>) and reports aggregate item counts only
              (number of tracks, clusters, source types, completed items, and whether an
              online vault is linked — Art. 6(1)(f) GDPR). No titles, file names, URLs, or
              notes are included in these counters.
            </p>
          </section>

          <section>
            <h2 className="font-semibold">
              3. Optional zero-knowledge sync vault (end-to-end encrypted)
            </h2>
            <p className="mt-1 text-[var(--fg-muted)]">
              If you voluntarily create a cross-device sync vault (Art. 6(1)(b) GDPR),
              your browser derives two separate cryptographic keys from your passcode via{" "}
              <code>PBKDF2-SHA256 (210,000 iterations)</code>:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[var(--fg-muted)]">
              <li>
                Your <code>AES-256-GCM</code> encryption key never leaves your browser and
                encrypts your entire workspace JSON prior to upload. We cannot read or
                decrypt your track titles, notes, or source links.
              </li>
              <li>
                Our SQLite database stores only your chosen handle, a{" "}
                <code>scrypt</code>-hashed authentication verifier, the encrypted
                ciphertext, timestamps, and anonymous item counts. No email address is
                collected.
              </li>
              <li>
                <strong>1-click self-service erasure (Art. 17 GDPR):</strong> You can
                permanently delete your entire server mirror at any time directly inside
                the sync vault dialog.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="font-semibold">
              4. External API lookups and no third-party trackers
            </h2>
            <p className="mt-1 text-[var(--fg-muted)]">
              We do not load external ad networks, analytics scripts, or third-party font
              CDNs. When you actively query external sources in the Source Studio (such
              as PubMed, OpenAlex, arXiv, GitHub, iTunes, or official Spotify embeds),
              your browser connects directly to the respective provider at your request.
            </p>
          </section>

          <section>
            <h2 className="font-semibold">5. Server access logs and rate limiting</h2>
            <p className="mt-1 text-[var(--fg-muted)]">
              When visiting this website, our self-hosted web server processes technically
              necessary connection metadata (IP address, timestamp, requested path) and
              applies short-lived in-memory IP rate limiting against brute-force abuse
              (Art. 6(1)(f) GDPR).
            </p>
          </section>

          <section>
            <h2 className="font-semibold">6. Controller and your GDPR rights</h2>
            <p className="mt-1 text-[var(--fg-muted)]">
              The data controller is Dion Otto (see{" "}
              <Link href="/imprint" className="text-[var(--accent)] hover:underline">
                Imprint
              </Link>{" "}
              for contact details). Under the GDPR, you have the right to access,
              rectification, erasure, restriction of processing, data portability, and to
              lodge a complaint with a supervisory authority.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
