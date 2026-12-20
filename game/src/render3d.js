// render3d.js — the Ember Coast painted as a low-poly 3D scene on a 2D canvas.
// A heightfield mesh sampled from world.js, projected through a chase/cockpit
// camera and painter-sorted, with gradient sky, sun glow, drifting cloud
// billboards, the lit harbour town, the marked runway and glowing gate rings.
// Three palettes (day / dusk / night) re-light the same coast per mission.

import { BUILDINGS, CLOUDS, RUNWAY, terrainHeight } from "./world.js";
import { DEG, headingVector } from "./flight.js";

export const PALETTES = {
  day: {
    sky: ["#2e6fd8", "#6fb3ec", "#cfeaf7", "#fdf3d8"],
    horizon: [207, 234, 247], sun: "#fff6d8", sunAzimuth: 215, sunHeight: 0.62,
    fog: 9000, cloud: "255,255,255", cloudShade: "196,216,238",
    waterDeep: [16, 84, 138], waterShallow: [52, 168, 188],
    sand: [238, 220, 168], grass: [96, 168, 84], forest: [46, 112, 64],
    rock: [128, 118, 112], snow: [246, 248, 250], ambient: 1.0, townGlow: 0.25,
  },
  dusk: {
    sky: ["#2b1b4d", "#7a2e63", "#e2603f", "#ffb35c"],
    horizon: [255, 164, 96], sun: "#ffd9a0", sunAzimuth: 338, sunHeight: 0.10,
    fog: 7600, cloud: "255,196,168", cloudShade: "146,84,128",
    waterDeep: [24, 44, 92], waterShallow: [38, 110, 140],
    sand: [232, 186, 138], grass: [84, 128, 70], forest: [38, 84, 58],
    rock: [122, 96, 96], snow: [255, 224, 206], ambient: 0.92, townGlow: 0.85,
  },
  night: {
    sky: ["#040818", "#0a1638", "#17305e", "#2c4a72"],
    horizon: [44, 74, 114], sun: "#e8efff", sunAzimuth: 40, sunHeight: 0.48,
    fog: 6200, cloud: "120,140,190", cloudShade: "52,66,110",
    waterDeep: [6, 20, 48], waterShallow: [14, 52, 86],
    sand: [120, 112, 96], grass: [34, 70, 52], forest: [18, 48, 40],
    rock: [66, 68, 84], snow: [196, 210, 236], ambient: 0.8, townGlow: 1.0,
  },
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c, alpha = 1) =>
  `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;

// Camera basis from the plane's attitude. Chase sits behind and above the
// tail; cockpit sits at the pilot's eyes. Both look a little down the nose
// so the next gate and the horizon share the frame with the aircraft.
export function makeCamera(state, width, height) {
  const fwd = headingVector(state.heading, state.pitch * 0.82);
  const right = { x: Math.cos(state.heading), y: 0, z: -Math.sin(state.heading) };
  // up = fwd x right, so heading north with right=east gives up=+y.
  const up = {
    x: fwd.y * right.z - fwd.z * right.y,
    y: fwd.z * right.x - fwd.x * right.z,
    z: fwd.x * right.y - fwd.y * right.x,
  };
  const back = state.camera === "cockpit" ? -3 : 46;
  const lift = state.camera === "cockpit" ? 3.4 : 15;
  const pos = {
    x: state.x - fwd.x * back,
    y: state.y - fwd.y * back + lift,
    z: state.z - fwd.z * back,
  };
  const focal = height * 1.02;
  function project(x, y, z) {
    const dx = x - pos.x, dy = y - pos.y, dz = z - pos.z;
    const cz = dx * fwd.x + dy * fwd.y + dz * fwd.z;
    const cx = dx * right.x + dy * right.y + dz * right.z;
    const cy = dx * up.x + dy * up.y + dz * up.z;
    if (cz < 2) return null;
    return {
      x: width / 2 + (cx / cz) * focal,
      y: height * 0.46 - (cy / cz) * focal,
      depth: cz,
      scale: focal / cz,
    };
  }
  return { pos, fwd, right, up, focal, project, width, height };
}

function drawSky(ctx, cam, pal, now) {
  const { width, height } = cam;
  const grad = ctx.createLinearGradient(0, 0, 0, height * 0.78);
  grad.addColorStop(0, pal.sky[0]);
  grad.addColorStop(0.42, pal.sky[1]);
  grad.addColorStop(0.72, pal.sky[2]);
  grad.addColorStop(1, pal.sky[3]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Sun (or moon) disc with a halo, placed by palette azimuth.
  const az = pal.sunAzimuth * DEG;
  const sunPoint = cam.project(
    cam.pos.x + Math.sin(az) * 9000,
    cam.pos.y + pal.sunHeight * 5200,
    cam.pos.z + Math.cos(az) * 9000,
  );
  if (sunPoint) {
    const r = height * (pal.sunHeight < 0.2 ? 0.052 : 0.038);
    const halo = ctx.createRadialGradient(sunPoint.x, sunPoint.y, 0, sunPoint.x, sunPoint.y, r * 7);
    halo.addColorStop(0, "rgba(255,214,150,0.85)");
    halo.addColorStop(0.25, "rgba(255,170,100,0.35)");
    halo.addColorStop(1, "rgba(255,150,90,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(sunPoint.x - r * 7, sunPoint.y - r * 7, r * 14, r * 14);
    ctx.beginPath();
    ctx.arc(sunPoint.x, sunPoint.y, r, 0, Math.PI * 2);
    ctx.fillStyle = pal.sun;
    ctx.fill();
  }

  // Stars fade in for the night mail run.
  if (pal === PALETTES.night) {
    ctx.fillStyle = "rgba(230,238,255,0.9)";
    for (let i = 0; i < 170; i++) {
      const sx = ((i * 7919) % 1000) / 1000 * width;
      const sy = ((i * 104729) % 620) / 1000 * height;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(now * 0.7 + i * 1.7));
      ctx.globalAlpha = tw * (1 - sy / (height * 0.7));
      ctx.fillRect(sx, sy, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
    }
    ctx.globalAlpha = 1;
  }
}

// Terrain colour by height band, shaded by slope toward the sun.
function groundColour(h, slope, pal, sparkle) {
  let c;
  if (h < 0.5) c = mix(pal.waterDeep, pal.waterShallow, clamp((h + 46) / 47, 0, 1));
  else if (h < 10) c = mix(pal.sand, pal.grass, (h - 0.5) / 9.5);
  else if (h < 150) c = mix(pal.grass, pal.forest, (h - 10) / 140);
  else if (h < 360) c = mix(pal.forest, pal.rock, (h - 150) / 210);
  else c = mix(pal.rock, pal.snow, clamp((h - 360) / 240, 0, 1));
  const shade = clamp(0.72 + slope * 1.5, 0.45, 1.22) * pal.ambient;
  return [clamp(c[0] * shade + sparkle, 0, 255), clamp(c[1] * shade + sparkle, 0, 255),
          clamp(c[2] * shade + sparkle, 0, 255)];
}

function drawTerrain(ctx, cam, pal, state, now) {
  const step = 132;
  const half = 46; // 92x92 quads reaching ~6.1 km each way
  const originX = Math.round(cam.pos.x / step) * step;
  const originZ = Math.round(cam.pos.z / step) * step;
  const verts = [];
  for (let j = 0; j <= half * 2; j++) {
    const row = [];
    for (let i = 0; i <= half * 2; i++) {
      const x = originX + (i - half) * step;
      const z = originZ + (j - half) * step;
      const h = terrainHeight(x, z);
      row.push({ x, z, h, p: cam.project(x, Math.max(h, 0), z) });
    }
    verts.push(row);
  }
  const quads = [];
  for (let j = 0; j < half * 2; j++) {
    for (let i = 0; i < half * 2; i++) {
      const a = verts[j][i], b = verts[j][i + 1], c = verts[j + 1][i + 1], d = verts[j + 1][i];
      if (!a.p || !b.p || !c.p || !d.p) continue;
      const depth = (a.p.depth + b.p.depth + c.p.depth + d.p.depth) / 4;
      if (depth > pal.fog * 1.25) continue;
      quads.push({ a, b, c, d, depth });
    }
  }
  quads.sort((p, q) => q.depth - p.depth);
  for (const q of quads) {
    const hAvg = (q.a.h + q.b.h + q.c.h + q.d.h) / 4;
    // Slope facing the sun: height gradient along the sun azimuth.
    const sunAz = pal.sunAzimuth * DEG;
    const gradX = (q.b.h + q.c.h - q.a.h - q.d.h) / (2 * step);
    const gradZ = (q.d.h + q.c.h - q.a.h - q.b.h) / (2 * step);
    const slope = -(gradX * Math.sin(sunAz) + gradZ * Math.cos(sunAz));
    let sparkle = 0;
    if (hAvg < 0.5) {
      // Sun glitter path on the water, animated by a travelling hash.
      const hash = Math.sin(q.a.x * 0.11 + q.a.z * 0.13 + now * 2.2) *
                   Math.sin(q.a.x * 0.031 - now * 1.3);
      sparkle = hash > 0.86 ? (hash - 0.86) * 320 * pal.ambient : 0;
    }
    let colour = groundColour(hAvg, slope, pal, sparkle);
    if (hAvg > 9 && hAvg < 95) {
      // Patchwork fields on the lowlands: each farm block its own crop tone.
      const fx = Math.floor(q.a.x / 430), fz = Math.floor(q.a.z / 430);
      const crop = Math.abs(Math.sin(fx * 41.3 + fz * 97.7) * 24634.6) % 1;
      const field = crop < 0.34 ? [196, 172, 96] : crop < 0.67 ? [110, 164, 78] : [74, 132, 66];
      colour = mix(colour, field.map((v) => v * pal.ambient), 0.42);
    }
    const fogT = clamp((q.depth - pal.fog * 0.35) / (pal.fog * 0.85), 0, 0.92);
    colour = mix(colour, pal.horizon, fogT);
    ctx.beginPath();
    ctx.moveTo(q.a.p.x, q.a.p.y);
    ctx.lineTo(q.b.p.x, q.b.p.y);
    ctx.lineTo(q.c.p.x, q.c.p.y);
    ctx.lineTo(q.d.p.x, q.d.p.y);
    ctx.closePath();
    ctx.fillStyle = css(colour);
    ctx.fill();
    // Hairline in the same colour hides seams between quads.
    ctx.strokeStyle = css(colour);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

// Pine forest: deterministic cones on green slopes near the camera.
function drawPines(ctx, cam, pal, state) {
  const cell = 95;
  const range = 2400;
  const x0 = Math.floor((state.x - range) / cell), x1 = Math.floor((state.x + range) / cell);
  const z0 = Math.floor((state.z - range) / cell), z1 = Math.floor((state.z + range) / cell);
  const trees = [];
  for (let gx = x0; gx <= x1; gx++) {
    for (let gz = z0; gz <= z1; gz++) {
      const hash = Math.abs(Math.sin(gx * 127.1 + gz * 311.7) * 43758.5453) % 1;
      if (hash > 0.42) continue;
      const x = gx * cell + hash * 70, z = gz * cell + ((hash * 977) % 1) * 70;
      const h = terrainHeight(x, z);
      if (h < 14 || h > 300) continue;
      if (Math.abs(x) < 200 && Math.abs(z) < 800) continue; // keep the strip clear
      const p = cam.project(x, h, z);
      if (p && p.depth > 60 && p.depth < range) trees.push({ p, hash });
    }
  }
  trees.sort((a, b) => b.p.depth - a.p.depth);
  for (const t of trees) {
    const hgt = clamp(t.p.scale * (15 + t.hash * 12), 2, 90);
    const wid = hgt * 0.36;
    const fogT = clamp(t.p.depth / 2600, 0, 0.8);
    ctx.fillStyle = css(mix([24, 74, 46], pal.horizon, fogT), 0.96);
    ctx.beginPath();
    ctx.moveTo(t.p.x, t.p.y - hgt);
    ctx.lineTo(t.p.x - wid, t.p.y);
    ctx.lineTo(t.p.x + wid, t.p.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = css(mix([16, 54, 34], pal.horizon, fogT), 0.96);
    ctx.beginPath();
    ctx.moveTo(t.p.x, t.p.y - hgt * 1.22);
    ctx.lineTo(t.p.x - wid * 0.66, t.p.y - hgt * 0.42);
    ctx.lineTo(t.p.x + wid * 0.66, t.p.y - hgt * 0.42);
    ctx.closePath();
    ctx.fill();
  }
}

// Harbour town: simple extruded blocks with lit windows and a lighthouse beam.
function drawTown(ctx, cam, pal, now) {
  const drawn = [];
  for (const b of BUILDINGS) {
    const base = terrainHeight(b.x, b.z);
    const centre = cam.project(b.x, base + b.h / 2, b.z);
    if (!centre || centre.depth > 5200 || centre.depth < 30) continue;
    drawn.push({ b, base, depth: centre.depth });
  }
  drawn.sort((a, b2) => b2.depth - a.depth);
  for (const { b, base } of drawn) {
    const hw = b.w / 2, hd = b.d / 2;
    const corners = [
      [-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd],
    ].map(([dx, dz]) => ({
      ground: cam.project(b.x + dx, base, b.z + dz),
      roof: cam.project(b.x + dx, base + b.h, b.z + dz),
    }));
    if (corners.some((c) => !c.ground || !c.roof)) continue;
    const wallBase = b.lighthouse ? [238, 232, 224] :
      b.hue < 0.3 ? mix([226, 214, 196], [206, 188, 168], b.hue * 3) :
      b.hue < 0.65 ? mix([198, 158, 128], [176, 138, 116], b.hue) :
      mix([158, 146, 164], [132, 128, 150], b.hue);
    const fogT = clamp(corners[0].roof.depth / 5200, 0, 0.75);
    for (let i = 0; i < 4; i++) {
      const a = corners[i], c = corners[(i + 1) % 4];
      const shade = [0.62, 0.85, 1.0, 0.74][i] * pal.ambient;
      ctx.beginPath();
      ctx.moveTo(a.ground.x, a.ground.y);
      ctx.lineTo(c.ground.x, c.ground.y);
      ctx.lineTo(c.roof.x, c.roof.y);
      ctx.lineTo(a.roof.x, a.roof.y);
      ctx.closePath();
      ctx.fillStyle = css(mix(
        [wallBase[0] * shade, wallBase[1] * shade, wallBase[2] * shade],
        pal.horizon, fogT));
      ctx.fill();
    }
    // Roof slab.
    ctx.beginPath();
    corners.forEach((c, i) => i === 0 ? ctx.moveTo(c.roof.x, c.roof.y) : ctx.lineTo(c.roof.x, c.roof.y));
    ctx.closePath();
    ctx.fillStyle = css(mix(b.lighthouse ? [196, 60, 48] : [96, 70, 72], pal.horizon, fogT));
    ctx.fill();
    if (b.lighthouse) {
      // Red band and the rotating beam.
      const mid = cam.project(b.x, base + b.h * 0.62, b.z);
      const top = cam.project(b.x, base + b.h, b.z);
      if (mid && top) {
        ctx.strokeStyle = "rgba(204,64,52,0.95)";
        ctx.lineWidth = Math.max(2, top.scale * 9);
        ctx.beginPath(); ctx.moveTo(mid.x, mid.y); ctx.lineTo(top.x, top.y); ctx.stroke();
        const beamA = now * 0.5;
        const beamEnd = cam.project(b.x + Math.sin(beamA) * 1500, base + b.h - 60, b.z + Math.cos(beamA) * 1500);
        if (beamEnd && pal.townGlow > 0.4) {
          const g = ctx.createLinearGradient(top.x, top.y, beamEnd.x, beamEnd.y);
          g.addColorStop(0, "rgba(255,240,190,0.5)");
          g.addColorStop(1, "rgba(255,240,190,0)");
          ctx.strokeStyle = g;
          ctx.lineWidth = Math.max(3, top.scale * 14);
          ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(beamEnd.x, beamEnd.y); ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(top.x, top.y, Math.max(2.5, top.scale * 5), 0, Math.PI * 2);
        ctx.fillStyle = "#fff3c4";
        ctx.fill();
      }
      continue;
    }
    // Lit windows on the two camera-facing walls when close enough to read.
    if (corners[0].roof.depth < 2600 && pal.townGlow > 0.2) {
      ctx.fillStyle = `rgba(255,205,120,${0.35 + pal.townGlow * 0.6})`;
      const rows = Math.max(2, Math.floor(b.h / 16));
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < 3; col++) {
          const lit = Math.abs(Math.sin(b.seed * 13.7 + r * 7.1 + col * 3.3)) > 0.42;
          if (!lit) continue;
          const wx = b.x - hw + (col + 0.5) * (b.w / 3);
          const wy = base + 8 + r * 15;
          const p = cam.project(wx, wy, b.z - hd - 0.5);
          if (p) {
            const s = clamp(p.scale * 3.4, 1, 7);
            ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s * 1.3);
          }
        }
      }
    }
  }
}

// The runway: asphalt strip in segments (so perspective clips cleanly),
// threshold bars, centreline dashes, edge lights and PAPI lamps.
function drawRunway(ctx, cam, pal, now) {
  const y = RUNWAY.elevation + 0.6;
  const seg = 16;
  const quad = (x0, z0, x1, z1, fill) => {
    const pts = [
      cam.project(x0, y, z0), cam.project(x1, y, z0),
      cam.project(x1, y, z1), cam.project(x0, y, z1),
    ];
    if (pts.some((p) => !p)) return;
    ctx.beginPath();
    pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  for (let i = 0; i < seg; i++) {
    const z0 = RUNWAY.zNear + (RUNWAY.zFar - RUNWAY.zNear) * i / seg;
    const z1 = RUNWAY.zNear + (RUNWAY.zFar - RUNWAY.zNear) * (i + 1) / seg;
    quad(-RUNWAY.halfWidth, z0, RUNWAY.halfWidth, z1,
      css(mix([52, 54, 62], pal.horizon, 0.12)));
    quad(-RUNWAY.halfWidth - 7, z0, -RUNWAY.halfWidth, z1, "rgba(240,240,235,0.85)");
    quad(RUNWAY.halfWidth, z0, RUNWAY.halfWidth + 7, z1, "rgba(240,240,235,0.85)");
  }
  // Centreline dashes and threshold piano keys at both ends.
  for (let z = RUNWAY.zNear + 90; z < RUNWAY.zFar - 70; z += 92) {
    quad(-2.4, z, 2.4, z + 44, "rgba(250,250,246,0.95)");
  }
  for (const endZ of [RUNWAY.zNear + 26, RUNWAY.zFar - 74]) {
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      quad(i * 8.4 - 2.6, endZ, i * 8.4 + 2.6, endZ + 48, "rgba(250,250,246,0.95)");
    }
  }
  // Touchdown zone marks.
  for (const z of [RUNWAY.zNear + 190, RUNWAY.zNear + 300]) {
    quad(-17, z, -8, z + 52, "rgba(250,250,246,0.9)");
    quad(8, z, 17, z + 52, "rgba(250,250,246,0.9)");
  }
  // Edge lights: warm orbs that bloom as the light fails.
  const glow = 0.35 + pal.townGlow * 0.65;
  for (let z = RUNWAY.zNear; z <= RUNWAY.zFar; z += 88) {
    for (const side of [-1, 1]) {
      const p = cam.project(side * (RUNWAY.halfWidth + 11), y + 2.5, z);
      if (!p || p.depth > 6000) continue;
      const r = clamp(p.scale * 2.6, 1.2, 7);
      const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.4);
      halo.addColorStop(0, `rgba(255,214,140,${glow})`);
      halo.addColorStop(1, "rgba(255,214,140,0)");
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = "#ffe9bb"; ctx.fill();
    }
  }
  // Approach strobes marching to the south threshold, flashing in sequence.
  for (let i = 1; i <= 6; i++) {
    const p = cam.project(0, y + 3, RUNWAY.zNear - i * 82);
    if (!p || p.depth > 6000) continue;
    const phase = (now * 1.6 - i * 0.16) % 1;
    const bright = phase < 0.12 ? 1 : 0.25;
    ctx.beginPath();
    ctx.arc(p.x, p.y, clamp(p.scale * 3, 1.4, 8), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${bright * glow})`;
    ctx.fill();
  }
}

