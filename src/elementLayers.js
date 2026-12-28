// Where the ice, lightning, acid, thunder and fire clips go (elementScores.js, fireScores.js). Committed facts only: no damage, movement or
// effect is decided here. Areas keep their true scale in squares; what sits on a creature follows its token.
import { frostId, frostLayers } from "./catalogueFrost.js";
import { elementTint } from "./elementScores.js";
import { stormRays } from "./catalogueStormFollow.js";
import { fireHow } from "./fireLayers.js";
import { recordedLayers } from "./catalogueRecordedAttacks.js";

const finite = (p) => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const degrees = (a, b) => Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
const middle = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
// Aside of the line from a to b: where what misses ends.
const aside = (a, b, distance) => {
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: b.x + (b.y - a.y) / length * distance, y: b.y - (b.x - a.x) / length * distance };
};
// The bolt's clip falls along its own diagonal (elemental-family/005).
const BOLT_TURN = 73.9;
// The cloud forms, then the first bolt of the cast falls.
const FIRST_BOLT_MS = 1083;
// The panels of a wall: staggered, turned and mirrored so that they do not repeat.
const PANELS = [[0, 0, true], [1, 180, false], [2, 0, false], [0, 180, true], [1, 0, false]];

export function elementLayers(input) {
  if (input.score.splitRay) return stormRays(input, elementPart);
  if (Array.isArray(input.facts?.recordedShots)) return recordedLayers(input,elementPart);
  return elementPart(input);
}

