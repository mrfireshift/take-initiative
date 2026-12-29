// Placement for the approved party catalog. The caller supplies committed outcomes,
// not a simulation of saves, damage or spell duration. Coordinates are scene pixels.
import { monkLayer } from "./monkMotion.js";
import { missileLayers } from "./flight.js";
import { absorbId, absorbedType } from "./partyAbsorb.js";
import { movingClip, contactPose } from "./rogueFlight.js";
import { encounterLayers } from "./encounterLayers.js";
import { wizardLayers } from "./wizardMotion.js";
import { whirlDelay } from "./featureScores.js";
import { elementLayers } from "./elementLayers.js";
import { catalogueLayers } from "./catalogueLayers.js";
import { giftEntry } from "./classCatalogueFacts.js";
import { frenzy, vigilant } from "./classCatalogueScores.js";
export const secondaryCues = new Set(["parry", "kindle", "eat", "spend", "reveal", "pulse", "miss", "move", "flare", "roll", "avert", "clean", "deaf", "stifle", "thorn", "truce", "dispel", "fire", "shock", "ice", "acid", "peal", "stored", "hit", "darkHit", "turn", "damage", "restrain", "release", "consumed", "gift", "mend", "burn", "spores"]);
const polar = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const point = (p, angle, length) => ({ x: p.x + length * Math.cos(angle), y: p.y + length * Math.sin(angle) });
// A strike drawn from the left: turned towards the target, mirrored when it goes left so it is never upside down.
const strikePose = (a, b) => {
  const facing = b.x < a.x ? -1 : 1;
  return { mirror: facing < 0, rotation: Math.atan2(facing * (b.y - a.y), facing * (b.x - a.x)) * 180 / Math.PI };
};
// The cube a feature sweeps (Clockwork Cavalcade): its middle, and the way it goes, as the area tool draws it from the square
// beside the caster: half a square back to its face, and half a square aside when its width is even.
export function cubePreview({ start, end, dpi, widthSquares = 6 } = {}) {
  const length = Math.hypot(end?.x - start?.x, end?.y - start?.y);
  if (!(length > 0) || !(dpi > 0)) return null;
  const way = { x: (end.x - start.x) / length, y: (end.y - start.y) / length }, aside = widthSquares % 2 === 0 ? dpi / 2 : 0;
  const face = { x: start.x - way.x * dpi / 2 - way.y * aside, y: start.y - way.y * dpi / 2 + way.x * aside };
  return { type: "circle", start: face, origin: face, destination: { x: face.x + way.x * length / 2, y: face.y + way.y * length / 2 } };
}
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

// An arrow's tip, at each frame of its flight: it covers the strip, five squares drawn and as many as needed stretched, in
// frames, after a short run on the bow. Frames before a clip starts, so that its frame lands falls as the tip is there.
const tipFrame = (shot, reached, length) => (length > .5 ? ((reached / .45) / (length / 5) - .4) / 13.7 * shot.frames : 0);
const shotDelay = (shot, reached, length) => Math.max(0, Math.round(shot.at + tipFrame(shot, reached, length) - shot.lands));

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
    case "affected": return facts.affected?.includes(id) === true;
    case "struck": return ["hit", "critical"].includes(result);
    case "slip": return result === "failed";
    case "passed": return result === "passed";
    case "failed": return result ? result === "failed" : facts.restored?.includes(id) === true;
    default: return true;
  }
}

