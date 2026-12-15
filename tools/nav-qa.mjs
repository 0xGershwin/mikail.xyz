// v7 navigation QA: client-side navigation with a sliding right pane.
// Desktop 1440x900 (light + dark): records every compositor frame (CDP screencast, PNG) during
// home -> the write-up, "← Home", browser Back, browser Forward, home -> /gershwin/ -> a post, and
// asserts the rail region is byte-identical to the pre-click frame on every frame, the rail's box never changes, the
// rail is the same DOM node, the document never scrolls, the pane really slides (forward from the
// right, back from the left), and no View Transition is ever started. Plus scroll restoration,
// reduced motion, head/meta updates, Gershwin filters and jump links after client nav, fallbacks
// (404, /take-home/, external links), and 390 / 850 passes for flashes, overflow and errors.
// Usage: node tools/nav-qa.mjs [baseURL] [outDir]   (serve dist/ first)
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const pwPath = process.env.PLAYWRIGHT_CORE || [
  '/workspace/website-v1/tools/node_modules/playwright-core',
  '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core',
].find((d) => fs.existsSync(d));
const { chromium } = require(pwPath);

const BASE = process.argv[2] || 'http://localhost:4870';
const OUT = process.argv[3] || '/workspace/mikail-xyz-site-shots-v8b/qa-claude';
const POST = '/writing/nobody-ever-opened-a-bank-account-because-of-swift/';
fs.mkdirSync(OUT, { recursive: true });
const fails = [];
const stats = {};
const flag = (m) => { fails.push(m); console.log('   !! ' + m); };
const ok = (m) => console.log('   ok ' + m);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const decoder = await (await browser.newContext()).newPage(); // decodes PNG frames off to the side

