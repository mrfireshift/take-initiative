// Placement for the approved party catalog. The caller supplies committed outcomes,
// not a simulation of saves, damage or spell duration. Coordinates are scene pixels.
import { projectileLayers, missileLayers } from "./flight.js";
import { encounterLayers } from "./encounterLayers.js";
export const secondaryCues = new Set(["parry", "kindle", "eat", "spend", "reveal", "pulse", "miss", "move", "flare", "roll", "avert", "clean", "deaf", "stifle", "thorn", "truce", "dispel", "fire", "shock", "ice", "acid", "peal", "stored", "hit", "darkHit", "turn", "damage", "restrain", "release", "consumed", "gift"]);
const polar = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const point = (p, angle, length) => ({ x: p.x + length * Math.cos(angle), y: p.y + length * Math.sin(angle) });
// A strike drawn from the left: turned towards the target, mirrored when it goes left so it is never upside down.
const strikePose = (a, b) => {
  const facing = b.x < a.x ? -1 : 1;
  return { mirror: facing < 0, rotation: Math.atan2(facing * (b.y - a.y), facing * (b.x - a.x)) * 180 / Math.PI };
};
// flip: only mirrored towards the other creature, its ground stays level.
const posed = (aim, a, b) => aim === "flip" ? { mirror: b.x < a.x } : strikePose(a, b);
const valid = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
// Frames before what leaves the caster gets there: a steady pace for each square, or the front's own table, interpolated.
function arrival(p, cells) {
  if (p.perCell) return Math.round(p.perCell * cells);
  if (!p.front) return 0;
  const i = Math.min(cells, p.front.length - 1), from = Math.floor(i);
  return Math.round(p.front[from] + (i - from) * ((p.front[from + 1] ?? p.front[from]) - p.front[from]));
}

function accepts(when, facts, id, choice) {
  if (when === "restrain" && ["passed", "immune"].includes(facts.outcomes?.[id])) return false;
  if (secondaryCues.has(when) || facts.cue) return when === facts.cue;
  const dark = /necrot|dusk|dark/i.test(choice);
  const solid = /solid|box|scatol/i.test(choice);
  const result = facts.outcomes?.[id];
  switch (when) {
    case "dark": return dark;
    case "light": return !dark;
    case "box": return solid;
    case "bars": return !solid;
    case "blocked": return facts.blocked === true;
    case "arrived": return !facts.blocked;
    case "healed": return facts.healed?.includes(id) === true;
    case "reduced": return facts.reduced?.includes(id) === true;
    case "affected": return facts.affected ? facts.affected.includes(id) : !["immune", "passed", "miss"].includes(result);
    case "struck": return ["hit", "critical"].includes(result);
    case "slip": return result === "failed";
    case "failed": return result ? result === "failed" : !facts.affected || facts.affected.includes(id);
    default: return true;
  }
}

