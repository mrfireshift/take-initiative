import { revisionLayers } from "./revisionScores.js";
import { barrierLayers, WALL } from "./catalogueBarrier.js";
import { terrainLayers } from "./catalogueTerrain.js";
import { silkLayers } from "./catalogueSilk.js";
import { marshLayers } from "./catalogueMarsh.js";
import { thornLayers } from "./catalogueThorn.js";
import { formLayers } from "./catalogueForms.js";
import { gestureLayers } from "./catalogueGestures.js";
import { summonLayers } from "./catalogueSummons.js";
import { dancingLayers } from "./catalogueLights.js";
import { outsideLayers } from "./catalogueAmbient.js";
import { partialLayers } from "./cataloguePartial.js";
import { echoLayers } from "./catalogueEcho.js";
import { bellLayers } from "./catalogueBell.js";
import { escapeLayers } from "./catalogueWindEscape.js";

// The studio gives the film, phase, pivot and approved cue. The table gives the
// actual actors and the resolved action. No change to a shared token here.
const valid = point => Number.isFinite(point?.x) && Number.isFinite(point?.y);
const angle = (a,b) => Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
const ms = frames => frames * 1000 / 30;
const lerp = (a,b,k) => ({x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k});

function accepts(p,facts,id) {
  const has = key => facts[key]?.includes(id) === true;
  const outcome = facts.outcomes?.[id];
  const saved = outcome === "failed" || outcome === "passed";
  switch (p.rule) {
    case "failed": return outcome === "failed";
    case "applied": return has("applied");
    case "marked": return (outcome === "failed" || facts.restoring) && has("applied");
    case "hit": return ["hit","critical"].includes(outcome);
    case "blinded": return has("blinded");
    case "breach": return has("breached");
    case "return": return has("returned");
    case "barrier": return facts.destroyedBarrier === true;
    case "save": return saved;
    case "flow": return saved || has("temporary");
    case "damage": return has("damaged") && !["immune","miss"].includes(outcome);
    case "temporary": return has("temporary");
    case "healed": return has("healed");
    case "cleared": return has("cleared");
    case "recovery": return !!(facts.healed?.length || facts.cleared?.length);
    case "mineral": return has("petrified") && has("cleared");
    case "release": return has("cleared") && !has("petrified");
    case "attack": return ["miss","hit","critical"].includes(outcome);
    case "active": return facts.active === true;
    case "ash": return outcome === "failed" && has("destroyed");
    case "rent": return outcome === "failed" && !has("destroyed") && has("damaged");
    case "rise": return has("raised");
    case "plant": return has("plants");
    default: return false;
  }
}

