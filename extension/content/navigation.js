/**
 * Calls `onChange()` after GitHub changes the page without a reload. GitHub
 * uses Turbo: its events are DOM events, which content scripts receive. The
 * browser's history events and, where it exists, the Navigation API are also
 * heard. No timer and no document-wide observer is used. Calls are coalesced
 * into one per animation frame.
 */
const DOCUMENT_EVENTS = ['turbo:load', 'turbo:render', 'turbo:frame-load', 'pjax:end'];
const WINDOW_EVENTS = ['popstate', 'pageshow'];

export function watchNavigation({ win, doc, onChange }) {
  let frame = 0;
  let stopped = false;
  const schedule = () => {
    if (stopped || frame) return;
    frame = win.requestAnimationFrame(() => { frame = 0; if (!stopped) onChange(); });
  };
  for (const type of DOCUMENT_EVENTS) doc.addEventListener(type, schedule);
  for (const type of WINDOW_EVENTS) win.addEventListener(type, schedule);
  const navigation = win.navigation;
  const hasNavigation = navigation && typeof navigation.addEventListener === 'function';
  if (hasNavigation) navigation.addEventListener('navigatesuccess', schedule);
  return {
    schedule,
    stop() {
      stopped = true;
      if (frame) win.cancelAnimationFrame(frame);
      for (const type of DOCUMENT_EVENTS) doc.removeEventListener(type, schedule);
      for (const type of WINDOW_EVENTS) win.removeEventListener(type, schedule);
      if (hasNavigation) navigation.removeEventListener('navigatesuccess', schedule);
    },
  };
}

/**
 * Observes one subtree (GitHub's repository content frame) while a run page is
 * shown, so the button and panel come back if GitHub replaces the header. The
 * callback runs at most once per animation frame.
 */
export function watchSubtree({ win, target, onChange, stats = null }) {
  if (!target || typeof win.MutationObserver !== 'function') return { stop() {} };
  let frame = 0;
  const observer = new win.MutationObserver(() => {
    if (stats) stats.mutationBatches++;
    if (frame) return;
    frame = win.requestAnimationFrame(() => { frame = 0; onChange(); });
  });
  observer.observe(target, { childList: true, subtree: true });
  return {
    target,
    stop() {
      observer.disconnect();
      if (frame) win.cancelAnimationFrame(frame);
      frame = 0;
    },
  };
}
