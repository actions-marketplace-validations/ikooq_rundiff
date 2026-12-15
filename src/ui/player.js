/**
 * Replay playback. At 1× the selected moment crosses the visible ruler in
 * PLAY_SECONDS, whatever the runs' real length: the whole run, or the zoomed part of
 * it. With reduced motion it moves in steps a second apart instead of every frame.
 */
export const PLAY_SECONDS = 20;
export const SPEEDS = [1, 2, 4];
export const REDUCED_STEP_MS = 1000;

/** The moment after `wallMs` of playback, never past the end. `spanMs` is the visible part of the ruler. */
export function advance(elapsedMs, maxMs, wallMs, speed, spanMs = maxMs) {
  if (!(maxMs > 0)) return 0;
  const visible = spanMs > 0 && spanMs <= maxMs ? spanMs : maxMs;
  const rate = (visible / (PLAY_SECONDS * 1000)) * (SPEEDS.includes(speed) ? speed : 1);
  return Math.min(maxMs, Math.max(0, elapsedMs) + Math.max(0, wallMs) * rate);
}

export function createPlayer({
  onTick,
  onStop,
  reducedMotion = () => false,
  clock = () => globalThis.performance?.now?.() ?? Date.now(),
  frame = (fn) => (globalThis.requestAnimationFrame ? globalThis.requestAnimationFrame(fn) : setTimeout(fn, 16)),
  cancelFrame = (id) => (globalThis.cancelAnimationFrame ? globalThis.cancelAnimationFrame(id) : clearTimeout(id)),
  timer = (fn, ms) => setTimeout(fn, ms),
  cancelTimer = (id) => clearTimeout(id),
} = {}) {
  let handle = null;
  let reduced = false;
  let last = 0;
  let elapsed = 0;
  let max = 0;
  let speed = 1;
  let span = 0;
  const clear = () => {
    if (handle !== null) (reduced ? cancelTimer : cancelFrame)(handle);
    handle = null;
  };
  const queue = () => { handle = reduced ? timer(tick, REDUCED_STEP_MS) : frame(tick); };
  function tick() {
    const now = clock();
    elapsed = advance(elapsed, max, now - last, speed, span);
    last = now;
    onTick(elapsed);
    if (elapsed >= max) {
      handle = null;
      onStop?.("end");
      return;
    }
    queue();
  }
  return {
    get playing() { return handle !== null; },
    /** Starts from `fromMs`, or from zero when already at the end. */
    play(fromMs, maxMs, nextSpeed = speed, spanMs = maxMs) {
      clear();
      if (!(maxMs > 0)) return;
      max = maxMs;
      span = spanMs;
      speed = SPEEDS.includes(nextSpeed) ? nextSpeed : 1;
      elapsed = fromMs >= maxMs ? 0 : Math.max(0, fromMs);
      reduced = Boolean(reducedMotion());
      last = clock();
      onTick(elapsed);
      queue();
    },
    setSpeed(next) { if (SPEEDS.includes(next)) speed = next; },
    /** The visible part of the ruler changed (zoom): keep crossing it in PLAY_SECONDS. */
    setSpan(spanMs) { span = spanMs; },
    /** Stops playback; `quiet` skips onStop when the view is being replaced. */
    pause({ quiet = false } = {}) {
      if (handle === null) return;
      clear();
      if (!quiet) onStop?.("pause");
    },
  };
}
