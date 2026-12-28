// Where the fire clips go that no other element needs (fireScores.js). Each entry receives its phase and the helpers of
// elementLayers.js: place, onToken and onCaster draw one clip, ray one between two points. Committed facts only.
import { flightPose } from "./flight.js";

const finite = (p) => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const radians = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const DEGREES = 180 / Math.PI;
const toward = (p, angle, distance) => ({ x: p.x + Math.cos(angle) * distance, y: p.y + Math.sin(angle) * distance });
const middle = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const hits = (outcome) => !outcome || ["hit", "critical", "failed"].includes(outcome);
// Beside the target, where what misses ends: to the side the app has always thrown it.
const missed = (from, to, cell) => toward(to, radians(from, to) + Math.PI / 2, .86 * cell);

// The hand, at the token's edge: clear of its digits.
const palm = (token) => ({ x: .44 * token.diameter, y: -.27 * token.diameter });
// A hand throw starts at 16 m/s. Linear drag, and the height of the ballistic arc seen from above.
const DRAG = .36;
function lob({ source, diameter, first, facts, cell }) {
  const from = { x: source.x + palm({ diameter }).x, y: source.y + palm({ diameter }).y };
  const size = first.diameter || cell;
  const aim = { x: first.center.x - .42 * size, y: first.center.y - .03 * size };
  const to = facts.outcomes?.[first.id] === "miss" ? missed(from, first.center, cell) : aim;
  const metres = Math.hypot(to.x - from.x, to.y - from.y) / cell * 1.5;
  const seconds = -Math.log1p(-DRAG * Math.min(metres, 10.5) / 16) / DRAG;
  return { from, to, ms: seconds * 1000, drag: DRAG * seconds, lift: .5 * 9.81 * seconds ** 2 * cell / 1.5 * .64 };
}

// Fire Storm's cubes and Meteor Swarm's craters: one for each area placed, or the only one there is.
const areasOf = ({ preview, spot }) => {
  const areas = (preview?.areas || []).filter(finite);
  return areas.length ? areas : finite(spot) ? [spot] : [];
};
// Storm: from the middle outwards, each cube its own flame, its own turn and not quite its own beat.
const CUBES = [1, 2, 3, 1, 3, 2, 3, 2, 1, 2];
const CUBE_TURNS = [0, 90, 200, 290, 45, 130, 250, 320, 160, 75];
const CUBE_BEATS = [0, .4, -.3, .2, 0, .5, -.2, .3, .1, 0];
function cubes(points) {
  const heart = { x: points.reduce((sum, p) => sum + p.x, 0) / points.length, y: points.reduce((sum, p) => sum + p.y, 0) / points.length };
  return points.map((p, index) => ({ p, index, far: Math.hypot(p.x - heart.x, p.y - heart.y) }))
    .sort((a, b) => a.far - b.far || a.index - b.index).map(({ p }) => p);
}
// Swarm: when each meteor falls, and from where; its crater opens as it lands.
const FALLS = [0, 13, 22, 38];
const FALL_TURNS = [52, 118, 38, 74];
const FALL_FRAMES = 11;

// Melf's embers: around the token, lit one after the other, never at even steps.
const UNEVEN = [0, 7, -6, 9, -4, 5];
export const emberTurn = (index) => 60 * index + UNEVEN[index % 6] + 12 * Math.floor(index / 6);
export const emberCount = (slot) => 6 + 2 * Math.max(0, (Number(slot) || 3) - 3);
// Where an ember stands from its token's centre, in token diameters: the clip carries it round once in its 120 frames.
const EMBER_REACH = .7;

