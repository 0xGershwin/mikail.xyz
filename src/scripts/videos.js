// The rail video streams over HLS.
// - Safari and iOS play the .m3u8 natively, so it's simply the src (preload="none": no request until play).
// - Everywhere else hls.js does it. It's a separate chunk, fetched on the first sign of intent (hover,
//   focus, touch or play) along with the small master playlist. The stream is attached on play.
// - The mp4 in the markup is the fallback: no JS, no Media Source support, or HLS failing for good.
const HLS_TYPE = 'application/vnd.apple.mpegurl';
const seen = new WeakSet();

const shown = (v) => v.getClientRects().length > 0;

// Videos someone pressed play on and hasn't paused. v.paused won't do: a failing source pauses the
// player before its error event fires.
const wanted = new WeakSet();

// Swapping the source stops playback, so carry on from the same spot if it was playing.
const swap = (v, set) => {
  const t = v.currentTime, playing = wanted.has(v);
  set();
  if (t) v.addEventListener('loadedmetadata', () => { v.currentTime = t; }, { once: true });
  if (playing) v.play().catch(() => {});
};

// Apple's WebKit only: some other browsers also claim HLS support, but hls.js adapts better there.
const native = (v) => v.canPlayType(HLS_TYPE) && ('webkitShowPlaybackTargetPicker' in v || !window.MediaSource);

const useNative = (v, mp4) => {
  v.addEventListener('error', () => swap(v, () => { v.src = mp4; }), { once: true });
};

const useHlsJs = (v, mp4) => {
  let hls, ready, attached = false, recovered = false, failed = false;

  const fail = () => {
    if (failed) return;
    failed = true;
    if (attached) swap(v, () => { hls?.destroy(); v.src = mp4; }); // else attach() does it on play
  };

  // On the first sign of intent: fetch hls.js and the master playlist. The player isn't touched yet,
  // because changing the source between pointerdown and click would swallow the click.
  const prepare = () => ready ??= import('hls.js/light').then(({ default: Hls }) => {
    if (!Hls.isSupported()) throw new Error('no Media Source support for this video');
    // capLevelToPlayerSize: the rail player is small, so it gets 480p or 720p, and 1080p in fullscreen
    hls = new Hls({ autoStartLoad: false, capLevelToPlayerSize: true });
    hls.on(Hls.Events.ERROR, (_, d) => {
      if (!d.fatal) return;
      if (d.type === Hls.ErrorTypes.MEDIA_ERROR && !recovered) { recovered = true; hls.recoverMediaError(); } else fail();
    });
    hls.loadSource(v.dataset.hls);
  }).catch(fail);

  const attach = async () => {
    if (attached) return;
    attached = true;
    if (failed) { swap(v, () => { hls?.destroy(); v.src = mp4; }); return; }
    // a Media Source with nothing in it keeps the player waiting until hls.js is here
    const hold = URL.createObjectURL(new MediaSource());
    swap(v, () => { v.src = hold; });
    await prepare();
    if (!failed) {
      hls.startLoad();
      swap(v, () => hls.attachMedia(v));
    }
    URL.revokeObjectURL(hold);
  };

  for (const e of ['pointerenter', 'pointerdown', 'focus']) v.addEventListener(e, prepare, { once: true });
  v.addEventListener('play', attach);
};

export const initVideos = () => {
  for (const v of document.querySelectorAll('video[data-hls]')) {
    if (seen.has(v)) continue;
    seen.add(v);
    v.addEventListener('play', () => wanted.add(v));
    v.addEventListener('pause', () => wanted.delete(v));
    const mp4 = v.getAttribute('src');
    const start = native(v) ? useNative : window.MediaSource ? useHlsJs : null;
    if (!start) continue;
    start(v, mp4);
    // For hls.js too, though it replaces this on play: the moment between play and attach() then asks
    // for a tiny playlist rather than the 13.8 MB mp4.
    v.src = v.dataset.hls;
  }
};

// Below 1024px the rail (and its video) is hidden on subpages. It keeps its place for when you're back.
export const pauseHiddenVideos = () => { for (const v of document.querySelectorAll('video')) if (!shown(v)) v.pause(); };
matchMedia('(min-width:1024px)').addEventListener('change', pauseHiddenVideos);
