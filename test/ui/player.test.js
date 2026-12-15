import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAY_SECONDS, REDUCED_STEP_MS, advance, createPlayer } from '../../src/ui/player.js';

test('playback crosses the ruler in the same wall time for any run length', () => {
  for (const maxMs of [30_000, 480_000, 7_200_000]) {
    assert.equal(advance(0, maxMs, PLAY_SECONDS * 1000, 1), maxMs);
    assert.equal(advance(0, maxMs, (PLAY_SECONDS * 1000) / 4, 4), maxMs);
    assert.equal(advance(0, maxMs, (PLAY_SECONDS * 1000) / 2, 1), maxMs / 2);
  }
  assert.equal(advance(400, 1000, 1e9, 4), 1000, 'never past the end');
  assert.equal(advance(-5, 1000, -10, 1), 0, 'no negative moments');
  assert.equal(advance(0, 0, 1000, 1), 0);
  assert.equal(advance(0, 20_000, 1000, 3), 1000, 'an unknown speed plays at 1x');
});

function fakeClock() {
  let now = 0;
  const queued = [];
  return {
    advanceBy(ms) { now += ms; const due = queued.splice(0); due.forEach((entry) => entry.fn()); },
    pending: () => queued.length,
    options: {
      clock: () => now,
      frame: (fn) => { const entry = { fn, kind: 'frame' }; queued.push(entry); return entry; },
      cancelFrame: (entry) => { const i = queued.indexOf(entry); if (i >= 0) queued.splice(i, 1); },
      timer: (fn, ms) => { const entry = { fn, kind: 'timer', ms }; queued.push(entry); return entry; },
      cancelTimer: (entry) => { const i = queued.indexOf(entry); if (i >= 0) queued.splice(i, 1); },
    },
    queued,
  };
}

test('the player plays to the end, restarts from zero, pauses, and respects reduced motion', () => {
  const fake = fakeClock();
  const ticks = [];
  const stops = [];
  const player = createPlayer({ ...fake.options, onTick: (ms) => ticks.push(ms), onStop: (why) => stops.push(why) });
  player.play(0, 20_000, 2);
  assert.equal(player.playing, true);
  fake.advanceBy(5_000);
  assert.equal(ticks.at(-1), 10_000);
  fake.advanceBy(5_000);
  assert.equal(ticks.at(-1), 20_000);
  assert.equal(player.playing, false);
  assert.deepEqual(stops, ['end']);

  player.play(20_000, 20_000, 1);
  assert.equal(ticks.at(-1), 0, 'playing at the end starts again from zero');
  player.pause();
  assert.equal(player.playing, false);
  assert.equal(fake.pending(), 0);
  assert.deepEqual(stops, ['end', 'pause']);
  player.pause({ quiet: true });
  player.play(0, 20_000, 1);
  player.pause({ quiet: true });
  assert.deepEqual(stops, ['end', 'pause'], 'a quiet stop does not report');

  const slow = fakeClock();
  const steps = createPlayer({ ...slow.options, reducedMotion: () => true, onTick: () => {} });
  steps.play(0, 20_000, 1);
  assert.equal(slow.queued[0].kind, 'timer');
  assert.equal(slow.queued[0].ms, REDUCED_STEP_MS);
});
