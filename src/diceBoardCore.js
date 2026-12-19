// The dice board (TD-10 of the VTT's docs/STUDIO_TIRADADI.md, TD-D13 (a)): the dice thrown from the tray onto the map,
// where they roll in the map's coordinates and are as big as real dice beside a miniature. Pure: the geometry of the
// board, the throw read from the gesture or from the dice in the hand (TD-14), the walls at the edges of the view, and
// the roll's place in its record.
//
// The 3D scene keeps the tray's units (diceScene.js): a d20 is about 0.27 of them across. A real d20 is about 20 mm on
// a square of 25 mm, 0.8 of a square: a square is BOARD_SQUARE_UNITS of the scene. The world of the board is the map's
// pixels divided by the pixels of a scene unit: world x = map x / unit, world z = map y / unit.

export const BOARD_SQUARE_UNITS = 0.34;
// The throw's speed, in scene units a second (the tray's throws run at 1–2). TD-14 (TD-D18 (a)): a strong throw crosses
// half the view; the slowest is only for a throw read from the gesture (the dice in the hand may simply drop).
export const BOARD_MIN_SPEED = 1.2;
export const BOARD_MAX_SPEED = 14;
// TD-14: the dice in the hand hang this high over the map, pulled to the pointer by a spring (its pace in radians a
// second, and its damping: below 1 they swing a little), each a little apart from the others. TD-21 (after the user's
// trial): twice as high as at first, and their places this far apart, so that the dice do not jam against one another
// and keep turning.
export const BOARD_HAND_HEIGHT = 1.2;
export const BOARD_HAND_PACE = 16;
export const BOARD_HAND_DAMPING = 0.55;
export const BOARD_HAND_GAP = 0.34;
// TD-21: the map is seen straight from above: a die over it is drawn a little bigger, by this much a unit of height
// (from BOARD_REST_HEIGHT up), so that the height shows and a die falls visibly.
export const BOARD_PERSPECTIVE = 0.25;
export const BOARD_REST_HEIGHT = 0.15;
// TD-21: the dice let go turn at least this fast (radians a second) and spread out from the hand's middle at this
// speed (scene units a second): they roll on the map instead of dropping dead.
export const BOARD_LET_GO_SPIN = [12, 18];
export const BOARD_LET_GO_SPREAD = [0.5, 1];
// The longest a throw on the board rolls (the tray's is 5 s).
export const BOARD_MAX_SECONDS = 9;
// The gesture's speed is read on its last 100 ms.
export const BOARD_GESTURE_MS = 100;
// «Tira» throws from this many squares (of the screen's dice, TD-15/16) above the bottom of the view, towards its middle.
export const BOARD_TRAY_THROW_SQUARES = 1.5;
export const BOARD_TRAY_THROW_SPEED = 4;
// The dice stay at rest with the total beside them for a while, then fade away.
export const BOARD_HOLD_MS = 4500;
export const BOARD_FADE_MS = 700;
// TD-19 (TD-D19 (b)): a die another throw knocked over turns back to its value in this long, seen.
export const BOARD_TURN_MS = 350;

// TD-20 (TD-D21 (a)): who may take a roll's dice from the map: the one who threw it, and the GM anyone's.
export function boardMayLift(record, { id = "", gm = false } = {}) {
  if (!record || typeof record !== "object") return false;
  return gm === true || (Boolean(id) && record.playerId === id);
}

// TD-20: who sees a die thrown again: as the roll it came from, as far as the one who throws it may (a player's own
// roll «Al GM» stays so; the GM's to the table only while the table is connected).
export function boardVisibilityAgain(record, { gm = false, tableOpen = false } = {}) {
  if (record?.hidden) return gm ? "hidden" : "public";
  if (record?.toGm) return gm ? "hidden" : "gm";
  if (record?.toTable) return gm && tableOpen ? "table" : "public";
  return "public";
}

const finite = (value) => typeof value === "number" && Number.isFinite(value);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const round = (value, digits = 4) => Math.round(value * 10 ** digits) / 10 ** digits;

// TD-15 (after the first trial): the dice keep one size on the screen, whatever the map's zoom: a scene unit is this
// many CSS pixels (a d20 about 110: TD-16 twice the first size, TD-18 15% less). The table's screen gives its own, for
// dice of their real size there.
export const BOARD_UNIT_SCREEN_PX = 408;
// A d20 of the table's screen is 20 mm across.
export const BOARD_TABLE_D20_MM = 20;
const D20_UNITS = 0.27;
export function boardTableUnitPx(pxPerMm) {
  return finite(pxPerMm) && pxPerMm > 0 ? (pxPerMm * BOARD_TABLE_D20_MM) / D20_UNITS : BOARD_UNIT_SCREEN_PX;
}

