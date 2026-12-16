// Rail video QA (v8g). At 390, 850, 1440x900 and 1280x720, light and dark: the rail's order, one 16:9
// player with native controls, the CTA as an inline link under it, nothing but the poster downloaded before you go for it, HLS through
// hls.js on play (not the mp4), no layout shift, and on desktop playback carrying on across
// navigation (same element, never paused, time advancing). Below 1024px subpages hide the rail, so
// the video pauses and keeps its place. Also: rail fit and the caption at other window sizes, seeking,
// the mp4 fallback (hls.js blocked, playlist missing, stream lost half way), the native HLS path
// (Safari's, simulated), and no JS.
// Usage: node tools/video-qa.mjs [baseURL] [outDir]   (serve dist/ first)
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || [
  '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core',
  '/workspace/website-v1/tools/node_modules/playwright-core',
].find((d) => fs.existsSync(d)));
const BASE = process.argv[2] || 'http://localhost:4870';
const OUT = process.argv[3] || '/workspace/mikail-xyz-site-shots-v8b/qa-claude';
const [V] = JSON.parse(fs.readFileSync(new URL('../src/data/videos.json', import.meta.url)));
const POST = '/writing/nobody-ever-opened-a-bank-account-because-of-swift/';
const CAPTION = 'DeFi has a lot to learn from TradFi when it comes to user retention throughout market cycles';
// the rail top to bottom: the nav links (.jump) only show from 1024px up, and below that the socials sit under the bio
const railOrder = (desktop) => (desktop ? ['.who', '.bio', '.video-frame', '.video-cap', '.rail-cta', '.jump', '.rail-soc'] : ['.who', '.bio', '.rail-soc-m', '.video-frame', '.video-cap', '.rail-cta']);
// the CTA is an inline link: at the video's left edge, narrower than it, the arrow right after the text on one line
const ctaInline = (page) => page.evaluate(() => {
  const r = (s) => document.querySelector(s).getBoundingClientRect(), v = r('.video-frame'), c = r('.rail-cta'), a = r('.rail-cta .arrow');
  const g = document.createRange(); g.selectNodeContents(document.querySelector('.rail-cta').firstChild); const t = g.getBoundingClientRect();
  return c.width < v.width && [c.left - v.left, t.left - v.left, a.left - t.right, c.right - a.right, t.top - a.top].every((d) => Math.abs(d) < 2);
});
fs.mkdirSync(OUT, { recursive: true });
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); console.log(`   ${c ? 'ok' : '!!'} ${m}`); };
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });

const state = (v) => v.evaluate((e) => ({ paused: e.paused, t: e.currentTime, ready: e.readyState, connected: e.isConnected, src: e.currentSrc, w: e.videoWidth, dur: e.duration, err: e.error && e.error.message, pauses: window.__pauses }));
const playing = (page, v, from = 0) => page.waitForFunction(([e, t]) => !e.paused && e.currentTime > t + 0.3, [v, from], { timeout: 15000 }).then(() => true, () => false);
const at = (page, p) => page.waitForFunction((x) => location.pathname === x && !document.documentElement.dataset.nav, p).then(() => page.waitForTimeout(400));
const isMedia = (p) => /\.(ts|m3u8|mp4)$/.test(p);
const watch = (page) => { const reqs = []; page.on('request', (r) => reqs.push(new URL(r.url()).pathname)); return reqs; };

console.log('-- files');
{
  const dir = new URL('../public' + V.hls, import.meta.url);
  const master = fs.readFileSync(dir, 'utf8');
  const lists = master.split('\n').filter((l) => l && !l.startsWith('#'));
  ok(lists.length === 3, `master playlist has ${lists.length} renditions`);
  const urls = [V.src, V.poster, V.hls];
  for (const l of lists) {
    const u = V.hls.replace('master.m3u8', l); urls.push(u);
    for (const s of fs.readFileSync(new URL('../public' + u, import.meta.url), 'utf8').split('\n')) if (s && !s.startsWith('#')) urls.push(u.replace('index.m3u8', s));
  }
  const bad = [];
  for (const u of urls) { const r = await fetch(BASE + u, { method: 'HEAD' }); if (r.status !== 200 || +r.headers.get('content-length') > 25 * 1024 * 1024) bad.push(u); }
  ok(!bad.length, `${urls.length} video files served, none over 25 MiB ${bad}`);
}

