import { phase, spell } from "./cataloguePhases.js";

export const gestures = Object.freeze({
  flesh: "flesh-to-stone", crown: "xanathar-corona-di-stelle", scatter: "xanathar-disperdere",
  ward: "xanathar-interdizione-primordiale", blink: "blink", wind: "xanathar-investitura-del-vento",
  stone: "xanathar-investitura-della-pietra", shield: "xanathar-invulnerabilita", pebble: "xanathar-pietra-magica",
});
const { flesh, crown, scatter, ward, blink, wind, stone, shield, pebble } = gestures;
const hold = { phase: "loop", hold: true };
const gesture = (id, name, level, phases, extra) => spell(id, name, level, phases, { gesture:true, ...extra });

// The director's clocks are in frames from each action. Never fast-forward the
// game through the compressed turns of a studio demonstration.
export const gestureScores = [
  gesture(flesh, "Carne in pietra", 6, [
    phase("earth-bind-A", "t", 0, "bound", hold),
    phase("earth-statue-A", "t", 0, "statue", hold),
    phase("earth-bind-A", "t", 0, "release", { reverse:true }),
  ]),
  gesture(crown, "Corona di Stelle", 7, [
    phase("radiant-mote-B", "c", 0, "orbit", { fade:9 }),
    phase("radiant-comet-B", "ray", 0, "comet"),
    phase("radiant-nova-B", "t", 7, "nova", { offset:4 }),
  ]),
  gesture(scatter, "Disperdere", 6, [
    phase("spatial-quiver-A", "t", 2, "quiver"),
    phase("spatial-disperse-A", "t", 12, "departure"),
    phase("spatial-settle-A", "t", 16, "arrival"),
  ], { attempts:true }),
  gesture(ward, "Interdizione Primordiale", 6, [
    phase("psychic-five-A", "c", 1, "resistance", { fade:13, fadeOut:5 }),
    phase("psychic-immune-fire-A", "c", 0, "fire", { fade:5, fadeOut:7 }),
  ]),
  gesture(blink, "Intermittenza", 3, [
    phase("spatial-phase-B", "c", 12, "phase"),
    phase("spatial-resume-B", "c", 0, "resume"),
  ]),
  gesture(wind, "Investitura del Vento", 6, [
    phase("wind-mantle-A", "c", 1, "mantle", { fade:9, fadeOut:10, below:true }),
    phase("wind-blast-A", "field", 0, "gust", { below:true }),
  ]),
  gesture(stone, "Investitura della Pietra", 6, [
    phase("earth-mantle-A", "c", 0, "mantle", hold),
    phase("earth-stomp-A", "field", 0, "quake", { below:true }),
  ]),
  gesture(shield, "Invulnerabilità", 9, [
    phase("protection-adamant-C", "c", 1, "adamant", { fade:14 }),
    phase("protection-quench-C", "c", 0, "quench"),
  ]),
  gesture(pebble, "Pietra Magica", 0, [
    phase("earth-imbue-C", "c", 0, "imbue"),
    phase("earth-shot-C", "c", 0, "shot", { fade:3, fadeOut:4 }),
    phase("earth-chip-C", "t", 8, "chip"),
  ]),
];

// Explicit fixtures for the catalogue geometry test and studio only.
export function gestureSample(id, target) {
  switch (id) {
    case flesh: return { bound:[target] };
    case crown: return { stars:7, total:7 };
    case scatter: return { selected:[target] };
    case ward: return { ward:"resistance" };
    case blink: return { cue:"phase" };
    case wind: case stone: return { mantle:true };
    case shield: return { immune:true };
    case pebble: return { charged:true };
  }
}

const ms = f => f * 1000 / 30;
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const angle = (a,b) => Math.atan2(b.y-a.y, b.x-a.x);
const degrees = r => r * 180 / Math.PI;
const shifted = (p,r,x,y=0) => ({
  x:p.x + Math.cos(r)*x - Math.sin(r)*y, y:p.y + Math.sin(r)*x + Math.cos(r)*y,
});
const strike = result => result === "hit" || result === "critical";
const thrown = result => result === "miss" || strike(result);

