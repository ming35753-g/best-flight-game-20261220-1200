// main.js — Ember Coast Courier's game loop and state machine.
// Wires input, flight model, renderer, HUD and audio together; owns the
// title -> flying -> landed/crashed flow, pause, mission choice, the
// title-screen demo flight and the deterministic screenshot poses (?shot=).

import { createAudio } from "./audio.js";
import { drawAircraft } from "./aircraft.js";
import { DEG, flash, newSortie, objective, resetForTakeoff, stepFlight } from "./flight.js";
import { drawDebrief, drawHud, drawPaused, drawTitle } from "./hud.js";
import { createInput } from "./input.js";
import { drawScene } from "./render3d.js";

const canvas = document.getElementById("sky");
const statusEl = document.getElementById("status");
const ctx = canvas.getContext("2d");
const audio = createAudio();
const params = new URLSearchParams(location.search);

let state = newSortie(0);
let paused = false;
let shotMode = false; // screenshot poses hold still without the pause overlay
let lastRingIndex = 0;
let lastPhase = state.phase;
let lastWarningBeep = 0;

function resize() {
  const dpr = Math.min(1.6, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener("resize", resize);
resize();

function announce(text) {
  statusEl.textContent = text;
}

function startSortie(missionIndex = state.missionIndex) {
  state = newSortie(missionIndex);
  state = resetForTakeoff(state);
  paused = false;
  lastRingIndex = 0;
  lastPhase = state.phase;
  flash(state, `${state.mission.title} — thread the gold gate!`, performance.now() / 1000);
  announce(`Flying ${state.mission.title}. ${state.mission.brief}`);
  if (!shotMode) audio.start(); // no autoplay attempt in screenshot poses
}

function toTitle(missionIndex = state.missionIndex) {
  const camera = state.camera;
  state = newSortie(missionIndex);
  state.camera = camera;
  paused = false;
  announce("Ember Coast Courier title screen. Press 1, 2 or 3 to choose a mission, Enter to fly.");
}

const input = createInput(canvas, {
  onKey(key) {
    audio.start();
    if (key === "1" || key === "2" || key === "3") {
      const idx = Number(key) - 1;
      if (state.phase === "flying") startSortie(idx);
      else toTitle(idx);
    } else if (key === "enter") {
      if (paused) paused = false;
      else if (state.phase !== "flying") startSortie();
    } else if (key === "r" && state.phase !== "title") {
      startSortie();
    } else if (key === "t") {
      toTitle();
    } else if (key === "p") {
      if (state.phase === "flying") paused = !paused;
    } else if (key === "c") {
      state.camera = state.camera === "chase" ? "cockpit" : "chase";
      flash(state, state.camera === "cockpit" ? "Cockpit view" : "Chase view",
        performance.now() / 1000);
    } else if (key === "m") {
      const muted = audio.toggleMute();
      flash(state, muted ? "Sound off" : "Sound on", performance.now() / 1000);
    }
  },
  onPointer() {
    audio.start();
    if (state.phase === "title") startSortie();
    else if (state.phase === "landed" || state.phase === "crashed") startSortie();
  },
  onWheel(delta) {
    state.throttle = Math.min(1, Math.max(0, state.throttle + delta));
  },
});

// Title-screen demo: Ember-7 flies a lazy circuit over the bay behind the
// masthead, so the first thing a pilot sees is the coast in motion.
function stepDemo(dt, now) {
  state.heading += dt * 0.11;
  state.roll = -0.34 + Math.sin(now * 0.5) * 0.08;
  state.pitch = Math.sin(now * 0.37) * 0.05;
  state.speed = 76;
  state.throttle = 0.62;
  state.x += Math.sin(state.heading) * state.speed * dt;
  state.z += Math.cos(state.heading) * state.speed * dt;
  state.y = 360 + Math.sin(now * 0.3) * 42;
  state.propAngle += dt * 62;
  // Keep the circuit centred over Port Ember.
  const range = Math.hypot(state.x, state.z);
  if (range > 1900) {
    const toCentre = Math.atan2(-state.x, -state.z);
    let diff = toCentre - state.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    state.heading += diff * dt * 0.5;
  }
}

function reactToEvents(now) {
  if (state.ringIndex > lastRingIndex) {
    audio.gateChime(state.combo);
    lastRingIndex = state.ringIndex;
  }
  if (state.phase !== lastPhase) {
    if (state.phase === "landed") audio.touchdown();
    if (state.phase === "crashed") audio.crash();
    lastPhase = state.phase;
    announce(state.phase === "landed"
      ? `Landed. Score ${state.score}. Press Enter to fly again.`
      : state.phase === "crashed"
        ? `Crashed. ${state.crashReason || ""} Score ${state.score}. Press Enter to retry.`
        : statusEl.textContent);
  }
  if (state.warning && now - lastWarningBeep > 1.1) {
    audio.warningBeep();
    lastWarningBeep = now;
  }
}

let previous = performance.now() / 1000;
function frame() {
  const now = performance.now() / 1000;
  const dt = Math.min(0.05, now - previous);
  previous = now;
  const width = canvas.width, height = canvas.height;

  if (!paused) {
    if (state.phase === "title") stepDemo(dt, now);
    else if (state.phase === "flying") {
      stepFlight(state, input.sample(window.innerWidth, window.innerHeight), dt, now);
    } else {
      state.propAngle += dt * 4; // prop windmilling after the sortie
    }
  }
  reactToEvents(now);
  audio.update(state);

  const cam = drawScene(ctx, width, height, state, now);
  drawAircraft(ctx, width, height, state, now);
  if (state.phase === "title") {
    drawTitle(ctx, width, height, state, now);
  } else {
    drawHud(ctx, width, height, state, cam, now);
    if (state.phase === "landed" || state.phase === "crashed") {
      drawDebrief(ctx, width, height, state);
    }
    if (paused && !shotMode) drawPaused(ctx, width, height);
  }
  requestAnimationFrame(frame);
}

// Deterministic poses for the entry screenshots: real game states rendered
// by the same code path, frozen at a flattering moment of each sortie.
function applyShotPose(name) {
  shotMode = true;
  const now = performance.now() / 1000;
  if (name === "title") {
    toTitle(0);
    Object.assign(state, { x: -650, y: 390, z: -1750, heading: 24 * DEG, roll: -0.3, pitch: 0.03 });
  } else if (name === "cover") {
    startSortie(0);
    Object.assign(state, {
      x: -105, y: 330, z: -1660, heading: 14 * DEG, pitch: 0.04, roll: -0.2,
      speed: 82, throttle: 0.72, score: 0, elapsed: 14,
    });
    flash(state, "Gate 1 ahead — thread the gold ring!", now + 60);
  } else if (name === "cockpit") {
    startSortie(0);
    state.camera = "cockpit";
    Object.assign(state, {
      x: 18, y: 96, z: -1180, heading: 1.5 * DEG, pitch: -0.055, roll: 0.05,
      speed: 48, throttle: 0.34, score: 6850, ringsTaken: 8, ringIndex: 8,
      elapsed: 176, fuel: 41,
    });
    flash(state, "All gates clear — land on Port Ember RWY 36", now + 60);
  } else if (name === "night") {
    startSortie(2);
    Object.assign(state, {
      x: 760, y: 438, z: -1760, heading: 326 * DEG, pitch: 0.03, roll: 0.26,
      speed: 79, throttle: 0.68, score: 2450, ringsTaken: 2, ringIndex: 2,
      elapsed: 64, fuel: 83,
    });
    flash(state, "Night Mail — the harbour lights are lit", now + 60);
  } else if (name === "canyon") {
    startSortie(1);
    Object.assign(state, {
      x: -1980, y: 655, z: 420, heading: 9 * DEG, pitch: 0.06, roll: -0.34,
      speed: 88, throttle: 0.8, score: 3900, ringsTaken: 3, ringIndex: 3,
      elapsed: 92, fuel: 58,
    });
    flash(state, "Canyon Courier — mind the rock!", now + 60);
  }
  paused = true; // hold the pose; the renderer still paints every frame
  shotMode = true;
}

// Headless self-test (?autotest=1): an autopilot flies mission 1 through the
// real flight model, steering for each gate, and reports into the DOM so a
// headless browser dump can verify the loop end to end.
function runAutotest() {
  shotMode = true; // silent: no audio context without a user gesture
  startSortie(0);
  const dt = 1 / 30;
  let steps = 0;
  while (state.phase === "flying" && steps < 30 * 300) {
    const obj = objective(state);
    const roll = Math.max(-1, Math.min(1, obj.relativeBearing * 1.6));
    const heightError = obj.y - state.y;
    const pitch = Math.max(-1, Math.min(1, heightError / 160 - state.pitch * 1.4));
    stepFlight(state, { pitch, roll, throttleDelta: state.speed < 84 ? 0.4 : -0.1, brake: false },
      dt, steps * dt);
    steps += 1;
    if (state.ringIndex >= state.mission.rings.length) break;
  }
  const result = {
    phase: state.phase,
    ringsTaken: state.ringsTaken,
    ringsTotal: state.mission.rings.length,
    score: state.score,
    seconds: Math.round(steps * dt),
    fuel: Math.round(state.fuel),
    hull: Math.round(state.hull),
  };
  statusEl.textContent = "AUTOTEST " + JSON.stringify(result);
  document.title = "AUTOTEST " + JSON.stringify(result);
  window.__autotest = result;
}

const shot = params.get("shot");
if (shot) applyShotPose(shot);
else if (params.has("autotest")) runAutotest();
else announce("Ember Coast Courier. Press Enter to fly the Ring Run, or 1, 2, 3 to choose a mission.");

// Exposed for play-testing tools; harmless in normal play.
window.__emberCoast = { get state() { return state; }, startSortie, toTitle };

requestAnimationFrame(frame);
