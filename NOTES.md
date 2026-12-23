# NOTES: mikail.xyz prototype (Dec 2026)

Local prototype only. Nothing is pushed or deployed, and no remote is set. The operator deploys `dist/` to Cloudflare Pages.

**QA:** after `npm run build`, `npm run qa` serves `dist/` on a free port, runs `tools/qa.mjs` and always shuts the server down; passing a URL still works (`npm run qa -- <url> [outDir]`, no server started).

## v8e: no nav links on mobile (this round)

Built from `_inputs/BRIEF-v8e.md`. Build, names check and one `tools/video-qa.mjs` run.

- **Rail nav links** (Blog, Recent wins, Products of my free time) are `display: none` below 1024px. The socials' own 18px top margin went with them there, so they sit 20px under "Read about Folio →". Desktop is unchanged.
- **`tools/video-qa.mjs`** expects the current rail order and caption, and checks the links are hidden below 1024px and visible above.
- **Open:** video-qa has one failure, 1280x640. The desktop rail scrolls by 20px there; the check wants it to fit from 640px tall.

## v8d: new bio and caption, flush caption

Built from `_inputs/BRIEF-v8d.md`. Build and names check only, plus a one-off line measurement.

- **Bio and video caption** have new copy, each with a non-breaking space between the last two words.
- **Caption whitespace:** the caption box already matched the video. `text-wrap: pretty` and the old `consumer&nbsp;experiences` glue ended lines early. Caption and bio now use `text-wrap: wrap`. In short desktop windows, where the video shrinks, the caption takes the same width. The bio's 600px cap on tablets is gone.
- **Write-up hero** is back to the 680px column, like every other image (replaces the 840px in v8c).

## v8c: rail order and centered pane

Built from `_inputs/BRIEF-v8c.md`. Build and names check only; no QA suite or screenshots this round.

- **Rail order, every width:** avatar and name, bio, video, caption, "Read about Folio →", nav links, socials.
- **Nav links** are stacked at every size, including desktop windows under 840px tall, where they used to share a line. `--rail-rest` went from 490px to 546px (an estimate, not measured) to make room.
- **Video caption** runs the full width of the rail, with `text-wrap: pretty` instead of `balance`.
- **Right pane (1024px and up):** the column is centered. Subpages use one 680px column that text, figures and rules all fill; the write-up's hero goes up to 840px. Home keeps its wider column (896px) for the five-column ledger.

## v8: featured video

Built from `_inputs/BRIEF-v8.md`.

### What changed

- **Desktop (1024px and up):** a new first section in the right pane, above Blog. It has the video at the full width of the content column (835×470 at 1440), the caption, and "Watch on X ↗". There's no visible heading (the section is labelled "Featured video" for screen readers). The rail is unchanged, Folio screenshot included.
- **Phones and tablets (under 1024px):** the video replaces the Folio screenshot in the rail, full width. "Currently building Folio →" stays, and "Global exposure to the US Economy" moved up to sit right under it. Left below the player, it read as the video's caption. Tablets lose the v6 side-by-side layout (text left, 340px screenshot right) so the video can be full width. The hidden screenshot isn't downloaded there.
- **Data:** `src/data/videos.json` (newest first). `Videos.astro` maps over it and shows the first `FEATURED = 1`. That constant and that component are the seam for a carousel or grid. `VideoCard.astro` is one player with its caption and link.
- The caption is the text of the X post, word for word. The player's accessible name is "DeFi has a lot to learn from TradFi".

### One file, two places

Home's HTML has the card twice (pane and rail) and CSS shows one. Both `<video>`s are `preload="none"`, so neither requests the file by itself. `src/scripts/videos.js` raises only the visible one to `preload="metadata"`, on load and after every client-side swap. I chose this over moving one element with a script because the right player is in the right place from the first paint, with no layout shift, and it works without JS (poster and controls, no duration until you press play). The poster is the same URL in both, so it's fetched once.

If the window crosses 1024px while the video is playing (rotating an iPad), the position, volume and playback move to the other player.

