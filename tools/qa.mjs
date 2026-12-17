// QA pass for mikail.xyz. Screenshots every page at 390 (mobile, 2x, touch), 850 (tablet) and
// 1440x900 (desktop) in light and dark, and checks: orphaned last lines, horizontal overflow,
// broken or unloaded images (after scrolling through so lazy images load), console errors,
// no email address or mailto, no mention of the company behind the take-home (checked by hash,
// see tools/names.mjs), every external link opens in a new tab with rel="noopener noreferrer",
// the eleven wins in their exact order, labels and links, and no view-transition rules.
// Desktop only: the rail never moves (pane scrolled to the bottom, wheel past both ends), the
// document itself never scrolls, anchors and keyboard scrolling work in the pane, and the rail
// is pixel-identical across / -> the write-up -> /puma/. Client-side navigation itself: tools/nav-qa.mjs.
// Usage: node tools/qa.mjs [baseURL] [outDir]   (serve dist/ first, e.g. `npm run preview`)
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const pwPath = process.env.PLAYWRIGHT_CORE || [
  '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core',
  '/workspace/website-v1/tools/node_modules/playwright-core',
].find((d) => fs.existsSync(d));
const { chromium } = require(pwPath);
import { findForbidden } from './names.mjs';
const EMAIL_RE = /@chaintail|mailto:|[\w.+-]+@[\w-]+\.(?:com|xyz|io|ca|org|net)\b/i;
const wins = JSON.parse(fs.readFileSync(new URL('../src/data/wins.json', import.meta.url)));

const BASE = process.argv[2] || 'http://localhost:4321';
const OUT = process.argv[3] || 'qa/tmp';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
fs.mkdirSync(OUT, { recursive: true });

// The exact list from BRIEF-v6 plus the v9 row, independent of wins.json so a data slip is caught.
const EXPECTED_WINS = [
  ["Colosseum Crypto World's Fair", 'Tokenized equities for non crypto natives', 'Winner', 'Folio', 'https://colosseum.com/arena/projects/folio'],
  ['Colosseum Canada Demo Day', 'Tokenized equities for non crypto natives', '1st', 'Folio', 'https://superteam.fun/earn/listing/worlds-fair-canada'],
  ['ETHGlobal HackMoney', 'Prediction Markets', 'Finalist', 'PulsePlay', 'https://ethglobal.com/showcase/pulseplay-j9e7x'],
  ['ETHGlobal Open Agents', 'Autonomous Agentic Gaming', 'Finalist', 'Clan World', 'https://ethglobal.com/showcase/clan-world-aelder-g4i6y'],
  ['TxODDS World Cup Hackathon', 'Prediction Markets & Settlement', '1st', 'Touchline', 'https://github.com/0xPulsePlay/touchline'],
  ['Chainlink Hackathon', 'Best use of CRE with Confidential Compute', '1st', 'Meridian FX', 'https://github.com/OmniPass-World/meridian-fx'],
  ['Yellow Network Accelerator', 'Prediction Markets Infrastructure', '1st', 'Announcement', 'https://x.com/katestefanovych/status/2040160502215495990?a=pBYsDOjWCMKPpXU32gM&s=20'],
  ['Colosseum Canada Demo Day', 'Agentic Privacy Primitives on Solana', '2nd', 'Announcement', 'https://x.com/SuperteamCAN/status/2060368837640614055?a=Ybhcft0UYJSzjO4dhH8&s=20'],
  ['Consensus Toronto Hackathon', 'Forte Compliance', '2nd', 'No Cap Equities', 'https://github.com/no-cap-equities'],
  ['TxODDS World Cup Hackathon', 'Consumer & Fan Experiences', '3rd', 'Battlefield', 'https://github.com/0xPulsePlay/battlefield'],
  ['Consensus Miami Hackathon', 'EasyA', '3rd', 'CoinDesk Article', 'https://www.coindesk.com/tech/2026/05/08/ai-agents-fueled-a-frenzy-of-startup-building-at-the-consensus-miami-easya-hackathon'],
];