export const fireHow = {
  // Straight, quick, its head on the line: from the edge of one token to the edge of the other.
  throw({ p, source, diameter, first, facts, cell, ms, place }) {
    if (!first || !finite(source) || !finite(first.center) || Math.hypot(first.center.x - source.x, first.center.y - source.y) < 1) return;
    const miss = facts.outcomes?.[first.id] === "miss";
    const end = miss ? missed(source, first.center, cell) : first.center;
    const angle = radians(source, end);
    const from = toward(source, angle, .45 * diameter);
    const to = miss ? end : toward(end, angle + Math.PI, p.gap * (first.diameter || cell));
    place(from, { anchor: "projectile", rotation: angle * DEGREES, targetId: first.id, struck: [], flight: { from, to, ms: ms(p.flight), lift: 0, drag: 0 } });
  },
  // Produce Flame in the hand, and Continual Flame beside whoever carries it.
  hand({ p, score, source, diameter, first, facts, onCaster, onToken }) {
    const thrown = score.id === "produce-flame" && !!facts.outcomes?.[first?.id];
    if (score.id === "produce-flame" && thrown !== !!p.thrown) return;
    if (p.thrown) return onCaster({ shift: palm({ diameter }), attachedTo: "", anchor: "projectile" });
    if (score.id === "produce-flame" || !first) { if (finite(source)) onCaster({ shift: palm({ diameter }) }); }
    else onToken(first, { shift: palm(first) });
  },
  // A flame on the map, one square whatever carries it; beside: the next square, away from the caster.
  flame({ p, first, source, cell, place }) {
    if (!finite(first?.center)) return;
    const turn = p.beside && finite(source) ? Math.round(radians(source, first.center) / Math.PI * 2) * Math.PI / 2 : 0;
    place(p.beside ? toward(first.center, turn, cell) : first.center, turn ? { rotation: turn * DEGREES } : {});
  },
  lob({ p, source, diameter, first, facts, cell, ms, place, onToken }) {
    const outcome = facts.outcomes?.[first?.id];
    if (!outcome || !finite(source) || !finite(first?.center)) return;
    const flight = lob({ source, diameter, first, facts, cell });
    if (!p.lands) {
      // Its last two frames fade on the target's edge.
      place(flight.from, { anchor: "projectile", rotation: flightPose(flight, 0).rotation, targetId: first.id, flight, duration: flight.ms + ms(2), fadeOutMs: ms(2) });
    } else if (hits(outcome)) onToken(first, { delay: Math.max(0, flight.ms), struck: [first.id], rotation: flightPose(flight, flight.ms).rotation });
  },
  // Three rays, or the one this attack throws; each to its own target, never all on the first.
  rays({ p, source, targets, facts, cell, ms, ray, onToken }) {
    const only = Number.isInteger(facts.ray) ? facts.ray : null;
    const count = only === null ? Math.max(3, (Number(facts.slotLevel) || 2) + 1) : 1;
    if (!finite(source) || !targets.length) return;
    for (let i = 0; i < count; i++) {
      const token = targets[i % targets.length], which = only ?? i;
      if (!finite(token.center)) continue;
      const miss = facts.outcomes?.[token.id] === "miss", start = 4 * i;
      const end = miss ? missed(source, token.center, .54 * cell) : token.center;
      const angle = radians(source, end);
      if (p.lands) { if (!miss) onToken(token, { delay: ms(start + 3), rotation: angle * DEGREES, struck: [token.id] }); }
      else if (which % 3 === p.nth) ray(source, miss ? end : toward(end, angle + Math.PI, .06 * cell), { delay: ms(start), targetId: token.id, struck: [] });
    }
  },
  // Green-Flame Blade: one clip for the creature struck, one for the next.
  pick({ p, source, targets, facts, onToken }) {
    const token = targets[p.nth], before = p.nth ? targets[0]?.center : source;
    if (!token || (!p.nth && facts.outcomes?.[token.id] === "miss")) return;
    onToken(token, { struck: [token.id], ...(finite(before) ? { rotation: radians(before, token.center) * DEGREES } : {}) });
  },
  leap({ targets, ray }) {
    if (targets[1]) ray(targets[0].center, targets[1].center, { targetId: targets[1].id, struck: [] });
  },
  // Wall of Fire in a line: its base runs along the middle of its squares, its tongues lie on the side that burns.
  wall({ preview, choice, cell, zoneId, p, place }) {
    const { start, end } = preview || {};
    if (!finite(start) || !finite(end) || Math.hypot(end.x - start.x, end.y - start.y) < 1) return;
    const angle = radians(start, end), right = /right$/.test(choice);
    const size = Math.hypot(end.x - start.x, end.y - start.y) / (12 * cell);
    place(toward(middle(start, end), angle + Math.PI / 2, cell / 2), { size, anchor: "wall",
      // Turned half round and mirrored, the clip burns on its other side.
      rotation: angle * DEGREES + (right ? 180 : 0), ...(right ? { mirror: true } : {}),
      ...(p.phase === "loop" && zoneId ? { attachedTo: "zone" } : {}) });
  },
  // The sphere rolls: the ground it leaves behind keeps burning a moment.
  trail({ facts, ray }) {
    ray(facts.from, facts.to, { struck: [] });
  },
  cubes({ p, preview, spot, ms, place }) {
    cubes(areasOf({ preview, spot })).forEach((center, index) => {
      const j = index % 10;
      if (CUBES[j] === p.nth) place(center, { rotation: CUBE_TURNS[j], delay: ms(Math.max(0, Math.round(2.4 * (index + CUBE_BEATS[j])))), ...(index ? { struck: [] } : {}) });
    });
  },
  falls({ p, preview, spot, cell, ms, place }) {
    areasOf({ preview, spot }).slice(0, 4).forEach((center, index) => {
      const turn = FALL_TURNS[index];
      // The clip lands on its point 9 squares ahead of its centre.
      place(toward(center, turn / DEGREES + Math.PI, 9 * cell), { rotation: turn, anchor: "sky", delay: ms(p.at || 0) + ms(FALLS[index]) });
    });
  },
  craters({ p, preview, spot, ms, place, struck }) {
    const center = areasOf({ preview, spot })[p.nth - 1];
    // The swarm's damage is one: it is felt as the first crater opens.
    if (center) place(center, { delay: ms(FALLS[p.nth - 1] + FALL_FRAMES), struck: p.nth === 1 ? struck : [] });
  },
  embers({ p, facts, spot, source, onCaster, ms }) {
    if (facts.cue) return;
    // Those that stay, and before them the one the cast itself throws.
    const left = Number.isInteger(facts.embers) ? facts.embers : emberCount(facts.slotLevel) - 1;
    const thrown = p.phase === "impact" && finite(spot) ? 1 : 0;
    for (let i = 0; i < left + thrown; i++) {
      const index = thrown ? (i ? i - 1 : left) : i;
      const stagger = p.phase === "loop" ? index+1 : i;
      // The loop moves 3 degrees per frame. Recover the 4-frame stagger of each ignition.
      const rotation = thrown && !i && finite(source) ? radians(source,spot)*DEGREES
        : emberTurn(index) + (p.phase !== "end" && !Number.isInteger(facts.embers) ? 12*stagger : 0);
      onCaster({ rotation, ember:index, delay:ms(p.phase === "end" ? 0 : (p.at || 0) + 4*stagger),
        ...(thrown && !i ? { duration: ms(30), fadeOutMs: ms(4) } : {}) });
    }
  },
  // One ember leaves for the point chosen: at the cast the first lit, later the one that faces it.
  meteor({ p, source, diameter, facts, spot, cell, ms, place, struck }) {
    if (!finite(source) || !finite(spot)) return;
    const begin = p.cue ? 0 : 30, angle = radians(source, spot);
    const reach = Math.min(EMBER_REACH * diameter, Math.hypot(spot.x - source.x, spot.y - source.y) / 2);
    const from = toward(source,angle,reach);
    const stationary = Math.hypot(spot.x - from.x,spot.y - from.y) < 1;
    const shot = { release:angle*DEGREES, of:facts.of || "", ...(Number.isInteger(facts.embers) ? { embers:facts.embers } : {}) };
    if (p.lands) return place(spot, { delay:ms(begin+8), ...(stationary && p.cue ? shot : {}) });
    if (stationary) return;
    place(from, { anchor: "projectile", delay: ms(begin), rotation: angle * DEGREES, struck: [], unit: cell,
      flight: { from, to: spot, ms: ms(p.flight), lift: 0, drag: 0 }, ...(p.release ? { ...shot,hearth:source,reach } : {}) });
  },
};
