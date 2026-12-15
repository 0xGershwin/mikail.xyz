# The Folio page (banked Dec 2026, v8b)

Not a route: nothing in this folder is built or linked. `/folio/` redirects to the write-up for now.

| File | Goes back to |
| --- | --- |
| `folio.astro` | `src/pages/folio.astro` (replaces the redirect that's there) |
| `folio.md` | `src/content/longform/folio.md` |
| `folio.css` | paste into `src/styles/site.css` |
| `img/tryfolio-{760,1280}.{webp,jpg}` | `public/img/folio/` (the screenshot that used to be in the rail; the page itself doesn't need it) |

To restore the page, move the files back as above, link to `/folio/` from somewhere, and add it to `PAGES` in `tools/qa.mjs`. It still reads `src/data/folio.json`, which the write-up uses too.

The old rail block ("Currently building Folio →", the screenshot and its "Global exposure to the US Economy" caption) was removed from the code. It's in git: `git show 7ba78d3:src/components/Rail.astro`, with its styles in `7ba78d3:src/styles/site.css` and its data under `building` in `7ba78d3:src/data/site.json`.
