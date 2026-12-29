// This director is bundled only with the VTT. It receives the actual layers
// visible to this observer after filtering, and no scene or mutation API.
import { formMotion } from "./portraitForms.js";
import { revBuffMotion } from "./revBuffMotion.js";
import { encounterMotion } from "./portraitEncounter.js";
import { thornMotion } from "./portraitThorn.js";
import { revNatureMotion } from "./revNaturePortrait.js";
import { terrainMotion } from "./portraitTerrain.js";
import { revZonesMotion } from "./revZonesMotion.js";
import { escapeMotion } from "./portraitEscape.js";
import { elementsMotion } from "./portraitElements.js";
import { barrierMotion } from "./portraitBarrier.js";
import { partyMotion } from "./portraitParty.js";
import { arcaneMotion } from "./portraitArcane.js";
import { martialMotion } from "./portraitMartial.js";
import { divineMotion } from "./portraitDivine.js";

export function film(layer) {
  return String(layer.effectId || "").split("--")[0];
}
function ease(t) {
  const x = Math.max(0, Math.min(1, t));
  return x*x*(3-2*x);
}
const alpha = (f, a, b, x, y) => x + (y-x)*ease((f-a)/(b-a));
function keyframes(actor, last, key) {
  if (!actor?.id || !Number.isInteger(last) || last < 1 || last >= 180) return [];
  return [{ id: actor.id, keys: Array.from({length:last+1}, (_,f) => [f,...key(f)]) }];
}

const appearances = new Map([
  // Shadow 016 Furia. The walk between entrance and contact is ordinary play.
  ["s-rev-birth-A", [29,35,0,1]],
  ["s-rev-depart-A", [8,14,1,0]],
  ["s-summoning-star-C", [22,30,0,1]],
  ["s-summoning-hover-C", [22,30,0,1]],
  ["s-summoning-return-C", [3,11,1,0]],
  ["s-summoning-slaad-C", [22,30,0,1]],
  ["s-summoning-bow-A", [25,33,0,1]],
  ["s-summoning-return-A", [3,11,1,0]],
  ["s-summoning-mace-A", [25,33,0,1]],
  ["s-summoning-metal-A", [21,29,0,1]],
  ["s-summoning-clay-A", [21,29,0,1]],
  ["s-summoning-stone-A", [21,29,0,1]],
  ["s-summoning-flame-A", [20,28,0,1]],
  ["s-summoning-sea-A", [20,28,0,1]],
  ["s-summoning-wind-A", [20,28,0,1]],
  ["s-summoning-crag-A", [20,28,0,1]],
  ["s-summoning-mirth-B", [22,30,0,1]],
  ["s-summoning-fuming-B", [22,30,0,1]],
  ["s-summoning-step-B", [6,12,1,0]],
  ["s-summoning-landfall-B", [6,12,0,1]],
  ["s-summoning-trick-B", [22,30,0,1]],
  ["s-summoning-return-B", [3,11,1,0]],
  ["s-summoning-demon-C", [21,29,0,1]],
  ["s-summoning-throes-C", [0,8,1,0]],
  ["s-summoning-devil-C", [21,29,0,1]],
  ["s-summoning-yugo-C", [21,29,0,1]],
  ["s-summoning-ghost-A", [23,31,0,1]],
  ["s-summoning-putrid-A", [23,31,0,1]],
  ["s-summoning-bone-A", [23,31,0,1]],
  ["s-summoning-land-B", [19,27,0,1]],
  ["s-summoning-air-B", [19,27,0,1]],
  ["s-summoning-water-B", [19,27,0,1]],
]);

// A jump is already decided by the game. If the scene has already reached
// its destination, compensate only the portrait back to the departing veil.
// Never drag it back over a later move made before the film reached us.
function jump({ layer, layers, actors }, actor, landing, from, out, enter, back) {
  if (!actor || !actors.has(actor.id) || !layer.center) return [];
  const other = layers.find(l => film(l) === landing && l.targetId === layer.targetId);
  if (!other?.center) return [];
  const offset = Math.round(((other.delay || 0) - (layer.delay || 0)) * .03);
  const a = offset + enter, b = offset + back;
  if (out > a || a >= b) return [];
  const { x, y } = actor.center;
  const arrived = Math.hypot(x-other.center.x, y-other.center.y) < 1;
  if (!arrived && Math.hypot(x-layer.center.x,y-layer.center.y) >= 1) return [];
  const tracks = keyframes(actor, b, f => f <= out
    ? [layer.center.x-x, layer.center.y-y, alpha(f,from,out,1,0)]
    : [0,0,alpha(f,a,b,0,1)]);
  const crossing = { from:[layer.center.x,layer.center.y], to:[other.center.x,other.center.y], at:(out+a)/2 };
  return tracks.map(t => ({ ...t, crossing }));
}

