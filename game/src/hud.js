// hud.js — everything the pilot reads: a lit brass-and-bakelite instrument
// panel (artificial horizon, airspeed, altimeter, gyro compass, fuel and
// throttle), glass HUD tapes for speed/altitude, a compass ribbon, the
// objective marker, mission scoreboard and the title / debrief screens.

import { DEG, objective } from "./flight.js";
import { MISSIONS } from "./world.js";
import { roundRect } from "./aircraft.js";

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const headingDeg = (state) => ((state.heading / DEG) % 360 + 360) % 360;
const knots = (state) => state.speed * 1.944;
const feet = (state) => Math.max(0, state.y * 3.281);

function panelBox(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(10,14,26,${alpha})`;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,196,110,0.45)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 13, colour = "#ffd9a0", align = "left", weight = 700) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

// One round gauge: bezel, lit face, tick ring, needle and caption.
function gauge(ctx, cx, cy, r, fraction, caption, valueText, dangerFrom = 2) {
  const bezel = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.2, cx, cy, r * 1.14);
  bezel.addColorStop(0, "#6e5a3e");
  bezel.addColorStop(0.7, "#2c2418");
  bezel.addColorStop(1, "#120e08");
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.13, 0, Math.PI * 2);
  ctx.fillStyle = bezel; ctx.fill();
  const face = ctx.createRadialGradient(cx, cy - r * 0.4, r * 0.1, cx, cy, r);
  face.addColorStop(0, "#23304a");
  face.addColorStop(1, "#0c1220");
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = face; ctx.fill();
  ctx.strokeStyle = "rgba(255,214,150,0.5)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const start = Math.PI * 0.75, sweep = Math.PI * 1.5;
  for (let i = 0; i <= 10; i++) {
    const a = start + sweep * i / 10;
    const inner = i % 5 === 0 ? r * 0.76 : r * 0.85;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
    ctx.strokeStyle = i / 10 >= dangerFrom ? "#ff7a5c" : "rgba(240,230,210,0.85)";
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.3;
    ctx.stroke();
  }
  const a = start + sweep * clamp(fraction, 0, 1);
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(a) * r * 0.18, cy - Math.sin(a) * r * 0.18);
  ctx.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
  ctx.strokeStyle = "#ffb35c";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.11, 0, Math.PI * 2);
  ctx.fillStyle = "#e8dcc2"; ctx.fill();
  label(ctx, caption, cx, cy + r * 0.44, Math.max(8.5, r * 0.21), "#cfe0f2", "center");
  label(ctx, valueText, cx, cy + r * 0.74, Math.max(10, r * 0.3), "#ffd9a0", "center");
}

// Artificial horizon: sky/ground ball that rolls and pitches with the plane.
function horizonGauge(ctx, cx, cy, r, state) {
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.13, 0, Math.PI * 2);
  ctx.fillStyle = "#241c12"; ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy + clamp(state.pitch, -0.6, 0.6) * r * 0.9);
  ctx.rotate(state.roll);
  const sky = ctx.createLinearGradient(0, -r * 1.6, 0, 0);
  sky.addColorStop(0, "#3d7ac2"); sky.addColorStop(1, "#9fd0ee");
  ctx.fillStyle = sky;
  ctx.fillRect(-r * 1.7, -r * 1.7, r * 3.4, r * 1.7);
  const ground = ctx.createLinearGradient(0, 0, 0, r * 1.7);
  ground.addColorStop(0, "#a9743f"); ground.addColorStop(1, "#5e3d20");
  ctx.fillStyle = ground;
  ctx.fillRect(-r * 1.7, 0, r * 3.4, r * 1.7);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-r * 1.7, -1.2, r * 3.4, 2.4);
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 1.6;
  for (const off of [-0.45, -0.22, 0.22, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, off * r);
    ctx.lineTo(r * 0.34, off * r);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol.
  ctx.strokeStyle = "#ffd24a";
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy);
  ctx.lineTo(cx - r * 0.2, cy + r * 0.14);
  ctx.moveTo(cx + r * 0.62, cy); ctx.lineTo(cx + r * 0.2, cy);
  ctx.lineTo(cx + r * 0.2, cy + r * 0.14);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = "#ffd24a"; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,214,150,0.55)"; ctx.lineWidth = 1.4; ctx.stroke();
  label(ctx, "HORIZON", cx, cy + r * 1.32, Math.max(9, r * 0.24), "#cfe0f2", "center");
}

// The full instrument panel across the bottom of the screen.
export function drawInstrumentPanel(ctx, width, height, state) {
  const panelH = height * 0.185;
  const y0 = height - panelH;
  const grad = ctx.createLinearGradient(0, y0, 0, height);
  grad.addColorStop(0, "rgba(34,28,22,0.94)");
  grad.addColorStop(0.12, "rgba(22,18,16,0.96)");
  grad.addColorStop(1, "rgba(12,10,12,0.98)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, y0, width, panelH);
  ctx.fillStyle = "rgba(255,190,110,0.65)";
  ctx.fillRect(0, y0, width, 2.5);
  // Panel screws.
  ctx.fillStyle = "#8a7a5c";
  for (let i = 0; i < 9; i++) {
    const x = width * (0.04 + i * 0.115);
    ctx.beginPath(); ctx.arc(x, y0 + 13, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, height - 11, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  const cy = y0 + panelH * 0.47;
  const r = Math.min(panelH * 0.325, width * 0.052);
  const slots = [0.10, 0.245, 0.39, 0.535, 0.68, 0.825];
  gauge(ctx, width * slots[0], cy, r, knots(state) / 320, "AIRSPEED kt",
    String(Math.round(knots(state))), 0.86);
  horizonGauge(ctx, width * slots[1], cy - r * 0.12, r * 1.06, state);
  gauge(ctx, width * slots[2], cy, r, (feet(state) % 10000) / 10000, "ALTITUDE ft",
    Math.round(feet(state)).toLocaleString("en-US"));
  gauge(ctx, width * slots[3], cy, r, headingDeg(state) / 360, "HEADING",
    String(Math.round(headingDeg(state))).padStart(3, "0") + "°");
  gauge(ctx, width * slots[4], cy, r, state.fuel / 120, "FUEL",
    Math.round(state.fuel) + "%", 0);
  // Throttle quadrant with a brass lever.
  const tx = width * slots[5], tw = width * 0.085;
  label(ctx, "THROTTLE", tx + tw / 2, y0 + panelH * 0.16, 11, "#cfe0f2", "center");
  ctx.fillStyle = "#0c1220";
  roundRect(ctx, tx, y0 + panelH * 0.30, tw, panelH * 0.34, 8); ctx.fill();
  ctx.strokeStyle = "rgba(255,214,150,0.5)"; ctx.stroke();
  const fillW = tw * state.throttle;
  const tg = ctx.createLinearGradient(tx, 0, tx + tw, 0);
  tg.addColorStop(0, "#3fae6a"); tg.addColorStop(0.7, "#ffb35c"); tg.addColorStop(1, "#ff6a4a");
  ctx.fillStyle = tg;
  roundRect(ctx, tx + 3, y0 + panelH * 0.30 + 3, Math.max(0, fillW - 6), panelH * 0.34 - 6, 6);
  ctx.fill();
  ctx.fillStyle = "#e8dcc2";
  ctx.beginPath();
  ctx.arc(tx + clamp(fillW, 8, tw - 8), y0 + panelH * 0.47, panelH * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#6e5a3e"; ctx.lineWidth = 2.4; ctx.stroke();
  label(ctx, Math.round(state.throttle * 100) + "%", tx + tw / 2, y0 + panelH * 0.82, 14, "#ffd9a0", "center");
  // Vertical-speed readout tucked beside the altimeter.
  const vs = Math.round(state.verticalSpeed * 196.85 / 10) * 10;
  label(ctx, (vs >= 0 ? "▲ " : "▼ ") + Math.abs(vs) + " fpm",
    width * slots[2], y0 + panelH * 0.93, 11, vs >= 0 ? "#9fe8b0" : "#ffb09a", "center");
}

// Glass tapes: airspeed left, altitude right, scrolling with the values.
function drawTape(ctx, x, y, h, value, step, format, title, side) {
  const w = 86;
  panelBox(ctx, x, y, w, h, 0.55);
  label(ctx, title, x + w / 2, y + 17, 11, "#9fd0ee", "center");
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 3, y + 30, w - 6, h - 62); ctx.clip();
  const pxPerUnit = (h - 70) / (step * 6);
  const first = Math.floor((value - step * 3.4) / step) * step;
  for (let v = first; v < value + step * 3.6; v += step) {
    if (v < 0) continue;
    const ty = y + h / 2 - (v - value) * pxPerUnit;
    ctx.strokeStyle = "rgba(220,238,255,0.8)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (side === "left") { ctx.moveTo(x + w - 20, ty); ctx.lineTo(x + w - 6, ty); }
    else { ctx.moveTo(x + 6, ty); ctx.lineTo(x + 20, ty); }
    ctx.stroke();
    label(ctx, format(v), side === "left" ? x + w - 26 : x + 26, ty, 12, "#e8f2ff",
      side === "left" ? "right" : "left", 600);
  }
  ctx.restore();
  // Current-value window with a pointer.
  const wy = y + h / 2;
  ctx.fillStyle = "rgba(8,20,38,0.92)";
  roundRect(ctx, x + 6, wy - 17, w - 12, 34, 6); ctx.fill();
  ctx.strokeStyle = "#ffd24a"; ctx.lineWidth = 1.8; ctx.stroke();
  label(ctx, format(Math.round(value)), x + w / 2, wy + 1, 19, "#ffe9bb", "center", 800);
}

// Compass ribbon across the top with cardinal letters and a lubber line.
function drawCompass(ctx, width, state) {
  const w = Math.min(560, width * 0.46), h = 44;
  const x = width / 2 - w / 2, y = 14;
  panelBox(ctx, x, y, w, h, 0.55);
  const hdg = headingDeg(state);
  const pxPerDeg = w / 110;
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 6, y + 4, w - 12, h - 8); ctx.clip();
  const cardinals = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
  for (let d = Math.floor((hdg - 62) / 5) * 5; d < hdg + 62; d += 5) {
    const norm = ((d % 360) + 360) % 360;
    const tx = width / 2 + (d - hdg) * pxPerDeg;
    const major = norm % 45 === 0;
    ctx.strokeStyle = major ? "#ffd24a" : "rgba(220,238,255,0.65)";
    ctx.lineWidth = major ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(tx, y + h - 8);
    ctx.lineTo(tx, y + h - (major ? 20 : 14));
    ctx.stroke();
    if (major) label(ctx, cardinals[norm], tx, y + 15, 16, norm === 0 ? "#ff8a6a" : "#ffe9bb", "center", 800);
    else if (norm % 30 === 0) label(ctx, String(norm / 10), tx, y + 14, 11, "#cfe0f2", "center", 600);
  }
  ctx.restore();
  ctx.fillStyle = "#ffd24a";
  ctx.beginPath();
  ctx.moveTo(width / 2 - 8, y + h + 2);
  ctx.lineTo(width / 2 + 8, y + h + 2);
  ctx.lineTo(width / 2, y + h + 13);
  ctx.closePath();
  ctx.fill();
  label(ctx, "HDG " + String(Math.round(hdg)).padStart(3, "0") + "°",
    width / 2, y + h + 26, 13, "#ffe9bb", "center", 800);
}

// Objective diamond projected toward the next gate, clamped to the screen.
function drawObjective(ctx, width, height, state, cam, now) {
  const obj = objective(state);
  const p = cam.project(obj.x, obj.y, obj.z);
  let ox, oy, offScreen = false;
  if (p && p.x > 70 && p.x < width - 70 && p.y > 90 && p.y < height * 0.78) {
    ox = p.x; oy = p.y;
  } else {
    offScreen = true;
    const ang = obj.relativeBearing;
    ox = clamp(width / 2 + Math.sin(ang) * width * 0.4, 86, width - 86);
    oy = clamp(height * 0.4 - Math.cos(ang) * height * 0.24, 104, height * 0.72);
  }
  const pulse = 1 + Math.sin(now * 4) * 0.14;
  const s = 17 * pulse;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = "#ffd24a";
  ctx.lineWidth = 3;
  ctx.strokeRect(-s / 1.5, -s / 1.5, s * 1.34, s * 1.34);
  ctx.restore();
  ctx.beginPath(); ctx.arc(ox, oy, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = "#ffd24a"; ctx.fill();
  const distText = obj.distance > 1000
    ? (obj.distance / 1000).toFixed(1) + " km"
    : Math.round(obj.distance) + " m";
  panelBox(ctx, ox - 58, oy + 24, 116, 30, 0.6);
  label(ctx, `${obj.label} · ${distText}`, ox, oy + 39, 13, "#ffe9bb", "center", 800);
  if (offScreen) {
    const dir = obj.relativeBearing > 0 ? "›" : "‹";
    label(ctx, dir, ox + (obj.relativeBearing > 0 ? 74 : -74), oy, 34, "#ffd24a", "center", 800);
  }
}

// Scoreboard: mission, gates, score, timer, fuel and hull bars.
function drawScoreboard(ctx, width, state) {
  const x = 18, y = 16, w = 252, h = 132;
  panelBox(ctx, x, y, w, h, 0.66);
  label(ctx, state.mission.title.toUpperCase(), x + 14, y + 22, 15, "#ffd9a0");
  const total = state.mission.rings.length;
  label(ctx, `GATES ${state.ringsTaken}/${total}`, x + 14, y + 48, 15, "#e8f2ff");
  for (let i = 0; i < total; i++) {
    ctx.beginPath();
    ctx.arc(x + 104 + i * 13, y + 48, 5.0, 0, Math.PI * 2);
    ctx.fillStyle = i < state.ringsTaken ? "#7dffb0" :
      i === state.ringIndex ? "#ffd24a" : "rgba(200,220,245,0.35)";
    ctx.fill();
  }
  label(ctx, "SCORE " + state.score.toLocaleString("en-US"), x + 14, y + 74, 16, "#ffe9bb");
  const mins = Math.floor(state.elapsed / 60);
  const secs = Math.floor(state.elapsed % 60);
  label(ctx, `TIME ${mins}:${String(secs).padStart(2, "0")}  PAR ${Math.floor(state.mission.par / 60)}:${String(state.mission.par % 60).padStart(2, "0")}`,
    x + 14, y + 97, 12.5, "#cfe0f2", "left", 600);
  const bar = (by, frac, colour, caption) => {
    label(ctx, caption, x + 14, by, 10.5, "#9fd0ee", "left", 700);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    roundRect(ctx, x + 58, by - 5, w - 74, 10, 5); ctx.fill();
    ctx.fillStyle = colour;
    roundRect(ctx, x + 58, by - 5, Math.max(0, (w - 74) * clamp(frac, 0, 1)), 10, 5); ctx.fill();
  };
  bar(y + 116, state.fuel / 120, state.fuel < 14 ? "#ff7a5c" : "#ffb35c", "FUEL");
  // Hull pips at the right edge of the scoreboard.
  label(ctx, "HULL", x + w - 14, y + 22, 10.5, "#9fd0ee", "right");
  label(ctx, Math.round(state.hull) + "%", x + w - 14, y + 40, 14,
    state.hull < 40 ? "#ff8a6a" : "#9fe8b0", "right", 800);
  if (state.combo >= 2) {
    label(ctx, `COMBO ×${state.combo}`, x + w - 14, y + 74, 14, "#ffd24a", "right", 800);
  }
}

// Flight-path marker and bank arc at screen centre.
function drawFlightPathMarker(ctx, width, height, state) {
  const cx = width / 2;
  const cy = height * 0.46 - state.pitch * height * 0.16;
  ctx.strokeStyle = "rgba(140,255,190,0.95)";
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 15, cy);
  ctx.moveTo(cx + 15, cy); ctx.lineTo(cx + 34, cy);
  ctx.moveTo(cx, cy - 24); ctx.lineTo(cx, cy - 15);
  ctx.stroke();
  // Bank ticks arc above the marker.
  const arcY = height * 0.30;
  ctx.strokeStyle = "rgba(220,238,255,0.55)";
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, arcY + 130, 130, Math.PI * 1.28, Math.PI * 1.72); ctx.stroke();
  for (const deg of [-60, -30, 0, 30, 60]) {
    const a = -Math.PI / 2 + deg * DEG;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 122, arcY + 130 + Math.sin(a) * 122);
    ctx.lineTo(cx + Math.cos(a) * (deg === 0 ? 142 : 134), arcY + 130 + Math.sin(a) * (deg === 0 ? 142 : 134));
    ctx.stroke();
  }
  const bankA = -Math.PI / 2 - state.roll;
  ctx.fillStyle = "#ffd24a";
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(bankA) * 148, arcY + 130 + Math.sin(bankA) * 148);
  ctx.lineTo(cx + Math.cos(bankA + 0.07) * 132, arcY + 130 + Math.sin(bankA + 0.07) * 132);
  ctx.lineTo(cx + Math.cos(bankA - 0.07) * 132, arcY + 130 + Math.sin(bankA - 0.07) * 132);
  ctx.closePath();
  ctx.fill();
}

export function drawHud(ctx, width, height, state, cam, now) {
  drawScoreboard(ctx, width, state);
  drawCompass(ctx, width, state);
  drawTape(ctx, 18, height * 0.30, height * 0.34, knots(state), 20,
    (v) => String(v), "KT", "left");
  drawTape(ctx, width - 104, height * 0.30, height * 0.34, feet(state), 500,
    (v) => v >= 1000 ? (v / 1000).toFixed(1) + "k" : String(v), "ALT FT", "right");
  drawFlightPathMarker(ctx, width, height, state);
  if (state.phase === "flying") drawObjective(ctx, width, height, state, cam, now);
  // Controls reminder, top right.
  const cw = 252;
  panelBox(ctx, width - cw - 18, 16, cw, 74, 0.5);
  label(ctx, "Arrow keys pitch & bank (A/D too)", width - cw - 4, 34, 12.5, "#e8f2ff", "left", 600);
  label(ctx, "W/S throttle · B brake · C camera", width - cw - 4, 54, 12.5, "#e8f2ff", "left", 600);
  label(ctx, "hold mouse to steer · R restart", width - cw - 4, 74, 12.5, "#e8f2ff", "left", 600);
  // Transient message and warnings.
  if (state.message && now < state.messageUntil) {
    const text = state.message;
    ctx.font = "800 21px \"Trebuchet MS\", Verdana, sans-serif";
    const tw = ctx.measureText(text).width + 44;
    panelBox(ctx, width / 2 - tw / 2, height * 0.155, tw, 42, 0.72);
    label(ctx, text, width / 2, height * 0.155 + 22, 21, "#ffe9bb", "center", 800);
  }
  if (state.warning && state.phase === "flying" && Math.floor(now * 2.4) % 2 === 0) {
    ctx.font = "900 26px \"Trebuchet MS\", Verdana, sans-serif";
    const tw = ctx.measureText(state.warning).width + 48;
    ctx.fillStyle = "rgba(140,24,16,0.88)";
    roundRect(ctx, width / 2 - tw / 2, height * 0.225, tw, 46, 10);
    ctx.fill();
    ctx.strokeStyle = "#ffb09a"; ctx.lineWidth = 2; ctx.stroke();
    label(ctx, "⚠ " + state.warning, width / 2, height * 0.225 + 24, 25, "#ffe4d6", "center", 900);
  }
  drawInstrumentPanel(ctx, width, height, state);
}

// Title screen over the live coast: masthead, mission cards, controls.
export function drawTitle(ctx, width, height, state, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, "rgba(16,8,34,0.42)");
  grad.addColorStop(0.55, "rgba(16,8,34,0.08)");
  grad.addColorStop(1, "rgba(16,8,34,0.55)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = "center";
  ctx.font = "700 17px Georgia, serif";
  ctx.fillStyle = "#ffd9a0";
  ctx.fillText("✦  PORT EMBER AIR MAIL  ✦", width / 2, height * 0.085);
  ctx.font = "900 74px Georgia, 'Times New Roman', serif";
  ctx.shadowColor = "rgba(20,6,30,0.75)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  const titleGrad = ctx.createLinearGradient(0, height * 0.10, 0, height * 0.21);
  titleGrad.addColorStop(0, "#fff6e0");
  titleGrad.addColorStop(0.6, "#ffd9a0");
  titleGrad.addColorStop(1, "#ff9a5c");
  ctx.fillStyle = titleGrad;
  ctx.fillText("Ember Coast Courier", width / 2, height * 0.185);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.font = "italic 600 20px Georgia, serif";
  ctx.fillStyle = "#ffe9bb";
  ctx.fillText("Thread the glowing gates, mind your fuel, and bring the mail home before dark.",
    width / 2, height * 0.232);

  // Mission cards.
  const cardW = Math.min(330, width * 0.29), cardH = 118;
  const gap = 22;
  const totalW = cardW * 3 + gap * 2;
  const y = height * 0.655;
  MISSIONS.forEach((mission, i) => {
    const x = width / 2 - totalW / 2 + i * (cardW + gap);
    const chosen = i === state.missionIndex;
    panelBox(ctx, x, y, cardW, cardH, chosen ? 0.88 : 0.66);
    if (chosen) {
      ctx.strokeStyle = "#ffd24a";
      ctx.lineWidth = 3;
      roundRect(ctx, x, y, cardW, cardH, 12);
      ctx.stroke();
    }
    label(ctx, mission.title, x + cardW / 2, y + 28, 19,
      chosen ? "#ffd24a" : "#ffe9bb", "center", 900);
    ctx.font = "600 13.5px \"Trebuchet MS\", Verdana, sans-serif";
    ctx.fillStyle = "#d8e6f8";
    wrapText(ctx, mission.brief, x + cardW / 2, y + 56, cardW - 30, 18);
    label(ctx, `${mission.rings.length} gates · fuel ${mission.fuel}%`,
      x + cardW / 2, y + cardH - 18, 12.5, "#9fd0ee", "center", 700);
  });
  const pulse = 0.72 + Math.sin(now * 3) * 0.28;
  ctx.globalAlpha = pulse;
  label(ctx, "Press 1 · 2 · 3 to choose — ENTER or click to fly",
    width / 2, y + cardH + 38, 19, "#ffffff", "center", 800);
  ctx.globalAlpha = 1;
  label(ctx, "Arrows pitch & bank · W/S throttle · B brake · C cockpit/chase · P pause · M mute",
    width / 2, y + cardH + 66, 14.5, "#cfe0f2", "center", 600);
}

function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "", lines = [];
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxWidth && line) {
      lines.push(line.trim());
      line = "";
    }
    line += word + " ";
  }
  lines.push(line.trim());
  lines.forEach((l, i) => ctx.fillText(l, cx, y + i * lineHeight));
}

// Debrief after landing or crashing, with the score breakdown.
export function drawDebrief(ctx, width, height, state) {
  ctx.fillStyle = "rgba(10,8,26,0.55)";
  ctx.fillRect(0, 0, width, height);
  const w = Math.min(560, width * 0.8), h = 348;
  const x = width / 2 - w / 2, y = height / 2 - h / 2 - 30;
  panelBox(ctx, x, y, w, h, 0.92);
  const landed = state.phase === "landed";
  label(ctx, landed ? "✉  MAIL DELIVERED" : "✕  SORTIE LOST",
    width / 2, y + 52, 36, landed ? "#7dffb0" : "#ff9a7a", "center", 900);
  label(ctx, landed
    ? (state.touchedDown?.gatesDone ? "Every gate threaded and home on RWY 36." : "Down safe, though gates were left glowing.")
    : (state.crashReason || "The coast wins this round."),
    width / 2, y + 92, 16, "#e8f2ff", "center", 600);
  const rows = [
    ["Gates threaded", `${state.ringsTaken} / ${state.mission.rings.length}`],
    ["Best combo", "×" + Math.max(1, state.bestCombo)],
    ["Flight time", `${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, "0")}`],
    ["Fuel remaining", Math.round(state.fuel) + "%"],
    ["Hull", Math.round(state.hull) + "%"],
  ];
  if (landed && state.touchedDown) {
    rows.push(["Time bonus", "+" + state.touchedDown.timeBonus]);
    rows.push(["Fuel bonus", "+" + state.touchedDown.fuelBonus]);
  }
  rows.forEach(([k, v], i) => {
    label(ctx, k, x + 64, y + 134 + i * 27, 15.5, "#cfe0f2", "left", 600);
    label(ctx, v, x + w - 64, y + 134 + i * 27, 15.5, "#ffe9bb", "right", 800);
  });
  label(ctx, "SCORE  " + state.score.toLocaleString("en-US"),
    width / 2, y + h - 58, 27, "#ffd24a", "center", 900);
  label(ctx, "ENTER fly again · 1/2/3 change mission · T title",
    width / 2, y + h - 24, 14, "#cfe0f2", "center", 600);
}

export function drawPaused(ctx, width, height) {
  ctx.fillStyle = "rgba(10,8,26,0.5)";
  ctx.fillRect(0, 0, width, height);
  label(ctx, "❚❚  PAUSED", width / 2, height * 0.42, 44, "#ffe9bb", "center", 900);
  label(ctx, "P or ENTER to resume · R restart · T title",
    width / 2, height * 0.42 + 46, 16, "#cfe0f2", "center", 600);
}
