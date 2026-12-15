/**
 * Replay zoom: which part of the shared ruler is visible. At 1× it is the whole run;
 * at 4× a quarter of it, around the selected moment. The window keeps still while the
 * moment stays inside it, and re-centres on the moment only when it leaves, so playback
 * turns pages instead of sliding every bar under the line.
 */
export const ZOOMS = [1, 2, 4, 8, 16];
/** GitHub reports whole seconds; a narrower window would only magnify rounding. */
export const MIN_WINDOW_MS = 10_000;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/** The zoom levels that leave at least MIN_WINDOW_MS visible; 1× is always offered. */
export function zoomLevels(maxMs) {
  return ZOOMS.filter((zoom) => zoom === 1 || (maxMs > 0 && maxMs / zoom >= MIN_WINDOW_MS));
}

/** The closest offered level at or below `zoom`. */
export function usableZoom(maxMs, zoom) {
  const levels = zoomLevels(maxMs);
  return levels.filter((level) => level <= zoom).at(-1) ?? 1;
}

/**
 * The visible interval for `zoom`, keeping `startMs` when the moment is inside it.
 * Returns { startMs, endMs, spanMs }; an empty timeline gives a zero window.
 */
export function viewWindow(maxMs, zoom, momentMs, startMs = 0) {
  if (!(maxMs > 0)) return { startMs: 0, endMs: 0, spanMs: 0 };
  const spanMs = maxMs / usableZoom(maxMs, zoom);
  const moment = clamp(Number.isFinite(momentMs) ? momentMs : 0, 0, maxMs);
  let start = Number.isFinite(startMs) ? startMs : 0;
  if (moment < start || moment > start + spanMs) start = moment - spanMs / 2;
  start = clamp(start, 0, maxMs - spanMs);
  return { startMs: start, endMs: start + spanMs, spanMs };
}

/**
 * A moment's distance from the window's left edge, in percent; null outside the window.
 * A zero window (both runs took no time) holds only its own moment, at 0%.
 */
export function positionIn(window, ms) {
  if (!(ms >= window.startMs && ms <= window.endMs)) return null;
  return window.spanMs > 0 ? ((ms - window.startMs) / window.spanMs) * 100 : 0;
}

/**
 * Where an interval sits in the window, in percent of its width, with flags for the
 * sides that continue past an edge; null when none of it is visible. A zero-length
 * interval is visible when its moment is.
 */
export function placeIn(window, startMs, endMs) {
  if (!(endMs >= startMs)) return null;
  const span = window.spanMs;
  const left = Math.max(startMs, window.startMs);
  const right = Math.min(endMs, window.endMs);
  if (right < left || (right === left && endMs > startMs && span > 0)) return null;
  return {
    left: span > 0 ? ((left - window.startMs) / span) * 100 : 0,
    width: span > 0 ? ((right - left) / span) * 100 : 0,
    continuesBefore: startMs < window.startMs,
    continuesAfter: endMs > window.endMs,
  };
}