// The scale of a roll's dice in the world of the view (map pixels / unit): so many that a unit is `unitScreenPx` on
// the screen at this zoom. The dice's own world (the throw, the hand, the walls) is in these scaled units.
export function boardDiceScale(view, unitScreenPx = BOARD_UNIT_SCREEN_PX) {
  const zoom = finite(view?.scale) && view.scale > 0 ? view.scale : 1;
  return clamp(unitScreenPx / (boardUnitPx(view?.dpi) * zoom), 0.02, 40);
}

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
export function boardThrowFromGesture(samples, view, diceScale = 1) {
  const points = (Array.isArray(samples) ? samples : []).filter((sample) => sample && finite(sample.x) && finite(sample.y) && finite(sample.t));
  if (!points.length || !view) return null;
  const last = points.at(-1);
  const first = points.find((sample) => last.t - sample.t <= BOARD_GESTURE_MS) ?? last;
  const unit = boardUnitPx(view.dpi);
  const seconds = Math.max(0.016, (last.t - first.t) / 1000);
  let vx = ((last.x - first.x) / view.scale / unit / diceScale) / seconds;
  let vz = ((last.y - first.y) / view.scale / unit / diceScale) / seconds;
  let speed = Math.hypot(vx, vz);
  if (speed < 0.05) { vx = 0; vz = -1; speed = 1; }
  const kept = clamp(speed, BOARD_MIN_SPEED, BOARD_MAX_SPEED);
  return {
    origin: boardToMap(view, last),
    velocity: { x: round((vx / speed) * kept), z: round((vz / speed) * kept) },
  };
}

// «Tira» on the board: from the middle of the bottom of the view, towards the middle of the view.
export function boardThrowFromTray(view, unitScreenPx = BOARD_UNIT_SCREEN_PX) {
  const lift = BOARD_TRAY_THROW_SQUARES * BOARD_SQUARE_UNITS * unitScreenPx;
  const point = { x: view.width / 2, y: Math.max(view.height / 2, view.height - lift) };
  return { origin: boardToMap(view, point), velocity: { x: 0, z: -BOARD_TRAY_THROW_SPEED } };
}

// The box of the four invisible walls, in scene units around the point the dice are let go (its local origin).
// TD-14 (TD-D18 (a)): the edges of the thrower's view, so the dice go as far as the throw carries them; at least one
// square past the point the dice are let go, at most BOARD_BOX_LIMIT units from it (a view zoomed far out).
// { cx, cz, halfX, halfZ }. `throwing` is { origin } (a map point), as the gesture gives it.
export const BOARD_BOX_LIMIT = 48;
// TD-15: in the dice's units (`diceScale`, boardDiceScale): the same screen gives about the same box at any zoom.
export function boardBox(view, throwing, diceScale = 1) {
  const unit = boardUnitPx(view.dpi);
  const square = BOARD_SQUARE_UNITS;
  const frustum = boardFrustum(view);
  const ox = throwing.origin.x / unit;
  const oz = throwing.origin.y / unit;
  const s = finite(diceScale) && diceScale > 0 ? diceScale : 1;
  const minX = clamp((frustum.left - ox) / s, -BOARD_BOX_LIMIT, -square);
  const maxX = clamp((frustum.right - ox) / s, square, BOARD_BOX_LIMIT);
  const minZ = clamp((-frustum.top - oz) / s, -BOARD_BOX_LIMIT, -square);
  const maxZ = clamp((-frustum.bottom - oz) / s, square, BOARD_BOX_LIMIT);
  return { cx: round((minX + maxX) / 2), cz: round((minZ + maxZ) / 2), halfX: round((maxX - minX) / 2), halfZ: round((maxZ - minZ) / 2) };
}

// TD-14: the throw from the dice in the hand when they are let go: each die's place (around the point they are let go,
// the box's origin), velocity, spin and orientation, as the hand's physics left them. The speed is held under
// BOARD_MAX_SPEED, the place above the map and within reach; rounded as the record keeps them, so the thrower's dice
// roll exactly as the others' replay. Same shape as diceThrowParameters (diceCore.js).
export function boardThrowsFromHand(dice) {
  const vector = (value, keys, limit) => Object.fromEntries(keys.map((key) => [key, round(clamp(finite(value?.[key]) ? value[key] : 0, -limit, limit))]));
  return (Array.isArray(dice) ? dice : []).slice(0, 60).map((die) => {
    const velocity = vector(die?.velocity, ["x", "y", "z"], 50);
    const speed = Math.hypot(velocity.x, velocity.y, velocity.z);
    const scale = speed > BOARD_MAX_SPEED ? BOARD_MAX_SPEED / speed : 1;
    const position = vector(die?.position, ["x", "y", "z"], 9);
    const rotation = vector(die?.rotation, ["x", "y", "z", "w"], 1);
    const length = Math.hypot(rotation.x, rotation.y, rotation.z, rotation.w) || 1;
    return {
      position: { ...position, y: round(clamp(position.y, 0.2, 3)) },
      velocity: { x: round(velocity.x * scale), y: round(velocity.y * scale), z: round(velocity.z * scale) },
      angularVelocity: vector(die?.angularVelocity, ["x", "y", "z"], 50),
      rotation: length === 1 && !finite(die?.rotation?.w)
        ? { x: 0, y: 0, z: 0, w: 1 }
        : { x: round(rotation.x / length), y: round(rotation.y / length), z: round(rotation.z / length), w: round(rotation.w / length) },
    };
  });
}