### With the router

- The router pauses every video before it swaps a page, then the element is removed with the page's content. Coming home inserts a new one: poster, at 0:00, not playing.
- The rail's video lives in a `.now-video` slot that is in the rail on **every** page and is empty on subpages. `patch()` replaces all children of an element when their count changes, so without the slot, going home ↔ subpage would have rebuilt the whole "Currently building" block, including the desktop Folio screenshot. With it, only the slot changes. `tools/video-qa.mjs` checks that the screenshot is the same DOM node after each trip.

### The files

- `public/video/defi-tradfi-1080p.mp4`: 13.8 MB (the source is 23.7 MB). Re-encoded with x264 `-preset slow -crf 25 -g 120`, High profile level 4.1, 1920×1080, yuv420p, faststart, with the AAC audio copied as is. SSIM against the source is 0.993, and I couldn't tell the frames apart side by side. Cloudflare Pages refuses files over 25 MiB, so keep future ones well under that.
- `public/video/defi-tradfi-poster.webp`: 83 KB, 1920×1080, from the X post's own thumbnail. I didn't use the prepared 41s frame: its subtitle stops at "We're not building for the average person who shouldn't need", which reads as the opposite of the point. Every moment of the video has a burned-in subtitle, so there's no clean frame to use.

### Known limits (v8)

- **Check after deploying:** Safari needs the host to answer Range requests for video. Run `curl -sI -r 0-1 <preview>/video/defi-tradfi-1080p.mp4` and expect `206`. If it's `200`, host the file on R2 or Stream and change `src` in `videos.json`.
- The server on :4870 ignores Range. Seeking doesn't work there, and Chrome shows its loading spinner over the poster for a while. `tools/video-qa.mjs` tests seeking with its own small Range server, where neither happens.
- Tested in Chrome only. Safari and iOS draw their own controls.
- While paused, the native controls cover part of the poster's subtitle, most visibly on phones.
- "Watch on X" doesn't pause the video here if it's playing.

## v7: client-side navigation with a sliding right pane

Built from `_inputs/BRIEF-v7.md`.

### Approach: a small hand-rolled router, no View Transitions

`src/scripts/router.js` (about 200 lines, bundled once into `site.js` from `Base.astro`). An internal click fetches the next page, parses it, and then, in a single task before the next frame:

1. updates the history (`pushState` with `{idx, key}`), the `<title>`, meta description, canonical and og tags, and the `body` class (`home` / `subpage`);
2. **patches the rail in place** (`patch()`): it copies attributes and text from the incoming rail onto the live `<aside class="rail">`. The only element it swaps is the name (an `h1` on home, a `p` elsewhere), which renders the same. The `aside` and almost all its children are never replaced, so the rail isn't re-laid out, re-decoded or repainted (the Folio preview `<img>` is the same element the whole visit);
3. replaces the children of `#main` (the pane) only;
4. sets the scroll position (top, or the hash target, going forward; the saved offset on Back/Forward);
5. slides the new content in with the Web Animations API on the pane's children: 280ms, `cubic-bezier(.22,1,.36,1)` (ease-out), `translateX(±32px)` → 0 and opacity .3 → 1. Forward comes in from the right, back from the left. The pane has `overflow-x: hidden`, so the shifted content never shows a scrollbar or crosses the rail's border;
6. focuses the pane (`preventScroll`), announces the new title in a visually hidden `aria-live` region, and runs the page hooks (`onPageLoad(fn)`, used by the Gershwin filters).

**Why not Astro's `<ClientRouter />`:** in Chrome it always runs a same-document View Transition. While a transition runs, the browser hides the live page and paints snapshots of it instead, so the rail would be a frozen image for the length of the animation (the live dot stops breathing and hover states freeze), and the old/new root snapshots have to be neutralised by CSS that has to stay correct forever. That's the same machinery behind the v5 glitch. With the hand-rolled router nothing is ever snapshotted: the rail stays the live DOM node on every frame. That's the airtight version the brief asked for, and it's less code than configuring persistence and named transitions. `tools/qa.mjs` still fails on any view-transition CSS, and `tools/nav-qa.mjs` fails if `document.startViewTransition` is ever called.

