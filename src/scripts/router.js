// Client-side navigation (v7). One document for the whole visit: internal clicks fetch the next
// page, swap only the right pane (#main) and slide it in. The rail <aside> is never replaced; its
// few home/subpage differences are patched in place. No View Transitions API is used, so nothing
// is ever snapshotted or cross-faded. Anything unusual (other origin, new tab, modifier keys,
// non-HTML, a non-200 response, a page without the shell) falls back to a normal page load.
// Pages hook in with `onPageLoad(fn)`: it runs on the first load and after every client swap.

import { pauseHiddenVideos } from './videos.js';

const wide = matchMedia('(min-width:1024px)');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const EASE = 'cubic-bezier(.22,1,.36,1)';
const DUR = 280, SHIFT = 32;

const hooks = [];
export const onPageLoad = (fn) => { hooks.push(fn); fn(); };
const runHooks = () => { for (const fn of hooks) fn(); document.dispatchEvent(new Event('nav:load')); };

const pane = () => document.getElementById('main');
const scroller = () => (wide.matches ? pane() : document.scrollingElement);
const norm = (p) => p.replace(/\/index\.html$/, '/').replace(/\/?$/, '/');

// focus the pane (no scroll) so Space / Page Down scroll the content straight away
const focusPane = (force) => {
  const p = pane(); const a = document.activeElement;
  if (force || (wide.matches && (!a || a === document.body || (!p.contains(a) && a.closest('.rail'))))) p.focus({ preventScroll: true });
};

// ---------- history bookkeeping: each entry gets {idx, key}; scroll offsets live per key ----------
const POS = 'nav:pos';
const positions = (() => { try { return JSON.parse(sessionStorage.getItem(POS)) || {}; } catch { return {}; } })();
const savePositions = () => { try { sessionStorage.setItem(POS, JSON.stringify(positions)); } catch {} };
const newKey = () => Math.random().toString(36).slice(2, 10);
let cur = history.state && history.state.key ? history.state : { idx: 0, key: newKey() };
history.replaceState({ ...history.state, ...cur }, '');
history.scrollRestoration = 'manual';
const remember = () => { positions[cur.key] = scroller().scrollTop; savePositions(); };

// ---------- prefetch on hover / focus / touch, shared with the click ----------
const cache = new Map();
const load = (href) => {
  if (!cache.has(href)) {
    const p = fetch(href, { headers: { accept: 'text/html' } }).then(async (r) => {
      const html = r.ok && /text\/html/.test(r.headers.get('content-type') || '') ? await r.text() : null;
      return { html, url: r.url || href };
    }).catch(() => ({ html: null, url: href }));
    cache.set(href, p);
    p.then((r) => { if (!r.html) cache.delete(href); });
    if (cache.size > 30) cache.delete(cache.keys().next().value);
  }
  return cache.get(href);
};

const routable = (a, ev) => {
  if (!a || !a.href || (ev && (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey))) return null;
  if ((a.target && a.target !== '_self') || a.hasAttribute('download') || a.dataset.reload !== undefined) return null;
  const u = new URL(a.href, location.href);
  if (u.origin !== location.origin || !/^https?:$/.test(u.protocol)) return null;
  if (/\.(?:\w{2,5})$/.test(u.pathname) && !/\.html$/.test(u.pathname)) return null; // files, images, feeds
  return u;
};

let hoverTimer;
const warm = (ev) => {
  const u = routable(ev.target.closest && ev.target.closest('a[href]'));
  if (!u || norm(u.pathname) === norm(location.pathname)) return;
  clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => load(u.pathname + u.search), ev.type === 'pointerover' ? 60 : 0);
};
document.addEventListener('pointerover', warm, { passive: true });
document.addEventListener('focusin', warm);
document.addEventListener('touchstart', warm, { passive: true });

// ---------- swapping ----------
const syncHead = (doc) => {
  document.title = doc.title;
  for (const sel of ['meta[name="description"]', 'link[rel="canonical"]', 'meta[property="og:title"]', 'meta[property="og:description"]', 'meta[property="og:type"]']) {
    const n = doc.head.querySelector(sel), o = document.head.querySelector(sel);
    if (n && o) { for (const at of ['content', 'href']) if (n.hasAttribute(at) && n.getAttribute(at) !== o.getAttribute(at)) o.setAttribute(at, n.getAttribute(at)); }
    else if (n) document.head.append(document.importNode(n, true));
    else if (o) o.remove();
  }
};

// Patch the live rail to match the incoming one without replacing it: attributes and text are
// copied over; only an element whose tag changed (h1 on home, p elsewhere) is swapped. Anything
// marked data-persist (the rail video) is left alone, subtree and all, so playback never notices.
const KEEP = '[data-persist]';
const keeps = (el) => el.nodeType === 1 && (el.matches(KEEP) || !!el.querySelector(KEEP));
const patch = (o, n) => {
  if (o.nodeType === 1 && o.matches(KEEP)) return;
  if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) { if (!keeps(o)) o.replaceWith(document.importNode(n, true)); return; }
  if (o.nodeType === 3) { if (o.data !== n.data) o.data = n.data; return; }
  if (o.nodeType !== 1) return;
  for (const { name } of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name);
  for (const { name, value } of n.attributes) if (o.getAttribute(name) !== value) o.setAttribute(name, value);
  const oc = [...o.childNodes], nc = [...n.childNodes];
  if (oc.length !== nc.length) { if (!keeps(o)) o.replaceChildren(...nc.map((c) => document.importNode(c, true))); return; }
  oc.forEach((c, i) => patch(c, nc[i]));
};