function elementPart({ score, effects, mode, source, diameter, casterId, targets, dpi, gridScale,
  preview, placement, choice: placed = "", facts: committed, zoneId }) {
  if (score.id === frostId) return frostLayers({ score,effects,mode,source,diameter,casterId,targets,dpi,gridScale,preview,placement,facts:committed });
  const facts = committed;
  const scale = Number(gridScale?.multiplier);
  const cell = scale > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / scale : dpi;
  const first = targets[0];
  if (score.confirmSpell && !finite(source)) return [];
  const cue = facts.cue || "";
  const missed = facts.outcomes?.[first?.id] === "miss";
  const acidPair = score.id === "acid-splash";
  const struckIds = targets.map(({ id }) => id).filter((id) => id && (acidPair
    ? facts.outcomes?.[id] === "failed" : !["miss", "immune"].includes(facts.outcomes?.[id])));
  // Half damage from the wave is still a hit. It is not a failed save.
  const lure = score.id === "tasha-lenza-elettrizzante";
  const shiftIds = lure || score.id === "thunderwave"
    ? targets.map(t => t.id).filter(id => id && id !== casterId && facts.outcomes?.[id] === "failed") : [];
  // An area is drawn only where it was placed; what is thrown at a creature may have no template of its own.
  const spot = placement || (score.near ? first?.center : null);
  const tint = elementTint(score.id);
  // The shape or the kind chosen at the cast, for a spell that has more than one.
  const choice = placed || score.fallbackChoice || "";
  const layers = [];

  const accepts = (when, id) => {
    const outcome = facts.outcomes?.[id];
    // The failed save and the short discharge on arrival are separate confirmations.
    if ((lure || acidPair) && when === "failed") return outcome === "failed";
    if (lure && when === "damaged") return outcome === "failed" && facts.damaged?.includes(id);
    switch (when) {
      case "saveHit": return ["passed", "failed"].includes(outcome);
      case "applied": return facts.applied?.includes(id) && (!outcome || outcome === "failed");
      case "struck": return !outcome || ["hit", "critical"].includes(outcome);
      case "failed": return outcome ? outcome === "failed" : !facts.affected || facts.affected.includes(id);
      case "passed": return outcome === "passed";
      case "damaged": return (!outcome || outcome === "failed") && (!facts.damaged || facts.damaged.includes(id));
      default: return true;
    }
  };

  for (const p of score.phases) {
    // after: the last clip of a zone, which plays as its loop goes (renderer), not at the end of the spell.
    if ((mode === "end") !== (p.phase === "end") || p.after || (p.choice && !choice.startsWith(p.choice))) continue;
    if (mode !== "end" && !["veil", "bolt"].includes(p.how) && (p.cue || "") !== cue) continue;
    if (p.clip === "e-boom-hit-A" && facts.bladeHit !== true) continue;
    const ms = (frames) => frames * 1000 / (p.fps || 30);
    const persistent = p.phase === "loop";
    const last = persistent && score.phases.find((entry) => entry.after === p.clip);
    const common = {
      effectId: p.id, effect: effects[p.id], delay: ms(p.at || 0), persistent, layer: p.layer || "ATTACHMENT", scale: 1,
      ...(p.fadeOut ? { fadeOutMs: ms(p.clip === "e-boom-shell-A" && facts.bladeHit !== true ? 7 : p.fadeOut), ...(persistent ? {} : { duration: ms(p.frames) }) } : {}),
      // From its own first frame, where the clip that grew it stops. A loop without an offset follows the host's clock.
      ...(p.follows ? { offsetMs: ms(p.frames) } : {}),
      ...(p.opacity ? { opacity: p.opacity } : {}), ...(p.z ? { z: p.z } : {}), ...(p.held ? { held: p.held } : {}),
      ...(last ? { outro: { effectId: last.id, effect: effects[last.id], layer: last.layer || "ATTACHMENT" } } : {}),
      ...(p.hush ? { hush: { id: score.id, until: p.hush } } : {}),
      ...(p.hit && struckIds.length ? { struck: struckIds, tint } : p.hit === false ? { struck: [], quiet: true } : {}),
    };
    // One square of the clip on one of the map; size enlarges it.
    const place = (center, extra = {}) => {
      if (!finite(center)) return;
      const { size = 1, unit = cell, ...fields } = extra;
      layers.push({ ...common, kind: "circle", center, radius: unit * size * (p.size || 1) / 2, anchor: "area", attachedTo: "", ...fields });
    };
    const onToken = (token, extra = {}) => place(token.center, { unit: token.diameter || dpi, anchor: "target", attachedTo: "target", targetId: token.id, ...extra });
    const onCaster = (extra = {}) => place(source, { unit: diameter, anchor: "caster", attachedTo: "caster", ...extra });
    const ray = (from, to, extra = {}) => {
      if (!finite(from) || !finite(to) || Math.hypot(to.x - from.x, to.y - from.y) < 1) return;
      layers.push({ ...common, kind: "target", source: from, destination: to, attachedTo: "", scaleY: cell / dpi, ...extra });
    };

    if (fireHow[p.how]) {
      fireHow[p.how]({ p, score, source, diameter, targets, first, facts, choice, preview, spot, zoneId, cell, ms, place, onToken, onCaster, ray, struck: common.struck || [] });
    } else if (p.how === "saveRay") {
      for (const token of targets) {
        const miss = ["immune", "miss"].includes(facts.outcomes?.[token.id]);
        if (!finite(token.center) || (!miss && !accepts("saveHit", token.id))) continue;
        ray(source, miss ? aside(source, token.center, .683 * cell) : token.center,
          { targetId: token.id, struck: miss ? [] : [token.id], quiet: miss });
      }
    } else if (p.how === "ray") {
      // Storm Sphere's bolt leaves the sphere.
      const from = cue === "squall" ? placement : source;
      const centre = p.aim === "spot" && targets.length > 1 && !placement ? middle(targets[0].center, targets[1].center) : p.aim === "spot" ? spot : first?.center;
      if (!finite(from) || !finite(centre) || (first && p.aim !== "spot" && !accepts(p.when, first.id))) continue;
      ray(from, missed ? aside(from, centre, .465 * cell) : centre, { targetId: first?.id || "",
        ...(cue === "squall" && missed ? { quiet: true } : {}),
        ...(lure && shiftIds.length ? { shiftIds } : {}),
        ...(p.hit && common.struck ? { struck: struckIds.filter((id) => id === first?.id) } : {}) });
    } else if (p.how === "tether") {
      // followBond carries its ends along: from the creature held to the caster.
      if (first && finite(source) && accepts(p.when, first.id)) ray(source, first.center, { targetId: first.id, tether: true, forward: true });
    } else if (p.how === "fork") {
      const kind = ["a", "b", "c"].indexOf(p.clip.slice(-3, -2));
      targets.slice(1).forEach((token, index) => { if (index % 3 === kind) ray(first.center, token.center, { targetId: token.id, struck: [token.id] }); });
    } else if (p.how === "fly") {
      if (!finite(source) || !finite(spot) || Math.hypot(spot.x - source.x, spot.y - source.y) < 1) continue;
      const flight = { from: source, to: spot, ms: ms(p.flight), lift: 0, drag: 0 };
      place(source, { anchor: "projectile", rotation: degrees(source, spot), flight });
    } else if (p.how === "target") {
      if (p.pair && targets.length < 2) continue;
      targets.forEach((token, index) => {
        if (!token.id || !accepts(p.when, token.id)) return;
        const distance = p.reach && finite(source) ? Math.hypot(token.center.x - source.x, token.center.y - source.y) / cell : 0;
        const turned = p.turn === "each" ? 59 * index : p.turn && finite(source) ? degrees(source, token.center) : p.pair && index % 2 ? 186 : 0;
        const wide = missed && p.clip === "e-acid-splinter-A" && finite(source);
        const extra = { ...(turned ? { rotation: turned } : {}), ...(p.hit && common.struck ? { struck: [token.id] } : {}),
          ...(lure && shiftIds.includes(token.id) ? { followPortrait: token.id } : {}),
          ...(distance ? { delay: ms(p.at + Math.round(Math.max(0, Math.min(6, (distance - 1.5) * 1.5)))) } : {}),
          ...(p.stagger ? { delay: ms((p.at || 0) + p.stagger[index % p.stagger.length]) } : {}) };
        if (wide) place(aside(source, token.center, .376 * cell), { size: .816, opacity: .81, rotation: 71, anchor: "projectile", struck: [] });
        else onToken(token, extra);
      });
    } else if (p.how === "between") {
      if (!first) continue;
      const pair = targets.length > 1;
      place(pair ? middle(targets[0].center, targets[1].center) : first.center, { size: pair ? 1 : .67, anchor: "projectile" });
    } else if (p.how === "caster") {
      const turn = p.turn && first && finite(source) ? degrees(source, first.center) : 0;
      onCaster(turn ? { rotation: turn } : {});
    } else if (p.how === "around") {
      // An emanation starts at the edge of the token: a larger one carries a larger circle.
      const squares = p.side / p.dpi;
      onCaster({ unit: cell, size: (squares + Math.max(0, diameter / cell - 1)) / squares, radiusCells: squares });
    } else if (p.how === "spot") {
      // turn: what rolls faces the way it went, or the way it was sent.
      const turn = p.turn && (facts.rotation ?? (finite(source) && finite(spot) ? degrees(source, spot) : 0));
      place(spot, { ...(persistent && zoneId ? { attachedTo: "zone" } : {}), ...(turn ? { rotation: turn } : {}) });
    } else if (p.how === "apex") {
      const start = preview?.start, end = preview?.end;
      if (!finite(start) || !finite(end) || Math.hypot(end.x - start.x, end.y - start.y) < 1) continue;
      place(start, { rotation: degrees(start, end), ...(score.id === "lightning-bolt" ? { lightTo: end } : {}) });
    } else if (p.how === "cube") {
      // The wave leaves the caster's side of the cube; a cube lies on the grid.
      if (!finite(spot)) continue;
      const turn = finite(source) && Math.hypot(spot.x - source.x, spot.y - source.y) > 1 ? Math.round(degrees(source, spot) / 90) * 90 : 0;
      place(spot, { ...(turn ? { rotation: turn } : {}), ...(shiftIds.length ? { shiftIds } : {}) });
    } else if (p.how === "sky") {
      // A cloud hangs over the walls: they do not cut it.
      place(facts.cloud || placement, { anchor: "sky", attachedTo: zoneId ? "zone" : "" });
    } else if (p.how === "bolt") {
      const cloud = facts.cloud || placement || facts.strike;
      if (!finite(facts.strike) || !finite(cloud) || mode === "end") continue;
      place(facts.strike, { anchor: "sky", rotation: degrees(cloud, facts.strike) + BOLT_TURN, ...(cue ? {} : { delay: FIRST_BOLT_MS }) });
    } else if (p.how === "iceDome" || p.how === "iceGlobe") {
      if (preview?.type === "circle" && p.how === (choice === "globe" ? "iceGlobe" : "iceDome")) {
        place(spot, { anchor: "wall", attachedTo: zoneId ? "zone" : "" });
      }
    } else if (p.how === "panel" || p.how === "breach") {
      (facts.panels || []).forEach((panel) => {
        if (!finite(panel.start) || !finite(panel.end)) return;
        const [late, turn, mirror] = PANELS[(Math.max(1, panel.index || 1) - 1) % PANELS.length];
        place(middle(panel.start, panel.end), {
          size: Math.hypot(panel.end.x - panel.start.x, panel.end.y - panel.start.y) / (2 * cell),
          rotation: degrees(panel.start, panel.end) + (p.how === "panel" ? turn : 0), anchor: "wall",
          ...(p.how === "panel" ? { mirror, delay: ms(p.at + late), attachedTo: zoneId ? "zone" : "", targetId: panel.id } : {}),
        });
      });
    } else if (p.how === "veil") {
      (facts.veils || []).forEach((veil) => {
        if (!finite(veil.start) || !finite(veil.end)) return;
        place(middle(veil.start, veil.end), { size: Math.hypot(veil.end.x - veil.start.x, veil.end.y - veil.start.y) / (2 * cell),
          rotation: degrees(veil.start, veil.end), anchor: "wall", attachedTo: zoneId ? "zone" : "", targetId: veil.id });
      });
    } else if (["leaves", "arrives", "left"].includes(p.how)) {
      const origin = preview?.origin, destination = preview?.destination;
      if (!finite(origin) || !finite(destination)) continue;
      if (p.how === "left") { place(origin); continue; }
      const rider = facts.passenger;
      const size = p.how === "leaves" ? (rider ? .87 : 1) : (rider ? .77 : .9);
      const people = [{ origin, destination, diameter, turn: -9 }, ...(rider ? [{ ...rider, turn: 13 }] : [])];
      for (const one of people) place(p.how === "leaves" ? one.origin : one.destination,
        { unit: one.diameter || dpi, size, anchor: "projectile", ...(p.how === "arrives" ? { rotation: one.turn } : {}) });
    }
  }
  return layers;
}