// Runs in every page: records per-frame state, rail identity, and any View Transition call.
const INIT = () => {
  window.__vt = 0;
  if (document.startViewTransition) { const o = document.startViewTransition.bind(document); document.startViewTransition = (...a) => { window.__vt++; return o(...a); }; }
  window.__rec = null;
  window.__startRec = () => {
    window.__rec = [];
    const tick = () => {
      if (!window.__rec) return;
      const p = document.getElementById('main'), r = document.querySelector('.rail');
      const wide = innerWidth >= 1024;
      const t = wide ? p && p.firstElementChild : document.querySelector('.page');
      const cs = t ? getComputedStyle(t) : null;
      const m = cs && cs.transform !== 'none' ? new DOMMatrix(cs.transform) : null;
      const rr = r.getBoundingClientRect();
      window.__rec.push({
        t: performance.now(), path: location.pathname, tx: m ? m.m41 : 0, op: cs ? +cs.opacity : 1,
        rail: [rr.x, rr.y, rr.width, rr.height].join(','), same: r === window.__railNode,
        doc: document.scrollingElement.scrollTop, pane: p.scrollTop, bg: getComputedStyle(document.body).backgroundColor,
        htmlBg: getComputedStyle(document.documentElement).backgroundColor, anims: document.getAnimations().filter((a) => a.playState === 'running').length,
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  window.__stopRec = () => { const r = window.__rec; window.__rec = null; return r; };
};

const settle = (page) => page.waitForFunction(() => !document.documentElement.dataset.nav && document.getAnimations().every((a) => a.playState !== 'running'), null, { timeout: 4000 }).catch(() => {});

// Record one navigation: screencast frames + per-rAF state. `act` performs the navigation.
async function record(page, cdp, act, waitPath) {
  const frames = [];
  const onFrame = (f) => { frames.push({ data: f.data, ts: f.metadata.timestamp }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); };
  cdp.on('Page.screencastFrame', onFrame);
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
  await page.waitForTimeout(350);
  const t0 = Date.now() / 1000;
  await page.evaluate(() => window.__startRec());
  await act();
  if (waitPath) await page.waitForFunction((p) => location.pathname === p && document.title, waitPath, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(150);
  await settle(page);
  await page.waitForTimeout(300);
  const rec = await page.evaluate(() => window.__stopRec());
  await cdp.send('Page.stopScreencast');
  cdp.off('Page.screencastFrame', onFrame);
  const before = frames.filter((f) => f.ts < t0);
  const after = frames.filter((f) => f.ts >= t0);
  return { base: before[before.length - 1] || frames[0], after, rec };
}

// Compare the rail region of every frame to the base frame (exact bytes; a small tolerance inside the video),
// and count how much the pane region changes between consecutive frames.
const compare = (base, frames, rail, video, paneX) => decoder.evaluate(async ({ base, frames, rail, video, paneX }) => {
  const load = async (s) => createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob());
  const px = async (s) => { const b = await load(s); const c = new OffscreenCanvas(b.width, b.height); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); return { w: b.width, h: b.height, d: x.getImageData(0, 0, b.width, b.height).data }; };
  const B = await px(base);
  const out = { railDiff: [], paneChange: [], size: [B.w, B.h], where: null };
  let prev = B;
  for (const f of frames) {
    const F = await px(f);
    let n = 0;
    for (let y = 0; y < Math.min(rail.h, F.h); y++) for (let x = 0; x < rail.w; x++) {
      const i = (y * F.w + x) * 4;
      // Chrome re-rasters the scaled poster (1 or 2 levels out of 255) and the edges of its control icons
      // (up to 14) by itself, navigation or not; a blank or reloaded player is far beyond 16
      if (x >= video.x && x < video.r && y >= video.y && y < video.b && [0, 1, 2].every((c) => Math.abs(F.d[i + c] - B.d[i + c]) <= 16)) continue;
      if (F.d[i] !== B.d[i] || F.d[i + 1] !== B.d[i + 1] || F.d[i + 2] !== B.d[i + 2] || F.d[i + 3] !== B.d[i + 3]) { n++; if (!out.where) out.where = [x, y, [...B.d.slice(i, i + 4)], [...F.d.slice(i, i + 4)]]; }
    }
    out.railDiff.push(n);
    let m = 0;
    for (let y = 0; y < F.h; y += 2) for (let x = paneX; x < F.w; x += 2) { const i = (y * F.w + x) * 4; if (F.d[i] !== prev.d[i] || F.d[i + 1] !== prev.d[i + 1] || F.d[i + 2] !== prev.d[i + 2]) m++; }
    out.paneChange.push(m);
    prev = F;
  }
  return out;
}, { base, frames, rail, video, paneX });

const errorsOf = (page) => { const e = []; page.on('console', (m) => { if (m.type() === 'error') e.push(m.text()); }); page.on('pageerror', (x) => e.push(String(x))); return e; };
const marker = (page) => page.evaluate(() => { window.__marker = Math.random(); window.__railNode = document.querySelector('.rail'); return window.__marker; });
const sameDoc = async (page, m) => page.evaluate((m) => window.__marker === m, m).catch(() => false);

// ---------------------------------------------------------------- desktop
for (const scheme of ['light', 'dark']) {
  const tag = `desktop ${scheme}`;
  console.log(`\n== ${tag}`);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: scheme });
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  const errors = errorsOf(page);
  const cdp = await ctx.newCDPSession(page);
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const m0 = await marker(page);
  const geo = await page.evaluate(() => {
    const r = document.querySelector('.rail').getBoundingClientRect();
    const f = document.querySelector('.rail .video-frame').getBoundingClientRect();
    return { rail: { w: Math.floor(r.width), h: Math.floor(r.height) }, video: { x: Math.floor(f.x), y: Math.floor(f.y), r: Math.ceil(f.right), b: Math.ceil(f.bottom) }, paneX: Math.ceil(r.right) + 1, vtName: getComputedStyle(document.documentElement).viewTransitionName };
  });
  // Chrome's UA sheet gives :root view-transition-name "root"; no author rule may set or animate it
  const vtRules = await page.evaluate(() => { const hits = []; for (const sh of document.styleSheets) { try { for (const r of sh.cssRules) if (/view-transition/i.test(r.cssText)) hits.push(r.cssText.slice(0, 60)); } catch {} } return hits; });
  if (vtRules.length) flag(`${tag}: view-transition CSS: ${vtRules}`);
  if (geo.vtName && !['none', 'root'].includes(geo.vtName)) flag(`${tag}: root has view-transition-name ${geo.vtName}`);
  const railRect0 = await page.evaluate(() => { const r = document.querySelector('.rail').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].join(','); });

  const check = async (name, act, waitPath, expectDir) => {
    const { base, after, rec } = await record(page, cdp, act, waitPath);
    const cmp = await compare(base.data, after.map((f) => f.data), geo.rail, geo.video, geo.paneX);
    const path = await page.evaluate(() => location.pathname);
    const railBad = cmp.railDiff.filter((n) => n > 0).length;
    const moving = rec.filter((r) => r.tx !== 0 || r.op < 1);
    const txs = moving.map((r) => r.tx);
    const dir = txs.length ? (txs.some((t) => t > 0) && !txs.some((t) => t < 0) ? 'forward' : txs.some((t) => t < 0) && !txs.some((t) => t > 0) ? 'back' : 'mixed') : 'none';
    const distinct = new Set(moving.map((r) => `${r.tx.toFixed(1)}/${r.op.toFixed(2)}`)).size;
    const rectBad = rec.filter((r) => r.rail !== railRect0).length;
    const nodeBad = rec.filter((r) => !r.same).length;
    const docBad = rec.filter((r) => r.doc !== 0).length;
    const bgs = new Set(rec.map((r) => r.bg + '|' + r.htmlBg));
    const kept = await sameDoc(page, m0);
    const vt = await page.evaluate(() => window.__vt);
    stats[`${tag} ${name}`] = { frames: after.length, rafSamples: rec.length, railFramesDiffering: railBad, maxRailDiff: Math.max(0, ...cmp.railDiff), motionSamples: moving.length, distinctMotionStates: distinct, firstTx: txs[0], dir, paneChangedFrames: cmp.paneChange.filter((n) => n > 0).length };
    console.log(`-- ${name}: ${path} | ${after.length} screencast frames, rail differing in ${railBad} (max ${Math.max(0, ...cmp.railDiff)} px) | ${rec.length} rAF samples, ${moving.length} moving (${distinct} distinct), dir ${dir} (first tx ${txs[0]?.toFixed(1)}) | pane changed in ${cmp.paneChange.filter((n) => n > 0).length} frames`);
    if (path !== waitPath) flag(`${tag} ${name}: landed on ${path}, expected ${waitPath}`);
    if (!kept) flag(`${tag} ${name}: full page load happened (client navigation expected)`);
    if (railBad) flag(`${tag} ${name}: rail pixels changed in ${railBad} of ${after.length} frames, first at ${JSON.stringify(cmp.where)}`);
    if (after.length < 5) flag(`${tag} ${name}: only ${after.length} frames captured`);
    if (rectBad) flag(`${tag} ${name}: rail rect changed in ${rectBad} samples`);
    if (nodeBad) flag(`${tag} ${name}: rail node replaced`);
    if (docBad) flag(`${tag} ${name}: document scrolled`);
    if (bgs.size !== 1) flag(`${tag} ${name}: background changed ${[...bgs]}`);
    if (vt) flag(`${tag} ${name}: a View Transition was started`);
    if (dir !== expectDir) flag(`${tag} ${name}: slide direction ${dir}, expected ${expectDir}`);
    if (distinct < 4) flag(`${tag} ${name}: too little motion (${distinct} distinct states)`);
    if (!cmp.paneChange.some((n) => n > 0)) flag(`${tag} ${name}: pane never changed on screen`);
    const focus = await page.evaluate(() => document.activeElement && document.activeElement.id);
    if (focus !== 'main') flag(`${tag} ${name}: focus is on ${focus}, expected the pane`);
    if (!railBad && !rectBad && !nodeBad && !docBad && kept && dir === expectDir) ok(`${name}`);
    return after;
  };

  // hover the rail link first so the hover state is in the base frame (the same node keeps it)
  await page.hover('.rail .rail-cta'); await page.waitForTimeout(400);
  const fwdFrames = await check('home -> write-up (rail link)', () => page.click('.rail .rail-cta'), POST, 'forward');
  // a mid-transition still for the record
  if (fwdFrames.length > 4) fs.writeFileSync(`${OUT}/mid-forward-${scheme}.png`, Buffer.from(fwdFrames[3].data, 'base64'));
  // keyboard: Page Down scrolls the pane right after a client nav
  await page.keyboard.press('PageDown'); await page.waitForTimeout(400);
  const pd = await page.evaluate(() => document.getElementById('main').scrollTop);
  if (!(pd > 0)) flag(`${tag}: Page Down after client nav did not scroll the pane`); else ok(`Page Down after client nav scrolls the pane (${pd}px)`);
  await page.evaluate(() => { document.getElementById('main').scrollTop = 0; });
  await page.mouse.move(1000, 300);
  await check('"← Home" click', () => page.click('.back-d'), '/', 'back');
  await check('browser Back', () => page.goBack({ waitUntil: 'commit' }), POST, 'back');
  await check('browser Forward', () => page.goForward({ waitUntil: 'commit' }), '/', 'forward');
  await check('home -> /gershwin/', () => page.click('.pane a.prod[href="/gershwin/"]'), '/gershwin/', 'forward');
  await check('/gershwin/ -> post', () => page.click('.pane a.post2[href="/gershwin/one-brief-seven-builds/"]'), '/gershwin/one-brief-seven-builds/', 'forward');
  const backFrames = await check('post -> /gershwin/ (Back)', () => page.goBack({ waitUntil: 'commit' }), '/gershwin/', 'back');
  if (backFrames.length > 4) fs.writeFileSync(`${OUT}/mid-back-${scheme}.png`, Buffer.from(backFrames[3].data, 'base64'));

  // Gershwin filters after client nav
  await page.click('.filters a[data-filter="flow"]'); await page.waitForTimeout(500);
  const flt = await page.evaluate(() => [location.pathname, [...document.querySelectorAll('.post2')].filter((p) => !p.hidden).map((p) => p.dataset.type), document.querySelector('.filters a[aria-current]')?.dataset.filter]);
  if (flt[0] !== '/gershwin/flows/' || !flt[1].length || flt[1].some((t) => t !== 'flow') || flt[2] !== 'flow' || !(await sameDoc(page, m0))) flag(`${tag}: Gershwin filter after client nav ${JSON.stringify(flt)}`);
  else ok(`Gershwin filter after client nav: ${flt[1].length} flow post(s), URL ${flt[0]}`);
  await page.click('.filters a[data-filter="all"]'); await page.waitForTimeout(400);
  const allN = await page.evaluate(() => [...document.querySelectorAll('.post2')].filter((p) => !p.hidden).length);
  if (allN !== 4) flag(`${tag}: "All" filter shows ${allN}`);

  // head / meta / body class after client nav, compared with the server HTML
  for (const to of ['/puma/', '/changelog/', '/writing/gtii/', '/']) {
    await page.evaluate((to) => { const a = document.createElement('a'); a.href = to; a.textContent = 'x'; document.getElementById('main').append(a); a.click(); }, to);
    await page.waitForFunction((p) => location.pathname === p, to); await settle(page);
    const got = await page.evaluate(() => [document.title, document.querySelector('meta[name=description]').content, document.querySelector('link[rel=canonical]').href, document.querySelector('meta[property="og:title"]').content, document.querySelector('meta[property="og:description"]').content, document.body.className, document.querySelectorAll('meta[name=description]').length]);
    const html = await (await fetch(BASE + to)).text();
    const dec = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    const want = [dec(html.match(/<title>([^<]*)<\/title>/)[1]), dec(html.match(/<meta name="description" content="([^"]*)"/)[1]), html.match(/<link rel="canonical" href="([^"]*)"/)[1], dec(html.match(/<meta property="og:title" content="([^"]*)"/)[1]), dec(html.match(/<meta property="og:description" content="([^"]*)"/)[1]), html.match(/<body class="([^"]*)"/)[1], 1];
    const bad = want.map((w, i) => (w !== got[i] ? `${i}: ${got[i]} != ${w}` : null)).filter(Boolean);
    if (bad.length || !(await sameDoc(page, m0))) flag(`${tag}: head after client nav to ${to}: ${bad.join('; ')}`); else ok(`head/meta/body class after client nav to ${to} ("${got[0]}", ${got[5]})`);
  }
  const ann = await page.evaluate(() => document.querySelector('[aria-live="assertive"]')?.textContent);
  if (!ann) flag(`${tag}: no route announcement`); else ok(`route announced: "${ann}"`);

  // scroll restoration: home offset survives the write-up and Back
  const h0 = await page.evaluate(() => { const p = document.getElementById('main'); p.scrollTop = Math.min(400, p.scrollHeight - p.clientHeight - 50); return p.scrollTop; });
  await page.waitForTimeout(100);
  await page.click('.rail .rail-cta'); await page.waitForFunction((p) => location.pathname === p, POST); await settle(page);
  const s1 = await page.evaluate(() => document.getElementById('main').scrollTop);
  await page.goBack({ waitUntil: 'commit' }); await page.waitForFunction(() => location.pathname === '/'); await settle(page);
  const s2 = await page.evaluate(() => document.getElementById('main').scrollTop);
  stats[`${tag} scroll home`] = { afterForward: s1, afterBack: s2 };
  if (!(h0 > 0) || s1 !== 0 || Math.abs(s2 - h0) > 1) flag(`${tag}: scroll restore home (${h0}: forward ${s1}, back ${s2})`); else ok(`scroll: home at ${h0} -> write-up at ${s1} -> Back restores ${s2}`);
  // long subpage: GTII scrolled, "← Home" (top of home), Back restores GTII offset
  await page.evaluate(() => { const a = document.createElement('a'); a.href = '/writing/gtii/'; document.getElementById('main').append(a); a.click(); });
  await page.waitForFunction(() => location.pathname === '/writing/gtii/'); await settle(page);
  const g0 = await page.evaluate(() => document.getElementById('main').scrollTop);
  await page.evaluate(() => { document.getElementById('main').scrollTop = 3000; }); await page.waitForTimeout(100);
  // activate "← Home" without letting the test driver scroll it into view first (keyboard-style)
  await page.evaluate(() => document.querySelector('.back-d').click()); await page.waitForFunction(() => location.pathname === '/'); await settle(page);
  const g1 = await page.evaluate(() => document.getElementById('main').scrollTop);
  await page.goBack({ waitUntil: 'commit' }); await page.waitForFunction(() => location.pathname === '/writing/gtii/'); await settle(page);
  const g2 = await page.evaluate(() => document.getElementById('main').scrollTop);
  await page.goForward({ waitUntil: 'commit' }); await page.waitForFunction(() => location.pathname === '/'); await settle(page);
  const g3 = await page.evaluate(() => document.getElementById('main').scrollTop);
  stats[`${tag} scroll gtii`] = { enter: g0, homeAfterBackLink: g1, gtiiAfterBack: g2, homeAfterForward: g3 };
  if (g0 !== 0 || g1 !== 0 || Math.abs(g2 - 3000) > 1 || g3 !== 0) flag(`${tag}: scroll restore GTII (${g0}, ${g1}, ${g2}, ${g3})`); else ok(`scroll: GTII 3000 -> ← Home at ${g1} -> Back restores ${g2} -> Forward ${g3}`);
  // and from a long post via the rail's "Recent wins" (lands on #wins), then Back
  await page.goBack({ waitUntil: 'commit' }); await page.waitForFunction(() => location.pathname === '/writing/gtii/'); await settle(page);
  await page.evaluate(() => { document.getElementById('main').scrollTop = 5000; }); await page.waitForTimeout(100);
  await page.click('.rail .jump a[href="/#wins"]'); await page.waitForFunction(() => location.pathname === '/'); await settle(page);
  await page.goBack({ waitUntil: 'commit' }); await page.waitForFunction(() => location.pathname === '/writing/gtii/'); await settle(page);
  const g4 = await page.evaluate(() => document.getElementById('main').scrollTop);
  if (Math.abs(g4 - 5000) > 1) flag(`${tag}: GTII -> /#wins -> Back restored ${g4}`); else ok(`scroll: GTII 5000 -> rail Recent wins -> Back restores ${g4}`);

  // jump links: in-pane smooth scroll on home; from a subpage, slide back home then land on the section
  await page.evaluate(() => document.querySelector('.back-d').click()); await page.waitForFunction(() => location.pathname === '/'); await settle(page);
  await page.evaluate(() => { document.getElementById('main').scrollTop = 0; });
  await page.evaluate(() => window.__startRec());
  await page.click('.rail .jump a[href="#products"]'); await page.waitForTimeout(1200);
  let rec = await page.evaluate(() => window.__stopRec());
  const ys = [...new Set(rec.map((r) => r.pane))];
  const prodTop = await page.evaluate(() => Math.round(document.getElementById('products').getBoundingClientRect().top));
  if (ys.length < 4 || !(rec[rec.length - 1].pane > 0) ) flag(`${tag}: #products smooth scroll (${ys.length} positions)`);
  else ok(`#products from home: smooth (${ys.length} intermediate positions), ends at pane ${rec[rec.length - 1].pane}, section top ${prodTop}, URL ${await page.evaluate(() => location.hash)}`);
  await page.evaluate(() => { const a = document.createElement('a'); a.href = '/puma/'; document.getElementById('main').append(a); a.click(); });
  await page.waitForFunction(() => location.pathname === '/puma/'); await settle(page);
  const jr = await record(page, cdp, () => page.click('.rail .jump a[href="/#wins"]'), '/');
  const winsTop = await page.evaluate(() => Math.round(document.getElementById('wins').getBoundingClientRect().top));
  const jtx = jr.rec.filter((r) => r.tx !== 0).map((r) => r.tx);
  if (!(await sameDoc(page, m0)) || !(winsTop >= 0 && winsTop < 120) || !jtx.length || jtx.some((t) => t > 0) || (await page.evaluate(() => location.hash)) !== '#wins') flag(`${tag}: /puma/ -> /#wins (top ${winsTop}, tx ${jtx.slice(0, 3)})`);
  else ok(`/puma/ -> rail "Recent wins": client nav, slides back (first tx ${jtx[0].toFixed(1)}), #wins top ${winsTop}px`);
  // direct loads of hash URLs
  for (const h of ['wins', 'products']) {
    await page.goto(BASE + '/#' + h, { waitUntil: 'networkidle' }); await page.waitForTimeout(300);
    const r = await page.evaluate((h) => [document.getElementById('main').scrollTop, Math.round(document.getElementById(h).getBoundingClientRect().top)], h);
    if (!(r[0] > 0 && r[1] >= 0 && r[1] < 900)) flag(`${tag}: direct /#${h} ${r}`); else ok(`direct /#${h}: pane ${r[0]}, section top ${r[1]}`);
  }

  const navErrors = errors.splice(0);
  // fallbacks: missing page and the /take-home/ redirect do a normal navigation; externals are not intercepted
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  let m1 = await marker(page);
  await page.evaluate(() => { const a = document.createElement('a'); a.href = '/does-not-exist/'; document.getElementById('main').append(a); a.click(); });
  await page.waitForFunction(() => location.pathname === '/does-not-exist/' && document.querySelector('.nf'), null, { timeout: 5000 }).catch(() => {});
  const nf = await page.evaluate(() => [!!document.querySelector('.nf h1'), window.__marker]);
  if (!nf[0] || nf[1] === m1) flag(`${tag}: missing URL via client nav ${nf}`); else ok('missing URL via client nav -> full load of the 404 page');
  m1 = await marker(page);
  await page.click('.nf a.u'); await page.waitForFunction(() => location.pathname === '/'); await settle(page);
  if (!(await sameDoc(page, m1))) flag(`${tag}: 404 -> home was not a client nav`); else ok('404 page "Back to the home page" -> client nav');
  m1 = await marker(page);
  await page.evaluate(() => { const a = document.createElement('a'); a.href = '/take-home/'; document.getElementById('main').append(a); a.click(); });
  await page.waitForURL('**/puma/', { timeout: 6000 }).catch(() => {});
  if (new URL(page.url()).pathname !== '/puma/' || (await sameDoc(page, m1))) flag(`${tag}: /take-home/ via click -> ${page.url()}`); else ok('/take-home/ via click -> normal load -> /puma/');
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const extIntercept = await page.evaluate(() => {
    const out = [];
    const seen = (ev) => { out.push([ev.target.closest('a').getAttribute('href').slice(0, 30), ev.defaultPrevented]); ev.preventDefault(); };
    addEventListener('click', seen);
    for (const a of [...document.querySelectorAll('a[href^="http"]')].slice(0, 6)) a.click();
    removeEventListener('click', seen);
    return out;
  });
  if (extIntercept.some((e) => e[1])) flag(`${tag}: external link intercepted ${JSON.stringify(extIntercept)}`); else ok(`${extIntercept.length} external links clicked: none intercepted by the router`);

  const unexpected = [...navErrors, ...errors.filter((e) => !/status of 404/.test(e))];
  if (unexpected.length) flag(`${tag}: console errors ${unexpected.join(' | ')}`); else ok(`no console errors (only the ${errors.length} expected 404 load(s) in the missing-URL test)`);
  await ctx.close();
}

// ---------------------------------------------------------------- reduced motion
for (const scheme of ['light', 'dark']) {
  const tag = `reduced ${scheme}`;
  console.log(`\n== ${tag}`);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: scheme, reducedMotion: 'reduce' });
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  const errors = errorsOf(page);
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const m = await marker(page);
  for (const [sel, to] of [['.rail .rail-cta', POST], ['.back-d', '/'], ['.pane a.prod[href="/puma/"]', '/puma/']]) {
    await page.evaluate(() => window.__startRec());
    await page.click(sel);
    await page.waitForFunction((p) => location.pathname === p, to); await page.waitForTimeout(500);
    const rec = await page.evaluate(() => window.__stopRec());
    const moving = rec.filter((r) => r.tx !== 0 || r.op < 1 || r.anims > 0);
    stats[`${tag} ${to}`] = { samples: rec.length, moving: moving.length };
    if (moving.length || !(await sameDoc(page, m))) flag(`${tag}: ${to} had ${moving.length} animated samples`); else ok(`${to}: ${rec.length} samples, none animated, instant swap`);
  }
  await page.goBack({ waitUntil: 'commit' }); await page.waitForTimeout(400);
  await page.evaluate(() => window.__startRec());
  await page.click('.rail .jump a[href="#products"]'); await page.waitForTimeout(400);
  const rec = await page.evaluate(() => window.__stopRec());
  const ys = [...new Set(rec.map((r) => r.pane))];
  if (ys.length > 2) flag(`${tag}: #products jump scrolled smoothly (${ys.length} positions)`); else ok(`#products jump is instant (${ys.join(' -> ')})`);
  if (errors.length) flag(`${tag}: console errors ${errors.join(' | ')}`);
  await ctx.close();
}

