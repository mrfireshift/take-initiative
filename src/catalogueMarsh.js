import { phase, spell } from "./cataloguePhases.js";

export const mire = "cloudkill";
export const ebony = "black-tentacles";
const field = { marsh:true, pointOnly:true, concentration:true };
export const marshScores = [
  spell(mire, "Nube Mortale", 5, [
    phase("marsh-mire-A", "area", 0, "mist", { fade:18, fadeOut:21 }),
  ], field),
  spell(ebony, "Tentacoli Neri di Evard", 4, [
    // The mask and fade of frames 0–16 are in the opening. The ground
    // continues at frame 17 without restarting the motion of the tentacles.
    phase("marsh-ebony-entry-A", "area", 0, "open"),
    phase("marsh-ebony-A", "area", 17, "ground", { offset:17 }),
    // In the study, compression starts at F37, the hold at F44, contact
    // at F45. In play this clock starts with the committed saving throw.
    phase("marsh-bind-A", "t", 7, "bind", { fade:6, fadeOut:7 }),
    phase("marsh-crush-A", "t", 0, "crush"),
  ], field),
];

const ms = frames => frames * 1000 / 30;
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);

export function marshLayers({ score, effects, mode, casterId, targets = [], zoneId,
  placement, facts = {}, dpi, gridScale }) {
  if (mode === "end" || !casterId || !zoneId || !(dpi > 0)) return [];
  const grid = Number(gridScale?.multiplier);
  const cell = grid > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / grid : dpi;
  const { cue = "", restoring = false } = facts;
  const layers = [];
  for (const p of score.phases) {
    const persistent = p.phase === "loop";
    if (restoring && !persistent) continue;
    const base = { effectId:p.id, effect:effects[p.id], kind:"circle", radius:cell / 2, scale:1,
      delay:ms(restoring ? 0 : p.at), persistent,
      ...(persistent ? {} : { oneShot:true }),
      ...(p.fadeOut ? { fadeOutMs:ms(p.fadeOut) } : {}),
      ...(p.offset ? { offsetMs:ms(p.offset) } : {}) };
    if (p.anchor === "area") {
      // The WebMs include their transparent margins. The 6-cell film
      // paints a 4×4 square, the 10-cell film a circle of radius 4.
      if (cue || !point(placement)) continue;
      layers.push({ ...base, anchor:"area", attachedTo:"zone", layer:"DRAWING", center:placement,
        quiet:true, ...(p.rule === "mist" ? { drift:true } : {}) });
      continue;
    }
    if (!["seize", "crush"].includes(cue) || !facts.parent || targets.length !== 1) continue;
    const target = targets[0];
    if (!target?.id || !point(target.center)) continue;
    const hold = p.rule === "bind";
    if (hold ? cue !== "seize" || !facts.applied?.includes(target.id) : !facts.damaged?.includes(target.id)) continue;
    layers.push({ ...base, anchor:"target", attachedTo:"target", layer:"ATTACHMENT", center:target.center,
      targetId:target.id, ...(hold ? { marshGrip:facts.parent } : { struck:[target.id] }) });
  }
  return layers;
}