export function gestureLayers({ score, effects, mode, source, diameter, casterId, targets = [], dpi, gridScale,
  preview, placement, facts = {} }) {
  if (mode === "end" || !casterId || !point(source) || !(dpi > 0)) return [];
  const grid = Number(gridScale?.multiplier);
  const cell = grid > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / grid : dpi;
  const layers = [];
  const caster = { id:casterId, center:source, diameter:diameter || dpi };
  const { cue, restoring } = facts;
  for (const p of score.phases) {
    const persistent = p.phase === "loop";
    if (restoring && !persistent) continue;
    const common = {
      effectId:p.id, effect:effects[p.id], delay:ms(restoring ? 0 : p.at), persistent,
      layer:p.below ? "DRAWING" : "ATTACHMENT", scale:1,
      ...(persistent ? { gesture:p.rule } : { oneShot:true }),
      ...(p.hold ? { hold:true, ...(restoring ? { restored:true } : {}) } : {}),
      ...(p.reverse ? { reverse:true } : {}),
      ...(p.offset ? { offsetMs:ms(p.offset), duration:ms(p.frames-p.offset) } : {}),
      ...(p.fadeOut ? { fadeOutMs:ms(p.fadeOut) } : {}),
    };
    const circle = (center, size, extra = {}) => {
      if (point(center) && size > 0) layers.push({ ...common, kind:"circle", anchor:"area", attachedTo:"",
        center, radius:size/2, ...extra });
    };
    const here = (actor, extra = {}) => {
      const anchor = actor === caster ? "caster" : "target";
      circle(actor.center, actor.diameter || dpi, { anchor, attachedTo:anchor,
        ...(actor === caster ? {} : { targetId:actor.id }), ...extra });
    };
    switch (p.rule) {
      case "bound": case "statue": case "release":
        for (const t of targets) {
          if (p.rule === "release" ? cue === "release" : facts[p.rule]?.includes(t.id)) here(t);
        }
        break;
      case "orbit": {
        const { stars, total } = facts;
        if (cue || !Number.isInteger(stars) || stars < 1 || ![7,9,11].includes(total) || stars > total) break;
        // The surviving slots keep their poses when a star is spent. The number
        // of slots comes from the actual spell level, including upcasts.
        for (let i = total-stars; i < total; i++) {
          here(caster, { radius:cell/2, ember:i, offsetMs:ms(9*i % p.frames),
            orbit:{ radius:.846*cell, degrees:-94 + 360*i/total, speed:70.5 } });
        }
        break;
      }
      case "comet": case "nova": case "shot": case "chip": {
        const isStar = score.id === crown;
        const t = targets[0];
        const outcome = facts.outcomes?.[t?.id];
        if (cue !== (isStar ? "launch" : "throw") || !point(t?.center) || !thrown(outcome)) break;
        const dir = angle(source,t.center), rotation = degrees(dir);
        if (p.rule === "nova" || p.rule === "chip") {
          if (strike(outcome)) here(t, { radius:cell/2, ...(isStar ? {} : { rotation }) });
          break;
        }
        const distance = Math.hypot(t.center.x-source.x, t.center.y-source.y);
        if (distance < 1) break;
        const from = shifted(source,dir,Math.min(distance * .9, isStar ? .846*cell : .39*caster.diameter));
        const to = outcome !== "miss" ? t.center : (isStar
          ? shifted(t.center,dir,0,.78*cell) : shifted(t.center,dir,.62*cell,-.69*cell));
        if (isStar) {
          layers.push({ ...common, kind:"target", source:from, destination:to, attachedTo:"", targetId:t.id,
            scaleY:cell/dpi, spend:{ of:facts.of, slot:facts.slot, center:source } });
        } else {
          circle(from,cell,{ targetId:t.id, rotation:degrees(angle(from,to)), duration:ms(p.frames), cut:true,
            flight:{ from, to, ms:ms(p.accent), lift:0 } });
        }
        break;
      }
      case "quiver": case "departure": case "arrival":
        for (const t of targets) {
          if (!facts.selected?.includes(t.id)) continue;
          const movement = facts.transfers?.[t.id];
          if (p.rule !== "quiver" && !movement) continue;
          const anchor = movement ? (p.rule === "arrival" ? movement.to : movement.from) : t.center;
          circle(anchor, t.diameter || dpi, { targetId:t.id });
        }
        break;
      case "resistance": case "fire":
        if (facts.ward === p.rule) here(caster);
        break;
      case "phase": case "resume":
        if (cue === p.rule) circle(source, caster.diameter);
        break;
      case "mantle":
        if (!cue && facts.mantle) here(caster);
        break;
      case "gust":
        if (cue === "gust" && point(preview?.start)) {
          const pushes = targets.filter(t => facts.outcomes?.[t.id] === "failed" && [1,2].includes(facts.pushes?.[t.id]))
            .map(t=>({id:t.id,cells:facts.pushes[t.id]}));
          circle(placement,cell,pushes.length ? { pushes } : {});
        }
        break;
      case "quake":
        if (cue === "quake") circle(source, cell);
        break;
      case "adamant":
        if (!cue && facts.immune) here(caster);
        break;
      case "quench":
        if (cue === "quench" && point(targets[0]?.center))
          here(caster, { rotation:degrees(angle(targets[0].center,source)) });
        break;
      case "imbue":
        if (!cue && facts.charged) here(caster, { shift:{ x:.39*caster.diameter, y:0 } });
        break;
    }
  }
  return layers;
}
