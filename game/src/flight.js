// flight.js — the courier plane's flight model and sortie rules.
// Arcade-honest physics: throttle drives speed, speed buys climb and turn,
// bank turns the nose, pitch trades speed for height, and the ground is
// unforgiving unless you meet the runway slowly, flat and aligned.

import { MISSIONS, RUNWAY, surfaceAt, terrainHeight } from "./world.js";

export const DEG = Math.PI / 180;

export function headingVector(headingRad, pitchRad = 0) {
  const cp = Math.cos(pitchRad);
  return {
    x: Math.sin(headingRad) * cp,
    y: Math.sin(pitchRad),
    z: Math.cos(headingRad) * cp,
  };
}

// Fresh sortie state for a mission index. `phase` walks title -> flying ->
// landed/crashed; the renderer and HUD read everything from this object.
export function newSortie(missionIndex) {
  const mission = MISSIONS[missionIndex];
  const s = mission.start;
  return {
    missionIndex,
    mission,
    phase: "title",
    x: s.x, y: s.y, z: s.z,
    heading: s.headingDeg * DEG,
    pitch: 0,
    roll: 0,
    speed: s.speed,          // metres per second
    throttle: 0.62,          // 0..1
    verticalSpeed: 0,
    fuel: mission.fuel,
    hull: 100,
    score: 0,
    ringsTaken: 0,
    ringIndex: 0,
    elapsed: 0,
    message: "",
    messageUntil: 0,
    warning: "",
    camera: "chase",         // or "cockpit"
    propAngle: 0,
    touchedDown: null,
    bestCombo: 0,
    combo: 0,
    lastRingAt: -99,
  };
}

