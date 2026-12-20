// aircraft.js — the courier plane herself, "Ember-7": a cream-and-crimson
// high-wing mailplane drawn as layered vector shapes from behind (chase view)
// or as nose, glareshield and canopy frame from the pilot's seat (cockpit).
// Bank, pitch, prop blur, nav lights and exhaust all follow the flight state.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Chase view: the whole aircraft in frame, rolled with the bank.
export function drawAircraft(ctx, width, height, state, now) {
  if (state.camera === "cockpit") return drawCockpitFrame(ctx, width, height, state, now);
  const cx = width / 2;
  const cy = height * 0.615 - state.pitch * height * 0.10;
  const s = Math.min(width, height) / 720; // unit scale for the airframe
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-state.roll * 0.92);
  ctx.scale(s, s);

  // Soft shadow-glow under the airframe to lift it off the terrain.
  const glow = ctx.createRadialGradient(0, 26, 10, 0, 26, 260);
  glow.addColorStop(0, "rgba(20,10,30,0.30)");
  glow.addColorStop(1, "rgba(20,10,30,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(-270, -120, 540, 330);

  drawWing(ctx, state, now);
  drawTail(ctx, state);
  drawFuselage(ctx, state, now);
  drawPropeller(ctx, state);
  drawNavLights(ctx, state, now);
  ctx.restore();
}

// The long tapered wing with crimson tips, aileron lines and struts.
function drawWing(ctx, state, now) {
  const flex = Math.sin(now * 9) * 1.6 + Math.abs(state.roll) * 7;
  for (const side of [-1, 1]) {
    const tipX = side * 252, tipY = -34 - flex;
    const wingGrad = ctx.createLinearGradient(0, -52, 0, -6);
    wingGrad.addColorStop(0, "#fff3dc");
    wingGrad.addColorStop(0.55, "#f2d9ae");
    wingGrad.addColorStop(1, "#c99e6b");
    ctx.beginPath();
    ctx.moveTo(side * 26, -50);
    ctx.lineTo(tipX, tipY - 9);
    ctx.quadraticCurveTo(side * 268, tipY + 2, tipX, tipY + 13);
    ctx.lineTo(side * 30, -8);
    ctx.closePath();
    ctx.fillStyle = wingGrad;
    ctx.fill();
    ctx.strokeStyle = "rgba(90,52,28,0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Crimson tip cap and mail stripe.
    ctx.beginPath();
    ctx.moveTo(side * 206, tipY - 7);
    ctx.lineTo(tipX, tipY - 9);
    ctx.quadraticCurveTo(side * 268, tipY + 2, tipX, tipY + 13);
    ctx.lineTo(side * 208, tipY + 15);
    ctx.closePath();
    ctx.fillStyle = "#b8332c";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(side * 196, tipY - 6);
    ctx.lineTo(side * 202, tipY - 6);
    ctx.lineTo(side * 204, tipY + 15);
    ctx.lineTo(side * 198, tipY + 15);
    ctx.closePath();
    ctx.fillStyle = "#274b73";
    ctx.fill();
    // Aileron hinge line and rib stitching.
    ctx.strokeStyle = "rgba(110,72,40,0.5)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(side * 120, -26 - flex * 0.5);
    ctx.lineTo(side * 238, tipY + 6);
    ctx.stroke();
    for (let i = 1; i <= 5; i++) {
      const rx = side * (52 + i * 36);
      ctx.beginPath();
      ctx.moveTo(rx, -46 + i * 2.2 - flex * i / 6);
      ctx.lineTo(rx + side * 4, -14 + i * 1.4 - flex * i / 6);
      ctx.stroke();
    }
    // Lift struts down to the fuselage.
    ctx.strokeStyle = "#7a4a2c";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(side * 118, -20 - flex * 0.45);
    ctx.lineTo(side * 30, 34);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * 150, -24 - flex * 0.6);
    ctx.lineTo(side * 34, 30);
    ctx.stroke();
    // Registration letters on the right wing.
    if (side === 1) {
      ctx.save();
      ctx.translate(150, -30 - flex * 0.55);
      ctx.rotate(-0.035);
      ctx.font = "700 21px Georgia, serif";
      ctx.fillStyle = "rgba(39,75,115,0.9)";
      ctx.textAlign = "center";
      ctx.fillText("EMBER-7", 0, 0);
      ctx.restore();
    }
  }
}

