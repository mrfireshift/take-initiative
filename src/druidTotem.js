import { SPIRIT_TOTEM } from "./druidOptions.js";
import { classFeatureTargetWithinRange } from "./classFeatureCore.js";
import { spellAreaRangeCells } from "./spellAreaPlacementCore.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { readAbsoluteElevation } from "./distance3d.js";

export function spiritCondition(meta) {
  const conditions=meta?.conditions?.instances ?? meta?.conditions;
  return Array.isArray(conditions)?conditions.find(c=>c.effectId===SPIRIT_TOTEM && c.active!==false):null;
}

// Keep the scale of the placed aura for save and reaction prompts without a live grid.
export function spiritGeometry(source,dpi,scale,previous) {
  const multiplier=Number(scale?.parsed?.multiplier) || 1;
  return {dpi,multiplier,radius:spellAreaRangeCells({value:9,unit:"m"},scale.parsed)*multiplier,
    elevation:previous?.geometry?.elevation ?? readAbsoluteElevation(source)};
}

export function spiritPoint(source,conditions,position,previous,dpi,scale) {
  if (![position?.x,position?.y].every(Number.isFinite) || !(dpi>0) || !scale?.parsed)
    throw new Error("Scegli il punto dello spirito sulla mappa.");
  if (hasEffectiveCondition(conditions,"Accecato"))
    throw new Error("Devi poter vedere il punto dello spirito.");
  const origin=previous?.point ?? source.position;
  const cells=spellAreaRangeCells({value:18,unit:"m"},scale.parsed);
  if (!origin || !Number.isFinite(cells) || !classFeatureTargetWithinRange({position:origin,size:1},{position,size:1},cells,dpi))
    throw new Error(previous?"Puoi spostare lo spirito fino a 18 m.":"Evoca lo spirito entro 18 m.");
  return {x:position.x,y:position.y};
}
