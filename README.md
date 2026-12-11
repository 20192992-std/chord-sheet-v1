# Chord Sheet

A free chord-and-lyric sheet formatter. Paste a chart, see a clean lead sheet, transpose it, and save a PDF. Browsing needs no account; log in to save songs and songbooks in Neon Postgres.

## Stack

- `client/` — React 19 + TypeScript + Vite, React Router v7 (data mode)
- `server/` — Express + TypeScript, PostgreSQL (`pg`), zod
- Root — pnpm workspace, `concurrently` to run both dev servers

The client chrome uses Tailwind CSS v4 plus shadcn-style copy-in primitives (`client/src/components/ui`, themed to the app's own CSS variables) and lucide icons. Tailwind preflight is deliberately omitted so the hand-written chord-sheet and print CSS keeps working; only theme, utilities, and a small form-control reset are loaded.

Tavily web search is called only from the Express server. The API key never reaches the browser. Page import also runs on the server, only when you explicitly ask for a specific URL.

## Setup

Requires Node.js 20+.

```bash
pnpm install
cp server/.env.example server/.env
neon link --project-id <project-id> --branch <branch-name>
```

The Neon CLI writes `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to the root `.env.local`; the server loads that file automatically. Open `server/.env` and set your Tavily key:

```
TAVILY_API_KEY=tvly-your-key-here
PORT=3001
```

Get a key at https://tavily.com. The library, editor, preview, transposition, and PDF export work without a key; only `/search` needs it.

Then:

```bash
pnpm dev
```

- Client: http://localhost:5173
- Server: http://localhost:3001 (Vite proxies `/api` to it)

The server applies Postgres schema migrations on startup and seeds an empty database with one short original demo song, "Paper Lanterns", plus public-domain hymns. To transfer an existing `server/data/songs.db`, run `pnpm migrate:sqlite` before starting the server. It preserves accounts, sessions, songs, songbooks, and entries, and refuses to merge into a Neon database that already contains app records. Run `pnpm seed:hymns` to add any missing hymns.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Run Express and Vite together |
| `pnpm migrate:sqlite` | Transfer the existing SQLite database to Neon Postgres |
| `pnpm test` | Vitest suites for chord parsing/PDF (client) and songbook store, URL safety, text extraction (server) |
| `pnpm typecheck` | TypeScript check, server then client |
| `pnpm build` | Production build of the client into `client/dist` |
| `pnpm start` | Start the Express server only |

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Saved songs, filterable by title/artist via `?q=` |
| `/song/new` | Paste and format a new chart; `?import=<url>` opens the import panel with that URL |
| `/song/:id/view` | Read-only two-column chord sheet with its own key switch; `?transpose=` and `?flats=1` apply a songbook entry's settings |
| `/song/:id` | Edit an existing chart |
| `/search` | Tavily results to find a chart elsewhere (title, domain, 200-char snippet) |
| `/books` | All songbooks: create, rename, duplicate, delete |
| `/books/:id` | Ordered set list with drag-to-reorder, per-song transpose/flats, PDF export |

Search itself only returns links. Importing is a separate, explicit step: open a result's "Import to editor", fetch the page on the server, review the extracted text, then choose "Use this text". Nothing is fetched from search automatically and nothing is saved until you save the song. Search results are cached in memory for 10 minutes and the endpoint is rate-limited to 20 requests/minute.

## Importing a page

The editor's import panel (`/song/new?import=…` or the link under each search result) asks the server to fetch one public page and reduce it to plain text. Preformatted `<pre>` or `<textarea>` content wins when present; otherwise the readable page text is used. A preview shows the title and the first 4,000 characters, and the editor is only filled after you confirm.

The fetcher is deliberately narrow:

- `http`/`https` only, standard ports, no credentials in the URL
- Loopback, private, link-local, and cloud-metadata addresses are rejected for IP literals and after DNS resolution, and the resolved address is re-checked at connect time
- Redirects are re-validated per hop (max 3), and HTTPS→HTTP downgrades are refused
- 10-second timeout, 2 MB raw / 4 MB decompressed cap, 50 KB returned text
- HTML/plain-text content types only; gzip, deflate, and brotli are supported
- 10 imports/minute, with no persistence of fetched pages

## Songbooks

A songbook is a private ordered set list for a gig, visible only to its creator. "Add to songbook" on the library cards and song page opens a picker showing the creator's books that do not already contain the song. Each entry remembers its own transpose (−11 to +11) and sharp/flat preference, so a song can sit in a different key in different books.

On `/books/:id`, drag rows by the handle or focus the handle and press Space, then the arrow keys. Reordering is saved immediately in one transaction. "Export PDF" can add a title page and a contents page with page numbers; every song starts on a new page with its saved transpose and respelling at the text size you pick (10 pt by default), and the list shows that size and page count for each song. Empty books disable export.

## Chart formatting

The editor is preserve-first: pasted text keeps the columns and line breaks it arrived with. The textarea disables wrapping, uses a monospace font with 4-column tabs, and inserts the clipboard text exactly as copied. The preview renders one source line per line in a monospace block with no re-wrapping (it scrolls horizontally when a line is too wide), except that a paste which arrived one token per line is shown tidied (see below). Chord tokens and inline `[G]` brackets are drawn bold blue; the brackets stay muted. Detection only styles the text, never changes it.

Saving applies only width-preserving normalization: CRLF→LF, non-breaking spaces and zero-width characters become spaces or nothing, tabs expand at 4-column stops, and markdown link wrappers on chord lines (`[G](https://…)`) become `G` with the same number of spaces added, so every chord stays in its column. Leading and trailing spaces are never trimmed. The content is stored in `songs.content`; the exact paste is kept in `songs.original` so a later rebuild can be undone.

Some sites copy as one token per line with chords glued to the first syllable (`Dsee`, `Bm7Coming`). The stored text is never changed, but the preview and PDF show a tidied reading built from the fragments (section labels start a block, the longest valid chord prefix is matched, line breaks at capitals and around 45 characters). **Show raw** swaps back to the exact paste; **Use tidied text** writes that reading into the editor, with **Undo tidy** restoring the raw text.

Charts are plain text. The renderer understands:

- Inline chords: `[G]Amazing [D]grace`
- Chords above lyrics, aligned by column position:
  ```
  G       D
  Amazing grace
  ```
- Section labels: `[Verse 1]`, `[Chorus]`, `Bridge:`, `[Pre-Chorus]`, `[Outro]`, and similar
- Chord-line shorthand: `G  D  Em  C`, `| G | D |`, `(x2)`, `N.C.`, dash runs such as `AM---F-G--`
- Slash chords: `E/G#`, `D/F#`, `C6/9`
- Suffixes: `m`, `maj7`, `m7b5`, `sus4`, `add9`, `dim`, `aug` and friends

Transposition shifts −11 to +11 semitones, including slash basses, and can respell chords as sharps or flats. Lines that are not chords (for example `F--cho..`) stay as plain lyrics, so junk text never breaks the sheet.

Content is limited to 50 KB per song.

## API

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/api/songs?q=` | List/search by title or artist |
| `GET` | `/api/songs/:id` | One song |
| `GET` | `/api/songs/:id/songbooks` | Ids of books that already contain the song |
| `POST` | `/api/songs` | Create, zod-validated |
| `PUT` | `/api/songs/:id` | Update |
| `DELETE` | `/api/songs/:id` | Delete |
| `GET` | `/api/search?q=` | Tavily results: `title`, `url`, `domain`, `snippet` only |
| `POST` | `/api/import` | Fetch one public page `{url}` and return `{url, finalUrl, title, text, truncated}` |
| `GET` | `/api/songbooks` | The signed-in user's books with song counts |
| `POST` | `/api/songbooks` | Create `{name}` |
| `GET` | `/api/songbooks/:id` | Book with ordered songs |
| `PUT` | `/api/songbooks/:id` | Rename `{name}` |
| `DELETE` | `/api/songbooks/:id` | Delete book and its entries |
| `POST` | `/api/songbooks/:id/duplicate` | Copy positions, transposes, and flats |
| `POST` | `/api/songbooks/:id/songs` | Append `{songId, transpose?, use_flats?}` |
| `PUT` | `/api/songbooks/:id/order` | Reorder `{ids: entryId[]}` in one transaction |
| `PATCH` | `/api/songbooks/:id/songs/:entryId` | Update `{transpose?, use_flats?}` |
| `DELETE` | `/api/songbooks/:id/songs/:entryId` | Remove one entry |

Full Tavily page content is never stored or returned, and search results are never auto-imported. `/api/import` returns only the extracted text of a page you named, keeps nothing on disk, and never runs from search.

## PDF export

"Save as PDF" builds an A4 lead sheet per song with jsPDF. The page uses 8 mm margins, two equal columns with a 5 mm gutter (or one wide column), and a borderless Helvetica title with the artist and key. Chart text uses jsPDF's built-in Helvetica (Arial-like) face at a selectable size (10 pt by default); chord positions are measured against the lyric line in the proportional face, and long lines wrap to the column width. Chord tokens on chord lines are bold blue, section labels are bold grey, and the footer carries a page number. The app UI uses locally bundled IBM Plex Sans and IBM Plex Mono fonts, covered by the SIL Open Font License in `client/src/assets/fonts/OFL.txt`.

The PDF size keeps every song in a book at the same visual size. A line wider than the column is wrapped at the last space; a chord line and the lyric line under it are cut at the same column so they stay paired. A song that does not fit one page flows left column, right column, then continues on a new page with the header repeated. Columns break near the halfway point at a blank line or section boundary, never between a chord line and its lyric line or right after a section label. When the chart contains repeated labeled sections, the editor offers **Collapse repeated sections in PDF**, printing each once with an `(x2)` marker. The filename comes from the song title. `Ctrl+P` also prints the preview.

The editor's **PDF columns** and **PDF size** controls apply to its export only; the preview always shows one preserved block. Songbooks export one combined PDF in the saved list order, with an optional title page, contents with page numbers, a **2 columns / 1 column wide** layout choice, and a **Text size** choice for the whole book. Each song starts on a new page, numbered in order after any front pages, and takes as many pages as it needs. The songbook screen shows the size and page count for every song.

## Content note

This app is a formatter for text you paste in. Search returns links only; importing a page is an explicit action where you name the URL and review the extracted text before saving. It does not ship copyrighted lyrics: the seed data is one original demo song and public-domain hymns published before 1929.