export function catalogueLayers(input) {
  if (input.score.rev) return revisionLayers(input);
  const {score, effects, mode, source, diameter, casterId, targets, dpi, gridScale, preview, placement, choice, facts, zoneId} = input;
  if (score.barrier || (score.id === WALL && facts.cue === "barrier")) return barrierLayers(input);
  if (score.terrain) return terrainLayers(input);
  // A hand only exists once the corresponding board piece has been created.
  // Its observer owns the pose, including reconnection and movement.
  if (score.hand) return [];
  if (score.silk) return silkLayers(input);
  if (score.marsh) return marshLayers(input);
  if (score.thorn) return thornLayers(input);
  if (score.form) return formLayers(input);
  if (score.gesture) return gestureLayers(input);
  if (score.summon) return summonLayers(input);
  if (score.ambient) return dancingLayers(input);
  if (score.outside) return outsideLayers(input);
  if (score.partial) return partialLayers(input);
  if (score.echo) return echoLayers(input);
  if (score.bell) return bellLayers(input);
  if (facts.cue === "water-release" || facts.cue === "wind-release") return escapeLayers(input);
  const grid = Number(gridScale?.multiplier);
  const cell = grid > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / grid : dpi;
  const layers = [];
  const first = targets[0];
  const caster = {id:casterId,center:source,diameter};
  for (const p of score.phases) {
    if ((mode === "end") !== (p.phase === "end") || (p.cue || "") !== (facts.cue || "")) continue;
    const persistent = p.phase === "loop";
    const delay = ms(p.at);
    const common = {effectId:p.id, effect:effects[p.id], delay, persistent, layer:p.ground || p.below ? "DRAWING" : "ATTACHMENT", scale:1,
      ...(p.gmOnly ? {gmOnly:true} : {}),
      ...(p.privateTarget ? {privateTarget:true} : {}),
      ...(p.blur ? {blur:true, cell} : {}),
      ...(p.offset ? {offsetMs:ms(p.offset), duration:ms(p.frames-p.offset)} : {}),
      ...(p.fadeOut ? {fadeOutMs:ms(p.fadeOut)} : {}),
      ...(p.opacity != null ? {opacity:p.opacity} : {}),
      ...(p.casterOnly ? {privateCaster:true} : {})};
    function circle(center, radius, extra) {
      if (!valid(center) || !(radius>0)) return;
      layers.push({...common, kind:"circle", center, radius, anchor:"area",attachedTo:"", ...extra});
    }
    function ray(a,b,targetId,extra) {
      if (!valid(a) || !valid(b)) return;
      const dist = Math.hypot(b.x-a.x,b.y-a.y);
      if (dist < 1) return;
      const inset = Math.min(.49, (p.inset || 0)*diameter/dist);
      layers.push({...common,kind:"target",source:lerp(a,b,inset),destination:b,attachedTo:"",
        targetId, scaleY:cell/dpi, ...extra});
    }
    if (p.anchor === "field") {
      if (valid(preview?.start)) circle(placement,cell/2,p.hold ? {
        hold:true, ...(facts.restoring ? {restored:true} : {}),
        ...(zoneId ? {attachedTo:"zone"} : {fixedPoint:true,deposit:true}),
      } : {});
      continue;
    }
    if (p.rule === "wave") {
      if (preview?.type !== "line" || !valid(preview.start) || !valid(preview.end)) continue;
      const {start,end} = preview;
      if (Math.hypot(end.x-start.x,end.y-start.y) >= 1)
        circle(lerp(start,end,.5),cell/2,{rotation:angle(start,end),oneShot:true});
      continue;
    }
    if (p.anchor === "cone") {
      if (preview?.type !== "cone" || !valid(source) || !valid(preview.end)) continue;
      const length = Math.hypot(preview.end.x - source.x,preview.end.y - source.y);
      if (length < 1) continue;
      circle(lerp(source,preview.end,diameter/(2*length)),cell/2,{rotation:angle(source,preview.end)});
      continue;
    }
    if (p.rule === "move") {
      const {origin,destination} = preview || {};
      if (facts.moved && valid(origin) && valid(destination) && Math.hypot(origin.x-destination.x,origin.y-destination.y) >= 1)
        circle(p.anchor === "origin" ? origin : destination, diameter/2, { oneShot:true });
      continue;
    }
    if (p.rule === "wall") {
      if (zoneId && preview?.type === "line" && valid(preview.start) && valid(preview.end))
        ray(preview.start,preview.end,"",{anchor:"area",attachedTo:"zone"});
      continue;
    }
    if (p.anchor === "zone") {
      if (!zoneId || !valid(placement)) continue;
      if (p.rule === "cap" && preview?.type !== "circle") continue;
      if (p.rule === "zone" || p.rule === "cap")
        circle(placement,cell/2,{attachedTo:"zone"});
      // The orb follows its moving zone. Finish once at the last location,
      // never at a later save and never at the position of the caster.
      if (p.rule === "sphere") {
        const fall = score.phases.find(q=>q.rule === "fall");
        circle(placement,cell/2,{attachedTo:"zone",outro:{
          effectId:fall.id,effect:effects[fall.id],layer:"DRAWING",oneShot:true,
        }});
      }
      continue;
    }
    const actors = p.anchor === "c" ? [caster] : targets;
    for (const [index,token] of actors.entries()) {
      const {id, center} = token;
      if (!id || !valid(center) || !accepts(p,facts,id)) continue;
      if (p.anchor === "ray") {
        ray(source,center,id);
      } else if (p.anchor === "between") {
        if (!valid(source) || Math.hypot(center.x-source.x,center.y-source.y)<1) continue;
        circle(lerp(source,center,.5),cell/2,{rotation:angle(source,center),targetId:id});
      } else {
        const onCaster = p.anchor === "c";
        const anchor = onCaster ? "caster" : "target";
        const size = p.ground || p.fixed ? cell : token.diameter || dpi;
        const fixed = p.fixedPoint && facts.origins?.[id];
        if (p.fixedPoint && facts.restoring && !valid(fixed)) continue;
        const phase = p.stagger && index * p.stagger % p.frames;
        circle(valid(fixed) ? fixed : center,(p.scale || 1)*size/2,{
          ...(p.fixedPoint ? {fixedPoint: true} : p.ground || p.below ? {} : {anchor,attachedTo:anchor}),
          ...(phase ? {offsetMs:ms(phase), mirror:!!(index % 2)} : {}),
          ...(!onCaster ? {targetId:id} : {}),
          ...(p.selfAt != null && id === casterId ? {delay:ms(p.selfAt)} : {}),
          ...(p.aim && valid(first?.center) ? {rotation:angle(center,first.center)} : {}),
          ...(p.onHeal && facts.healed?.includes(id) ? {opacity:p.onHeal} : {}),
        });
      }
    }
  }
  return layers;
}