export function resetForTakeoff(state) {
  const fresh = newSortie(state.missionIndex);
  fresh.phase = "flying";
  fresh.camera = state.camera;
  return fresh;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Advance the simulation by dt seconds under the pilot's input.
// input: { pitch: -1..1, roll: -1..1, throttleDelta, brake }
export function stepFlight(state, input, dt, now) {
  if (state.phase !== "flying") return;
  state.elapsed += dt;

  // Throttle and fuel: full power drinks, idle sips, empty means a glider.
  state.throttle = clamp(state.throttle + input.throttleDelta * dt, 0, 1);
  if (state.fuel > 0) {
    state.fuel = Math.max(0, state.fuel - dt * (0.16 + state.throttle * 0.5));
  }
  const power = state.fuel > 0 ? state.throttle : 0;

  // Speed: engine thrust against drag, gravity along the flight path, and a
  // brake that only bites when the wheels could plausibly be down.
  const thrust = power * 26;
  const drag = 0.0016 * state.speed * state.speed + 1.1;
  const gravityAlongPath = -Math.sin(state.pitch) * 15;
  const brakeDrag = input.brake && state.y - terrainHeight(state.x, state.z) < 60
    ? state.speed * 0.55 : 0;
  state.speed = clamp(state.speed + (thrust - drag + gravityAlongPath - brakeDrag) * dt, 12, 165);

  // Controls answer with speed: sluggish near the stall, crisp at cruise.
  const authority = clamp(state.speed / 70, 0.35, 1.25);
  const targetRoll = input.roll * 1.05;
  state.roll += (targetRoll - state.roll) * Math.min(1, dt * 3.4);
  const pitchRate = input.pitch * 0.62 * authority;
  state.pitch = clamp(state.pitch + pitchRate * dt, -0.72, 0.62);
  if (input.pitch === 0) state.pitch += (0 - state.pitch) * Math.min(1, dt * 0.55);

  // Banked turn: the tighter the bank and the slower the plane, the faster
  // the nose swings — throttle discipline is how you thread the gates.
  const turnRate = Math.tan(state.roll) * 9.8 / Math.max(28, state.speed) * 2.6;
  state.heading += turnRate * dt;

  // Stall: below flying speed the nose drops and lift fades.
  const stalled = state.speed < 34;
  if (stalled) state.pitch = clamp(state.pitch - dt * 0.5, -0.72, 0.62);

  const fwd = headingVector(state.heading, state.pitch);
  const liftSink = stalled ? -7.5 : Math.cos(state.roll) * 1.6 - 1.6;
  state.verticalSpeed = fwd.y * state.speed + liftSink;
  state.x += fwd.x * state.speed * dt;
  state.z += fwd.z * state.speed * dt;
  state.y += state.verticalSpeed * dt;
  state.y = Math.min(state.y, 2400);
  state.propAngle += dt * (6 + power * 90);

  // Soft world edge: a gentle headwind wall turns you back to the coast.
  const range = Math.hypot(state.x, state.z);
  if (range > 7600) {
    const toCentre = Math.atan2(-state.x, -state.z);
    let diff = toCentre - state.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    state.heading += diff * dt * 0.35;
    flash(state, "Open sea — turn back to the Ember Coast", now);
  }

  checkRing(state, now);
  checkGround(state, now);

  state.warning =
    stalled ? "STALL" :
    state.fuel <= 0 ? "FUEL EMPTY — GLIDE HOME" :
    state.fuel < 14 ? "LOW FUEL" :
    state.y - terrainHeight(state.x, state.z) < 42 && state.verticalSpeed < -9
      ? "PULL UP" : "";
}

// Passing through the live gate: judged on distance to its centre while the
// nose points roughly along the gate's heading, so a side-swipe earns less.
function checkRing(state, now) {
  const ring = state.mission.rings[state.ringIndex];
  if (!ring) return;
  const dist = Math.hypot(state.x - ring.x, state.y - ring.y, state.z - ring.z);
  if (dist > ring.radius) return;
  let align = Math.abs(((state.heading / DEG - ring.headingDeg) % 360 + 540) % 360 - 180);
  const centred = 1 - dist / ring.radius;
  const quick = state.elapsed - state.lastRingAt < 26;
  state.combo = quick ? state.combo + 1 : 1;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  const points = Math.round(400 + centred * 500 + (align < 35 ? 250 : 0) + (state.combo - 1) * 120);
  state.score += points;
  state.ringsTaken += 1;
  state.ringIndex += 1;
  state.lastRingAt = state.elapsed;
  state.fuel = Math.min(120, state.fuel + 4);
  flash(state,
    state.ringIndex >= state.mission.rings.length
      ? `All gates clear +${points} — land on ${RUNWAY.name}`
      : `Gate ${state.ringsTaken}/${state.mission.rings.length}  +${points}`,
    now);
  state.ringFlashAt = now;
}

// Meeting the ground: the runway forgives a slow, flat, aligned arrival and
// nothing else does. Water and rock end the sortie; a scrape costs hull.
function checkGround(state, now) {
  const ground = terrainHeight(state.x, state.z);
  const clearance = state.y - ground;
  if (clearance > 3.2) return;
  const surface = surfaceAt(state.x, state.z);
  const headingDeg = ((state.heading / DEG) % 360 + 360) % 360;
  const aligned = Math.min(Math.abs(headingDeg), Math.abs(headingDeg - 180), Math.abs(headingDeg - 360)) < 16;
  const gentle = state.verticalSpeed > -6.5 && Math.abs(state.roll) < 0.34;

  if (surface === "runway" && aligned && gentle && state.speed < 96) {
    state.y = ground + 3.2;
    state.pitch = Math.max(0, state.pitch * 0.4);
    state.roll *= 0.6;
    state.verticalSpeed = 0;
    if (state.speed < 26) {
      const gatesDone = state.ringIndex >= state.mission.rings.length;
      const timeBonus = Math.max(0, Math.round((state.mission.par - state.elapsed) * 6));
      const fuelBonus = Math.round(state.fuel * 4);
      state.score += (gatesDone ? 1500 : 350) + timeBonus + fuelBonus + Math.round(state.hull * 3);
      state.phase = "landed";
      state.touchedDown = { gatesDone, timeBonus, fuelBonus };
      flash(state, gatesDone ? "Delivered! The mail is home." : "Down safe — but gates remain.", now);
    } else if (state.throttle < 0.25) {
      state.speed = Math.max(0, state.speed - 14 * 0.016 * 8);
    }
    return;
  }

  if (clearance <= 3.2 && state.verticalSpeed > -3 && state.speed > 55 && surface === "land") {
    // A fast skim over grass: hull damage and a bounce, not instant death.
    state.hull -= 16;
    state.y = ground + 9;
    state.pitch = Math.abs(state.pitch) * 0.5 + 0.12;
    flash(state, "Scraped the hillside! Hull " + Math.max(0, Math.round(state.hull)) + "%", now);
    if (state.hull <= 0) crash(state, "The airframe gave up over the hills.");
    return;
  }

  crash(state,
    surface === "water" ? "Ditched in the bay. The mail is soggy." :
    surface === "runway" ? "Too fast or crooked for the strip." :
    "Into the hillside. Port Ember sends a boat.");
}

function crash(state, why) {
  state.phase = "crashed";
  state.crashReason = why;
  state.hull = 0;
}

export function flash(state, text, now) {
  state.message = text;
  state.messageUntil = now + 3.4;
}

// Distance and bearing to the current objective (next gate, else the runway).
export function objective(state) {
  const ring = state.mission.rings[state.ringIndex];
  const target = ring
    ? { x: ring.x, y: ring.y, z: ring.z, label: `GATE ${state.ringIndex + 1}` }
    : { x: RUNWAY.x, y: RUNWAY.elevation + 30, z: 0, label: "RWY 36" };
  const dx = target.x - state.x, dz = target.z - state.z;
  const bearing = Math.atan2(dx, dz);
  let relative = bearing - state.heading;
  while (relative > Math.PI) relative -= Math.PI * 2;
  while (relative < -Math.PI) relative += Math.PI * 2;
  return {
    ...target,
    distance: Math.hypot(dx, target.y - state.y, dz),
    relativeBearing: relative,
  };
}
