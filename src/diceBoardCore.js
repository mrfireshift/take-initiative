// The dice board (TD-10 of the VTT's docs/STUDIO_TIRADADI.md, TD-D13 (a)): the dice thrown from the tray onto the map,
// where they roll in the map's coordinates and are as big as real dice beside a miniature. Pure: the geometry of the
// board, the throw read from the gesture, the box of invisible walls around it, and the roll's place in its record.
//
// The 3D scene keeps the tray's units (diceScene.js): a d20 is about 0.27 of them across. A real d20 is about 20 mm on
// a square of 25 mm, 0.8 of a square: a square is BOARD_SQUARE_UNITS of the scene. The world of the board is the map's
// pixels divided by the pixels of a scene unit: world x = map x / unit, world z = map y / unit.

export const BOARD_SQUARE_UNITS = 0.34;
// The walls stand this many squares from the middle of their box; the box leans ahead of the throw.
export const BOARD_HALF_SQUARES = 6;
// The throw's speed, in scene units a second (the tray's throws run at 1–2).
export const BOARD_MIN_SPEED = 1.2;
export const BOARD_MAX_SPEED = 7;
// The gesture's speed is read on its last 100 ms.
export const BOARD_GESTURE_MS = 100;
// «Tira» throws from this many squares above the bottom of the view, towards its middle.
export const BOARD_TRAY_THROW_SQUARES = 2.5;
export const BOARD_TRAY_THROW_SPEED = 4;
// The dice stay at rest with the total beside them for a while, then fade away.
export const BOARD_HOLD_MS = 4500;
export const BOARD_FADE_MS = 700;

const finite = (value) => typeof value === "number" && Number.isFinite(value);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const round = (value, digits = 4) => Math.round(value * 10 ** digits) / 10 ** digits;

// The map's pixels of one scene unit, for a scene of `dpi` pixels a square.
export function boardUnitPx(dpi) {
  return (finite(dpi) && dpi > 0 ? dpi : 150) / BOARD_SQUARE_UNITS;
}

// A point of the board (the page's CSS pixels) on the map, and back, with the host's view ({ x, y, scale }).
export function boardToMap(view, point) {
  return { x: (point.x - view.x) / view.scale, y: (point.y - view.y) / view.scale };
}

export function mapToBoard(view, point) {
  return { x: point.x * view.scale + view.x, y: point.y * view.scale + view.y };
}

// The orthographic camera that shows the world of the board exactly over the map: it looks straight down from above
// the world's origin; its frustum is the view, in scene units (camera up is the world's -z, the screen's up).
export function boardFrustum(view) {
  const unit = boardUnitPx(view.dpi);
  const corner = (x, y) => { const map = boardToMap(view, { x, y }); return { x: map.x / unit, z: map.y / unit }; };
  const topLeft = corner(0, 0);
  const bottomRight = corner(view.width, view.height);
  return { left: topLeft.x, right: bottomRight.x, top: -topLeft.z, bottom: -bottomRight.z };
}

// Whether a point of the map is in the view, `margin` pixels of the board inside its edges.
export function boardSeesPoint(view, point, margin = 0) {
  if (!view || !point || !finite(point.x) || !finite(point.y)) return false;
  const at = mapToBoard(view, point);
  return at.x >= margin && at.y >= margin && at.x <= view.width - margin && at.y <= view.height - margin;
}

// The throw read from the gesture: `samples` are points of the board ({ x, y, t } in CSS pixels and milliseconds), the
// last one where the dice were let go. The velocity is the pointer's on the last BOARD_GESTURE_MS, in scene units a
// second along the map (x, z), within BOARD_MIN_SPEED and BOARD_MAX_SPEED; a still pointer throws them gently up the
// screen. `origin` is where they are let go, on the map.
export function boardThrowFromGesture(samples, view) {
  const points = (Array.isArray(samples) ? samples : []).filter((sample) => sample && finite(sample.x) && finite(sample.y) && finite(sample.t));
  if (!points.length || !view) return null;
  const last = points.at(-1);
  const first = points.find((sample) => last.t - sample.t <= BOARD_GESTURE_MS) ?? last;
  const unit = boardUnitPx(view.dpi);
  const seconds = Math.max(0.016, (last.t - first.t) / 1000);
  let vx = ((last.x - first.x) / view.scale / unit) / seconds;
  let vz = ((last.y - first.y) / view.scale / unit) / seconds;
  let speed = Math.hypot(vx, vz);
  if (speed < 0.05) { vx = 0; vz = -1; speed = 1; }
  const kept = clamp(speed, BOARD_MIN_SPEED, BOARD_MAX_SPEED);
  return {
    origin: boardToMap(view, last),
    velocity: { x: round((vx / speed) * kept), z: round((vz / speed) * kept) },
  };
}

