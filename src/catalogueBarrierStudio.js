import { GATE, GLOBE, SPHERE, WALL } from "./catalogueBarrier.js";

const cues = {
  [GATE]: [["","Primo varco"],["far","Secondo varco"],["transit","Transito attivo"]],
  [GLOBE]: [["","Globo fisso"],["excluded","Magia esterna esclusa"]],
  [SPHERE]: [["","Confinamento"],["saved","TS riuscito"],["barrier","Disintegrazione"]],
  [WALL]: [["","Parete"],["cap","Cupola"],["barrier","Disintegrazione · parete"],["cap-break","Disintegrazione · cupola"]],
};

export function barrierOptions(id) {
  return cues[id]?.map(([value,label]) => ({ value,label }));
}

// All examples are synthetic. Even the destructive cue only builds layers.
export function barrierExample(id, caster, subject, dpi, mode, option) {
  const origin = caster.center, aim = subject?.center || { x:origin.x+4*dpi, y:origin.y };
  const common = { spellId:id, casterId:caster.id, caster, sceneDpi:dpi, mode, lifecycleId:"studio",
    targetIds:[], targets:[], zoneId:"studio-zone" };
  const circle = (start,n) => ({ type:"circle", start, end:{ x:start.x+n*dpi,y:start.y }, radius:n*dpi, dpi });
  if (id === GATE) {
    if (option !== "transit" || !subject) return {
      ...common, preview:circle(aim,1), facts:{ ring:{ far:option === "far" } },
    };
    return { ...common, targetIds:[subject.id], targets:[subject],
      facts:{ cue:"transit", transit:{ id:subject.id, origin, destination:aim,
        entry:{ center:origin,rotation:0 }, exit:{ center:aim,rotation:180 } } } };
  }
  if (id === GLOBE) {
    if (option !== "excluded") return { ...common, preview:circle(origin,2) };
    const contact = Math.hypot(aim.x-origin.x,aim.y-origin.y) > 2*dpi ? aim : { x:origin.x+4*dpi,y:origin.y };
    return { ...common, preview:circle(contact,2), facts:{ cue:"excluded",excluded:true } };
  }
  const broken = option === "barrier" || option === "cap-break";
  const cause = broken ? { cue:"barrier", destroyedBarrier:true } : {};
  if (id === WALL) {
    const cap = option === "cap" || option === "cap-break";
    const preview = cap ? circle(aim,2) : { type:"line", start:{ x:aim.x,y:aim.y-2*dpi },
      end:{ x:aim.x,y:aim.y+2*dpi }, dpi };
    return { ...common, mode:broken ? "end" : mode, preview, facts:cause };
  }
  const targets = subject ? [subject] : [], targetIds = targets.map(t => t.id);
  return { ...common, mode:broken ? "end" : mode, zoneId:"", targets, targetIds,
    facts:{ ...cause, shell:subject?.id, applied:option === "saved" ? [] : targetIds } };
}