**Direction:** a link is "back" when its target is an ancestor of the current path ("← Home", a post's parent, the rail's `/#wins` from a subpage). Anything else is "forward". For Back/Forward each history entry carries an increasing `idx`, so a lower `idx` slides back.

**Scroll:** `history.scrollRestoration = 'manual'`. The offset of the pane (desktop) or the window (below 1024px) is saved per entry key in `sessionStorage` when you leave the entry, and restored before the first frame of the swap. Forward navigation starts at the top, or at the `#hash` target.

**Jump links:** on home, "Recent wins" / "Products of my free time" smooth-scroll the pane (`scrollIntoView`, instant under reduced motion) and push the hash. From a subpage they're `/#wins` / `/#products`: a back slide to home that lands on the section. Direct loads of `/#wins` and `/#products` are plain fragment loads, as before.

**Fallbacks (normal page load):** other origins, `target` set (every external link is `_blank`, so the router never touches them), modifier keys or a middle click, `download`, file URLs (`.jpg`, `.pdf`…), a non-200 or non-HTML response (so a missing page loads the real 404), and any page without the shell (`/take-home/`'s meta refresh then goes to `/puma/`). Without JS every link is a normal load.

**Prefetch:** the router fetches a link's HTML on hover (60ms delay), focus or touchstart, and the click reuses that request. That's a small in-memory cache of 30 entries, and failures aren't cached. Astro's `prefetch` isn't used because the router has to own the response anyway.

**Per-page scripts:** the Gershwin filters moved into `site.js` as `initFilters()`, run by `onPageLoad` on first load and after every swap. It's idempotent (`data-ready` on the list, one global resize listener), and its `replaceState` keeps the router's entry state. The old inline pane-focus script is now in the router (on load, after swaps and on `hashchange`).

**Mobile and tablet (under 1024px):** the same slide, applied to `.page` (the rail is part of home's content there and hidden on subpages). The window is the scroller, and its offset is saved and restored the same way. The `html` / `body` background never changes, because only the page's contents swap.

**Reduced motion:** no slide and no smooth scrolling. The swap is instant.

### How the rail is verified stable

`tools/nav-qa.mjs` records every compositor frame (CDP `Page.startScreencast`, PNG, lossless) from 350ms before the click until the slide has settled. It compares the rail region (x 0 to the rail's width, full height) of every frame with the last frame before the click, **byte for byte**. The only thing masked is a 31×31px box around the live dot, whose breathing halo is the one intended animation (v6 masked it too). On every requestAnimationFrame it also records the rail's bounding rect, `document.querySelector('.rail') === window.__railNode`, `document.scrollingElement.scrollTop`, the body/html background and the pane's transform/opacity. The mouse stays hovering the rail's "Currently building Folio →" link through the first navigation: the hover state survives because it's the same node.

### Known limits (v7)

- The name element is swapped (`h1` ↔ `p`) when moving between home and a subpage, to keep one `h1` per page. It renders identically (0 bytes differ in the screencast frames), but it's a new node. Everything else in the rail is kept.
- Scroll offsets are saved per history entry in `sessionStorage`. A full reload restores the pane offset for that entry (only without a hash). Going Back across a full page load (for example after a reload) is a normal document navigation and starts at the top.
- New-page content enters while the old content is removed at once (there's no exit animation for the old page). That's deliberate: there's no frame where both pages show, and no wait before the new one appears.
- If the next page's HTML is slow (no prefetch hit, slow network), the old page stays fully interactive until the response arrives. There's no loading indicator.
- `/gershwin/` filter changes use `replaceState` (as in v6), so they don't create history entries.

## v6: Mikail's review fixes

Built from `_inputs/BRIEF-v6.md`.

### The link-click glitch: root cause

**Cause:** cross-document view transitions. `site.css` had `@view-transition { navigation: auto }`, and the home avatar and name had `view-transition-name: avatar` / `name` (matched by the old back link on subpages). So every same-origin click (for example "Currently building Folio →") did this in Chrome and Safari: it froze the old page while it captured a snapshot (about 280ms with no new frames in the recording), then crossfaded the old and new pages for 320ms. For that time both pages were visible on top of each other. On top of that, the avatar and name flew and squashed from the 64px rail into the 24px back link over 500ms. That double exposure and the morph were the "weird glitch". There was no scroll-settle or reveal script left (v5 removed `settle.js`), and no click or `pagehide`/`beforeunload` listeners.

External links were a smaller version of the same thing: they replaced the page in the same tab, so the hover state (the arrow's shift) froze on screen while the other site loaded.

**Fix:** every `@view-transition` rule, every `view-transition-name` and every `::view-transition-*` rule is gone. Navigation is a plain document load. A frame-by-frame recording (CDP screencast at 1440×900) now shows home held until /folio/ paints in a single frame, with the rail unchanged. External links open in a new tab. `tools/qa.mjs` fails if any view-transition CSS comes back, or if a navigation's `pagereveal` event reports a view transition.

### What changed

- **One shell on every page (desktop, 1024px and up).** `Base.astro` renders `Rail` + `<main class="pane" id="main" tabindex="-1">` on every page: /, /folio/, the four product pages, /gershwin/ + filters + posts, /changelog/, /writing/gtii/ and 404. `html, body` are `height: 100dvh; overflow: hidden; overscroll-behavior: none`. Only the pane scrolls (`overflow-y: auto; overscroll-behavior: contain`). On subpages the pane starts with "← Home", and the rail's jump links go to `/#wins` and `/#products`. On /folio/, "Folio" in the rail gets `aria-current="page"`. The pane is focused on load and after hash jumps (`preventScroll`), so Space / Page Down / arrows scroll it straight away. The old avatar back header is gone on desktop.
- **Below 1024px**, the document scrolls as usual. Home stacks the rail on top. Subpages hide the rail and show a compact avatar + name link back to /.
- **The `#free` anchor is now `#products`** (the brief's name). Old `/#free` links just land at the top of home.
- **Folio preview:** a new capture (`tryfolio-760/1280.webp` + `.jpg`, srcset, width/height). It's 16:10 everywhere, whole image, 8px radius, a faint inner ring, and `brightness(.88)` in dark. On desktop its width follows the window height (`--rail-rest`) so the rail always fits: 364×227 at 1440×900, 237×148 at 1280×720, and hidden under 600px tall. From 768 to 1023px it sits beside the "Currently building" text (340px). From 600 to 767px it's capped at 400px and left-aligned. On phones it's full width.
- **Folio caption** on home is now "Global exposure to the US Economy" (`site.json` → `building.caption`). The home meta description matches. The /folio/ page keeps its own copy.
- **Socials:** `Socials.astro` is used in the rail and the subpage footer (the footer copy is hidden on desktop, where the rail has them). It has hand-tuned 16px X / GitHub / LinkedIn marks in `currentColor`, hairline pills (32px, or 40px on touch screens), a wash on hover, an arrow that shifts 1px up-right on hover, a 1px press, a 2px focus ring, 180ms settle-ease transitions, and nothing under reduced motion. `rel="me noopener noreferrer"`, new tab, and a visually hidden "(opens in a new tab)".
- **Recent wins:** eleven rows: the ten from the v6 brief plus the Crypto World's Fair win added on top in v9, with Colosseum logos for that row and the two Demo Day rows. The place column is 68px on tablets and 64px on wide desktop, `nowrap`, so "Finalist" sits in the same mono style as "1st" without wrapping (QA checks it's one line at every width). The event column is wider at 1360px+, so "TxODDS World Cup Hackathon" stays on one line.
- **External links:** `EXT` (`src/lib/ext.ts`) on every component link. A Markdown plugin for Astro 7's Sätteri processor (`src/lib/md-external.mjs`) covers the GTII sources and other Markdown links. A build integration (`src/lib/check-external.mjs`) fails `npm run build` if any external `<a>` in `dist/` lacks `target="_blank" rel="noopener noreferrer"`, which also catches `set:html` strings such as the OpenStreetMap credit (fixed by hand). `@astrojs/markdown-satteri` (already installed with Astro) is now a direct dependency because the config imports it.
- Hover transitions are 180ms now (they were 200–300ms).
- Changelog entry added. README updated. The old `folio-site-hero.jpg` was removed.

### Open questions (v6)

1. **"Products of my free time"** wording: unchanged, as the brief asked.
2. **Win 1 (Colosseum Canada Demo Day, 1st)** links to the Superteam "World's Fair Canada" listing, labelled "Folio", as given.
3. The pane's `overscroll-behavior: contain` still lets the pane itself bounce on macOS (that's the pane's own scroller, not the page). The rail and document stay still. If Mikail wants no bounce at all, use `none` on the pane too.

## v5: Direction A v2

Built from `_inputs/BRIEF-v5.md` and the approved mockup (`website-v1/mockups/v5-desktop-a2/a2.html`).

| Page | Path | Notes |
| --- | --- | --- |
| Home | `/` | a2 layout on desktop: sticky rail, wins ledger, Products of my free time, quiet footer. Mobile first below that. |
| Campus Explorer | `/campus-explorer/` | New. From the waterloo-sim README. 4 screenshots. |
| Glovebox | `/glovebox/` | New. From glovebox PLAN.md and HANDOFF.md. 3 screenshots. |
| Puma - Local Inference | `/puma/` | The take-home write-up moved here, with the Puma icon. 3 screenshots. |
| Doubles Rush | `/doubles-rush/` | New. From rush/proto-notes.md, solo-research.md and the doubles-game prototype. 3 screenshots. |
| Take-home | `/take-home/` | Static redirect to `/puma/` (meta refresh, canonical, plain link). |
| Folio, Gershwin (+ 4 drafts), GTII, Changelog, 404 | as before | Hairline removed, new footer, no email. The changelog has an entry for this redesign. |

### Home layout by width

- **Under 600px (phones):** identity at the top (48px avatar and name on one line, bio), then "Currently building Folio" with the Folio image full width at 16:10 (the whole image, nothing cropped), the caption, and X / GitHub / LinkedIn as one quiet row. The jump links are hidden on phones. Each win is a row: logo | event and place (mono, right-aligned), the track on the second line, and the project link on its own line. Products are rows with a 44px icon, title, outline and an arrow, all over 56px tall.
- **600–1023px (tablets):** the same single column, wider (max 760px). Each ledger row is two lines (event over track) with the place and link in their own columns on the right. The Folio image is capped at 560px.
- **1024px and up:** the sticky split rail. The rail is `clamp(380px, 32vw, 464px)` wide (464px at 1440, as in the mockup). Short windows (under 860px or 720px tall) shrink the Folio image so the rail never needs to scroll. From 1024 to 1359px the ledger keeps the two-line rows.
- **1360px and up:** the mockup's full five-column ledger (logo | event | track | place | link). It starts at 1360 rather than 1024 so "Best use of CRE with Confidential Compute" fits on one line.

### What was removed

The living hairline (`hairline.js`, `Hairline.astro`, the canvas and its CSS). The scroll-settle reveal (`settle.js`). The hover peeks and their images. The old logo tiles and the takehome/waterloo icons. `work.json`, `writing.json` and `free-time.json`. The email address and every `mailto:`. Earlier work, Writing and About are gone from home. The GTII report is still at `/writing/gtii/` and the changelog links to it. The motion left after v5 was view transitions, the live dot's pulse and hover states (v6 removed the view transitions, see above).

### Logos

Every win logo now sits straight on the page, with no tile behind it. The transparent marks come from the mockup's assets: the trimmed versions of TxODDS, Colosseum, EasyA and Chainlink, plus the ETHGlobal SVGs. Each swaps between light and dark with `<picture>` and `prefers-color-scheme`. Chainlink gets `brightness(1.25)` in dark. Consensus is the solid cyan square, as given. All of them were checked at 2x on the 390px renders, in both modes.

## Placeholders (need data from Mikail)

1. **Live links:** Campus Explorer and Doubles Rush show a dashed "Live link coming soon". Both look deployed (there are "live" screenshots and Cloudflare notes), but no public URL was provided. Set `live.url` in `src/content/products/<slug>.md`.
2. **Glovebox and Puma have no link row**, only a status line: Glovebox is "a personal build… installed through TestFlight, not on the App Store" and Puma is "Tested on device and shipped to TestFlight; not on the App Store". Add a `live` entry if either gets a public page.
3. **Gershwin posts:** still the four placeholder drafts from v4 (unchanged).
4. **K9 Finance role/dates:** no longer on the site (Work was removed from home), so this one isn't needed.

## Open questions

1. **Campus Explorer name:** the game's own title screen says "Ring Road Rambler" (the README name). The site calls it "University of Waterloo Campus Explorer", as in the brief, and doesn't mention Ring Road Rambler. Keep it that way, or say "also known as"?
2. **Glovebox: how much to say.** The page explains that it relies on CarPlay audio and video entitlements, which give the app its own window on iOS 27.0.1, that Apple called that unintended and closed it in 27.2, and that this is why it's a personal build. All of that is in HANDOFF.md and the public sources it cites. Private details (team ID, Apple ID, bundle IDs, the Drive navigation plan) are left out. Cut the "Why it's a personal build" section if you'd rather not say it.
3. **Glovebox screenshots:** the CarPlay player screenshot (`glovebox-carplay-player.png`) shows a real YouTube creator's face, so I left it out. The page uses CarPlay home, the phone's home screen and the phone browser.
4. **Doubles Rush facts:** the page describes the HTML prototype, then the canvas rebuild ("Rush Station" in the notes). The timings are from proto-notes.md: a full seven-tap doubles settles in about 1.75s, against 3.3s in the prototype. The drinks paragraph is from solo-research.md. The opening line ("Doubles are Trinidad's street breakfast") is general knowledge, not from the notes.
5. **Folio page:** the old "Reach out to me" mailto is now "Message me on X" (x.com/mikail_xyz). Happy to change the wording.
6. **Folio image on home:** desktop crops it to 4:3 from the top, as in the mockup. Phones and tablets show the whole image at 16:10.
7. The earlier open questions (GTII date of 2021, app.tryfolio.io) still stand. See git history for the v4 NOTES.

## QA done (v8)

Run against the fresh `dist/` on :4870. Stills are in `/workspace/mikail-xyz-site-shots-v8/qa-claude/` (outside the repo).

- `npm run build`: clean, 20 pages, external-link check passes.
- `BEFORE=<pre-v8 build> node tools/video-qa.mjs` (new): **all checks passed** at 390 / 850 / 1440 in light and dark. Placement, the Folio screenshot (visible on desktop, gone and not downloaded below), video and poster 200, the hidden player loads nothing, layout shift 0, Space plays it, the Folio link and browser Forward stop it, "← Home" and Back bring it back as a poster at 0:00. Eleven more widths from 320 to 1920: no overflow, no orphan. Seeking works, and playback carries over in both directions when crossing 1024px. The desktop rail is **byte-identical** to the pre-v8 build on / and /folio/ at five window sizes in both modes.
- `node tools/qa.mjs`, `tools/nav-qa.mjs` and `tools/blog-qa.mjs`: **all checks passed**. nav-qa: 520 screencast frames over 14 desktop navigations, 0 with any difference in the rail. nav-qa ran before the changelog entry was added; nothing else on the site changed after it.
- One change to `tools/qa.mjs`: it ignores the browser's own `/favicon.ico` request (as `blog-qa.mjs` already did). It 404s on the old slug's bare redirect page, and did before v8 too.
- The page suites are slower than before, because they wait for the network to go idle and the :4870 server streams the video without Range support.
- `node tools/names.mjs`: files and commit messages clean.

## QA done (v7)

- `npm run build`: clean, 18 pages, and the external-link check passes. `dist/` is fresh for the server on :4870.
- `node tools/nav-qa.mjs http://localhost:4870`: **all checks passed** (exit 0). Stills and `nav-report.json` are in `/workspace/mikail-xyz-site-shots-v7/qa-claude/` (outside the repo).
  - **Rail:** 14 recorded navigations at 1440×900 in light and dark: home → /folio/ (rail link, hovered), "← Home", browser Back, browser Forward, home → /gershwin/ → a post, and Back. That's **526 screencast frames, 0 with any byte different in the rail** (live-dot halo masked) compared with the pre-click frame. Across 529 rAF samples the rail rect never changed, the rail node was always `window.__railNode`, `document.scrollingElement.scrollTop` stayed 0, the background held one value, and `startViewTransition` was never called. The root has no author `view-transition-name` (only Chrome's UA default `root`), and there's no view-transition CSS.
  - **Motion:** every navigation shows 14–15 distinct transform/opacity states and the pane changes on screen in 15–25 frames. Forward starts at `translateX(32px)` and back at `-32px`, so they go in opposite directions. Mid-transition stills: `mid-forward-*.png`, `mid-back-*.png`.
  - **Scroll:** home at 400 → /folio/ at 0 → Back restores 400. GTII at 3000 → "← Home" (home at 0) → Back restores 3000 → Forward goes to home at 0. GTII at 5000 → rail "Recent wins" → Back restores 5000. On phones (scroll 1500) and tablets (851) Back restores the window offset, and forward navigation lands at the top.
  - **Reduced motion:** 0 animated samples out of 36–105 per navigation (instant swap), and the `#products` jump is instant.
  - Head after client nav: title, description, canonical, og:title, og:description and the body class match the server HTML for /puma/, /changelog/, /writing/gtii/ and /. The route is announced. Page Down scrolls the pane straight after a client nav (787px).
  - Gershwin filters work after client nav (Flows shows 2, All shows 4, the URL updates, no reload). Rail "Recent wins" from /puma/ slides back and lands with #wins 40px from the top. Direct `/#wins` and `/#products` work. `#products` on home smooth-scrolls (23 intermediate positions).
  - **Fallbacks:** a missing URL clicked in the pane does a full load of the 404 page. The 404's "Back to the home page" is a client nav. `/take-home/` clicked does a normal load and lands on /puma/. 6 external links clicked, none intercepted.
  - 390 (2x, touch) and 850 in light and dark: one background value on every frame, no overflow, no broken images, the slides go the right way, and the rail shows on home after client nav. No console or page errors anywhere (the only ones are the expected 404 loads in the missing-URL test).
- `node tools/qa.mjs http://localhost:4870` (the v6 suite, updated to expect a client-side swap): **all checks passed** for 17 pages + `/take-home/` × 390 / 850 / 1440 × light / dark. The rail is 0px different across `/` → `/folio/` → `/puma/`, no view transition, and 24 internal links return 200.
- `node tools/names.mjs`: files and commit messages clean.
- Playwright: the brief's `/workspace/website-v1/tools/node_modules` doesn't exist on this machine any more, so both scripts fall back to the pnpm copy (`playwright-core@1.59.1`) with `/usr/bin/google-chrome --no-sandbox`.

## QA done (v6)

- `npm run build`: clean, no warnings, 18 pages. The external-link integration reports every external link correct.
- `node tools/qa.mjs http://localhost:4870` (the operator's static server over the fresh `dist/`): 17 pages + the `/take-home/` redirect × 390 mobile (2x, touch), 850 tablet and 1440×900 desktop × light and dark. **All checks passed** (exit 0): no orphans, no horizontal overflow, no broken or unloaded images after scrolling through, no console errors, no email or `mailto:`, no take-home company name, every external link `target="_blank" rel="noopener noreferrer"`, no view-transition CSS, and the ten wins exact (order, labels, hrefs, place on one line). On desktop, on every page: the rail's box is unchanged after scrolling the pane to the end and wheeling past both ends (also wheeling over the rail), `document.scrollingElement.scrollTop` stays 0, the rail never needs to scroll, and Page Down scrolls the pane straight after load. Anchors: clicking "Products of my free time" scrolls the pane (it stops at the end of the page, with the section in view), `/folio/` → rail "Recent wins" lands with #wins 40px from the top, and loading `/#products` directly works. The rail region is pixel-identical (0 px differ) across `/` → `/folio/` → `/puma/` in both schemes, with the live dot's halo masked, and `pagereveal` reports no view transition.
- Glitch check: a CDP screencast of clicking "Currently building Folio →" before and after the fix (described above).
- Rail fit: 1440×900 (preview 364×227), 1280×720 (237×148) and 1280×800. Nothing clips.
- I looked at the screenshots myself: home desktop light and dark, /folio/ and /puma/ desktop, home at 850, home at 390 in light and dark, and /puma/ at 390 (top and footer socials). I fixed what I found in the first pass: the event column wrapped "TxODDS World Cup Hackathon" and "Consensus Toronto Hackathon" at 1440 (it's wider now), and the short-window preview size was tuned.
- `node tools/names.mjs`: every file and commit message clean.
- Final screenshots in `qa/` (JPEG, long pages cropped).

## QA done (v5)

- `npm run build`: clean, no warnings. 18 pages.
- `node tools/qa.mjs http://localhost:4870` (the operator's static server over `dist/`): 15 pages × 390px mobile (2x, isMobile) and 1440px desktop × light and dark, plus the `/take-home/` redirect in each of the four views. Every view passed: no orphaned last lines, no horizontal overflow, no broken images, no console errors, no `@chaintail` or `mailto:`, and no take-home company name. All 24 internal links return 200.
- Extra widths for home: 600, 768, 1023, 1024, 1280×720, 1280×800, 1366×768 and 1920×1080. No overflow at any of them, the rail never needs to scroll, and the screenshots were reviewed.
- Reduced motion: the live dot's animation is `none`. View transitions are off through `@view-transition { navigation: none }`.
- I looked at the screenshots myself, line by line: home at both sizes and in both modes, each new product page on mobile (light and dark) and desktop, and Gershwin, Folio, the changelog and 404 after the hairline removal. Fixes made from that review: the meta line on product pages no longer leaves a dangling "·" at a line end, the five-column ledger moved to 1360px, and the Folio image is capped on tablets.
- Company-name check: `tools/names.mjs` stores only SHA-256 hashes of the forbidden terms, so the name itself isn't in the repo. `node tools/names.mjs` scans every file (not `_inputs/`) and every commit message: clean. The Puma name and icon are used, as the brief allows.
- A small final screenshot set is in `qa/` (JPEG, downscaled; long pages cropped).

## Known issues

- On the operator's python server, `/nope/` shows python's own 404 page, not `404.html`. GitHub Pages and `astro preview` serve `404.html`. The QA screenshots it directly.
- Not tested on a real iPhone or on macOS Safari's trackpad rubber-banding. The scroll lock is the standard `overflow: hidden` + `overscroll-behavior: none` on `html, body`, verified in Chrome with wheel events past both ends.
- `100dvh` needs Safari 15.4+ or Chrome 108+. Older browsers fall back to `100vh`.
- `text-wrap: pretty`/`balance` needs Safari 26+ or Chrome 117+. Non-breaking spaces in the copy back it up in the likeliest spots.
- Line-by-line orphan checks ran at 390 and 1440. The extra widths were checked by eye on home only.
- The Glovebox phone screenshot has the app's tab bar over the "Sample / Stream URL" tiles. That's how the real screen looks.
