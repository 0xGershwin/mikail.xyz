# mikail.xyz (prototype)

Mikail Rahman's personal site. Home follows the approved Direction A v2 design. On desktop every page shares one two-pane shell (a fixed left rail, a scrolling right pane); phones and tablets get one column. Static Astro site, local only for now.

## Run it

```sh
npm install
npm run dev       # local dev server at http://localhost:4321
npm run build     # static output in dist/
npm run preview   # serve dist/ locally
```

Node 20+ (built with Node 24). No other services.

## Where the content lives

| What | File |
| --- | --- |
| Name, bio, "Currently building" (name, link, caption), social links (label, icon, url), "updated" date | `src/data/site.json` |
| Recent wins (logo light/dark, track, place incl. "Finalist", optional link) | `src/data/wins.json` |
| Featured video (file, poster, caption, X link); newest first, home shows the first | `src/data/videos.json` |
| Products of my free time (home rows) | `src/data/products.json` |
| Product pages: Campus Explorer, Glovebox, Puma, Doubles Rush | `src/content/products/*.md` |
| Folio links | `src/data/folio.json` |
| Changelog behind "This site is evolving" | `src/data/changelog.json` |
| Folio write-up | `src/content/longform/folio.md` |
| GTII report | `src/content/longform/gtii.md` (generated, see below) |
| Gershwin posts (one file each) | `src/content/gershwin/*.md` |

Product pages: front matter has `title`, `outline`, `description`, `icon` (in `public/assets/icons/`), `meta`, `status`, `live` (`{ label, url }`; `url: null` shows a dashed "Live link coming soon" placeholder) and optional `notes` (small print at the bottom). Screenshots live in `public/img/<product>/`, resized JPEGs with width/height set and lazy-loaded below the fold. `/take-home/` is a static redirect to `/puma/` (`src/pages/take-home.astro`).

Gershwin posts: front matter has `title`, `type` (`flow`, `built` or `bake-off`), `summary`, `status` (`draft` or `published`) and `order`. Drafts show a Draft label.

The GTII report is compiled from the original post in `_inputs/gtii/` by `python3 tools/compile-gtii.py` (light cleanup only). Edit `src/content/longform/gtii.md` directly from now on, or re-run the script if the source changes. It isn't linked from home any more; it's reachable at `/writing/gtii/` and from the changelog.

## Code

- `src/layouts/Base.astro`: the shell for every page: `Rail` on the left, the page in `<main class="pane" id="main" tabindex="-1">`. Subpages get `Back` (compact avatar + name below 1024px, "← Home" from 1024px) and `Footer`. It loads the one site script, `src/scripts/site.js`.
- `src/scripts/router.js`: client-side navigation. Internal clicks fetch the next page, swap only `#main`, patch the rail in place (it is never replaced) and slide the pane in (280ms, 32px, forward from the right, back from the left; nothing under reduced motion). It also handles scroll restoration, prefetch on hover/focus/touch, head/meta updates, focus and route announcements, and falls back to a normal load for anything it can't handle (404s, `/take-home/`, other origins, new tabs). Per-page code registers with `onPageLoad(fn)` so it runs after every swap. See NOTES.md (v7).
- `src/components/Rail.astro`: avatar + name (links to /), bio, Currently building Folio with the preview (desktop) or the featured video (below 1024px), jump links (`#wins` / `#products` on home, `/#wins` / `/#products` elsewhere) and socials. Below 1024px it's stacked at the top of home and hidden on subpages.
- `src/components/Videos.astro` + `VideoCard.astro`: the featured video. Home renders it twice (top of the pane from 1024px, in the rail in place of the Folio screenshot below that) and CSS shows one. `src/scripts/videos.js` loads metadata for the visible one only, pauses videos when the router swaps pages, and hands playback over when the window crosses 1024px. `FEATURED` in `Videos.astro` is how many are shown: that's where a carousel or grid would go.
- `src/components/Socials.astro`: the one socials component (rail and subpage footer): inline 16px monochrome marks, hairline pills.
- `src/styles/site.css`: all styles and tokens, light/dark via `prefers-color-scheme`. Mobile first: one column under 600px, a wider column with a two-line ledger from 600px, the two-pane shell from 1024px and the five-column ledger from 1360px. On desktop `html, body` are locked to the viewport (`height: 100dvh; overflow: hidden; overscroll-behavior: none`) and only the pane scrolls (`overscroll-behavior: contain`), so the rail can't move or rubber-band. The Folio preview's width follows the window height (`--rail-rest`) so the rail never needs to scroll, and it's dropped under 600px tall.
- External links: `src/lib/ext.ts` (`EXT`, spread into every outside `<a>`), `src/lib/md-external.mjs` (Markdown plugin for the Sätteri processor, wired in `astro.config.mjs`) and `src/lib/check-external.mjs` (an integration that fails `npm run build` if any external link in `dist/` lacks `target="_blank" rel="noopener noreferrer"`, which catches `set:html` strings too).
- `src/pages/[product].astro`: the product page template.
- `src/scripts/filters.js`: Gershwin filter crossfade (`initFilters`, run by `onPageLoad`). The filters are also real pages (`/gershwin/flows/` etc.), so they work without JS.
- Motion: the pane slide on client-side navigation, the live dot's pulse and hover states (150–200ms). Reduced motion turns all of them off. No View Transitions (cross-document or same-document) anywhere. Without JS every link is a plain page load.
- Fonts: Geist and Geist Mono, self-hosted in `public/fonts/` (from the `geist` npm package, OFL).
- Folio preview: `public/img/folio/tryfolio-{760,1280}.{webp,jpg}`, made from `_inputs/folio/tryfolio-1280x800-light.png` with sharp.

