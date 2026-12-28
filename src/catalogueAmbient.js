import { spell } from "./cataloguePhases.js";

// party-special 001–004. T is the confirmed action, not the lead-in on the
// sample board. The 21-frame entrance is the original stage.py reveal.
const phase = (name, anchor, at, frames, side, dpi, options = {}) => ({
  clip: "s-ambient-" + name, phase: anchor === "c" ? "cast" : "impact", anchor, at, frames, side, dpi, ...options,
});
const loop = (name, anchor, at, frames, side, dpi, fade, fadeOut, extra) =>
  phase(name, anchor, at, frames, side, dpi, { phase:"loop", fade, fadeOut, ...extra });
const outside = (id, name, level, phases, extra) =>
  spell(id, name, level, phases, { outside:true, ...extra });

export const outsideScores = [
  outside("message", "Messaggio", 0, [
    phase("whisper-B","c",0,32,400,160,{ accent:12, casterOnly:true }),
    phase("whisper-B","t",12,32,400,160,{ accent:19, privateTarget:true, reverse:true }),
  ], { areaTargets:false }),
  outside("nondetection", "Anti-individuazione", 3, [
    phase("veil-A","t",0,53,400,160,{ accent:21 }),
    loop("secret-A","t",36,60,320,160,13,0,{ privateTarget:true }),
  ], { areaTargets:false }),
  outside("scrying", "Scrutare", 5, [
    loop("focus-A","c",0,72,480,160,16,9,{ casterOnly:true }),
    // No sensor by inference. The current action confirms the focus on
    // the caster only, never the subject of a successful remote viewing.
  ], { selfOnly:true, concentration:true, casterOnly:true }),
  outside("tiny-hut", "Capanna", 3, [
    loop("canopy-A","z2",0,60,528,88,15,7,{ view:"outside" }),
    loop("lining-A","z2",0,60,528,88,15,7,{ view:"inside" }),
  ], { pointOnly:true }),
  outside("prayer-of-healing", "Preghiera di guarigione", 2, [
    phase("prayer-A","c",0,72,480,160,{ accent:43 }),
    phase("mercy-A","t",29,45,400,160,{ accent:14 }),
    { clip:"p-recover-H", phase:"impact", anchor:"t", at:30, frames:51, side:480, dpi:160, accent:13 },
  ], { attempts:true, count:6 }),
  outside("animal-friendship", "Amicizia con gli animali", 1, [
    phase("tame-entry-A","t",7,21,400,160,{ fade:6 }),
    loop("tame-A","t",28,82,400,160,0,18,{ offset:21 }),
  ]),
];

const valid = point => Number.isFinite(point?.x) && Number.isFinite(point?.y);
const ms = n => n * 1000 / 30;
const facing = (a,b) => Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;

export function outsideLayers({ score, effects, mode, source, diameter, casterId, targets = [],
  dpi, gridScale, preview, placement, facts = {}, zoneId }) {
  if (mode !== "start" || facts.outside !== true || !casterId || !valid(source)) return [];
  const grid = Number(gridScale?.multiplier);
  const cell = grid > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / grid : dpi;
  const layers = [];
  const caster = { id:casterId, center:source, diameter };
  function add(p, at, size, attachedTo, extra) {
    if (!valid(at) || !(size > 0) || (facts.restoring && p.phase !== "loop")) return;
    layers.push({ effectId:p.id, effect:effects[p.id], kind:"circle", anchor:attachedTo === "zone" ? "area" : attachedTo,
      persistent:p.phase === "loop", center:at, radius:size/2, scale:1, delay:facts.restoring ? 0 : ms(p.at),
      attachedTo, layer:"ATTACHMENT", ...(p.fadeOut ? { fadeOutMs:ms(p.fadeOut) } : {}),
      ...(p.offset ? { offsetMs:ms(p.offset) } : {}), ...extra });
  }
  const [first, second, third] = score.phases;
  const applied = targets.filter(t => valid(t.center) && facts.applied?.includes(t.id));
  const recipient = applied.length === 1 ? applied[0] : null;
  switch (score.id) {
    case "message": {
      if (!recipient || recipient.id === casterId || targets.length !== 1) break;
      const direction = facing(source,recipient.center);
      // Each participant sees their own endpoint. Only an explicit reply
      // starts a second cue and swaps voice and reception.
      const reply = facts.reply === true;
      for (const [t, receiver, rotation] of [[caster,reply,direction],[recipient,!reply,direction+180]]) {
        const p = receiver ? second : first;
        add(p,t.center,t.diameter,t === caster ? "caster" : "target",{
          targetId:t.id, privateTarget:true, rotation, ...(receiver ? { reverse:true } : {}),
        });
      }
      break;
    }
    case "nondetection":
      if (recipient && targets.length === 1) for (const p of score.phases)
        add(p,recipient.center,recipient.diameter,"target",{ targetId:recipient.id, ...(p.privateTarget ? { privateTarget:true } : {}) });
      break;
    case "scrying":
      if (facts.active === true) add(first,source,cell,"caster",{ privateCaster:true, shift:{ x:cell,y:0 } });
      break;
    case "tiny-hut": {
      if (facts.hut !== true || !zoneId || preview?.type !== "circle" || !valid(placement)) break;
      const radius = preview.radius > 0 ? preview.radius : cell*2;
      for (const p of score.phases) if (!facts.view || p.view === facts.view)
        add(p,placement,radius*2,"zone",{ hutView:p.view });
      break;
    }
    case "prayer-of-healing": {
      const healed = targets.filter(t => valid(t.center) && facts.healed?.includes(t.id));
      if (!healed.length || healed.length > 6) break;
      add(first,source,diameter,"caster");
      for (const t of healed) for (const p of [second,third])
        add(p,t.center,t.diameter*.92,"target",{ targetId:t.id });
      break;
    }
    case "animal-friendship":
      for (const t of applied) {
        if (!facts.charmed?.includes(t.id) || (!facts.restoring && facts.outcomes?.[t.id] !== "failed")) continue;
        for (const p of score.phases) add(p,t.center,t.diameter,"target",{ targetId:t.id });
      }
      break;
  }
  return layers;
}