// Tail feathers: fin with the company sunburst, stabilisers and rudder line.
function drawTail(ctx, state) {
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 14, 66);
    ctx.lineTo(side * 96, 52);
    ctx.quadraticCurveTo(side * 104, 60, side * 94, 68);
    ctx.lineTo(side * 16, 84);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 50, 0, 86);
    g.addColorStop(0, "#f7e3bc");
    g.addColorStop(1, "#caa06e");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(90,52,28,0.5)";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * 76, 56);
    ctx.lineTo(side * 96, 52);
    ctx.quadraticCurveTo(side * 104, 60, side * 94, 68);
    ctx.lineTo(side * 76, 70);
    ctx.closePath();
    ctx.fillStyle = "#b8332c";
    ctx.fill();
  }
  // Fin rising toward the viewer (we see it from behind-above).
  ctx.beginPath();
  ctx.moveTo(-13, 88);
  ctx.quadraticCurveTo(-16, 26, -6, -2);
  ctx.quadraticCurveTo(0, -12, 7, -2);
  ctx.quadraticCurveTo(16, 28, 13, 88);
  ctx.closePath();
  const fin = ctx.createLinearGradient(-14, 0, 14, 0);
  fin.addColorStop(0, "#8e2721");
  fin.addColorStop(0.5, "#c9402f");
  fin.addColorStop(1, "#8e2721");
  ctx.fillStyle = fin;
  ctx.fill();
  ctx.strokeStyle = "rgba(70,20,16,0.6)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Sunburst roundel on the fin.
  ctx.beginPath();
  ctx.arc(0, 34, 10.5, 0, Math.PI * 2);
  ctx.fillStyle = "#ffb35c";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 34, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = "#fff3dc";
  ctx.fill();
}