## Adding a video

Put the file and a poster in `public/video/` and add an entry at the top of `src/data/videos.json`. Keep files well under 25 MiB (Cloudflare Pages' limit per file). The first one was made with:

```sh
ffmpeg -i in.mp4 -c:v libx264 -preset slow -profile:v high -level 4.1 -crf 25 -g 120 -pix_fmt yuv420p -c:a copy -movflags +faststart -map_metadata -1 public/video/out.mp4
```

## QA

`node tools/qa.mjs [baseURL] [outDir]` with `dist/` served (`npm run preview`, or any static server). It screenshots every page at 390px (2x, mobile, touch), 850px and 1440×900 in light and dark and fails (exit 1) on: orphaned last lines, horizontal overflow, broken or unloaded images (after scrolling through), console errors, an email address or `mailto:`, the take-home company's name (hashed, see `tools/names.mjs`; `node tools/names.mjs` also scans every file and commit message), an external link without `target="_blank" rel="noopener noreferrer"`, any view-transition CSS, and the ten wins not matching the brief exactly. On desktop it also checks that the rail doesn't move when the pane is scrolled to the end or wheeled past either end, that the document never scrolls, that Page Down scrolls the pane, that `#wins` / `#products` work in the pane and from subpages, that the rail is pixel-identical across `/` → `/folio/` → `/puma/`, and that no navigation runs a view transition. `ONLY=home,folio`, `VIEWS=desktop`, `REDUCED=1` and `NOJS=1` narrow or vary the run. It uses playwright-core (set `PLAYWRIGHT_CORE`, or it uses the pnpm copy on this machine) and Chrome at `/usr/bin/google-chrome`. A small final set of screenshots is in `qa/`.

`node tools/nav-qa.mjs [baseURL] [outDir]` tests client-side navigation (v7): at 1440×900 in light and dark it records every compositor frame (CDP screencast, PNG) while navigating (rail link, "← Home", browser Back/Forward, home → /gershwin/ → a post) and fails if the rail region differs by a single byte from the pre-click frame (live-dot halo masked), if the rail's box or DOM node changes, if the document scrolls, if a View Transition starts, or if the pane doesn't slide the right way. It also checks scroll restoration, reduced motion (instant swap), head/meta/body class after client nav, Gershwin filters, jump links, the 404 / `/take-home/` fallbacks, that external links aren't intercepted, and 390 / 850 passes (constant background, scroll restored, no overflow or errors). Stills and `nav-report.json` go to the out dir (default `../mikail-xyz-site-shots-v7/qa-claude/`).

`node tools/video-qa.mjs [baseURL] [outDir]` tests the featured video (v8) at 390, 850 and 1440 in light and dark: placement, the Folio screenshot (kept on desktop, gone below), one file request, no layout shift, keyboard play, pausing on navigation, coming back, seeking, and crossing 1024px while playing. Set `BEFORE=<url of an older build>` to also compare the desktop rail pixel for pixel. Stills go to `../mikail-xyz-site-shots-v8/qa-claude/`.