function spellMotion(input) {
  const {clip,layer,caster,actors} = input;
  // Water 012, pillars. The hero spire begins at F6. Its passenger rises
  // from F8 to F31, then stays on top until the lift or the pillar ends.
  if (layer.revWall && /^s-rev-spire[12]?-A$/.test(clip) && Array.isArray(layer.lift)) {
    const height=-.843*layer.radius*2;
    return layer.lift.flatMap(id=>keyframes(actors.get(id),25,f=>
      [0,height*(layer.restored ? 1 : ease((f-2)/23)),1]).map(t=>({...t,sustain:true})));
  }
  const subject = actors.get(layer.targetId);
  // spatial-family/017. All times are relative to the named master.
  switch (clip) {
    case "s-spatial-veil-B": return jump(input,caster,"s-spatial-coalesce-B",12,17,10,14);
    case "s-spatial-shift-B": return jump(input,caster,"s-spatial-land-B",9,13,9,13);
    case "s-spatial-disperse-A": return jump(input,subject,"s-spatial-settle-A",3,8,8,12);
    case "s-summoning-step-B": return jump(input,subject,"s-summoning-landfall-B",6,12,6,12);
    case "s-summoning-landfall-B": return [];
  }
  // summoning-family/019. It is the linked spirit that appears, including
  // when the summoner has several other tokens in the area.
  const fade = appearances.get(clip);
  if (fade && subject && subject !== caster) {
    const ms = Number(layer.effect?.variants?.[0]?.duration);
    const last = fade[3] === 0 && ms > 0 ? Math.max(fade[1],Math.round(ms*.03)) : fade[1];
    return keyframes(subject,last,f=>[0,0,alpha(f,...fade)]);
  }
  return [];
}

const directors = [revBuffMotion, formMotion, escapeMotion, spellMotion, barrierMotion, martialMotion, divineMotion, arcaneMotion, elementsMotion, partyMotion, encounterMotion, thornMotion, revNatureMotion, terrainMotion, revZonesMotion];
export function portraitMotion(event, layers, geometry) {
  const actors = new Map(geometry.filter(a => a?.id && a.center && Number.isFinite(a.center.x)
    && Number.isFinite(a.center.y)).map(a => [a.id,a]));
  const caster = actors.get(event.casterId);
  const targets = (event.targetIds || []).map(id => actors.get(id)).filter(Boolean);
  const cell = event.dpi || 150;
  const replay = /(?:^|:)rehydrate:|^personal:/.test(event.eventId || "");
  const tracks = new Map();
  for (const layer of layers) {
    if (layer.slide) continue;
    const target = layer.targetId ? actors.get(layer.targetId) : targets[0];
    const input = {event,layer,clip:film(layer),layers,actors,caster,target,targets,cell};
    const keys = directors.flatMap(d => d(input)).filter(t => actors.has(t.id)
      && (!(replay || layer.restored) || t.sustain === true && layer.persistent === true)
      && !layers.some(l => l.slide?.id === t.id));
    // The local appearance keeps the token away during an actual exile.
    // Avoid multiplying the fade by itself during entry and exit.
    if (["f-arrow-banish-A","f-arrow-banish-back-A"].includes(input.clip)) continue;
    if (input.clip === "f-monk-svuota-A" || input.clip === "f-monk-inspira-A") {
      // monaco/006/src/scena.py::svanisce. Supply the reference mask
      // to hosts that support it. The sampled mean remains a fallback.
      const out = input.clip === "f-monk-svuota-A";
      for (const t of keys) t.aperture = { from:out ? 17 : 25, to:out ? 32 : 10,
        size:160, radius:84, travel:101, feather:12, amplitude:4, frequency:.08, phase:6, curve:.003 };
    }
    if (keys.length) tracks.set(layer, keys);
  }
  return tracks;
}