// TD-14: the force of the hand's spring on a die, as an acceleration (scene units a second squared): towards its place
// in the hand, damped by its speed, holding it up against `gravity`.
export function boardHandPull(position, velocity, target, gravity = 19.62) {
  const pace = BOARD_HAND_PACE;
  const damping = 2 * BOARD_HAND_DAMPING * pace;
  return {
    x: pace * pace * (target.x - position.x) - damping * velocity.x,
    y: pace * pace * (target.y - position.y) - damping * velocity.y + gravity,
    z: pace * pace * (target.z - position.z) - damping * velocity.z,
  };
}

// TD-14: the places of `count` dice in the hand around its middle. TD-21: at least BOARD_HAND_GAP apart: up to six on
// one ring, more with one die in the middle and rings of 6, 12, 18… around it.
export function boardHandPlaces(count) {
  const total = Math.max(0, Math.min(60, Math.floor(Number(count) || 0)));
  if (total <= 1) return Array.from({ length: total }, () => ({ x: 0, z: 0 }));
  const onRing = (n, radius, turn = 0) => Array.from({ length: n }, (_, index) => {
    const angle = turn + (index / n) * Math.PI * 2;
    return { x: round(Math.cos(angle) * radius), z: round(Math.sin(angle) * radius) };
  });
  if (total <= 6) return onRing(total, Math.max(BOARD_HAND_GAP / 2, BOARD_HAND_GAP / (2 * Math.sin(Math.PI / total))));
  const places = [{ x: 0, z: 0 }];
  for (let ring = 1; places.length < total; ring += 1) {
    places.push(...onRing(Math.min(6 * ring, total - places.length), ring * BOARD_HAND_GAP, ring * 0.5));
  }
  return places;
}

// TD-21: the dice as they are let go from the hand ({ position around its middle, velocity, angularVelocity,
// rotation }, as the hand's physics leaves them), with what a hand opening gives them: each spreads out from the
// middle (a die alone, any way), and turns at least BOARD_LET_GO_SPIN fast. `nextUnit` draws in [0, 1).
export function boardLetGo(dice, { nextUnit = Math.random } = {}) {
  const between = ([min, max]) => min + (max - min) * nextUnit();
  return (Array.isArray(dice) ? dice : []).map((die) => {
    const position = { x: 0, y: 0, z: 0, ...die?.position };
    const velocity = { x: 0, y: 0, z: 0, ...die?.velocity };
    const spin = { x: 0, y: 0, z: 0, ...die?.angularVelocity };
    const out = Math.hypot(position.x, position.z);
    const angle = out > 0.02 ? Math.atan2(position.z, position.x) : nextUnit() * Math.PI * 2;
    const spread = between(BOARD_LET_GO_SPREAD);
    const speed = Math.hypot(spin.x, spin.y, spin.z);
    const least = between(BOARD_LET_GO_SPIN);
    let turn = spin;
    if (speed < least) {
      // Its own spin made faster; a die nearly still turns about any axis.
      let axis = speed > 1 ? { x: spin.x / speed, y: spin.y / speed, z: spin.z / speed } : null;
      if (!axis) {
        const z = nextUnit() * 2 - 1;
        const around = nextUnit() * Math.PI * 2;
        const flat = Math.sqrt(1 - z * z);
        axis = { x: flat * Math.cos(around), y: flat * Math.sin(around), z };
      }
      turn = { x: axis.x * least, y: axis.y * least, z: axis.z * least };
    }
    return {
      ...die,
      velocity: { x: velocity.x + Math.cos(angle) * spread, y: velocity.y, z: velocity.z + Math.sin(angle) * spread },
      angularVelocity: turn,
    };
  });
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

// A roll of another screen as this one shows it (19/12): where it was thrown when that point is in this view, else (the
// map framed elsewhere, or a roll without a place) thrown here from the bottom of the view, as «Tira» does: the dice
// roll on every map, never in the small tray's window. The values are the record's: only the way they roll changes.
// `count` is the physical dice of the roll, `unitScreenPx` the dice's size on this screen.
export function boardReplayHere(record, view, count, unitScreenPx = BOARD_UNIT_SCREEN_PX) {
  if (!record || !view || !(view.width > 0) || !(view.height > 0)) return null;
  if (record.board && boardSeesPoint(view, record.board, 24)) return record;
  const throwing = boardThrowFromTray(view, unitScreenPx);
  const board = boardPlace({ origin: throwing.origin, dpi: view.dpi, box: boardBox(view, throwing, boardDiceScale(view, unitScreenPx)) });
  return board ? { ...record, board, throws: boardThrowParameters(count, throwing.velocity) } : null;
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