// ---------------------------------------------------------------- phones and tablets
for (const [vname, vopts] of [['mobile', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['tablet', { viewport: { width: 850, height: 1100 } }]]) for (const scheme of ['light', 'dark']) {
  const tag = `${vname} ${scheme}`;
  console.log(`\n== ${tag}`);
  const ctx = await browser.newContext({ ...vopts, colorScheme: scheme });
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  const errors = errorsOf(page);
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const m = await marker(page);
  const pageCheck = async (label, expectDir) => {
    const rec = await page.evaluate(() => window.__stopRec());
    const bgs = new Set(rec.map((r) => r.bg + '|' + r.htmlBg));
    const txs = rec.filter((r) => r.tx !== 0).map((r) => r.tx);
    const dir = !txs.length ? 'none' : txs.every((t) => t > 0) ? 'forward' : txs.every((t) => t < 0) ? 'back' : 'mixed';
    const st = await page.evaluate(() => ({ ow: document.documentElement.scrollWidth - document.documentElement.clientWidth, imgs: [...document.images].filter((i) => i.getClientRects().length && i.complete && i.naturalWidth === 0).length, y: scrollY }));
    stats[`${tag} ${label}`] = { samples: rec.length, dir, bgValues: bgs.size, overflow: st.ow, scrollY: st.y };
    if (bgs.size !== 1) flag(`${tag} ${label}: background changed ${[...bgs]}`);
    if (st.ow > 0) flag(`${tag} ${label}: horizontal overflow ${st.ow}`);
    if (st.imgs) flag(`${tag} ${label}: ${st.imgs} broken images`);
    if (dir !== expectDir) flag(`${tag} ${label}: slide ${dir}, expected ${expectDir}`);
    if (!(await sameDoc(page, m))) flag(`${tag} ${label}: full reload`);
    return st;
  };
  const y0 = await page.evaluate(() => { document.querySelector('.pane a.prod[href="/puma/"]').scrollIntoView({ block: 'center', behavior: 'instant' }); return scrollY; }); await page.waitForTimeout(200);
  await page.evaluate(() => window.__startRec());
  await page.click('.pane a.prod[href="/puma/"]');
  await page.waitForFunction(() => location.pathname === '/puma/'); await settle(page); await page.waitForTimeout(200);
  let st = await pageCheck('home -> /puma/', 'forward');
  if (st.y !== 0) flag(`${tag}: /puma/ not at top (${st.y})`);
  await page.screenshot({ path: `${OUT}/${vname}-${scheme}-puma-after-nav.png` });
  await page.evaluate(() => window.__startRec());
  await page.goBack({ waitUntil: 'commit' });
  await page.waitForFunction(() => location.pathname === '/'); await settle(page); await page.waitForTimeout(200);
  st = await pageCheck('Back -> home', 'back');
  if (Math.abs(st.y - y0) > 1) flag(`${tag}: Back did not restore window scroll (${st.y})`);
  await page.evaluate(() => window.__startRec());
  await page.click('.pane a.prod[href="/glovebox/"]');
  await page.waitForFunction(() => location.pathname === '/glovebox/'); await settle(page);
  await pageCheck('home -> /glovebox/', 'forward');
  await page.evaluate(() => window.__startRec());
  await page.click('.back-m');
  await page.waitForFunction(() => location.pathname === '/'); await settle(page); await page.waitForTimeout(200);
  st = await pageCheck('back link -> home', 'back');
  if (st.y !== 0) flag(`${tag}: home via back link not at top (${st.y})`);
  const railShown = await page.evaluate(() => getComputedStyle(document.querySelector('.rail')).display !== 'none' && document.body.classList.contains('home'));
  if (!railShown) flag(`${tag}: rail not shown on home after client nav`);
  await page.screenshot({ path: `${OUT}/${vname}-${scheme}-home-after-nav.png` });
  if (errors.length) flag(`${tag}: console errors ${errors.join(' | ')}`);
  if (!fails.some((f) => f.startsWith(tag))) ok(`home -> /puma/ -> Back (scroll ${y0} restored) -> /glovebox/ -> back link: constant background, slides, no overflow, no broken images, no errors`);
  await ctx.close();
}

fs.writeFileSync(`${OUT}/nav-report.json`, JSON.stringify({ stats, fails }, null, 2));
await browser.close();
console.log(fails.length ? `\nFAILED: ${fails.length} problem(s)` : '\nALL NAV CHECKS PASSED');
process.exit(fails.length ? 1 : 0);