const POST = '/writing/nobody-ever-opened-a-bank-account-because-of-swift/';
const PAGES = [
  ['home', '/'], ['campus-explorer', '/campus-explorer/'], ['glovebox', '/glovebox/'], ['puma', '/puma/'],
  ['doubles-rush', '/doubles-rush/'], ['take-home-redirect', '/take-home/'],
  ['folio-redirect', '/folio/'], ['gershwin', '/gershwin/'], ['gershwin-flows', '/gershwin/flows/'],
  ['gershwin-built', '/gershwin/built/'], ['gershwin-bake-offs', '/gershwin/bake-offs/'],
  ['post-bake-off', '/gershwin/one-brief-seven-builds/'], ['post-bots', '/gershwin/team-of-bots/'],
  ['post-voice', '/gershwin/voice-note-to-test-plan/'], ['post-rounds', '/gershwin/four-rounds-of-this-website/'],
  ['gtii', '/writing/gtii/'], ['post-swift', '/writing/nobody-ever-opened-a-bank-account-because-of-swift/'], ['post-swift-old', '/writing/nobody-opened-a-bank-account-because-of-swift/'], ['changelog', '/changelog/'], ['404', '/404.html'],
].filter(([n]) => !ONLY || ONLY.includes(n));
const VIEWS = [
  ['mobile', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
  ['tablet', { viewport: { width: 850, height: 1100 }, deviceScaleFactor: 1 }],
  ['desktop', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }],
].filter(([n]) => !process.env.VIEWS || process.env.VIEWS.split(',').includes(n));
const SCHEMES = ['light', 'dark'];

const ORPHAN_JS = () => {
  const sel = 'h1,h2,h3,p,li,figcaption,dt,dd,.x,.d,.m,.e,.n,.h,.lede,.note,.c,.next,.evolving,.draft,.disclaimer';
  const out = [];
  for (const el of document.querySelectorAll(sel)) {
    if (el.closest('[hidden]') || el.offsetParent === null) continue;
    if ([...el.children].some((c) => ['P', 'UL', 'OL', 'DIV', 'FIGURE'].includes(c.tagName))) continue;
    const words = [];
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) {
      const re = /[^ \n\t]+/g; let m;
      while ((m = re.exec(n.data))) {
        const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
        const rects = r.getClientRects(); if (!rects.length) continue;
        words.push({ w: m[0], top: rects[0].top, h: rects[0].height });
      }
    }
    if (words.length < 2) continue;
    const lines = []; let cur = null;
    for (const w of words) {
      if (!cur || w.top > cur.top + w.h * 0.6) { cur = { top: w.top, words: [] }; lines.push(cur); }
      cur.words.push(w.w);
    }
    if (lines.length >= 2 && lines[lines.length - 1].words.length === 1 && !lines[lines.length - 1].words[0].includes('\u00a0')) {
      out.push(`${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).split(' ')[0] : ''}: "…${lines[lines.length - 2].words.slice(-3).join(' ')} / ${lines[lines.length - 1].words[0]}"`);
    }
  }
  return out;
};