export function partyLayers({ score, effects, mode, source, diameter, casterId, targets, dpi, gridScale,
  preview, placement, choice, facts, zoneId }) {
  if (score.encounter) return encounterLayers({ score, effects, mode, source, diameter, casterId, targets, dpi, gridScale, placement, choice, facts, zoneId });
  if ((score.id === "shatter" || score.place) && !valid(placement)) return [];
  const scale = Number(gridScale?.multiplier);
  const cell = scale > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / scale : dpi;
  if (mode === "start" && ["fire-bolt", "produce-flame"].includes(score.id))
    return projectileLayers({ score, effects, source, targets, cell, diameter, facts });
  if (mode === "start" && score.id === "magic-missile")
    return missileLayers({ score, effects, source, targets, cell, dpi, facts });
  const center = placement || targets[0]?.center;
  const origin = preview?.origin || source;
  const aim = preview?.destination || preview?.end || center;
  const direction = aim && origin ? polar(origin, aim) : 0;
  const layers = [];
  const cellsTo = pos => valid(source) && valid(pos) ? Math.hypot(pos.x - source.x, pos.y - source.y) / cell : 0;
  // The magical darkness a light tears: the clip starts 2 frames before the front meets its edge. The front's table gives
  // the frame a creature's own clip starts, 12 before the light is there.
  const tornAt = (p, zone) => arrival(p, Math.max(0, cellsTo(zone) - zone.radius / cell)) + 12 - 2;
  // who: the creatures a phase concerns, among those of the event. max: with more than this, none of them.
  const chosen = p => {
    const people = p.who === "others" ? targets.filter(t => t.id !== casterId) : p.who === "gained" ? targets.filter(t => facts.gained?.includes(t.id)) : targets;
    return p.max && people.length > p.max ? [] : people;
  };
  for (const p of score.phases) {
    if ((mode === "end") !== (p.phase === "end")) continue;
    const effect = effects[p.id];
    const anchor = p.anchor;
    if (p.element && p.element !== (facts.element || score.element)) continue;
    const slot = Number(facts.slotLevel) || 1;
    if (p.slots && (slot < p.slots[0] || slot > p.slots[1])) continue;
    if (facts.recordOnly && anchor !== "origin") continue;
    if (facts.returnAt) {
      if (anchor !== "dest" || !valid(facts.returnAt)) continue;
      layers.push({ effectId: p.id, effect, delay: 0, persistent: false, layer: "ATTACHMENT", scale: 1,
        kind: "circle", center: facts.returnAt, radius: diameter / 2, anchor: "area", attachedTo: "" });
      continue;
    }
    if (facts.strike && (anchor === "dest" || (anchor === "origin" && !facts.first))) continue;
    const persistent = p.phase === "loop";
    // Used again on the same creature: the loop alone.
    if (facts.renewed && !persistent) continue;
    const delay = facts.renewed ? 0 : Math.max(0, (p.at || 0) + (facts.wait || 0) - (facts.strike && !facts.first ? 21 : 0)) * 1000 / 30;
    const common = { effectId: p.id, effect, delay, persistent, layer: p.layer || "ATTACHMENT", scale: 1,
      ...(p.fadeOut ? { fadeOutMs: p.fadeOut * 1000 / 30 } : {}),
      ...(p.z ? { z: p.z } : {}),
      ...(score.casterOnly ? { privateCaster: true } : {}) };
    function circle(pos, radius, attach = "", id = "", extra = {}) {
      if (!valid(pos) || !(radius > 0)) return;
      layers.push({ ...common, kind: "circle", center: pos, radius,
        anchor: attach === "caster" ? "caster" : attach === "target" ? "target" : "area",
        attachedTo: attach, ...(id ? { targetId: id } : {}), ...extra });
    }
    if (anchor === "double" && !facts.double) {
      // The image stays where the caster vanished. Only a designated double can move it.
      circle(facts.doubleOrigin || source, diameter / 2, "", casterId, { privateCaster: true });
      continue;
    }
    // Only the authorised viewer knows which other tokens are visible locally.
    if (anchor === "others" && !facts.others) {
      const victim = targets[0];
      if (victim && accepts(p.when, facts, victim.id, choice)) {
        circle(victim.center, dpi / 2, "target", victim.id, { localOthers: true });
      }
      continue;
    }
    if (anchor === "t" || anchor === "double" || anchor === "others") {
      const people = anchor === "others" ? facts.others || [] : anchor === "double" ? (facts.double ? [facts.double] : []) : chosen(p);
      people.forEach((token, index) => {
        if (!token.id || !accepts(p.when, facts, anchor === "others" ? targets[0]?.id : token.id, choice)) return;
        if (score.id === "vicious-mockery" && facts.outcomes?.[token.id] !== "failed") return;
        if (p.fallen !== undefined && p.fallen !== (token.id === facts.fallen)) return;
        // Whoever is in the dark is struck once the light has uncovered it, never before.
        const dark = p.front && facts.darkness?.find(zone => valid(token.center) && Math.hypot(token.center.x - zone.x, token.center.y - zone.y) < zone.radius);
        const reached = dark ? tornAt(p, dark) + 12 : arrival(p, cellsTo(token.center));
        const other = p.fallen === undefined ? null : targets.find(entry => entry.id !== token.id)?.center;
        const [from, to] = p.fallen ? [token.center, other] : p.fallen === false ? [other, token.center]
          : p.aim === "home" ? [token.center, source] : [source, token.center];
        circle(token.center, (token.diameter || dpi) / 2, "target", token.id, {
          delay: delay + (index * (p.stagger || 0) + reached) * 1000 / 30,
          ...(anchor === "double" ? { privateCaster: true } : {}),
          ...(p.aim && valid(from) && valid(to) ? posed(p.aim, from, to) : {}),
          ...(p.mirror === "alternate" && index % 2 ? { mirror: true } : {}),
        });
      });
      continue;
    }
    if (!accepts(p.when, facts, "", choice)) continue;
    if (anchor === "dark") {
      for (const zone of facts.darkness || []) circle({ x: zone.x, y: zone.y }, cell / 2, "", "",
        { delay: delay + tornAt(p, zone) * 1000 / 30, ...(valid(source) ? strikePose(source, zone) : {}) });
    } else if (anchor === "beside") {
      // The square next to the creature, on the side the caster comes from.
      const ward = targets[0];
      if (!valid(source) || !valid(ward?.center)) continue;
      const side = Math.round(polar(ward.center, source) / (Math.PI / 4)) * Math.PI / 4, gap = ((ward.diameter || dpi) + diameter) / 2;
      circle({ x: ward.center.x + Math.round(Math.cos(side)) * gap, y: ward.center.y + Math.round(Math.sin(side)) * gap },
        diameter / 2, "", "", strikePose(source, ward.center));
    } else if (anchor === "c") {
      // aim: the clip answers a creature, and turns to it; home: it comes from that creature. place: it stays where the caster was.
      const facing = chosen(p)[0]?.center;
      if ((p.aim && !valid(facing)) || (p.who === "gained" && !facts.gained?.includes(casterId))) continue;
      circle(source, diameter / 2, p.place ? "" : "caster", "", p.when === "parry" ? { rotation: direction * 180 / Math.PI }
        : p.aim && valid(source) ? (p.aim === "home" ? strikePose(facing, source) : strikePose(source, facing)) : {});
    } else if (/^a\d/.test(anchor)) {
      const cells = Number(anchor.slice(1));
      const radius = cells * cell + (cells === 1 ? diameter / 2 : 0);
      circle(source, radius, "caster", "", { radiusCells: cells * 2 });
    } else if (/^z\d/.test(anchor)) {
      if (["entangle", "grease", "fog-cloud"].includes(score.id) && !valid(placement)) continue;
      const cells = Number(anchor.slice(1));
      const square = ["square", "rectangle"].includes(preview?.type) && preview?.start;
      const half = square && preview.end ? Math.max(Math.abs(preview.end.x - preview.start.x), Math.abs(preview.end.y - preview.start.y)) / 2 : preview?.radius;
      const radius = half > 0 ? half : cells * cell;
      circle(center, radius, persistent && zoneId ? "zone" : "");
    } else if (anchor === "origin" || anchor === "dest") {
      const arrival = score.id === "xanathar-colpo-del-vento-dacciaio" ? preview?.destination || source : aim;
      circle(anchor === "origin" ? origin : arrival, (diameter / 2) * (score.id === "dimension-door" && targets.length > 1 ? 1.34 : 1), "", "",
        { delay: p.clip === "p-return-A" ? Math.max(32, 26 + targets.length * 11) * 1000 / 30 : delay,
          ...(p.aim && valid(origin) && valid(aim) ? strikePose(origin, aim) : {}) });
    } else if (anchor === "cone") {
      if (origin && aim) circle(point(origin, direction, 3 * cell), cell / 2, "", "", { rotation: direction * 180 / Math.PI });
    } else if (["beam", "link", "back", "ray"].includes(anchor)) {
      const target = targets[0];
      if (!source || (anchor === "beam" ? !aim : !target)) continue;
      const back = anchor === "back" || anchor === "link";
      const start = back ? target.center : source;
      const end = back ? source : anchor === "beam" ? point(source, direction, 12 * cell) : target.center;
      if (Math.hypot(start.x - end.x, start.y - end.y) < .01) continue;
      layers.push({ ...common, kind: "target", source: start, destination: end,
        targetId: anchor === "beam" ? "" : target.id, attachedTo: "", scaleY: cell / dpi,
        ...(anchor === "link" ? { tether: true } : {}) });
    }
  }
  return layers;
}
