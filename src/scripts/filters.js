// Gershwin filters. Each filter is a real link to a static page (/gershwin/flows/ etc.),
// so they work without JS. With JS, a click filters in place: the list crossfades over
// 160ms, keeps its height (no layout jump), and the URL updates. Runs on every page load,
// including client-side swaps (see router.js); a list is only wired up once.
let reserve = null;
addEventListener('resize', () => reserve && reserve());

export function initFilters() {
  const list = document.querySelector('.posts');
  const nav = document.querySelector('.filters');
  if (!list || !nav) { reserve = null; return; }
  if (list.dataset.ready) return;
  list.dataset.ready = '1';
  const items = [...list.querySelectorAll('.post2')];
  // Reserve the height of the full list so filtering never moves the footer.
  reserve = () => {
    const hidden = items.filter((i) => i.hidden);
    hidden.forEach((i) => (i.hidden = false));
    list.style.minHeight = '';
    list.style.minHeight = list.offsetHeight + 'px';
    hidden.forEach((i) => (i.hidden = true));
  };
  reserve();

  const apply = (type) => {
    for (const i of items) i.hidden = type !== 'all' && i.dataset.type !== type;
    for (const a of nav.querySelectorAll('a')) {
      if (a.dataset.filter === type) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
  };

  nav.addEventListener('click', (ev) => {
    const a = ev.target.closest('a[data-filter]');
    if (!a || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault();
    const type = a.dataset.filter;
    if (a.getAttribute('aria-current') === 'page') return;
    history.replaceState(history.state, '', a.href); // keep the router's entry state
    document.dispatchEvent(new Event('nav:replace')); // tell the router the pane now shows this URL
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { apply(type); return; }
    list.classList.add('fading');
    setTimeout(() => { apply(type); requestAnimationFrame(() => list.classList.remove('fading')); }, 160);
  });
}
