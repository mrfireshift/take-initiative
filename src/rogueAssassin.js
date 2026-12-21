import { ID } from "./constants.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { abilitySaveDC } from "./abilityModifiersCore.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";

const meta=item=>item?.metadata?.[ID+"/meta"] || {};
export function targetNotActedYet(turnState,targetId) {
  const order=(Array.isArray(turnState?.order)?turnState.order:[]).map(id=>String(id || "").replace(/::p\d+$/u,""));
  const current=Math.max(0,Math.floor(Number(turnState?.current)||0));
  return Math.max(1,Math.floor(Number(turnState?.round)||1))===1 && order.indexOf(String(targetId || ""))>current;
}

export function assassinView(source,target,state) {
  const card=meta(source).initiativeCard;
  if (!target?.id || !card?.characterBuild?.some(c=>c?.subclassId==="ladro-assassino")
    || !targetNotActedYet(state,target.id)) return null;
  const features=getEnabledClassFeatures(card);
  if (!features.some(f=>f.id==="ladro-assassino-assassinare")) return null;
  const death=features.some(f=>f.id==="ladro-assassino-colpo-mortale");
  const victim=meta(target);
  const alert=getEnabledClassFeatures(victim.initiativeCard || {}).some(f=>f.id==="talento-allerta")
    && !hasEffectiveCondition(victim.conditions?.instances ?? victim.conditions,"Privo di sensi");
  return {death,alert,dc:death?abilitySaveDC(card,"dex"):null,turnKey:currentInitiativeTurnKey(state)};
}

export function assassination(choice,source,target,turn,action,spellId,outcome,roll) {
  if (!choice) return {};
  const view=assassinView(source,target,turn);
  if (!view || view.alert || !roll || view.turnKey!==choice.turnKey || target.id!==choice.targetId ||
      action.id!==choice.actionId || (spellId || "")!==choice.spellId || outcome!==(choice.negated===true?"hit":"critical"))
    return {reason:"Assassinare · ricontrolla turno, bersaglio, sorpresa e critico."};
  if (view.death ? !["passed","failed"].includes(choice.save) : !!choice.save)
    return {reason:"Colpo Mortale · verifica il TS su Costituzione."};
  return {double:choice.save==="failed",record:{surprised:true,critical:outcome==="critical",
    ...(view.death?{dc:view.dc,save:choice.save}:{})}};
}

// The entered amounts already include critical dice. Double the primary hit before applying defenses.
export function doubleHit(amounts) {
  for (const id of Object.keys(amounts)) {
    const value=amounts[id];
    if (value!==null && value!=="" && Number.isFinite(Number(value))) amounts[id]=2*Number(value);
  }
}
