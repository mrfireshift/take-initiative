import { ID } from "./constants.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { astralState } from "./monkAstral.js";
import { sunShieldOff } from "./monkDefenseCore.js";
import { ARMS, VISAGE, BODY, AWAKENED, SHIELD, PALM, TRANQUILITY } from "./monkOptions.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";

const meta = item => item?.metadata?.[ID+"/meta"];
const forms = new Set([ARMS,VISAGE,AWAKENED,BODY,SHIELD]);
export const managedMonkLoop = id => forms.has(id);
export const skipMonkInstance = id => managedMonkLoop(id) || id===PALM;
export const wind = "monaco-ki-passo-del-vento";

// Il riposo lungo applica una condizione automatica, senza una seconda istanza di magia.
export function tranquilityLoops(conditions, id) {
  const pills = Array.isArray(conditions) ? conditions : conditions?.instances;
  return (Array.isArray(pills) ? pills : []).filter(c=>c?.id && c.active!==false && c.effectId===TRANQUILITY)
    .map(c=>({spellId:"sanctuary",lifecycleId:"monk-sanctuary:"+c.id,casterId:id,targetIds:[id]}));
}

// Gli stadi dipendono dalle condizioni reali. Il Corpo sostituisce solo il volto,
// conservando la guardia delle Braccia. Lo Scudo è acceso anche prima del primo interruttore.
export function monkLoops(item, round = null) {
  const data = meta(item), card = data?.initiativeCard;
  if (!card?.characterBuild?.some(c=>c.classId==="monaco")) return [];
  const active = [];
  const add = (featureId,lifecycleId,parents=[lifecycleId]) => {
    if (lifecycleId) active.push({featureId,lifecycleId,casterId:item.id,targetIds:[item.id],parents});
  };
  if (!sunShieldOff(item) && getEnabledClassFeatures(card).some(f=>f.id===SHIELD))
    add(SHIELD,"monk-light:"+item.id);
  const conditions = data.conditions?.instances || data.conditions;
  if (!Array.isArray(conditions) || !conditions.some(c=>forms.has(c?.effectId))) return active;
  const state = astralState(item,round);
  const identity = id => conditions.find(c=>c?.active!==false && c.effectId===id && c.sourceId===item.id)?.parentEffectId
    || data.classFeatureState?.instances?.find(i=>i.featureId===id)?.instanceId;
  if (state.awake) add(AWAKENED,identity(AWAKENED));
  else {
    if (state.arms) add(ARMS,identity(ARMS));
    if (state.body && identity(VISAGE) && identity(ARMS)) add(BODY,"monk-body:"+identity(ARMS)+":"+identity(VISAGE),[identity(ARMS),identity(VISAGE)]);
    else if (state.visage) add(VISAGE,identity(VISAGE));
  }
  return active;
}

// Un confronto locale e leggero. Nessuna scrittura sul token o sul turno.
export function monkSignature(items) {
  const rows = [];
  for (const item of items || []) {
    const data = meta(item);
    if (!data?.initiativeCard?.characterBuild?.some(c=>c.classId==="monaco" && c.level>=3)) continue;
    const pills = data.conditions?.instances || data.conditions;
    rows.push([item.id,data.hp===0,data.initiativeCard.characterBuild,data.initiativeCard.enabledClassFeatureIds,
      Array.isArray(pills) && pills.map(c=>[c?.id,c?.active,c?.condition]),data.classFeatureState?.instances?.map(i=>i.instanceId)]);
  }
  return JSON.stringify(rows);
}

export function windStep(token, old, turn) {
  const bonus = meta(token)?.pcAttackState?.monkTurn;
  if (!old || bonus?.bonus!=="wind" || !bonus.turnKey || bonus.turnKey!==currentInitiativeTurnKey(turn)) return null;
  const dx=token.position.x-old.x, dy=token.position.y-old.y;
  return Math.hypot(dx,dy)>=1 ? Math.atan2(dy,dx)*180/Math.PI : null;
}
