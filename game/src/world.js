// world.js — the Ember Coast archipelago: analytic island terrain, the home
// runway, the harbour town, clouds and the three courier missions' ring routes.
// Everything is a pure function of position, so the coast is identical every
// flight and the renderer can sample it anywhere without stored meshes.

// Island peaks: centre, radius and summit height in metres. The home island
// (first entry) carries the runway and the town of Port Ember.
export const ISLANDS = [
  { x: 0, z: 0, r: 1750, h: 210, name: "Port Ember" },
  { x: -2900, z: 2100, r: 1500, h: 640, name: "Cinder Peak" },
  { x: 3100, z: 2600, r: 1650, h: 520, name: "Lantern Isle" },
  { x: 2400, z: -2700, r: 1400, h: 430, name: "Gull Rock" },
  { x: -2600, z: -2500, r: 1550, h: 560, name: "Vesper Mount" },
  { x: 200, z: 4600, r: 1300, h: 380, name: "Far Bell" },
  { x: -4800, z: -200, r: 1200, h: 460, name: "Westwatch" },
  { x: 4900, z: 300, r: 1250, h: 350, name: "Eastwatch" },
  { x: 600, z: -4900, r: 1150, h: 300, name: "South Reef" },
];

// The home runway: a north-south strip on Port Ember, threshold to threshold.
export const RUNWAY = {
  x: 0, zNear: -620, zFar: 620, halfWidth: 34, elevation: 22,
  headingDeg: 0, name: "Port Ember RWY 36",
};

// Deterministic value noise from layered sines: cheap ridges that never repeat
// in an obvious grid and need no texture or seed table.
function ridgeNoise(x, z) {
  return (
    Math.sin(x * 0.0016 + Math.sin(z * 0.0011) * 2.1) * 0.42 +
    Math.sin(z * 0.0023 + Math.sin(x * 0.0019) * 1.7) * 0.31 +
    Math.sin((x + z) * 0.0041) * 0.17 +
    Math.sin((x - z) * 0.0073) * 0.10
  );
}

function smoothstep(a, b, t) {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
}

// Ground height in metres at (x, z); negative is seabed under the water.
export function terrainHeight(x, z) {
  let h = -46;
  for (const isle of ISLANDS) {
    const dx = x - isle.x, dz = z - isle.z;
    const d2 = dx * dx + dz * dz;
    const fall = Math.exp(-d2 / (isle.r * isle.r * 0.62));
    if (fall < 0.004) continue;
    const ridge = 1 + ridgeNoise(x, z) * 0.55 * Math.min(1, fall * 2.2);
    h += (isle.h + 46) * Math.pow(fall, 1.35) * ridge;
  }
  // Flatten the airfield plateau around the runway and the town apron.
  const stripX = smoothstep(430, 150, Math.abs(x - RUNWAY.x));
  const stripZ = smoothstep(1150, 760, Math.abs(z));
  const flat = stripX * stripZ;
  if (flat > 0) h = h * (1 - flat) + RUNWAY.elevation * flat;
  // The town terrace east of the strip.
  const town = smoothstep(620, 300, Math.hypot(x - 560, z + 120));
  if (town > 0) h = h * (1 - town * 0.85) + 30 * town * 0.85;
  return h;
}

// Surface kind for colouring and for crash/landing judgement.
export function surfaceAt(x, z) {
  if (Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth && z >= RUNWAY.zNear && z <= RUNWAY.zFar) {
    return "runway";
  }
  const h = terrainHeight(x, z);
  if (h < 1.5) return "water";
  if (h < 9) return "sand";
  return "land";
}

// Harbour town buildings: a deterministic scatter on the terrace, each with a
// footprint, height and warm window seed. Generated once at module load.
export const BUILDINGS = (() => {
  const out = [];
  let seed = 987654321;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 150; i++) {
    const x = 300 + rnd() * 620;
    const z = -640 + rnd() * 1180;
    if (Math.abs(x) < 190) continue;
    const tall = rnd();
    out.push({
      x, z,
      w: 22 + rnd() * 28,
      d: 22 + rnd() * 28,
      h: 13 + tall * tall * 46,
      seed: rnd() * 100,
      hue: rnd(),
    });
  }
  // The harbour lighthouse on the south point.
  out.push({ x: -240, z: -980, w: 15, d: 15, h: 54, seed: 7, hue: 0.5, lighthouse: true });
  return out;
})();

// Puffy cloud billboards drifting slowly east; positions wrap around the map.
export const CLOUDS = (() => {
  const out = [];
  let seed = 123456789;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 58; i++) {
    out.push({
      x: (rnd() - 0.5) * 13000,
      z: (rnd() - 0.5) * 13000,
      y: 780 + rnd() * 640,
      r: 150 + rnd() * 330,
      puffs: 4 + Math.floor(rnd() * 4),
      seed: rnd() * 20,
    });
  }
  return out;
})();

// A ring gate: centre, radius and the heading a clean pass flies through it.
function ring(x, y, z, headingDeg, radius = 62) {
  return { x, y, z, headingDeg, radius };
}

// The three sorties. Each is a route of glowing gates that ends back at the
// home runway; palette keys pick the time of day the renderer paints.
export const MISSIONS = [
  {
    id: "ring-run",
    title: "1 · Ring Run",
    brief: "Eight gates around the bay at golden hour, then land on RWY 36.",
    palette: "dusk",
    fuel: 100,
    par: 210,
    start: { x: 0, y: 330, z: -2100, headingDeg: 0, speed: 74 },
    rings: [
      ring(0, 340, -1250, 0), ring(650, 380, -350, 38), ring(1450, 430, 650, 62),
      ring(1500, 470, 1750, 8), ring(650, 520, 2650, -48), ring(-500, 500, 2750, -88),
      ring(-1350, 440, 1650, -140), ring(-950, 360, 350, 168),
    ],
  },
  {
    id: "canyon-courier",
    title: "2 · Canyon Courier",
    brief: "Low gates threading the peaks of Cinder and Vesper. Mind the rock.",
    palette: "day",
    fuel: 92,
    par: 240,
    start: { x: -600, y: 520, z: -1900, headingDeg: 318, speed: 82 },
    rings: [
      ring(-1400, 470, -1100, 315, 56), ring(-2150, 560, -150, 338, 56),
      ring(-2450, 720, 950, 352, 56), ring(-1750, 820, 1850, 58, 56),
      ring(-700, 760, 2350, 96, 56), ring(500, 700, 2150, 128, 56),
      ring(1350, 600, 1150, 168, 56), ring(900, 430, -150, 196, 56),
      ring(250, 330, -1050, 205, 56),
    ],
  },
  {
    id: "night-mail",
    title: "3 · Night Mail",
    brief: "The last post over a lit harbour. Gates glow; so does the strip.",
    palette: "night",
    fuel: 108,
    par: 225,
    start: { x: 900, y: 420, z: -2300, headingDeg: 338, speed: 76 },
    rings: [
      ring(350, 430, -1400, 342), ring(-450, 470, -650, 300),
      ring(-1250, 520, 250, 318), ring(-1100, 560, 1350, 28),
      ring(-150, 600, 2100, 78), ring(950, 560, 1950, 122),
      ring(1650, 480, 950, 172), ring(1150, 390, -250, 208),
    ],
  },
];
