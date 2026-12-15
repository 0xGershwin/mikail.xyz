// Blog QA on the v7 router: the post and blog rows after client-side swaps.
// Home -> post (slide from the right, rail untouched), footnote anchors and chart zoom links after
// the swap, "← Home" (slide from the left), the rail CTA -> post, Back/Forward, the old slug and /folio/ redirects,
// canonical / og tags, console errors, and failed image requests. 1440x900 and 390x844.
// Usage: node tools/blog-qa.mjs [baseURL] [outDir]   (serve dist/ first)
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require([
  '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core',
  '/workspace/website-v1/tools/node_modules/playwright-core',
].find((d) => fs.existsSync(d)));
const BASE = process.argv[2] || 'http://localhost:4392';
const OUT = process.argv[3] || 'qa/tmp';
fs.mkdirSync(OUT, { recursive: true });
const POST = '/writing/nobody-ever-opened-a-bank-account-because-of-swift/';
const OLD = '/writing/nobody-opened-a-bank-account-because-of-swift/';
const fails = [];
const flag = (m) => { fails.push(m); console.log('   !! ' + m); };
const ok = (c, m) => { if (!c) flag(m); else console.log('   ok ' + m); };
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });

async function run(name, ctxOpts) {
  console.log('-- ' + name);
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errors = [], badReq = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon.ico/.test(m.location().url)) errors.push(m.text() + ' @ ' + m.location().url); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => { if (r.status() >= 400) badReq.push(r.status() + ' ' + r.url()); });
  const desktop = ctxOpts.viewport.width >= 1024;
  const railBox = () => page.evaluate(() => { const r = document.querySelector('.rail').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(','); });
  const sentinel = () => page.evaluate(() => { window.__rail = document.querySelector('.rail'); window.__fullLoad = 1; });
  const stillSame = () => page.evaluate(() => window.__fullLoad === 1 && document.querySelector('.rail') === window.__rail);
  const settle = () => page.waitForTimeout(450);
  // watch the animation start so we can see the direction of the slide
  const watchSlide = () => page.evaluate(() => { window.__slides = []; const o = Element.prototype.animate; Element.prototype.animate = function (kf, opt) { try { window.__slides.push(String(kf[0].transform)); } catch {} return o.call(this, kf, opt); }; });

  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await sentinel(); await watchSlide();
  const rail0 = await railBox();

  // home -> post by clicking the blog row
  await page.click('#blog a.prod');
  await page.waitForFunction((p) => location.pathname === p, POST); await settle();
  ok(await stillSame(), 'home -> post was a client-side swap (no full load)');
  if (desktop) ok((await railBox()) === rail0, 'rail box unchanged after swap');
  const slides = await page.evaluate(() => window.__slides);
  ok(slides.length > 0 && /translateX\(32px\)/.test(slides[0]), 'forward slide comes from the right: ' + JSON.stringify(slides[0]));
  ok(await page.evaluate(() => document.querySelector('h1').textContent.startsWith('Nobody ever opened')), 'post h1 rendered');
  ok(await page.evaluate(() => document.querySelectorAll('.post-cover h1, .post-cover figcaption').length === 0 && document.querySelectorAll('h1').length === 1), 'one headline only (cover has none)');
  ok(await page.evaluate(() => document.querySelector('link[rel=canonical]').href === 'https://www.mikail.xyz' + location.pathname), 'canonical after swap');
  ok(await page.evaluate(() => document.title.startsWith('Nobody ever opened')), 'title after swap');

  // images on the post load (scroll through for lazy ones)
  await page.evaluate(async () => { const s = document.getElementById('main').scrollHeight > document.getElementById('main').clientHeight && getComputedStyle(document.getElementById('main')).overflowY !== 'visible' ? document.getElementById('main') : document.scrollingElement; for (let y = 0; y < s.scrollHeight; y += 700) { s.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } s.scrollTo(0, 0); });
  await page.waitForTimeout(500);
  const imgs = await page.evaluate(() => [...document.querySelectorAll('#main img')].map((i) => [i.currentSrc.split('/').pop(), i.complete && i.naturalWidth > 0]));
  ok(imgs.length >= 7 && imgs.every((x) => x[1]), imgs.length + ' images on the post, all loaded' + (imgs.filter((x) => !x[1]).length ? ' (broken: ' + imgs.filter((x) => !x[1]).map((x) => x[0]) + ')' : ''));

  // footnote anchor: a click on a superscript scrolls to its source, in-pane, no reload
  await page.click('sup.ref a[href="#src-2"]'); await page.waitForFunction(() => { const y = document.getElementById('main').scrollTop + document.scrollingElement.scrollTop; window.__y0 = window.__y1; window.__y1 = y; return window.__y0 === y; }, null, { polling: 150, timeout: 8000 }); await page.waitForTimeout(150);
  const top = await page.evaluate(() => Math.round(document.getElementById('src-2').getBoundingClientRect().top));
  ok(top >= 0 && top < 200 && (await stillSame()) && (await page.evaluate(() => location.hash)) === '#src-2', 'footnote 2 jumps to its source (top ' + top + ')');
  if (desktop) ok(await page.evaluate(() => document.scrollingElement.scrollTop === 0), 'document itself did not scroll');
  await page.screenshot({ path: OUT + '/' + name + '-post-footnote.png' });

  // chart zoom link points at a real, full-size image
  const zoom = await page.evaluate(() => [...document.querySelectorAll('a.zoom')].map((a) => a.getAttribute('href')));
  ok(zoom.length === 6, zoom.length + ' chart zoom links');
  const zr = await page.request.get(BASE + zoom[0]);
  ok(zr.status() === 200 && /image\/jpeg/.test(zr.headers()['content-type'] || ''), 'zoom target 200 image/jpeg: ' + zoom[0]);
  // opening it and coming back works
  await page.evaluate(() => { document.getElementById('main').scrollTo(0, 0); document.scrollingElement.scrollTo(0, 0); });
  await page.click('a.zoom'); await page.waitForLoadState('load');
  ok(/\/img\/writing\/swift\//.test(page.url()), 'zoom opens the image: ' + page.url().split('/').pop());
  await page.goBack({ waitUntil: 'load' }); await page.waitForTimeout(600);
  ok(page.url().includes(POST), 'Back from the zoomed image returns to the post');

  // "← Home" / avatar header goes back with a slide from the left
  await page.goto(BASE + '/', { waitUntil: 'networkidle' }); await sentinel(); await watchSlide();
  await page.click('#blog a.prod'); await page.waitForFunction((p) => location.pathname === p, POST); await settle();
  await page.evaluate(() => { window.__slides = []; });
  await page.click(desktop ? '.back-d' : '.back-m'); await page.waitForFunction(() => location.pathname === '/'); await settle();
  ok(await stillSame(), 'Home link was a client-side swap');
  ok(/translateX\(-32px\)/.test((await page.evaluate(() => window.__slides))[0] || ''), 'back slide comes from the left');
  if (desktop) ok((await railBox()) === rail0, 'rail box unchanged after returning home');

  // browser Back / Forward
  await page.goBack({ waitUntil: 'commit' }); await page.waitForFunction((p) => location.pathname === p, POST); await settle();
  ok(await stillSame(), 'browser Back to the post was client-side');
  await page.goForward({ waitUntil: 'commit' }); await page.waitForFunction(() => location.pathname === '/'); await settle();
  ok(await stillSame(), 'browser Forward to home was client-side');

  // the rail's "Read about Folio" -> post: no "Blog" label, the three Folio links under the subtitle
  await page.evaluate(() => { window.__slides = []; });
  await page.click('.rail .rail-cta'); await page.waitForFunction((p) => location.pathname === p, POST); await settle();
  ok((await stillSame()) && /translateX\(32px\)/.test((await page.evaluate(() => window.__slides))[0] || ''), '"Read about Folio" -> post was client-side, sliding in from the right');
  ok(await page.evaluate(() => document.querySelector('.rail-cta').getAttribute('aria-current') === 'page'), 'the rail link is marked as the current page');
  const head = await page.evaluate(() => ({ meta: document.querySelector('.post-head .meta').textContent.trim(), links: [...document.querySelectorAll('.post-links a')].map((a) => [a.firstChild.textContent, a.getAttribute('href'), a.target, a.rel].join(' ')), rows: new Set([...document.querySelectorAll('.post-links a')].map((a) => Math.round(a.getBoundingClientRect().top))).size, folio: document.querySelectorAll('a[href^="/folio"]').length }));
  ok(head.meta === 'Dec 14, 2026 · 11 min read', 'meta line: ' + head.meta);
  ok(JSON.stringify(head.links) === JSON.stringify(['Website https://tryfolio.io', 'X https://x.com/try_folio', 'Web App https://app.tryfolio.io'].map((l) => l + ' _blank noopener noreferrer')) && head.rows === 1, 'Folio links on one row: ' + head.links.map((l) => l.split(' _')[0]).join(', '));
  ok(head.folio === 0, 'no links to /folio/');
  await page.screenshot({ path: OUT + '/' + name + '-post-top.png' });

  // rail "Blog" jump link from the post lands on the section
  if (desktop) {
    await page.click('.rail .jump a[href="/#blog"]'); await page.waitForFunction(() => location.pathname === '/'); await page.waitForTimeout(900);
    const bt = await page.evaluate(() => Math.round(document.getElementById('blog').getBoundingClientRect().top));
    ok(bt >= 0 && bt < 120, 'rail Blog link from the post lands on #blog (top ' + bt + ')');
  }

  // old slug: static redirect page
  const old = await page.request.get(BASE + OLD);
  const oh = await old.text();
  ok(old.status() === 200 && /http-equiv="refresh" content="0; url=\/writing\/nobody-ever-opened/.test(oh) && /rel="canonical" href="https:\/\/www\.mikail\.xyz\/writing\/nobody-ever-opened/.test(oh), 'old slug serves a meta-refresh + canonical page');
  const p2 = await ctx.newPage(); await p2.goto(BASE + OLD, { waitUntil: 'load' }); await p2.waitForFunction((p) => location.pathname === p, POST, { timeout: 5000 }).catch(() => {});
  ok(p2.url().endsWith(POST), 'old slug lands on the new post in a browser');
  await p2.close();
  const fh = await (await page.request.get(BASE + '/folio/')).text();
  ok(fh.includes('http-equiv="refresh" content="0; url=' + POST + '"') && fh.includes('rel="canonical" href="https://www.mikail.xyz' + POST + '"'), '/folio/ serves a meta-refresh + canonical page');
  const p3 = await ctx.newPage(); await p3.goto(BASE + '/folio/', { waitUntil: 'load' }); await p3.waitForFunction((p) => location.pathname === p, POST, { timeout: 5000 }).catch(() => {});
  ok(p3.url().endsWith(POST), '/folio/ lands on the write-up in a browser');
  await p3.close();

  ok(errors.length === 0, 'console errors: ' + errors.length + (errors.length ? ' ' + errors.slice(0, 3).join(' | ') : ''));
  ok(badReq.length === 0, 'failed requests: ' + badReq.length + (badReq.length ? ' ' + badReq.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}

await run('desktop', { viewport: { width: 1440, height: 900 } });
await run('mobile', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await run('tablet', { viewport: { width: 850, height: 1100 } });
await browser.close();
console.log(fails.length ? '\nFAILED: ' + fails.length : '\nAll blog checks passed');
process.exit(fails.length ? 1 : 0);