// «Tira» on the board: from the middle of the bottom of the view, towards the middle of the view.
export function boardThrowFromTray(view) {
  const lift = BOARD_TRAY_THROW_SQUARES * (finite(view?.dpi) ? view.dpi : 150) * view.scale;
  const point = { x: view.width / 2, y: Math.max(view.height / 2, view.height - lift) };
  return { origin: boardToMap(view, point), velocity: { x: 0, z: -BOARD_TRAY_THROW_SPEED } };
}

// The box of the four invisible walls, in scene units around the point the dice are let go (its local origin): it
// leans ahead of the throw, and stays inside the view (a wall at least one square past the dice where the view allows
// it). { cx, cz, halfX, halfZ }.
export function boardBox(view, throwing) {
  const unit = boardUnitPx(view.dpi);
  const square = BOARD_SQUARE_UNITS;
  const half = BOARD_HALF_SQUARES * square;
  const speed = Math.hypot(throwing.velocity.x, throwing.velocity.z) || 1;
  const lean = half * 0.55;
  let minX = (throwing.velocity.x / speed) * lean - half;
  let maxX = (throwing.velocity.x / speed) * lean + half;
  let minZ = (throwing.velocity.z / speed) * lean - half;
  let maxZ = (throwing.velocity.z / speed) * lean + half;
  // The view, in the same units around the origin.
  const frustum = boardFrustum(view);
  const ox = throwing.origin.x / unit;
  const oz = throwing.origin.y / unit;
  const view0 = { minX: frustum.left - ox, maxX: frustum.right - ox, minZ: -frustum.top - oz, maxZ: -frustum.bottom - oz };
  minX = Math.min(-square, Math.max(minX, view0.minX));
  maxX = Math.max(square, Math.min(maxX, view0.maxX));
  minZ = Math.min(-square, Math.max(minZ, view0.minZ));
  maxZ = Math.max(square, Math.min(maxZ, view0.maxZ));
  return { cx: round((minX + maxX) / 2), cz: round((minZ + maxZ) / 2), halfX: round((maxX - minX) / 2), halfZ: round((maxZ - minZ) / 2) };
}

// The dice's start for a throw on the board: held together where they are let go, a little above the map, with the
// gesture's velocity (each die a little apart) and a random spin. Same shape as diceThrowParameters (diceCore.js).
export function boardThrowParameters(count, velocity, { nextUint32 } = {}) {
  const draw = typeof nextUint32 === "function" ? nextUint32 : () => globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
  const unit = () => draw() / 0x100000000;
  const between = (min, max) => min + (max - min) * unit();
  const total = Math.max(0, Math.min(60, Math.floor(Number(count) || 0)));
  const starts = [];
  return Array.from({ length: total }, () => {
    let position;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      position = { x: between(-0.22, 0.22), y: between(0.45, 0.65), z: between(-0.22, 0.22) };
      if (starts.every((other) => Math.hypot(other.x - position.x, other.z - position.z) >= 0.2)) break;
    }
    starts.push(position);
    const [u1, u2, u3] = [unit(), unit(), unit()];
    const [a, b] = [Math.sqrt(1 - u1), Math.sqrt(u1)];
    const spread = between(0.85, 1.15);
    return {
      position: { x: round(position.x), y: round(position.y), z: round(position.z) },
      velocity: { x: round(velocity.x * spread + between(-0.3, 0.3)), y: round(between(-0.5, 0.5)), z: round(velocity.z * spread + between(-0.3, 0.3)) },
      angularVelocity: { x: round(between(4, 12)), y: round(between(4, 12)), z: round(between(4, 12)) },
      rotation: {
        x: round(a * Math.sin(2 * Math.PI * u2)),
        y: round(a * Math.cos(2 * Math.PI * u2)),
        z: round(b * Math.sin(2 * Math.PI * u3)),
        w: round(b * Math.cos(2 * Math.PI * u3)),
      },
    };
  });
}

// Where a roll was thrown, as it travels in the roll's data and in its record: the map point (scene pixels), the
// scene's squares and the box. null when anything is out of shape.
export function boardPlace({ origin, dpi, box }) {
  return normalizeBoardPlace({ x: origin?.x, y: origin?.y, dpi, box });
}

export function normalizeBoardPlace(raw) {
  if (!raw || typeof raw !== "object") return null;
  const box = raw.box;
  const numbers = [raw.x, raw.y, raw.dpi, box?.cx, box?.cz, box?.halfX, box?.halfZ];
  if (!numbers.every(finite) || Math.abs(raw.x) > 1e7 || Math.abs(raw.y) > 1e7) return null;
  if (raw.dpi <= 0 || raw.dpi > 10000 || box.halfX <= 0 || box.halfZ <= 0 || box.halfX > 50 || box.halfZ > 50) return null;
  if (Math.abs(box.cx) > 50 || Math.abs(box.cz) > 50) return null;
  return {
    x: round(raw.x, 2),
    y: round(raw.y, 2),
    dpi: round(raw.dpi, 3),
    box: { cx: round(box.cx), cz: round(box.cz), halfX: round(box.halfX), halfZ: round(box.halfZ) },
  };
}