// external links: target=_blank and rel containing noopener + noreferrer
const EXT_JS = () => [...document.querySelectorAll('a[href]')].filter((a) => /^https?:\/\//i.test(a.getAttribute('href')))
  .filter((a) => { const rel = (a.getAttribute('rel') || '').split(/\s+/); return a.getAttribute('target') !== '_blank' || !rel.includes('noopener') || !rel.includes('noreferrer'); })
  .map((a) => a.getAttribute('href'));

// any view-transition rule or property left in the CSS
const VT_JS = () => {
  const hits = [];
  for (const sh of document.styleSheets) {
    let rules; try { rules = sh.cssRules; } catch { continue; }
    const walk = (list) => { for (const r of list) { if (/view-transition/i.test(r.cssText)) hits.push(r.cssText.slice(0, 80)); if (r.cssRules) walk(r.cssRules); } };
    walk(rules);
  }
  return hits;
};

const WINS_JS = () => [...document.querySelectorAll('.ledger li')].map((li) => {
  const a = li.querySelector('.wl a');
  return [li.querySelector('.ev').textContent.trim(), li.querySelector('.tr').textContent.trim(), li.querySelector('.pl').textContent.trim(),
    a ? a.firstChild.textContent.trim() : '', a ? a.getAttribute('href') : '', a ? a.target : '', li.querySelector('.pl').getClientRects().length];
});

// scroll the real scroller (the pane on desktop, the window elsewhere) through and back, so lazy images load
const SCROLL_THROUGH_JS = async () => {
  const pane = document.getElementById('main');
  const paneScrolls = pane && getComputedStyle(pane).overflowY === 'auto';
  const el = paneScrolls ? pane : document.scrollingElement;
  for (let y = 0; y < el.scrollHeight; y += 400) { el.scrollTop = y; await new Promise((r) => setTimeout(r, 40)); }
  el.scrollTop = el.scrollHeight; await new Promise((r) => setTimeout(r, 120));
  await Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 3000); })));
  el.scrollTop = 0;
};
const IMG_JS = () => [...document.images].filter((i) => i.getClientRects().length && (!i.complete || i.naturalWidth === 0)).map((i) => i.getAttribute('src'));

// unlock the desktop shell so a full-page screenshot shows the whole pane (rail stays pinned at the top)
const UNLOCK_CSS = `html,body{height:auto!important;overflow:visible!important}.shell .page{height:auto!important}.pane{height:auto!important;overflow:visible!important}.rail{position:sticky;top:0;height:100vh!important;align-self:start}`;