// Fuselage from tail cone to cowling, canopy glass and cheatline.
function drawFuselage(ctx, state, now) {
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, "#b98d5c");
  body.addColorStop(0.28, "#f6e2ba");
  body.addColorStop(0.5, "#fff6e0");
  body.addColorStop(0.72, "#f2d5a4");
  body.addColorStop(1, "#a87c4e");
  ctx.beginPath();
  ctx.moveTo(0, 104);                       // tail tip nearest the camera
  ctx.quadraticCurveTo(-30, 78, -38, 34);
  ctx.quadraticCurveTo(-46, -18, -34, -58);
  ctx.quadraticCurveTo(-24, -88, 0, -92);  // cowling top
  ctx.quadraticCurveTo(24, -88, 34, -58);
  ctx.quadraticCurveTo(46, -18, 38, 34);
  ctx.quadraticCurveTo(30, 78, 0, 104);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "rgba(90,52,28,0.55)";
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Crimson cheatlines sweeping to the tail.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 33, -52);
    ctx.quadraticCurveTo(side * 42, 6, side * 20, 72);
    ctx.lineTo(side * 12, 66);
    ctx.quadraticCurveTo(side * 30, 2, side * 24, -50);
    ctx.closePath();
    ctx.fillStyle = "#b8332c";
    ctx.fill();
  }

  // Canopy: deep glass with a sunset glint and the pilot's silhouette.
  const glass = ctx.createLinearGradient(-26, -78, 26, -18);
  glass.addColorStop(0, "#9fd4e8");
  glass.addColorStop(0.35, "#2c5a7c");
  glass.addColorStop(0.75, "#16324c");
  glass.addColorStop(1, "#e88a4e");
  ctx.beginPath();
  ctx.moveTo(-25, -16);
  ctx.quadraticCurveTo(-28, -62, 0, -76);
  ctx.quadraticCurveTo(28, -62, 25, -16);
  ctx.quadraticCurveTo(0, -6, -25, -16);
  ctx.closePath();
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = "rgba(24,36,52,0.8)";
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Pilot head and shoulders inside.
  ctx.beginPath();
  ctx.arc(0, -34, 10, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(22,26,40,0.92)";
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -14, 15, 9, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  // Leather helmet stripe and goggle glint.
  ctx.beginPath();
  ctx.arc(0, -36, 10, Math.PI * 1.05, Math.PI * 1.95);
  ctx.strokeStyle = "#8a5a34";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-16, -66);
  ctx.quadraticCurveTo(-6, -74, 8, -72);
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.stroke();
  // Canopy frame mullions.
  ctx.strokeStyle = "rgba(24,36,52,0.65)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -76); ctx.lineTo(0, -10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-25, -38); ctx.quadraticCurveTo(0, -30, 25, -38); ctx.stroke();

  // Mail sacks strapped behind the canopy.
  ctx.beginPath();
  ctx.ellipse(0, 16, 24, 17, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#8a6a44";
  ctx.fill();
  ctx.strokeStyle = "rgba(70,48,24,0.7)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-24, 10); ctx.quadraticCurveTo(0, 22, 24, 10);
  ctx.moveTo(-22, 24); ctx.quadraticCurveTo(0, 34, 22, 24);
  ctx.strokeStyle = "#5c4023";
  ctx.stroke();
  ctx.font = "700 11px Georgia, serif";
  ctx.fillStyle = "#f7e3bc";
  ctx.textAlign = "center";
  ctx.fillText("MAIL", 0, 20);

  // Exhaust stubs with heat shimmer puffs when the throttle is open.
  if (state.throttle > 0.25 && state.phase === "flying") {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const t = ((now * 2.6 + i / 3) % 1);
        ctx.beginPath();
        ctx.arc(side * (34 + t * 16), -44 + t * 66, 3 + t * 9, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(240,230,220,${0.20 * (1 - t) * state.throttle})`;
        ctx.fill();
      }
    }
  }
  // Fixed landing gear with spats, trailing in the slipstream.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#6b4a2e";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(side * 26, 26);
    ctx.lineTo(side * 44, 62);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(side * 46, 72, 11, 17, side * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = "#274b73";
    ctx.fill();
    ctx.strokeStyle = "rgba(16,30,48,0.7)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(side * 46, 80, 8, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#1c1e24";
    ctx.fill();
  }
}

// Propeller: blurred disc, two ghost blades and a polished spinner.
function drawPropeller(ctx, state) {
  const spin = state.phase === "flying" ? 0.16 + state.throttle * 0.2 : 0.05;
  const disc = ctx.createRadialGradient(0, -88, 4, 0, -88, 74);
  disc.addColorStop(0, "rgba(230,225,215,0)");
  disc.addColorStop(0.78, `rgba(230,225,215,${spin})`);
  disc.addColorStop(0.97, `rgba(120,100,84,${spin + 0.14})`);
  disc.addColorStop(1, "rgba(120,100,84,0)");
  ctx.beginPath();
  ctx.ellipse(0, -88, 76, 30, 0, 0, Math.PI * 2);
  ctx.fillStyle = disc;
  ctx.fill();
  for (let i = 0; i < 2; i++) {
    const a = state.propAngle + i * Math.PI;
    ctx.save();
    ctx.translate(0, -88);
    ctx.rotate(Math.sin(a) * 0.32);
    ctx.scale(1, 0.4);
    ctx.beginPath();
    ctx.ellipse(0, -52, 7, 54, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(64,42,26,0.55)";
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.ellipse(0, -88, 11, 8, 0, 0, Math.PI * 2);
  const spinner = ctx.createRadialGradient(-3, -91, 1, 0, -88, 12);
  spinner.addColorStop(0, "#ffe9bb");
  spinner.addColorStop(1, "#b8332c");
  ctx.fillStyle = spinner;
  ctx.fill();
}

// Wingtip nav lights (red port, green starboard) and the tail strobe.
function drawNavLights(ctx, state, now) {
  const blink = (now % 1.4) < 0.12 ? 1 : 0.35;
  const lamp = (x, y, colour, strength) => {
    const halo = ctx.createRadialGradient(x, y, 0, x, y, 26);
    halo.addColorStop(0, colour.replace("A", String(0.75 * strength)));
    halo.addColorStop(1, colour.replace("A", "0"));
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = colour.replace("A", "1");
    ctx.fill();
  };
  lamp(-258, -30, "rgba(255,64,64,A)", 0.9);
  lamp(258, -30, "rgba(64,255,140,A)", 0.9);
  lamp(0, 102, "rgba(255,255,255,A)", blink);
}

// Cockpit view: cowling nose, glareshield and canopy pillars frame the world;
// the lit instrument panel itself is drawn by hud.js over the bottom.
function drawCockpitFrame(ctx, width, height, state, now) {
  const cx = width / 2;
  const horizonDip = state.pitch * height * 0.10;
  ctx.save();
  ctx.translate(cx, height * 0.665 - horizonDip);
  ctx.rotate(-state.roll * 0.55);
  const s = Math.min(width, height) / 780;
  ctx.scale(s, s);
  // Engine cowling stretching to the prop.
  const cowl = ctx.createLinearGradient(-150, 0, 150, 0);
  cowl.addColorStop(0, "#8a6238");
  cowl.addColorStop(0.5, "#f2d5a4");
  cowl.addColorStop(1, "#8a6238");
  ctx.beginPath();
  ctx.moveTo(-150, 210);
  ctx.quadraticCurveTo(-118, 30, -44, -64);
  ctx.quadraticCurveTo(0, -86, 44, -64);
  ctx.quadraticCurveTo(118, 30, 150, 210);
  ctx.closePath();
  ctx.fillStyle = cowl;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-58, 210);
  ctx.quadraticCurveTo(-40, 20, -13, -70);
  ctx.lineTo(13, -70);
  ctx.quadraticCurveTo(40, 20, 58, 210);
  ctx.closePath();
  ctx.fillStyle = "#b8332c";
  ctx.fill();
  // Prop arc over the nose.
  const spin = state.phase === "flying" ? 0.14 + state.throttle * 0.18 : 0.04;
  ctx.beginPath();
  ctx.ellipse(0, -78, 172, 64, 0, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(235,228,216,${spin * 0.55})`;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -78, 16, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#b8332c";
  ctx.fill();
  ctx.restore();

  // Canopy pillars and header rail, fixed to the pilot's head.
  ctx.fillStyle = "rgba(26,30,42,0.96)";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * width * 0.5, height);
    ctx.lineTo(cx + side * width * 0.405, height * 0.26);
    ctx.lineTo(cx + side * width * 0.378, height * 0.26);
    ctx.lineTo(cx + side * width * 0.462, height);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255,190,120,0.35)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillRect(0, 0, width, height * 0.045);
  ctx.fillStyle = "rgba(255,190,120,0.5)";
  ctx.fillRect(0, height * 0.045, width, 2);
  // Sun visor tabs either side of the header rail.
  ctx.fillStyle = "rgba(38,34,30,0.92)";
  for (const side of [-1, 1]) {
    roundRect(ctx, cx + side * width * 0.24 - width * 0.055, height * 0.045,
      width * 0.11, height * 0.032, 5);
    ctx.fill();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

export { clamp };
