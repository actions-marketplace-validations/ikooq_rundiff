/**
 * Run replay: both runs on one elapsed-time ruler, with a selected moment that can be
 * moved, played, and zoomed. It owns its player and its place in the timeline.
 */

import { h } from "./dom.js";
import { clockTime } from "./format.js";
import { option } from "./sections.js";
import { PLAY_SECONDS, SPEEDS, createPlayer } from "./player.js";
import { placeIn, positionIn, usableZoom, viewWindow, zoomLevels } from "./zoom.js";
import { activityAt, buildTimeline } from "../core/timeline.js";

export function createReplayView(uid, { reducedMotion } = {}) {
  const state = {
    replayTimeline: null,
    replayElapsedMs: 0,
    playSpeed: 1,
    // Replay zoom: the level, where the visible window starts, and the window the bars were last placed for.
    replayZoom: 1,
    replayWindowStartMs: 0,
    replayPlaced: null,
  };
  // The nodes of the section on screen; null until one is drawn.
  let nodes = null;
  const player = createPlayer({
    onTick: (elapsedMs) => {
      state.replayElapsedMs = elapsedMs;
      updateReplay();
    },
    onStop: () => syncPlayback(),
    reducedMotion,
  });

  /** The Play button names what it will do; the readout stays quiet while the moment moves. */
  function syncPlayback() {
    const button = nodes?.play;
    if (button) {
      button.textContent = player.playing ? "Pause" : "Play";
      button.setAttribute("aria-label", player.playing ? "Pause replay" : "Play replay");
    }
    const readout = nodes?.readout;
    if (!readout) return;
    if (player.playing) readout.setAttribute("aria-live", "off");
    else {
      readout.removeAttribute("aria-live");
      updateReplay();
    }
  }

  function updateReplay() {
    const timeline = state.replayTimeline;
    if (!timeline?.available || !nodes) return;
    const elapsed = Math.max(0, Math.min(timeline.maxMs, state.replayElapsedMs));
    const view = replayWindow();
    placeReplay(view);
    const percent = positionIn(view, elapsed);
    const slider = nodes.slider;
    if (slider) {
      slider.value = String(Math.round(elapsed / 100));
      slider.setAttribute("aria-valuetext", `${clockTime(elapsed)} elapsed`);
    }
    for (const playhead of nodes.playheads) {
      playhead.hidden = percent === null;
      if (percent !== null) playhead.style.left = `${percent}%`;
    }
    for (const { segment } of nodes.segments) {
      const start = Number(segment.getAttribute("data-start"));
      const end = Number(segment.getAttribute("data-end"));
      segment.classList.toggle("is-active", elapsed >= start && elapsed < end);
    }
    const current = activityAt(timeline, elapsed);
    const describe = (items, finish) => {
      if (items.length) {
        const first = items[0];
        const rest = items.length > 1 ? ` + ${items.length - 1} more` : "";
        return `${first.name}${first.step ? ` / ${first.step}` : ""}${rest}`;
      }
      return finish != null && elapsed >= finish ? "finished" : "no timed job active";
    };
    const readout = nodes.readout;
    if (readout) readout.textContent = `At ${clockTime(elapsed)} · Baseline: ${describe(current.baseline, timeline.baselineFinishMs)} · Candidate: ${describe(current.candidate, timeline.candidateFinishMs)}`;
    const activity = nodes.activity;
    if (activity) {
      const group = (side, label) => {
        const items = current[side];
        return h("div", { className: `replay-activity-group replay-${side}` }, [
          h("h3", { text: `${label} at ${clockTime(elapsed)}` }),
          h("ul", {}, items.length
            ? [
                ...items.slice(0, 5).map((item) => h("li", {}, [
                  h("strong", { text: item.name }),
                  item.step ? h("span", { text: ` / ${item.step}` }) : null,
                ])),
                items.length > 5 ? h("li", { text: `+ ${items.length - 5} more active jobs` }) : null,
              ]
            : h("li", { text: timeline[`${side}FinishMs`] != null && elapsed >= timeline[`${side}FinishMs`]
              ? "Run finished" : "No timed job active" })),
        ]);
      };
      activity.replaceChildren(group("baseline", "Baseline"), group("candidate", "Candidate"));
    }
  }

  /** The visible part of the ruler; it moves only when the moment leaves it. */
  function replayWindow() {
    const timeline = state.replayTimeline;
    const view = viewWindow(timeline.maxMs, state.replayZoom, state.replayElapsedMs, state.replayWindowStartMs);
    state.replayWindowStartMs = view.startMs;
    return view;
  }

  /** Places bars and ruler labels for `view`, only when it differs from the last placement. */
  function placeReplay(view) {
    const key = `${view.startMs}:${view.spanMs}`;
    if (state.replayPlaced === key) return;
    state.replayPlaced = key;
    for (const { segment, outside } of nodes.segments) {
      const start = Number(segment.getAttribute("data-start"));
      const end = Number(segment.getAttribute("data-end"));
      const place = placeIn(view, start, end);
      segment.hidden = place === null;
      // Out of view, the row says when the job ran instead of staying blank.
      if (outside) {
        outside.hidden = place !== null;
        outside.textContent = place ? "" : end <= view.startMs ? `Ended at ${clockTime(end)}` : `Starts at ${clockTime(start)}`;
      }
      if (!place) continue;
      segment.style.left = `${place.left}%`;
      segment.style.width = place.width === 0 ? "3px" : `${place.width}%`;
      segment.classList.toggle("continues-before", place.continuesBefore);
      segment.classList.toggle("continues-after", place.continuesAfter);
    }
    const marks = [view.startMs, view.startMs + view.spanMs / 2, view.endMs];
    nodes.marks.forEach((mark, index) => {
      if (index < marks.length) mark.textContent = clockTime(marks[index]);
    });
    const caption = nodes.caption;
    if (caption) {
      const whole = view.spanMs >= state.replayTimeline.maxMs;
      caption.textContent = whole
        ? "Showing the whole run."
        : `Showing ${clockTime(view.startMs)}–${clockTime(view.endMs)} of ${clockTime(state.replayTimeline.maxMs)}. A bar that fades at an edge continues past it.`;
    }
  }

  /** A new zoom level, centred on the selected moment. */
  function setReplayZoom(level) {
    const timeline = state.replayTimeline;
    if (!timeline?.available) return;
    state.replayZoom = usableZoom(timeline.maxMs, level);
    const spanMs = timeline.maxMs / state.replayZoom;
    state.replayWindowStartMs = state.replayElapsedMs - spanMs / 2;
    player.setSpan(spanMs);
    updateReplay();
  }

  function replaySegment(span, side, present, change, beforeStart, skipped) {
    if (!span) return h("span", { className: "replay-unknown", text: beforeStart
      ? "Finished before this attempt started"
      : skipped ? "Skipped"
      : present ? "Time unknown" : change === "ambiguous" ? "Not paired" : "Not in this run" });
    // updateReplay places the bar in the visible part of the ruler.
    return h("span", {
      className: `replay-segment replay-${side}`,
      attrs: {
        "data-start": span.startMs,
        "data-end": span.endMs,
        title: `${clockTime(span.startMs)}–${clockTime(span.endMs)}`,
      },
    });
  }

  function renderReplay() {
    const timeline = state.replayTimeline;
    if (!timeline?.available) {
      nodes = null;
      return h("section", { className: "section replay", attrs: { "aria-labelledby": `${uid}-replay` } }, [
        h("h2", { id: `${uid}-replay`, className: "replay-heading", text: "Run replay" }),
        h("p", { className: "replay-unknown", text: timeline?.reason ?? "Timing information is unavailable." }),
      ]);
    }
    const segments = [];
    const playheads = [];
    const track = (row, side) => {
      const bar = replaySegment(row[side], side, row[`${side}Present`], row.change, row[`${side}BeforeStart`], row[`${side}Skipped`]);
      const outside = row[side] ? h("span", { className: "replay-unknown replay-outside", hidden: true }) : null;
      if (outside) segments.push({ segment: bar, outside });
      const playhead = h("span", { className: "replay-playhead", attrs: { "aria-hidden": "true" } });
      playheads.push(playhead);
      return h("div", { className: `replay-row replay-${side}` }, [
        h("span", { className: "replay-label", text: `${side === "baseline" ? "Baseline" : "Candidate"} · ${row.name}` }),
        h("div", { className: "replay-track" }, [bar, outside, playhead]),
      ]);
    };
    const jump = h("button", { className: "replay-jump", type: "button", text: "Jump to baseline finish", disabled: timeline.baselineFinishMs == null || timeline.staticFrame });
    const slider = h("input", { className: "replay-slider", type: "range", attrs: {
      min: "0", max: String(Math.ceil(timeline.maxMs / 100)), step: "1", "aria-label": "Replay time", "aria-describedby": `${uid}-replay-readout`,
    }, disabled: timeline.staticFrame });
    const play = h("button", { className: "replay-play", type: "button", text: "Play", attrs: { "aria-label": "Play replay" }, disabled: timeline.staticFrame });
    const speed = h("select", { id: `${uid}-speed`, className: "replay-speed", disabled: timeline.staticFrame },
      SPEEDS.map((value) => option(String(value), `${value}×`)));
    speed.value = String(state.playSpeed);
    const levels = zoomLevels(timeline.maxMs);
    state.replayZoom = usableZoom(timeline.maxMs, state.replayZoom);
    state.replayPlaced = null;
    const zoom = h("select", { id: `${uid}-zoom`, className: "replay-zoom", disabled: timeline.staticFrame || levels.length < 2,
      attrs: { "aria-describedby": `${uid}-replay-window` } },
    levels.map((value) => option(String(value), value === 1 ? "Whole run" : `${value}×`)));
    zoom.value = String(state.replayZoom);
    const rows = timeline.rows.flatMap((row) => [track(row, "baseline"), track(row, "candidate")]);
    const marks = [
      h("span", { className: "replay-axis-mark", text: "0:00" }),
      h("span", { className: "replay-axis-mark", text: clockTime(timeline.maxMs / 2) }),
      h("span", { className: "replay-axis-mark", text: clockTime(timeline.maxMs) }),
    ];
    nodes = {
      segments,
      playheads,
      marks,
      play,
      slider,
      caption: h("p", { id: `${uid}-replay-window`, className: "replay-key replay-window" }),
      readout: h("p", { id: `${uid}-replay-readout`, className: "replay-readout", attrs: { role: "status" } }),
      activity: h("div", { className: "replay-activity" }),
    };
    return h("section", { className: "section replay", attrs: { "aria-labelledby": `${uid}-replay` } }, [
      h("div", { className: "replay-intro" }, [
        h("h2", { id: `${uid}-replay`, className: "replay-heading", attrs: { tabindex: "-1" }, text: "Run replay" }),
        h("p", { text: timeline.staticFrame ? "All known timings are zero-length; there is no interval to replay." : "Both runs start at zero. The shared ruler reveals overlap; it does not explain why a job changed." }),
      ]),
      h("p", { className: "replay-key", text: "Striped violet: baseline · Solid mint: candidate · Vertical line: selected moment" }),
      h("div", { className: "replay-axis" }, marks),
      h("div", { className: "replay-ruler" }, rows.length ? rows : h("p", { text: "No jobs in this comparison." })),
      nodes.caption,
      timeline.hiddenCount ? h("p", { className: "replay-key", text: `Showing the first ${timeline.rows.length} jobs on the ruler; ${timeline.hiddenCount} more remain in the full list below.` }) : null,
      h("div", { className: "replay-controls" }, [
        play,
        h("span", { className: "replay-speed-control" }, [h("label", { attrs: { for: speed.id }, text: "Speed" }), speed]),
        h("span", { className: "replay-speed-control replay-zoom-control" }, [h("label", { attrs: { for: zoom.id }, text: "Zoom" }), zoom]),
        jump,
        slider,
      ]),
      h("p", { className: "replay-key", text: `Play moves the line across the visible ruler in ${PLAY_SECONDS} seconds at 1×. It is not the real length of the runs.` }),
      nodes.readout,
      nodes.activity,
    ]);
  }

  return {
    /** A new comparison, or null: its timeline, at the baseline finish and the whole run. */
    load(comparison) {
      player.pause({ quiet: true });
      nodes = null;
      state.replayTimeline = comparison ? buildTimeline(comparison) : null;
      state.replayElapsedMs = state.replayTimeline?.available
        ? state.replayTimeline.baselineFinishMs ?? state.replayTimeline.maxMs / 2
        : 0;
      // A new comparison has its own scale: show all of it first.
      state.replayZoom = 1;
      state.replayWindowStartMs = 0;
    },
    /** The Run replay section for the loaded comparison, at the selected moment. */
    section() {
      const node = renderReplay();
      updateReplay();
      return node;
    },
    pause(options) {
      player.pause(options);
    },
    /** A change in the results area; true when it was speed or zoom. */
    onChange(select) {
      if (select?.classList.contains("replay-speed")) {
        const value = Number(select.value);
        state.playSpeed = SPEEDS.includes(value) ? value : 1;
        player.setSpeed(state.playSpeed);
        return true;
      }
      if (select?.classList.contains("replay-zoom")) {
        setReplayZoom(Number(select.value));
        return true;
      }
      return false;
    },
    /** The slider moved: pause and show that moment. */
    onInput(input) {
      if (!input?.classList.contains("replay-slider") || !state.replayTimeline?.available) return;
      player.pause();
      state.replayElapsedMs = Math.min(state.replayTimeline.maxMs, Number(input.value) * 100);
      updateReplay();
    },
    /** A click in the results area; true when it was Play, Pause, or the jump. */
    onClick(origin) {
      if (origin.closest("button.replay-play") && state.replayTimeline?.available && !state.replayTimeline.staticFrame) {
        if (player.playing) player.pause();
        else {
          player.play(state.replayElapsedMs, state.replayTimeline.maxMs, state.playSpeed, replayWindow().spanMs);
          syncPlayback();
        }
        return true;
      }
      if (origin.closest("button.replay-jump") && state.replayTimeline?.baselineFinishMs != null) {
        player.pause();
        state.replayElapsedMs = state.replayTimeline.baselineFinishMs;
        updateReplay();
        return true;
      }
      return false;
    },
  };
}
