// input.js — keyboard and mouse for the courier plane.
// Arrows (or A/D + arrow pitch) bank and climb, W/S work the throttle,
// the mouse steers gently when held, and single keys handle camera, pause,
// restart, mute and mission choice. Events are reported through callbacks so
// the simulation stays the single owner of game state.

export function createInput(canvas, hooks) {
  const keys = new Set();
  const mouse = { down: false, x: 0, y: 0 };

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(key);
    hooks.onKey(key);
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());

  canvas.addEventListener("pointerdown", (event) => {
    mouse.down = true;
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    hooks.onPointer();
  });
  window.addEventListener("pointerup", () => { mouse.down = false; });
  window.addEventListener("pointermove", (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
  });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    hooks.onWheel(event.deltaY < 0 ? 0.06 : -0.06);
  }, { passive: false });

  // The pilot's current intent, sampled once per simulation step.
  function sample(width, height) {
    let pitch = 0, roll = 0, throttleDelta = 0;
    if (keys.has("arrowup")) pitch += 1;      // pull back: climb
    if (keys.has("arrowdown")) pitch -= 1;    // push forward: dive
    if (keys.has("arrowleft") || keys.has("a")) roll -= 1;
    if (keys.has("arrowright") || keys.has("d")) roll += 1;
    if (keys.has("w") || keys.has("shift")) throttleDelta += 0.55;
    if (keys.has("s") || keys.has("control")) throttleDelta -= 0.55;
    if (mouse.down) {
      // Held mouse steers toward the cursor offset from screen centre.
      roll += clamp((mouse.x / width - 0.5) * 2.4, -1, 1);
      pitch += clamp((0.5 - mouse.y / height) * 2.2, -1, 1);
    }
    return {
      pitch: clamp(pitch, -1, 1),
      roll: clamp(roll, -1, 1),
      throttleDelta,
      brake: keys.has("b") || keys.has(" "),
    };
  }

  return { sample, keys };
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