export function partyLayers({ score, effects, mode, source, diameter, casterId, targets, dpi, gridScale,
  preview, placement, choice, facts, zoneId }) {
  if (score.catalogue) return catalogueLayers({ score, effects, mode, source, diameter, casterId, targets, dpi, gridScale, preview, placement, choice, facts, zoneId });
  if (score.encounter) return encounterLayers({ score, effects, mode, source, diameter, casterId, targets, dpi, gridScale, placement, choice, facts, zoneId });
  if (score.elemental) return elementLayers({ score, effects, mode, source, diameter, casterId, targets, dpi, gridScale, preview, placement, choice, facts, zoneId });
  if (score.appliedFlight && !facts.flight) return [];
  if (score.confirmedPlace && !valid(preview?.destination)) return [];
  if (score.id === frenzy && (!facts.joined || !(facts.wait > 0))) return [];
  if (score.appliedPill && mode === "start" && !facts.applied?.length) return [];
  const travel = facts.travel && score.phases.some(p => p.travelBurn);
  if (!travel && (score.id === "shatter" || (score.place && score.place !== "stay")) && !valid(placement) && !(facts.element === "swap" && targets[0]?.center)) return [];
  const scale = Number(gridScale?.multiplier);
  const cell = scale > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / scale : dpi;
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
  // from: the creature a feature leaves for another one (to): one of the event's, or the caster.
  const from = !facts.from ? null : facts.from === casterId ? (valid(source) ? { id: casterId, center: source, diameter } : null)
    : targets.find(t => t.id === facts.from && valid(t.center)) || null;
  // before: whoever the blow came from, before that one (a chain of three).
  const before = facts.before ? targets.find(t => t.id === facts.before && valid(t.center)) || null : null;
  const onward = targets.filter(t => t.id !== from?.id && t.id !== before?.id);
  // who: the creatures a phase concerns, among those of the event. max: with more than this, none of them.
  const chosen = p => {
    const people = p.who === "others" ? targets.filter(t => t.id !== casterId) : p.who === "gained" ? targets.filter(t => facts.gained?.includes(t.id))
      : p.who === "from" ? (from ? [from] : []) : p.who === "to" ? onward : targets;
    return p.max && people.length > p.max ? [] : people;
  };
  // Whether the clips have a way to go: more than reach squares between the two ends. Between the caster and the target,
  // or between the creature left and the next one.
  const ends = [from?.center || source, onward[0]?.center];
  const far = ends.every(valid) && Math.hypot(ends[1].x - ends[0].x, ends[1].y - ends[0].y) / cell > (score.reach || 2.2);
  // line: as far as an arrow that stops at nobody goes, so many squares or up to the farthest creature struck.
  const lineOf = squares => {
    if (!valid(source)) return null;
    const last = targets.filter(t => valid(t.center)).sort((a, b) => cellsTo(b.center) - cellsTo(a.center))[0];
    if (!last || cellsTo(last.center) < .01) return null;
    const angle = polar(source, last.center), length = Math.max(squares, cellsTo(last.center));
    return { angle, length, end: point(source, angle, length * cell) };
  };
  // The frames an arrow takes to this creature: to its edge, or, on a line, as it passes beside its centre.
  const shotTo = (p, token) => {
    const start = p.who === "to" && from ? from.center : source;
    if (!p.shot || !valid(start) || !valid(token.center)) return 0;
    if (p.shot.line) {
      const line = lineOf(p.shot.line);
      const along = line ? Math.cos(polar(source, token.center) - line.angle) * cellsTo(token.center) : 0;
      return line ? shotDelay(p.shot, along, line.length) : 0;
    }
    const squares = Math.hypot(token.center.x - start.x, token.center.y - start.y) / cell;
    return shotDelay(p.shot, squares - .6 * (token.diameter || dpi) / cell, squares);
  };
  // Giant's Might: a token that grew, or at the end one that stands on more than a square.
  const grown = mode === "end" ? diameter / dpi >= 1.5 : facts.grown === true;
  for (const p of score.phases) {
    if ((mode === "end") !== (p.phase === "end")) continue;
    if (travel && !p.travelBurn) continue;
    if (p.exit && p.exit !== facts.exit) continue;
    if (score.maneuver && p.anchor === "c" && !facts.swing) continue;
    if (p.grown !== undefined && p.grown !== grown) continue;
    if (p.ward && (p.ward === "self") !== (facts.fallen === casterId)) continue;
    const effect = effects[p.id];
    const anchor = p.anchor;
    // stay: what is drawn at its point needs one; what goes on the creatures does not.
    if (score.place === "stay" && anchor === "dest" && !valid(preview?.destination)) continue;
    if (p.element && p.element !== (score.id===absorbId ? absorbedType(choice) || absorbedType(facts.element) : facts.element || score.element)) continue;
    const slot = Number(facts.slotLevel) || 1;
    if (p.slots && (slot < p.slots[0] || slot > p.slots[1])) continue;
    if (p.passing !== undefined && p.passing !== !!from) continue;
    const byReach = p.near !== undefined || p.far !== undefined;
    if (byReach && p[far ? "far" : "near"] === undefined) continue;
    const opens = travel ? 0 : byReach ? p[far ? "far" : "near"] : p.at || 0;
    if (facts.recordOnly && anchor !== "origin") continue;
    if (facts.returnAt) {
      if (anchor !== "dest" || !valid(facts.returnAt)) continue;
      layers.push({ effectId: p.id, effect, delay: 0, persistent: false, layer: "ATTACHMENT", scale: 1,
        kind: "circle", center: facts.returnAt, radius: diameter / 2, anchor: "area", attachedTo: "", confirmedReturn:true });
      continue;
    }
    if (facts.strike && (anchor === "dest" || (anchor === "origin" && !facts.first))) continue;
    const persistent = p.phase === "loop";
    // Used again on the same creature: the loop alone.
    if (facts.renewed && !persistent) continue;
    const contact = mode === "start" ? score.postContact || 0 : 0;
    const delay = facts.renewed ? 0 : Math.max(0, opens + contact + (facts.wait || 0) - (facts.strike && !facts.first ? 21 : 0)) * 1000 / 30;
    const common = { effectId: p.id, effect, delay, persistent, layer: p.layer || "ATTACHMENT", scale: 1,
      ...(p.sync && persistent ? { offsetMs:p.sync*1000/30 } : {}),
      ...(p.follows && persistent ? { offsetMs: p.frames * 1000 / 30 } : {}),
      ...(p.fadeOut ? { fadeOutMs: p.fadeOut * 1000 / 30 } : {}),
      ...(p.z ? { z: p.z } : {}),
      ...(p.stop ? { duration: p.stop * 1000 / 30, cut: true } : {}),
      ...(p.over && facts.spends ? { over: { lifecycleId: facts.spends, fadeMs: p.over * 1000 / 30 } } : {}),
      ...(p.asLoop ? { asLoop: p.asLoop } : {}),
      // Drawn for the size the token is about to take: it does not grow with it.
      ...((score.grows && grown) || p.shape ? { ownScale: true } : {}),
      ...(score.casterOnly || p.casterOnly ? { privateCaster: true } : {}) };
    // slide: the token carried to the place chosen, within these frames of the clip.
    const carried = (id, at) => p.slide && valid(at) && valid(aim)
      ? { slide: { id, at: { x: at.x, y: at.y }, by: { x: aim.x - at.x, y: aim.y - at.y }, from: p.slide[0] * 1000 / 30, to: p.slide[1] * 1000 / 30 } } : {};
    function circle(pos, radius, attach = "", id = "", extra = {}) {
      if (!valid(pos) || !(radius > 0)) return;
      layers.push({ ...common, kind: "circle", center: pos, radius,
        anchor: attach === "caster" ? "caster" : attach === "target" ? "target" : "area",
        attachedTo: attach, ...(id ? { targetId: id } : {}), ...extra });
    }
    // Steel Wind Strike is resolved one attack at a time. Drive the finite
    // steel_stay portrait separately from the shorter flourish. The player
    // can decide to teleport later, in a distinct command.
    if (p.clip === "p-flourish-A" && facts.opening && facts.strike && facts.first
      && targets.some(t => ["hit","critical","miss"].includes(facts.outcomes?.[t.id]))) {
      circle(origin, diameter / 2, "", "", { portraitOnly:true, portraitFrames:49, oneShot:true });
    }
    if (p.monk) {
      if (accepts(p.when, facts, targets[0]?.id, choice))
        monkLayer(p, circle, strikePose, { source, targets, diameter, casterId, preview, facts });
      continue;
    }
    if (p.wizard) {
      if (["raise", "recharge", "save", "break", "heal", "youth"].includes(p.wizard)) {
        const moment = mode === "end" ? (facts.element || "break") : (facts.element || "raise");
        if (moment !== p.wizard) continue;
      } else {
        if (accepts(p.when, facts, "", choice)) {
          layers.push(...wizardLayers(p, common, { source, targets, diameter, dpi, preview, facts }));
        }
        continue;
      }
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
    if (p.moving || p.contact || anchor === "crossing") {
      const target = targets[0], leap = p.moving === "leap" || anchor === "crossing";
      const a = leap ? preview?.origin : p.moving === "hand" ? target?.center : source;
      const b = leap ? preview?.destination : p.moving === "hand" ? source : target?.center;
      if (!valid(a) || !valid(b)) continue;
      if (anchor === "crossing") {
        layers.push({ ...common, kind: "target", source: a, destination: b, attachedTo: "", scaleY: cell/dpi * (b.x < a.x ? -1 : 1) });
      } else if (p.moving) {
        layers.push({ ...common, ...movingClip(p, strikePose(a,b), a, b, p.moving === "hand" ? cell : diameter,
          target?.diameter || dpi, leap ? "" : target.id) });
      } else if ((p.contact === "sneak") === !!facts.sneak) {
        const size = target.diameter || dpi;
        circle(b, size/2, "target", target.id, contactPose(p, strikePose(a,b), facts.element || score.element, size));
      }
      continue;
    }
    // The failed save identifies the viewer. Only the committed area places
    // the illusion, regardless of the viewer's size or subsequent movement.
    if (anchor === "privateZone") {
      if (!valid(placement)) continue;
      for (const token of chosen(p)) {
        if (token.id && accepts(p.when, facts, token.id, choice))
          circle(placement, cell / 2, zoneId ? "zone" : "", token.id);
      }
      continue;
    }
    if (anchor === "t" || anchor === "double" || anchor === "others") {
      const people = anchor === "others" ? facts.others || [] : anchor === "double" ? (facts.double ? [facts.double] : [])
        : p.who === "to" && facts.both ? targets : chosen(p);
      people.forEach((token, index) => {
        if (!token.id || !accepts(p.when, facts, anchor === "others" ? targets[0]?.id : token.id, choice)) return;
        if ((score.appliedPill || score.maneuver) && mode === "start" && !facts.applied?.includes(token.id)) return;
        if ((travel || score.confirmedDamage || p.confirmedDamage) && !facts.damaged?.includes(token.id)) return;
        const gift = score.id === vigilant ? giftEntry(source, token, casterId, cell) : "";
        if (p.gift && p.gift !== gift) return;
        if (score.id === "vicious-mockery" && facts.outcomes?.[token.id] !== "failed") return;
        if (p.fallen !== undefined && p.fallen !== (token.id === facts.fallen)) return;
        // Whoever is in the dark is struck once the light has uncovered it, never before.
        const dark = p.front && facts.darkness?.find(zone => valid(token.center) && Math.hypot(token.center.x - zone.x, token.center.y - zone.y) < zone.radius);
        const reached = dark ? tornAt(p, dark) + 12 : arrival(p, cellsTo(token.center));
        const other = p.fallen === undefined ? null : targets.find(entry => entry.id !== token.id)?.center;
        const [start, end] = p.fallen ? [token.center, other] : p.fallen === false ? [other, token.center]
          : p.aim === "home" ? [token.center, source] : p.aim === "dest" ? [token.center, aim]
          : p.aim === "before" ? [before?.center || source, token.center] : p.aim === "line" ? [source, lineOf(p.shot.line)?.end]
          : p.who === "from" ? [token.center, onward[0]?.center] : [p.who === "to" && from ? from.center : source, token.center];
        circle(token.center, (token.diameter || dpi) / 2, "target", token.id, {
          delay: score.id === vigilant && persistent && !gift ? 0
            : delay + (index * (p.stagger || 0) + reached + shotTo(p, token) + (p.sweep && valid(source) && valid(token.center) ? whirlDelay(polar(source, token.center)) : 0)) * 1000 / 30,
          ...(anchor === "double" ? { privateCaster: true } : {}),
          ...(facts.manualPush === token.id && (p.clip === "f-repelling-A"
            || p.clip === "f-pushing-A" && facts.outcomes?.[token.id] === "failed")
            ? { manualPush:true } : {}),
          ...(p.aim && valid(start) && valid(end) ? posed(p.aim, start, end) : {}),
          ...(p.mirror === "alternate" && index % 2 ? { mirror: true } : {}),
          ...carried(token.id, token.center),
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
      if (score.faceLeft) {
        circle(source, diameter / 2, "caster", "", { mirror: true });
        continue;
      }
      if (p.fixed) {
        circle(source, cell / 2, "caster", "", { ownScale: true });
        continue;
      }
      // aim: the clip answers a creature, and turns to it; home: it comes from that creature. place: it stays where the caster was.
      if (p.shape) {
        // Wild Shape: as wide as the wider of the two bodies. A larger one stays where the token is about to stand (shift).
        const { span = p.shape, shift } = facts;
        const middle = valid(source) && valid(shift) ? { x: source.x + shift.x, y: source.y + shift.y } : source;
        circle(middle, dpi / 2 * span / p.shape, p.shape > 1 ? "" : "caster");
        continue;
      }
      const facing = p.aim === "dest" ? aim : chosen(p)[0]?.center;
      if ((p.aim && !valid(facing)) || (p.who === "gained" && !facts.gained?.includes(casterId))) continue;
      circle(source, score.grows && persistent && facts.grown ? diameter : diameter / 2, p.place ? "" : "caster", "", p.when === "parry" ? { rotation: direction * 180 / Math.PI }
        : valid(source) ? { ...(!p.aim ? {} : p.aim === "home" ? strikePose(facing, source) : strikePose(source, facing)), ...carried(casterId, source) } : {});
    } else if (anchor === "mid") {
      // Halfway between the caster and the creature that goes along.
      if (valid(source) && from) circle({ x: (source.x + from.center.x) / 2, y: (source.y + from.center.y) / 2 }, diameter / 2, "", "", p.aim ? strikePose(source, from.center) : {});
    } else if (/^a\d/.test(anchor)) {
      const cells = Number(anchor.slice(1));
      const radius = cells * cell + (cells === 1 ? diameter / 2 : 0);
      if (p.ground && (!facts.fullRemoval || !valid(source) || !(scale > 0))) continue;
      circle(source, radius, p.ground ? "" : "caster", "", { radiusCells: cells * 2 });
    } else if (/^z\d/.test(anchor)) {
      // A static area cannot jump to the first actor when a command omits its placement.
      if (!valid(placement) && (score.pointOnly || persistent || mode === "end"
          || ["entangle", "grease", "fog-cloud"].includes(score.id))) continue;
      const cells = Number(anchor.slice(1));
      const square = ["square", "rectangle"].includes(preview?.type) && preview?.start;
      const half = square && preview.end ? Math.max(Math.abs(preview.end.x - preview.start.x), Math.abs(preview.end.y - preview.start.y)) / 2 : preview?.radius;
      const radius = half > 0 ? half : cells * cell;
      circle(center, radius, persistent && zoneId ? "zone" : "");
    } else if (anchor === "cube") {
      if (valid(origin) && valid(aim)) circle(aim, cell / 2, "", "", strikePose(origin, aim));
    } else if (anchor === "origin" || anchor === "dest") {
      if (score.id === "dimension-door" && (facts.blocked || facts.travellers)) {
        // spatial-family/017, door and door_block. One shared threshold centred
        // between the travellers. A blocked door has no arrival and one recoil
        // per actual traveller. A rejection never moves a portrait.
        const pair = (a,b) => ({ x:(a.x+b.x)/2, y:(a.y+b.y)/2 });
        if (facts.blocked) {
          if (!valid(origin)) continue;
          const guest = targets.find(t => t.id === facts.passengerId && t.id !== casterId);
          const two = valid(guest?.center);
          if (p.when === "blocked") {
            for (const actor of [origin, ...(two ? [guest.center] : [])])
              circle(actor, diameter * .86 / 2, "", "", { delay:14*1000/30 });
          } else circle(two ? pair(origin,guest.center) : origin, diameter * (two ? 1.27 : 1) / 2,
            "", "", { delay:3*1000/30, duration:21*1000/30, cut:true, fadeOutMs:5*1000/30 });
          continue;
        }
        const trip = facts.travellers.filter(t => (t.id === casterId || targets.some(a => a.id === t.id))
          && valid(t.origin) && valid(t.destination));
        if (trip[0]?.id !== casterId) continue;
        const field = anchor === "origin" ? "origin" : "destination";
        const at = trip.length === 2 ? pair(trip[0][field],trip[1][field]) : trip[0][field];
        circle(at, diameter * (trip.length === 2 ? 1.34 : 1) / 2, "", "",
          anchor === "origin" ? { travellers:trip } : {});
        continue;
      }
      const arrival = score.id === "xanathar-colpo-del-vento-dacciaio" ? preview?.destination || source : aim;
      if (p.who === "from") {
        // Whoever goes along keeps its place beside the caster.
        if (!from || !valid(origin) || !valid(aim)) continue;
        const { center } = from;
        circle(anchor === "origin" ? center : { x: center.x + aim.x - origin.x, y: center.y + aim.y - origin.y }, (from.diameter || dpi) / 2, "", "", p.aim ? strikePose(origin, aim) : {});
        continue;
      }
      // fixed: as wide as the rule says, not as the token.
      circle(anchor === "origin" ? origin : arrival, p.fixed ? cell / 2 : (diameter / 2) * (score.id === "dimension-door" && targets.length > 1 ? 1.34 : 1), "", "",
        { delay: p.clip === "p-return-A" ? Math.max(32, 26 + targets.length * 11) * 1000 / 30 : delay,
          ...(p.clip === "f-wildfire-rises-A" && facts.spiritId ? {targetId:facts.spiritId} : {}),
          ...(p.aim && valid(origin) && valid(aim) ? strikePose(origin, aim) : {}) });
    } else if (anchor === "cone") {
      if (origin && aim) circle(point(origin, direction, 3 * cell), cell / 2, "", "", { rotation: direction * 180 / Math.PI });
    } else if (anchor === "pass") {
      // From the creature left to the next one.
      const next = onward[0];
      if (!from || !valid(next?.center)) continue;
      layers.push({ ...common, kind: "target", source: from.center, destination: next.center, targetId: next.id, attachedTo: "", scaleY: cell / dpi * (p.upright && next.center.x < from.center.x ? -1 : 1) });
    } else if (anchor === "line") {
      const line = lineOf(p.line);
      if (line) layers.push({ ...common, kind: "target", source, destination: line.end, targetId: "", attachedTo: "", scaleY: cell / dpi });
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