// Gate rings: a glowing torus outline facing the route heading, a light
// pillar so it reads from kilometres away, and a chevron on the live gate.
function drawRings(ctx, cam, state, now) {
  const rings = state.mission.rings;
  const order = rings.map((ring, i) => {
    const p = cam.project(ring.x, ring.y, ring.z);
    return { ring, i, depth: p ? p.depth : -1 };
  }).filter((r) => r.depth > 0).sort((a, b) => b.depth - a.depth);

  for (const { ring, i } of order) {
    const live = i === state.ringIndex;
    const done = i < state.ringIndex;
    const colour = done ? "120,255,170" : live ? "255,196,64" : "64,224,208";
    const alpha = done ? 0.35 : live ? 0.98 : 0.62;
    const hdg = ring.headingDeg * DEG;
    const right = { x: Math.cos(hdg), z: -Math.sin(hdg) };
    const pulse = live ? 1 + Math.sin(now * 3.2) * 0.035 : 1;
    const pts = [];
    for (let s = 0; s <= 44; s++) {
      const a = s / 44 * Math.PI * 2;
      const px = ring.x + right.x * Math.cos(a) * ring.radius * pulse;
      const pz = ring.z + right.z * Math.cos(a) * ring.radius * pulse;
      const py = ring.y + Math.sin(a) * ring.radius * pulse;
      pts.push(cam.project(px, py, pz));
    }
    if (pts.some((p) => !p)) continue;
    const centre = cam.project(ring.x, ring.y, ring.z);
    // Light pillar to the ground/water below.
    const foot = cam.project(ring.x, Math.max(terrainHeight(ring.x, ring.z), 0), ring.z);
    if (foot && centre && !done) {
      const g = ctx.createLinearGradient(centre.x, centre.y, foot.x, foot.y);
      g.addColorStop(0, `rgba(${colour},${0.34 * alpha})`);
      g.addColorStop(1, `rgba(${colour},0)`);
      ctx.strokeStyle = g;
      ctx.lineWidth = clamp(centre.scale * 7, 2, 26);
      ctx.beginPath(); ctx.moveTo(centre.x, centre.y); ctx.lineTo(foot.x, foot.y); ctx.stroke();
    }
    ctx.beginPath();
    pts.forEach((p, s) => s === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.strokeStyle = `rgba(${colour},${alpha * 0.32})`;
    ctx.lineWidth = clamp(centre.scale * 13, 3, 44);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${colour},${alpha})`;
    ctx.lineWidth = clamp(centre.scale * 4.6, 1.6, 17);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.85})`;
    ctx.lineWidth = clamp(centre.scale * 1.5, 0.8, 5);
    ctx.stroke();
    // Segment lamps around the rim.
    for (let s = 0; s < 12; s++) {
      const p = pts[Math.floor(s * 44 / 12)];
      ctx.beginPath();
      ctx.arc(p.x, p.y, clamp(centre.scale * 2.6, 1.2, 7), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,244,214,${alpha})`;
      ctx.fill();
    }
    if (live && centre) {
      // Bouncing chevron above the live gate.
      const bob = Math.sin(now * 3.2) * centre.scale * 6;
      const cy = centre.y - ring.radius * centre.scale - 26 + bob;
      const s = clamp(centre.scale * 15, 9, 30);
      ctx.beginPath();
      ctx.moveTo(centre.x - s, cy - s * 0.6);
      ctx.lineTo(centre.x, cy + s * 0.55);
      ctx.lineTo(centre.x + s, cy - s * 0.6);
      ctx.strokeStyle = "rgba(255,210,90,0.98)";
      ctx.lineWidth = Math.max(3, s * 0.24);
      ctx.lineCap = "round";
      ctx.stroke();
    }
  }
}

// Cloud billboards: stacked soft puffs, sunlit tops over shaded bellies.
function drawClouds(ctx, cam, pal, now) {
  const drift = (now * 14) % 14000;
  const items = [];
  for (const cloud of CLOUDS) {
    let x = cloud.x + drift;
    if (x > 7000) x -= 14000;
    const p = cam.project(x, cloud.y, cloud.z);
    if (p && p.depth > 240 && p.depth < 11000) items.push({ cloud, p });
  }
  items.sort((a, b) => b.p.depth - a.p.depth);
  for (const { cloud, p } of items) {
    const baseR = cloud.r * p.scale;
    if (baseR < 4) continue;
    const fogT = clamp(p.depth / 11000, 0, 0.72);
    for (let i = 0; i < cloud.puffs; i++) {
      const off = (i - (cloud.puffs - 1) / 2) * baseR * 0.52;
      const wob = Math.sin(cloud.seed + i * 2.4) * baseR * 0.16;
      const r = baseR * (0.52 - Math.abs(i - (cloud.puffs - 1) / 2) * 0.07);
      const px = p.x + off, py = p.y + wob;
      const g = ctx.createRadialGradient(px, py - r * 0.35, r * 0.1, px, py, r);
      g.addColorStop(0, `rgba(${pal.cloud},${0.52 - fogT * 0.3})`);
      g.addColorStop(0.62, `rgba(${pal.cloud},${0.30 - fogT * 0.18})`);
      g.addColorStop(1, `rgba(${pal.cloudShade},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(px, py, r * 1.5, r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// A few gulls wheeling over the harbour for life.
function drawGulls(ctx, cam, now) {
  ctx.strokeStyle = "rgba(30,34,52,0.75)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const a = now * 0.14 + i * 0.9;
    const x = 420 + Math.cos(a) * (300 + i * 55);
    const z = -500 + Math.sin(a) * (300 + i * 55);
    const y = 190 + Math.sin(now * 0.8 + i * 2.1) * 26;
    const p = cam.project(x, y, z);
    if (!p || p.depth > 3200 || p.depth < 60) continue;
    const s = clamp(p.scale * 7, 2.5, 15);
    const flap = Math.sin(now * 7 + i * 1.9) * s * 0.55;
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y - flap);
    ctx.quadraticCurveTo(p.x - s * 0.3, p.y + s * 0.25, p.x, p.y);
    ctx.quadraticCurveTo(p.x + s * 0.3, p.y + s * 0.25, p.x + s, p.y - flap);
    ctx.stroke();
  }
}

// Paint the whole world; returns the camera so the aircraft and HUD can
// place themselves in the same projection.
export function drawScene(ctx, width, height, state, now) {
  const pal = PALETTES[state.mission.palette];
  const cam = makeCamera(state, width, height);
  drawSky(ctx, cam, pal, now);
  drawTerrain(ctx, cam, pal, state, now);
  drawPines(ctx, cam, pal, state);
  drawTown(ctx, cam, pal, now);
  drawRunway(ctx, cam, pal, now);
  drawRings(ctx, cam, state, now);
  drawGulls(ctx, cam, now);
  drawClouds(ctx, cam, pal, now);
  // Warm vignette to seat the frame.
  const v = ctx.createRadialGradient(
    width / 2, height / 2, Math.min(width, height) * 0.42,
    width / 2, height / 2, Math.max(width, height) * 0.78);
  v.addColorStop(0, "rgba(10,6,24,0)");
  v.addColorStop(1, "rgba(10,6,24,0.34)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, width, height);
  return cam;
}