const VIEWS = [
  ['mobile', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
  ['tablet', { viewport: { width: 850, height: 1100 } }],
  ['desktop', { viewport: { width: 1440, height: 900 } }],
  ['laptop', { viewport: { width: 1280, height: 720 } }],
];
for (const [vname, opts] of VIEWS) for (const scheme of ['light', 'dark']) {
  const tag = `${vname} ${scheme}`;
  console.log(`-- ${tag}`);
  const desktop = opts.viewport.width >= 1024;
  const ctx = await browser.newContext({ ...opts, colorScheme: scheme });
  await ctx.addInitScript(() => {
    window.__cls = 0; window.__pauses = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    document.addEventListener('pause', () => { window.__pauses++; }, true);
  });
  const page = await ctx.newPage();
  const errors = [], reqs = watch(page);
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/home-${tag.replace(' ', '-')}.png` });
  ok((await page.$$('video')).length === 1, `${tag}: one video on the page`);
  const v = await page.$('.rail video');
  const d = await page.evaluate(([e, order]) => {
    const b = (s) => { const r = (typeof s === 'string' ? document.querySelector(s) : s).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom }; };
    const rail = document.querySelector('.rail'), cta = document.querySelector('.rail-cta');
    const text = document.body.innerText.replace(/ /g, ' ');
    return {
      order: order.map((s) => { const r = b(rail.querySelector(s)); return [s, r.y, r.b, r.h]; }),
      jump: [...rail.querySelectorAll('.jump a')].map((a) => a.checkVisibility({ visibilityProperty: true, opacityProperty: true })),
      v: b(e), rail: rail.scrollHeight - rail.clientHeight, cap: document.querySelector('.video-cap').textContent.replace(/ /g, ' '), cta: [cta.textContent.replace(/ /g, ' '), cta.getAttribute('href'), cta.target],
      gone: ['Currently building', 'Global exposure', 'Watch on X'].filter((t) => text.includes(t)), shots: document.querySelectorAll('img[src*="/img/folio/"], a[href^="/folio"]').length,
      soc: [...document.querySelectorAll('.rail .soc')].filter((a) => a.checkVisibility()).map((a) => [a.querySelector('.soc-l').textContent, a.href, Math.round(a.getBoundingClientRect().y)]),
      label: e.getAttribute('aria-label'), controls: e.controls, inline: e.playsInline, auto: e.autoplay, preload: e.preload, paused: e.paused, overflow: document.documentElement.scrollWidth - innerWidth, cls: window.__cls,
    };
  }, [v, railOrder(desktop)]);
  ok(d.order.every((o, i) => o[3] > 0 && (!i || o[1] >= d.order[i - 1][2])), `${tag}: rail order ${d.order.map((o) => o[0]).join(' > ')}`);
  ok(d.jump.length === 3 && d.jump.every((x) => x === desktop), `${tag}: nav links ${desktop ? 'visible' : 'hidden'}`);
  ok(d.cap === CAPTION, `${tag}: caption`);
  ok(d.cta[0] === 'Read about Folio →' && d.cta[1] === POST && !d.cta[2], `${tag}: "${d.cta[0]}" -> the write-up`);
  ok(await ctaInline(page), `${tag}: CTA is inline, arrow right after the text`);
  ok(!d.gone.length && !d.shots, `${tag}: removed texts, screenshot and /folio/ links are gone ${d.gone}`);
  ok(d.soc.length === 3 && d.soc[0][0] === 'Twitter' && d.soc[0][1] === 'https://x.com/mikail_xyz' && new Set(d.soc.map((s) => s[2])).size === 1, `${tag}: socials on one row: ${d.soc.map((s) => s[0]).join(', ')}`);
  ok(Math.abs(d.v.w / d.v.h - 16 / 9) < 0.02 && d.overflow <= 0 && d.rail <= 0, `${tag}: 16:9 (${Math.round(d.v.w)}x${Math.round(d.v.h)}), no overflow, rail fits`);
  ok(d.controls && d.inline && !d.auto && d.paused && d.preload === 'none' && d.label === V.title, `${tag}: native controls, inline, no autoplay, preload none, named "${d.label}"`);
  ok(d.cls === 0, `${tag}: layout shift ${d.cls}`);
  ok(!reqs.some((r) => isMedia(r) || /hls/.test(r)) && reqs.filter((r) => r === V.poster).length === 1, `${tag}: only the poster loaded with the page, no video data, no hls.js`);

  // hover: hls.js and the master playlist at most
  if (desktop) {
    await v.hover(); await page.waitForFunction(() => performance.getEntriesByName(new URL('/video/defi-tradfi/master.m3u8', location.href).href).length, null, { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(400);
    ok(reqs.includes(V.hls) && !reqs.some((r) => /\.(ts|mp4)$/.test(r)), `${tag}: hover gets hls.js and the master playlist, no segments`);
    await page.screenshot({ path: `${OUT}/hover-${tag.replace(' ', '-')}.png` });
  }
  // play: a real click on the controls' play button on desktop, the keyboard elsewhere
  const t0 = Date.now();
  if (desktop) await page.mouse.click(d.v.x + 24, d.v.b - 48); else { await v.focus(); await page.keyboard.press('Space'); }
  ok(await playing(page, v), `${tag}: ${desktop ? 'the play button' : 'Space'} plays it (${Date.now() - t0} ms to 0.3s of playback)`);
  let s = await state(v);
  ok(s.src.startsWith('blob:') && !s.err && Math.abs(s.dur - V.duration) < 1 && reqs.some((r) => r.endsWith('.ts')) && !reqs.includes(V.src), `${tag}: streaming HLS (${s.w}px wide, ${s.dur.toFixed(1)}s), the mp4 was never requested`);
  await page.screenshot({ path: `${OUT}/playing-${tag.replace(' ', '-')}.png` });

  const same = () => page.evaluate((e) => e === document.querySelector('.rail video') && document.querySelectorAll('video').length === 1, v);
  const trip = async (label, act, path) => {
    const a = await state(v), n = reqs.filter((r) => r === V.hls).length;
    await act(); await at(page, path);
    const b = await state(v);
    if (desktop) ok((await same()) && !b.paused && b.pauses === a.pauses && b.t > a.t && b.src === a.src && reqs.filter((r) => r === V.hls).length === n && (await playing(page, v, b.t)), `${tag}: ${label}: still playing, same element, no pause (${a.t.toFixed(2)}s -> ${b.t.toFixed(2)}s)`);
    else if (path !== '/') { await page.waitForTimeout(300); ok((await same()) && b.paused && (await state(v)).t === b.t, `${tag}: ${label}: hidden, so paused at ${b.t.toFixed(2)}s`); }
    else ok((await same()) && b.paused && b.t >= a.t && b.t > 0 && b.src === a.src && (await v.isVisible()), `${tag}: ${label}: back at ${b.t.toFixed(2)}s, not reset`);
  };
  await trip('home -> write-up (rail CTA)', () => page.click('.rail-cta'), POST);
  await page.screenshot({ path: `${OUT}/writeup-${tag.replace(' ', '-')}.png` });
  await trip('write-up -> home', () => page.click(desktop ? '.back-d' : '.back-m'), '/');
  if (!desktop) { await v.evaluate((e) => e.play()); ok(await playing(page, v, (await state(v)).t), `${tag}: plays on from there`); }
  await trip('home -> /puma/', () => page.click('.pane a.prod[href="/puma/"]'), '/puma/');
  if (desktop) await trip('/puma/ -> /#wins', () => page.click('.rail .jump a[href="/#wins"]'), '/');
  else await trip('/puma/ -> home', () => page.click('.back-m'), '/');
  await trip('browser Back', () => page.goBack({ waitUntil: 'commit' }), '/puma/');
  await trip('browser Forward', () => page.goForward({ waitUntil: 'commit' }), '/');
  // paused stays paused, at the same spot
  await v.evaluate((e) => e.pause()); const p0 = (await state(v)).t;
  await page.click('.pane a.prod[href="/puma/"]'); await at(page, '/puma/'); await page.goBack({ waitUntil: 'commit' }); await at(page, '/');
  s = await state(v); ok(s.paused && s.t === p0 && (await same()), `${tag}: paused stays paused at ${p0.toFixed(2)}s across pages`);
  // seeking works without Range support on the server
  await v.evaluate((e) => new Promise((r) => { e.onseeked = r; e.currentTime = 100; setTimeout(r, 8000); }));
  await v.evaluate((e) => e.play()); ok(await playing(page, v, 100), `${tag}: seeks to 100s and plays`);
  ok(!reqs.includes(V.src), `${tag}: still no mp4 request`);
  // starting on a subpage, then home
  await page.goto(BASE + '/puma/', { waitUntil: 'load' });
  await page.click(desktop ? '.back-d' : '.back-m'); await at(page, '/');
  const v2 = await page.$('.rail video'); await v2.focus(); await page.keyboard.press('Space');
  ok(await playing(page, v2), `${tag}: subpage first, then home: plays`);
  ok(!errors.length, `${tag}: no console errors ${errors.join(' | ')}`);
  await ctx.close();
}

console.log('-- other sizes: rail fit, caption, bio');
{
  const page = await browser.newPage();
  for (const [w, h] of [[320, 640], [360, 740], [430, 932], [599, 900], [600, 900], [768, 1024], [1023, 800], [1024, 600], [1024, 768], [1280, 640], [1280, 800], [1366, 768], [1440, 580], [1440, 840], [1440, 841], [1920, 1080], [2560, 1300]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(BASE + '/', { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready);
    const r = await page.evaluate((order) => {
      const last = (el) => { const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const lines = new Map(); let n; while ((n = tw.nextNode())) for (const m of n.data.matchAll(/[^ ]+/g)) { const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); const y = Math.round(g.getClientRects()[0].top); lines.set(y, [...(lines.get(y) || []), m[0]]); } return [...lines.values()].pop().join(' '); };
      const R = document.querySelector('.rail'), b = document.querySelector('.rail video').getBoundingClientRect(), p = document.getElementById('main');
      const parts = order.map((s) => R.querySelector(s).getBoundingClientRect());
      R.scrollTop = 1e5; const end = R.querySelector('.rail-soc').getBoundingClientRect().bottom;
      return { jump: R.querySelector('.jump').checkVisibility(), b: [b.width, b.height].map(Math.round), o: Math.max(document.documentElement.scrollWidth - innerWidth, p.scrollWidth - p.clientWidth, R.scrollWidth - R.clientWidth), rail: R.scrollHeight - R.clientHeight, overlap: parts.some((q, i) => i && q.top < parts[i - 1].bottom), end: end <= innerHeight, last: [last(R.querySelector('.video-cap')), last(R.querySelector('.bio'))] };
    }, railOrder(w >= 1024));
    const inline = await ctaInline(page);
    const orphan = r.last.some((l) => !/[  ]/.test(l));
    ok(r.jump === (w >= 1024) && r.o <= 0 && inline && !r.overlap && !orphan && Math.abs(r.b[0] / r.b[1] - 16 / 9) < 0.02 && (w < 1024 || (r.end && (r.rail <= 0 || h < 680))), `${w}x${h}: nav links ${r.jump ? 'visible' : 'hidden'}, video ${r.b.join('x')}, ${w < 1024 ? 'stacked' : r.rail > 0 ? `rail scrolls by ${r.rail}px` : 'rail fits'}, last lines "${r.last.join('" / "').replace(/ /g, ' ')}"`);
  }
  await page.close();
}

console.log('-- crossing 1024px on a subpage');
{
  const page = await browser.newPage({ viewport: { width: 1194, height: 834 } });
  await page.goto(BASE + '/puma/', { waitUntil: 'load' });
  const v = await page.$('.rail video'); await v.focus(); await page.keyboard.press('Space'); await playing(page, v);
  await page.setViewportSize({ width: 834, height: 1194 }); await page.waitForTimeout(500);
  const a = await state(v); ok(a.paused && a.t > 0, `the rail hides, the video pauses (${a.t.toFixed(1)}s)`);
  await page.setViewportSize({ width: 1194, height: 834 }); await v.evaluate((e) => e.play());
  ok(await playing(page, v, a.t), 'and it plays on when the rail is back');
  await page.close();
}

console.log('-- fallbacks');
const fallback = async (label, setup, { js = true, check } = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: js });
  const page = await ctx.newPage(); const reqs = watch(page);
  await setup(page, ctx);
  await page.goto(BASE + '/', { waitUntil: 'load' });
  const early = reqs.some((r) => isMedia(r) && r !== V.hls);
  const v = await page.$('.rail video'); const box = await v.boundingBox();
  await page.mouse.click(box.x + 24, box.y + box.height - 48);
  await check({ page, v, reqs, early, label });
  await ctx.close();
};
const mp4Plays = async ({ page, v, reqs, early, label }) => { const p = await playing(page, v); const s = await state(v); ok(!early && p && s.src.endsWith(V.src) && reqs.includes(V.src), `${label}: the mp4 plays, with one press of play`); };
await fallback('hls.js blocked', (page) => page.route(/_astro\/hls/, (r) => r.abort()), { check: mp4Plays });
await fallback('master playlist 404', (page) => page.route(/master\.m3u8/, (r) => r.fulfill({ status: 404, body: '' })), { check: mp4Plays });
await fallback('stream lost half way', (page) => page.route(/seg_0(0[3-9]|[1-3]\d)\.ts/, (r) => r.fulfill({ status: 404, body: '' })), { check: async ({ page, v, label }) => {
  await playing(page, v); const done = await page.waitForFunction((e) => /mp4$/.test(e.src) && !e.paused && e.currentTime > 0.5, v, { timeout: 60000 }).then(() => true, () => false);
  const s = await state(v); ok(done && s.ready >= 2, `${label}: carries on with the mp4 (${s.t.toFixed(1)}s, ${s.src.split('/').pop()})`);
} });
await fallback('no Media Source', (page, ctx) => ctx.addInitScript(() => { delete window.MediaSource; delete window.ManagedMediaSource; HTMLMediaElement.prototype.canPlayType = () => ''; }), { check: mp4Plays });
await fallback('playlist 404 found on hover, play later', async (page) => { await page.route(/master\.m3u8/, (r) => r.fulfill({ status: 404, body: '' })); const go = page.goto.bind(page); page.goto = async (...a) => { const r = await go(...a); await page.hover('.rail video'); await page.waitForTimeout(800); return r; }; }, { check: mp4Plays });
await fallback('slow hls.js (2s)', (page) => page.route(/_astro\/hls/, async (r) => { await new Promise((f) => setTimeout(f, 2000)); await r.continue(); }), { check: async ({ page, v, reqs, label }) => {
  await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}/waiting-for-hls.png` }); const held = await state(v);
  ok(held.src.startsWith('blob:') && !held.paused && held.t === 0 && !reqs.includes(V.src) && (await playing(page, v)) && (await state(v)).src.startsWith('blob:'), `${label}: plays the stream once it arrives, no second press, no mp4`);
} });
// Safari's path, simulated: this Chrome plays .m3u8 natively too, so only the WebKit property is faked
const fakeSafari = (ctx) => ctx.addInitScript(() => { HTMLVideoElement.prototype.webkitShowPlaybackTargetPicker = () => {}; });
await fallback('native HLS', (page, ctx) => fakeSafari(ctx), { check: async ({ page, v, reqs, early, label }) => {
  ok(!early && (await playing(page, v)) && (await state(v)).src.endsWith(V.hls) && !reqs.some((r) => /_astro\/hls|\.mp4$/.test(r)), `${label}: src is the .m3u8, nothing loaded before play, no hls.js, no mp4`);
  const a = (await state(v)).t; await page.click('.rail-cta'); await at(page, POST); const b = await state(v);
  ok(!b.paused && b.t > a && b.src.endsWith(V.hls), `${label}: keeps playing across navigation`);
} });
await fallback('native HLS failing', async (page, ctx) => { await fakeSafari(ctx); await page.route(/master\.m3u8/, (r) => r.fulfill({ status: 404, body: '' })); }, { check: mp4Plays });
await fallback('no JS', () => {}, { js: false, check: async ({ page, v, reqs, label }) => { await page.waitForTimeout(1500); ok(reqs.includes(V.src) && !reqs.some((r) => r.endsWith('.m3u8')), `${label}: the native player plays the mp4`); } });

await browser.close();
console.log(fails.length ? `\nFAILED: ${fails.length}\n${fails.join('\n')}` : '\nALL VIDEO CHECKS PASSED');
process.exit(fails.length ? 1 : 0);