let anims = [];
const slide = (dir) => {
  anims.forEach((a) => a.cancel()); anims = [];
  if (reduce.matches || !dir) return;
  const targets = wide.matches ? [...pane().children] : [document.querySelector('.page')];
  const x = dir === 'back' ? -SHIFT : SHIFT;
  anims = targets.map((t) => t.animate(
    [{ transform: `translateX(${x}px)`, opacity: 0.3 }, { transform: 'none', opacity: 1 }],
    { duration: DUR, easing: EASE },
  ));
  document.documentElement.dataset.nav = dir;
  Promise.all(anims.map((a) => a.finished)).then(() => { delete document.documentElement.dataset.nav; }, () => {});
};

let announcer;
const announce = (text) => {
  if (!announcer) {
    announcer = document.createElement('div');
    announcer.className = 'vh'; announcer.setAttribute('aria-live', 'assertive'); announcer.setAttribute('aria-atomic', 'true');
    document.body.append(announcer);
  }
  announcer.textContent = text;
};

const scrollToHash = (hash, smooth) => {
  const id = decodeURIComponent(hash.slice(1));
  const el = id && document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: smooth && !reduce.matches ? 'smooth' : 'instant', block: 'start' });
  else if (!hash) scroller().scrollTo({ top: 0, behavior: 'instant' });
  return !!el;
};

let token = 0;
// dir: 'forward' | 'back'. mode: 'push' (link click) or 'pop' (Back/Forward; history already moved).
async function go(url, dir, mode, y) {
  const my = ++token;
  const res = await load(url.pathname + url.search);
  if (my !== token) return;
  const doc = res.html && new DOMParser().parseFromString(res.html, 'text/html');
  const nMain = doc && doc.getElementById('main'), nRail = doc && doc.querySelector('.rail');
  const oRail = document.querySelector('.rail');
  if (!nMain || !nRail || !oRail) { // 404, redirect pages, anything odd: a normal load
    if (mode === 'pop') location.reload(); else location.assign(url.href);
    return;
  }

  const final = new URL(res.url);
  final.hash = url.hash;
  if (mode === 'push') {
    remember();
    cur = { idx: cur.idx + 1, key: newKey() };
    history.pushState(cur, '', final.href);
  } else if (final.pathname !== url.pathname) history.replaceState(cur, '', final.href);

  syncHead(doc);
  document.body.className = doc.body.className;
  patch(oRail, nRail);
  pauseHiddenVideos(); // below 1024px subpages hide the rail: no sound from a video nobody can see
  const p = pane();
  p.replaceChildren(...[...nMain.childNodes].map((c) => document.importNode(c, true)));
  for (const s of p.querySelectorAll('script')) { const c = document.createElement('script'); for (const a of s.attributes) c.setAttribute(a.name, a.value); c.textContent = s.textContent; s.replaceWith(c); }

  // scroll before the first frame: top (or the hash) going forward, the saved offset going back
  if (mode === 'pop' && y != null) scroller().scrollTo({ top: y, behavior: 'instant' });
  else if (!(url.hash && scrollToHash(url.hash, false))) scroller().scrollTo({ top: 0, behavior: 'instant' });

  slide(dir);
  focusPane(true);
  announce(doc.title);
  runHooks();
}

// "back" when the target is an ancestor of the current page (← Home, a post's parent), else "forward"
const direction = (to) => {
  const a = norm(location.pathname), b = norm(to.pathname);
  return a !== b && a.startsWith(b) ? 'back' : 'forward';
};

document.addEventListener('click', (ev) => {
  const a = ev.target.closest && ev.target.closest('a[href]');
  const u = routable(a, ev);
  if (!u) return;
  ev.preventDefault();
  if (norm(u.pathname) === norm(location.pathname) && u.search === location.search) {
    // same page: in-pane jump (smooth unless reduced motion), or back to the top
    if (u.hash && u.hash !== location.hash) {
      remember();
      cur = { idx: cur.idx + 1, key: newKey() };
      history.pushState(cur, '', u.href);
    }
    if (u.hash) scrollToHash(u.hash, true);
    else scroller().scrollTo({ top: 0, behavior: reduce.matches ? 'instant' : 'smooth' });
    focusPane(true);
    return;
  }
  go(u, direction(u), 'push');
});

// which page the pane is showing (location has already changed when popstate fires)
let shownPath = location.pathname;
for (const e of ['nav:load', 'nav:replace']) document.addEventListener(e, () => { shownPath = location.pathname; });

addEventListener('popstate', (ev) => {
  const st = ev.state;
  remember();
  const prev = cur;
  if (!st || !st.key) { // a hash typed into the address bar, or an entry from before this script
    cur = { idx: prev.idx + 1, key: newKey() };
    history.replaceState(cur, '');
  } else cur = st;
  const y = positions[cur.key];
  if (norm(location.pathname) === norm(shownPath)) { // same page, different hash
    token++;
    if (y != null) scroller().scrollTo({ top: y, behavior: 'instant' }); else scrollToHash(location.hash, false);
    return;
  }
  go(new URL(location.href), cur.idx < prev.idx ? 'back' : 'forward', 'pop', y);
});

// first load: restore the pane offset on reload, keep focus handling for hash jumps
if (performance.getEntriesByType('navigation')[0]?.type === 'reload' && positions[cur.key] && !location.hash) scroller().scrollTop = positions[cur.key];
focusPane();
addEventListener('hashchange', () => focusPane());
