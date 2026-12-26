import { ID } from "./constants.js";
import { SLAYER } from "./rangerHorizon.js";

export const HUNTER_SENSE=SLAYER+"-percezione-del-cacciatore";
export const hunterPool={id:HUNTER_SENSE+"-usi",name:"Percezione del Cacciatore",classId:"ranger",
  capacity:{type:"formula",expression:"max(1, modificatore_saggezza)"},
  refresh:[{event:"riposo_lungo",amount:"massimo"}]};

export function withHunterSense(feature) {
  if (feature.id!==HUNTER_SENSE) return feature;
  return {...feature,automationLevel:"assistita",effectPlan:{kind:"none"},
    description:"Seleziona una creatura visibile entro 18 m. Il GM legge le difese ai danni registrate. Se la creatura è protetta dalla divinazione il risultato appare vuoto.",
    targetMode:"selection",targeting:{mode:"single-target",rangeMeters:18,maxTargets:1,excludeSource:true},
    trackedResourcePoolIds:[hunterPool.id],resourceCosts:[{poolId:hunterPool.id,amount:1}],
    runtimeSupport:{status:"implemented",adapter:"resource-only",reason:null},missingForExecution:[]};
}

export function divinationBlocked(meta) {
  const conditions=meta?.conditions?.instances ?? meta?.conditions;
  return [meta?.[ID+"/spells"],conditions].some(list=>Array.isArray(list) &&
    list.some(p=>p?.active!==false && (p.spellId==="nondetection" || p.effectId==="nondetection")));
}

export async function inspectDefenses(api,source,target,protectedTarget) {
  const [dpi,scale,{reactionDistanceFunction},defenses]=await Promise.all([
    api.scene.grid.getDpi(),api.scene.grid.getScale(),import("./reactionSceneContext.js"),import("./damageDefensesCore.js")]);
  if (!target?.position || !source?.position || !(dpi>0 && scale?.parsed?.multiplier>0))
    throw new Error("Verifica posizione e scala.");
  const meters=reactionDistanceFunction({dpi,scale})(source,target);
  if (!Number.isFinite(meters) || meters>18) throw new Error("Bersaglio fuori portata.");
  const key=ID+"/meta",meta=target.metadata?.[key];
  const masked=divinationBlocked(meta);
  const empty="Nessuna difesa ai danni rilevata.";
  if (masked || protectedTarget) return empty;
  const rows=defenses.damageDefensesForItem(target,key);
  const marker=defenses.nonmagicalDefenseMarkerForItem(target,key);
  const result=[];
  for (const [field,label] of [["immunities","Immunità"],["resistances","Resistenze"],["vulnerabilities","Vulnerabilità"]]) {
    const types=rows[field].map(type=>defenses.damageTypeLabel(type)+(marker?.types.includes(type)
      ?" ("+defenses.nonmagicalDefenseText(marker.except)+")":""));
    if (types.length) result.push(label+" · "+types.join(", "));
  }
  return result.join(" / ") || empty;
}
