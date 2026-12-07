# LearnTrack

Open-source, local-first workbench for self-directed video courses and academic literature (`https://learntrack.diononline.de`). Media files remain on your disk (`0 bytes` uploaded to any server), study progress and notes live locally in `IndexedDB` and portable `.track.json` files, and an optional zero-knowledge sync vault (`WebCrypto AES-256-GCM` + `node:sqlite`) mirrors your workspace across machines without exposing titles, URLs, or notes.

Built by Dion Otto ([Handschlag Digital](https://handschlag-digital.de) · [GitHub](https://github.com/diononline-un)). Clone it, fork it, self-host it, or [open an issue with feedback](https://github.com/diononline-un/self-learn-track/issues).

## Core workflows

| Area | How it works |
|---|---|
| Local video & media tracks | Point your browser at any local folder of `.mp4`, `.mkv`, `.webm`, `.mp3`, `.pdf`, or `.md` files (`showDirectoryPicker` with 1-click reconnect in Chromium, `webkitdirectory` and drag-and-drop in all browsers). Automatically parses `.m3u8` playlists, pairs `problem` and `solution` lessons, remembers exact playback timestamps, captures frame snapshots, and searches local `.vtt`/`.srt` subtitles. |
| Academic clusters & PDFs | Organize root research topics, nested sub-clusters, and cross-references with open-source `lucide-react` symbols. Includes an integrated PDF reader with page-number pins, structured takeaways, BibTeX (`.bib`) import, and live metadata/abstract/Open-Access PDF lookup via PubMed, OpenAlex, Unpaywall, and arXiv. |
| Browser source importer | Paste PubMed IDs, DOIs, arXiv preprints, YouTube playlists, Bilibili talks, `media.ccc.de` recordings, open podcast RSS feeds, Spotify episode embeds, or GitHub Markdown folders to open them immediately in your browser (with live YouTube timestamp sync and 1-click local folder saving via `showDirectoryPicker`). Optional offline archival scripts (`.bat` / `.command` / `.sh`) and an optional localhost developer helper (`pnpm companion`) are available for power users. |
| Focus modes & themes | Switch independently between `Zen` (media only), `Standard` (media + queue), and `Studio` (media + takeaways/pins/transcript + queue) across `Dark`, `Light`, `Paper`, and `Mono` themes. |
| Portable JSON & E2E sync vault | Export or import `.track.json` files at any time, enable automatic `.track.json` writes into your local folder, or sync end-to-end encrypted state (`PBKDF2-SHA256` 210,000 rounds + `AES-256-GCM`) across devices with 1-click GDPR server erasure. |

## Keyboard shortcuts (player view)

| Key | Action |
|---|---|
| `Space` | Play or pause active video/audio |
| `J` / `L` | Seek `-10s` / `+10s` |
| `N` | Create timestamp or page note at current position |
| `B` | Flag current timestamp or page to revisit later |
| `M` | Mark active source complete or incomplete |
| `1` / `2` / `3` | Switch between `Zen`, `Standard`, and `Studio` density |

## Local development

```bash
pnpm install
pnpm dev
# Optional in a second terminal (localhost-only companion for live yt-dlp previews & SSE jobs):
pnpm companion
```

Run unit tests and production build:

```bash
pnpm test
pnpm build
```

## Self-hosting with Docker Compose

```bash
git clone https://github.com/diononline-un/self-learn-track.git
cd self-learn-track
docker compose up -d --build
```

`docker-compose.yml` binds to `127.0.0.1:3030` and persists the SQLite database in `./data` so you can place Nginx, Caddy, or Traefik in front of it.

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3030` | HTTP port inside the Next.js server |
| `LEARNTRACK_DB_PATH` | `./data/learntrack.sqlite` | Path to SQLite file storing encrypted vault blobs & anonymous item counters |
| `LEARNTRACK_INVITE_CODES` | unset (open) | Optional comma-separated invite codes required when registering a new sync vault |

## License and feedback

MIT License. Feedback, ideas, and pull requests are welcome at [github.com/diononline-un/self-learn-track/issues](https://github.com/diononline-un/self-learn-track/issues).