const railBox = (page) => page.evaluate(() => { const r = document.querySelector('.rail').getBoundingClientRect(); const a = document.querySelector('.rail .avatar').getBoundingClientRect(); return [r.x, r.y, r.width, r.height, a.x, a.y].map(Math.round).join(','); });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const report = [];
const fails = [];
const internal = new Set();
const flag = (msg) => { fails.push(msg); console.log('   !! ' + msg); };
for (const [vname, vopts] of VIEWS) for (const scheme of SCHEMES) {
  const ctx = await browser.newContext({ ...vopts, colorScheme: scheme, reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference', javaScriptEnabled: !process.env.NOJS });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/\/favicon\.ico$/.test(m.location().url)) errors.push(m.text() + ' @ ' + m.location().url); });
  page.on('pageerror', (e) => errors.push(String(e)));
  for (const [name, path] of PAGES) {
    errors.length = 0;
    const tag = `${name} ${vname} ${scheme}`;
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    if (name === 'take-home-redirect') { // must land on /puma/ via the static meta refresh
      await page.waitForURL('**/puma/', { timeout: 5000 }).catch(() => {});
      const ok = new URL(page.url()).pathname === '/puma/';
      console.log(`${ok ? 'ok' : '!!'} /take-home/ redirect -> ${new URL(page.url()).pathname} (${vname} ${scheme})`);
      if (!ok) fails.push(`${tag}: redirect`);
      continue;
    }
    if (name === 'folio-redirect') { // the banked Folio page: must land on the write-up
      await page.waitForURL('**' + POST, { timeout: 5000 }).catch(() => {});
      const ok = new URL(page.url()).pathname === POST;
      console.log(`${ok ? 'ok' : '!!'} /folio/ redirect -> ${new URL(page.url()).pathname} (${vname} ${scheme})`);
      if (!ok) fails.push(`${tag}: redirect`);
      continue;
    }
    if (process.env.NOJS) { await page.screenshot({ path: `${OUT}/${name}-${vname}-${scheme}.png`, fullPage: true }); console.log(`shot ${tag} (no JS)`); continue; }
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(SCROLL_THROUGH_JS);
    await page.waitForTimeout(300);
    const before = fails.length;
    console.log(`-- ${tag}`);
    const orphans = await page.evaluate(ORPHAN_JS);
    orphans.forEach((o) => flag(`${tag}: orphan ${o}`));
    const overflow = await page.evaluate(() => Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, (() => { const p = document.getElementById('main'); return p ? p.scrollWidth - p.clientWidth : 0; })()));
    if (overflow > 0) flag(`${tag}: horizontal overflow ${overflow}px`);
    const badImgs = await page.evaluate(IMG_JS);
    if (badImgs.length) flag(`${tag}: broken/unloaded images ${badImgs}`);
    if (errors.length) flag(`${tag}: console ${errors.join(' | ')}`);
    const html = await page.content();
    const text = await page.evaluate(() => document.body.innerText);
    if (EMAIL_RE.test(html)) flag(`${tag}: email or mailto found`);
    const names = findForbidden(html + '\n' + text);
    if (names.length) flag(`${tag}: FORBIDDEN NAME (${names.length})`);
    const extBad = await page.evaluate(EXT_JS);
    if (extBad.length) flag(`${tag}: external links without target/rel: ${extBad.join(', ')}`);
    const vt = await page.evaluate(VT_JS);
    if (vt.length) flag(`${tag}: view-transition rules: ${vt.join(' | ')}`);
    const gone = ['Currently building', 'Global exposure', 'Watch on X'].filter((t) => text.replace(/\u00a0/g, ' ').includes(t));
    if (gone.length) flag(`${tag}: removed text is back: ${gone}`);
    if (/href="(?:https?:\/\/(?:www\.)?mikail\.xyz)?\/folio\/?["#]/.test(html)) flag(`${tag}: links to /folio/`);
    const soc = await page.evaluate(() => [...document.querySelectorAll('.soc[href="https://x.com/mikail_xyz"] .soc-l')].map((e) => e.textContent));
    if (soc.some((t) => t !== 'Twitter')) flag(`${tag}: X button says ${soc}`);
    if (name === 'post-swift') {
      const ph = await page.evaluate(() => [document.querySelector('.post-head .meta').textContent.trim(), JSON.stringify([...document.querySelectorAll('.post-head .post-links a')].map((a) => [a.firstChild.textContent, a.href]))]);
      if (ph[0] !== 'Dec 14, 2026 · 11 min read') flag(`${tag}: meta line "${ph[0]}"`);
      if (ph[1] !== JSON.stringify([['Website', 'https://tryfolio.io/'], ['X', 'https://x.com/try_folio'], ['Web App', 'https://app.tryfolio.io/']])) flag(`${tag}: Folio links ${ph[1]}`);
    }
    if (name === 'home') {
      const got = await page.evaluate(WINS_JS);
      if (got.length !== EXPECTED_WINS.length) flag(`${tag}: ${got.length} wins, expected ${EXPECTED_WINS.length}`);
      EXPECTED_WINS.forEach((e, i) => {
        const g = got[i] || [];
        if (e.some((v, k) => v !== g[k])) flag(`${tag}: win ${i + 1} is ${JSON.stringify(g.slice(0, 5))}, expected ${JSON.stringify(e)}`);
        if (g[5] !== '_blank') flag(`${tag}: win ${i + 1} link not in a new tab`);
        if (g[6] !== 1) flag(`${tag}: win ${i + 1} place wraps onto ${g[6]} lines`);
      });
      if (JSON.stringify(wins.map((w) => w.place)) !== JSON.stringify(EXPECTED_WINS.map((e) => e[2]))) flag(`${tag}: wins.json places differ`);
    }
    if (vname === 'desktop') {
      // the rail never moves and the document never scrolls
      const r0 = await railBox(page);
      await page.evaluate(() => { const p = document.getElementById('main'); p.scrollTop = p.scrollHeight; });
      await page.mouse.move(900, 450);
      for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 1200); await page.waitForTimeout(30); }
      const rBottom = await railBox(page);
      await page.evaluate(() => { document.getElementById('main').scrollTop = 0; });
      for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -1200); await page.waitForTimeout(30); }
      await page.mouse.move(200, 450); // wheel over the rail itself
      for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 800); await page.waitForTimeout(30); }
      const rTop = await railBox(page);
      const docTop = await page.evaluate(() => [document.scrollingElement.scrollTop, scrollY, document.querySelector('.rail').scrollTop]);
      if (r0 !== rBottom || r0 !== rTop) flag(`${tag}: rail moved (${r0} / ${rBottom} / ${rTop})`);
      if (docTop.some((v) => v !== 0)) flag(`${tag}: document or rail scrolled ${docTop}`);
      const railFits = await page.evaluate(() => { const r = document.querySelector('.rail'); return r.scrollHeight - r.clientHeight; });
      if (railFits > 0) flag(`${tag}: rail content taller than the window by ${railFits}px`);
      // keyboard: Page Down scrolls the pane straight after load
      await page.goto(BASE + path, { waitUntil: 'networkidle' });
      const canScroll = await page.evaluate(() => { const p = document.getElementById('main'); return p.scrollHeight > p.clientHeight + 10; });
      if (canScroll) {
        await page.keyboard.press('PageDown'); await page.waitForTimeout(400);
        const st = await page.evaluate(() => [document.getElementById('main').scrollTop, document.activeElement.id]);
        if (!(st[0] > 0)) flag(`${tag}: Page Down did not scroll the pane (focus: ${st[1] || 'none'})`);
        await page.keyboard.press('Home'); await page.waitForTimeout(300);
      }
    }
    if (fails.length === before) console.log('   ok');
    if (vname === 'desktop') await page.addStyleTag({ content: UNLOCK_CSS });
    await page.screenshot({ path: `${OUT}/${name}-${vname}-${scheme}.png`, fullPage: true });
    const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')));
    links.filter((h) => h.startsWith('/')).forEach((h) => internal.add(h.split('#')[0]));
    report.push({ name, vname, scheme, fails: fails.slice(before) });
  }

  if (vname === 'desktop' && !process.env.NOJS && (!ONLY || ONLY.includes('home'))) {
    const tag = `desktop ${scheme}`;
    // anchors: rail jump links scroll the pane; /#products from a subpage lands on the section
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.click('.rail .jump a[href="#products"]'); await page.waitForTimeout(1000);
    const ANCHOR_JS = (id) => { const p = document.getElementById('main'); const top = Math.round(document.getElementById(id).getBoundingClientRect().top); const atEnd = p.scrollTop >= p.scrollHeight - p.clientHeight - 1; return [p.scrollTop, top, document.scrollingElement.scrollTop, top >= 0 && (top < 120 || (atEnd && top < p.clientHeight))]; };
    let pos = await page.evaluate(ANCHOR_JS, 'products');
    console.log(`-- anchors ${tag}: #products click -> pane ${pos[0]}, section top ${pos[1]}, doc ${pos[2]}`);
    if (!(pos[0] > 0 && pos[3] && pos[2] === 0)) flag(`${tag}: #products jump link`);
    await page.goto(BASE + POST, { waitUntil: 'networkidle' });
    await page.click('.rail .jump a[href="/#wins"]'); await page.waitForURL('**/#wins'); await page.waitForTimeout(500);
    pos = await page.evaluate(ANCHOR_JS, 'wins');
    console.log(`   write-up -> /#wins: section top ${pos[1]}`);
    if (!pos[3]) flag(`${tag}: /#wins from a subpage`);
    await page.goto(BASE + POST, { waitUntil: 'networkidle' });
    await page.goto(BASE + '/#products', { waitUntil: 'networkidle' }); await page.waitForTimeout(300);
    pos = await page.evaluate(ANCHOR_JS, 'products');
    console.log(`   direct /#products: pane ${pos[0]}, section top ${pos[1]}`);
    if (!(pos[0] > 0 && pos[3])) flag(`${tag}: direct /#products`);

    // the rail stays pixel-identical across / -> the write-up -> /puma/, and no navigation runs a view transition
    // v7: the click is a client-side swap; count any View Transition (cross- or same-document)
    await page.addInitScript(() => {
      addEventListener('pagereveal', (e) => { if (e.viewTransition) sessionStorage.setItem('vt', 'true'); });
      if (document.startViewTransition) { const o = document.startViewTransition.bind(document); document.startViewTransition = (...a) => { sessionStorage.setItem('vt', 'true'); return o(...a); }; }
    });
    const shots = [];
    const still = async () => { await page.mouse.move(1300, 880); await page.waitForTimeout(1600); /* Chrome's own spinner turns once, for about a second, on any preload="none" video */ };
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    const clip = await page.evaluate(() => { const r = document.querySelector('.rail').getBoundingClientRect(); return { x: 0, y: 0, width: Math.floor(r.width) - 1, height: Math.floor(r.height) }; });
    await still(); shots.push(await page.screenshot({ clip }));
    await page.evaluate(() => { window.__same = 1; });
    await page.click('.rail .rail-cta'); await page.waitForURL('**' + POST); await page.waitForLoadState('networkidle');
    const vt1 = await page.evaluate(() => sessionStorage.getItem('vt') || 'false');
    if (!(await page.evaluate(() => window.__same === 1))) flag(`${tag}: rail link click was a full page load (client-side swap expected)`);
    await still(); shots.push(await page.screenshot({ clip }));
    await page.goto(BASE + '/puma/', { waitUntil: 'networkidle' });
    await still(); shots.push(await page.screenshot({ clip }));
    // inside the video, Chrome re-rasters the scaled poster and its control icons by itself (up to 14 levels)
    const frame = await page.evaluate(() => { const f = document.querySelector('.rail .video-frame').getBoundingClientRect(); return [f.left, f.top, f.right, f.bottom]; });
    const pairDiff = async (a, b) => page.evaluate(async ([a, b, f]) => {
      const load = (s) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; });
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      const c = new OffscreenCanvas(ia.width, ia.height); const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(ia, 0, 0); const da = x.getImageData(0, 0, ia.width, ia.height).data;
      x.clearRect(0, 0, ia.width, ia.height); x.drawImage(ib, 0, 0); const db = x.getImageData(0, 0, ia.width, ia.height).data;
      let n = 0; for (let i = 0; i < da.length; i += 4) { const x = (i / 4) % ia.width, y = Math.floor(i / 4 / ia.width), inVideo = x >= f[0] - 1 && x <= f[2] && y >= f[1] - 1 && y <= f[3]; if (inVideo ? [0, 1, 2].some((c) => Math.abs(da[i + c] - db[i + c]) > 16) : Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 6) n++; }
      return n;
    }, [a.toString('base64'), b.toString('base64'), frame]);
    if (process.env.KEEP_RAIL) shots.forEach((b, i) => fs.writeFileSync(`${OUT}/rail-${scheme}-${i}.png`, b));
    const d1 = await pairDiff(shots[0], shots[1]), d2 = await pairDiff(shots[1], shots[2]);
    console.log(`-- rail across / -> write-up -> /puma/ ${tag}: ${d1} and ${d2} px differ; view transition on navigation: ${vt1}`);
    if (d1 || d2) flag(`${tag}: rail differs across pages (${d1}, ${d2} px)`);
    if (vt1 !== 'false') flag(`${tag}: navigation ran a view transition (${vt1})`);
  }
  await ctx.close();
}
// internal link check
const bad = [];
for (const h of (process.env.NOJS ? [] : internal)) { const r = await fetch(BASE + h); await r.arrayBuffer(); /* left unread, undici can crash the run: assert(!this.paused) */ if (r.status !== 200) bad.push(`${h} -> ${r.status}`); }
console.log(`internal links checked: ${internal.size}; bad: ${bad.length ? bad.join(', ') : 'none'}`);
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify({ report, fails, bad }, null, 2));
await browser.close();
console.log(fails.length || bad.length ? `\nFAILED: ${fails.length + bad.length} problem(s)` : '\nALL CHECKS PASSED');
process.exit(fails.length || bad.length ? 1 : 0);
