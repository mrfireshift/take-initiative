import { ID } from "./constants.js";
import { mayUseMetamagic } from "./metamagicEligibility.js";
export { mayUseMetamagic };
import { classFeatureResourceStatus, getClassFeatureResourcePool, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { spellCastWithOneAction } from "./spellCastPhaseCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { bossMetadataSnapshot } from "./bossActionExecutionCore.js";

import { extendedSpellTurns, getSpellChoiceTiming, getSpellDurationTurns } from "./spells-srd.js";
import { canSplitEnchantment } from "./wizardSplit.js";
import { TWINNED, twinCost } from "./metamagicTwinned.js";
import { distantRange } from "./metamagicRange.js";
export const DISTANT="stregone-metamagia-incantesimo-distante";
import { TRANSMUTABLE_TYPES, spellDamageTypes } from "./spellDamageDefenseCore.js";
import { damageTypeLabel } from "./damageDefensesCore.js";

import { prismaticSprayDamageRays } from "./prismaticSprayRules.js";
import { spellSaveDamageFactor } from "./spellCastResolutionRules.js";
export const EMPOWERED="stregone-metamagia-incantesimo-potenziato";

// The player rerolls physical dice. The existing damage field receives the final total.
export function castHasDamageRoll(spellId,session,model) {
  const ids=session?.targetIds || [];
  if (spellId==="magic-missile") return model.targets?.context?.magicMissile?.assigned>0;
  if (spellId==="prismatic-spray") return ids.some(id=>
    session.outcomes?.[id]!=="immune" && prismaticSprayDamageRays(session.targetContext?.[id]).length>0);
  const fields=model.effects?.fields || [];
  if (!model.effects?.visible && !model.manual?.visible) return false;
  if (fields.some(field=>["primaryDamage","twin0","twin1"].includes(field.id))) return true;
  if (!fields.some(field=>field.id==="damage")) return false;
  const {mode,required}=model.targets?.outcomes || {};
  if (mode==="attack") return ["hit","critical"].includes(session.attackOutcome) ||
    (spellId==="acid-arrow" && session.attackOutcome==="miss");
  if (!required) return true;
  return ids.some(id=>{
    const outcome=session.outcomes?.[id];
    return outcome==="failed" || (outcome==="passed" && spellSaveDamageFactor(spellId,outcome)!=="zero");
  });
}

export const SEEKING="stregone-metamagia-incantesimo-mirato";
export function seekingMiss(row, session, mode, saveAttack) {
  if (!row?.selected || row.eligible===false) return false;
  if (mode==="attack-and-save") return row.key===session.primaryTargetId && session.attackOutcome==="miss";
  if (mode==="attack") return row.outcome?.value==="miss";
  return saveAttack && row.outcome?.value==="immune";
}
const SUBTLE="stregone-metamagia-incantesimo-celato";
export const HEIGHTENED="stregone-metamagia-incantesimo-intensificato";
export const CAREFUL="stregone-metamagia-incantesimo-preciso";
const TRANSMUTED="stregone-metamagia-incantesimo-trasmutato";
// Casts with a known damage type throughout the initial and any later damage.
const TYPED_CASTS = new Set([
  "delayed-blast-fireball", "freezing-sphere", "acid-arrow", "xanathar-sfera-al-vetriolo", "xanathar-immolazione", "tasha-miscela-caustica-di-tasha",
  "wall-of-ice", "wall-of-fire", "incendiary-cloud", "xanathar-creare-falo",
  "heat-metal", "call-lightning", "phb2014-dardo-stregato", "xanathar-minuscole-meteore-di-melf",
  "phb2014-punizione-tonante", "phb2014-punizione-incandescente",
  "xanathar-sfera-della-tempesta", "phb2014-freccia-folgorante",
  "burning-hands", "chain-lightning", "cone-of-cold", "fire-storm", "fireball", "flame-strike",
  "hellish-rebuke", "ice-storm", "lightning-bolt", "meteor-swarm", "ray-of-frost", "shatter", "thunderwave",
  "xanathar-coltello-di-ghiaccio", "xanathar-morsa-del-gelo", "xanathar-passo-del-tuono", "xanathar-rombo-di-tuono",
  "xanathar-sciame-di-palle-di-neve-di-snilloc", "xanathar-vampa-di-aganazzar",
  "phb2014-raggio-di-infermita", "phb2014-onda-distruttiva",
]);
const EXTENDED="stregone-metamagia-incantesimo-esteso";
const QUICKENED="stregone-metamagia-incantesimo-rapido";
export function mayCastSubtle(caster) {
  if (!mayUseMetamagic(caster)) return false;
  return getEnabledClassFeatures(caster.metadata[ID+"/meta"].initiativeCard)
    .some(feature=>(feature.sourceFeatureId || feature.id)===SUBTLE);
}

function quickenTurn(caster,state) {
  if (!state?.order?.length) return {};
  const turnKey=currentInitiativeTurnKey(state);
  if (!turnKey || initiativeTurnCreatureId(state)!==caster.id) return null;
  const previous=caster.metadata[ID+"/meta"].pcAttackState?.monkTurn;
  const turn=previous?.turnKey===turnKey ? previous : {turnKey,attacks:0};
  return turn.bonus ? null : turn;
}

const surgeEffect = (caster,id) => {
  const conditions = caster?.metadata?.[ID+"/meta"]?.conditions;
  const list = conditions?.instances ?? conditions;
  return Array.isArray(list) && list.some(c => c.active !== false && c.effectId === id);
};
const newCast = session => !(session?.readiedRelease || session?.activeActionId || session?.triggerRuntime ||
  session?.monsterActionContext || (session?.phase === "resolve" && session.activeConcentration?.instanceId));

export const surgeMute = caster => surgeEffect(caster,"buff:wild-magic-49-50:mute");
export function surgeVerbalBlock(caster,spell,session,components,optionId) {
  if (!newCast(session) || !surgeMute(caster) || optionId === SUBTLE) return "";
  const codes = String(components || spell?.italianReference?.components || "").split("(")[0];
  return /\bV\b/u.test(codes) ? "Non puoi parlare. L’incantesimo richiede una componente verbale." : "";
}

export const surgeSwift = (caster,spell,session) => newCast(session) && !session?.castContext?.ritual &&
  !session?.castContext?.wildMagicSurge && surgeEffect(caster,"buff:wild-magic-27-28:swift") && spellCastWithOneAction(spell);

// A mandatory change of casting time. Keep other Metamagic costs and choices
// in the same cast-time write, without granting a second bonus action.
export function surgeBonusCast(caster,spell,state,session,paid) {
  if (!surgeSwift(caster,spell,session)) return paid;
  if (session?.castContext?.readied) throw new Error("Non puoi preparare un incantesimo da azione bonus.");
  if (!state) throw new Error("Verifica il turno prima di usare l’azione bonus.");
  const turn = quickenTurn(caster,state);
  if (!turn) throw new Error("Azione bonus non disponibile per l’Impulso di Magia Selvaggia.");
  if (!turn.turnKey) return paid;
  const meta = caster.metadata[ID+"/meta"];
  const fields = {...paid?.patch?.fields,pcAttackState:{expected:bossMetadataSnapshot(meta,"pcAttackState"),
    value:{...meta.pcAttackState,version:1,monkTurn:{...turn,bonus:"wild-magic-27-28",elderSpell:spell.id,immediate:false}}}};
  const checks = paid?.checks || ["round","current","order"].filter(field=>state[field]!==undefined)
    .map(field=>({key:ID+"/state",field,value:state[field]}));
  return {...paid,patch:{id:caster.id,fields},checks,surgeBonus:true,spent:[paid?.spent,"azione bonus"].filter(Boolean).join(" · ")};
}

// The selection binds the source as well as the spell. A feat and the class can grant the same option.
export function metamagicOffers(caster,spell,state,session,targeting) {
  if (!mayUseMetamagic(caster) || !spell?.id || !state ||
      session?.castContext?.wildMagicSurge === spell.id ||
      session?.castContext?.readied || session?.castContext?.ritual ||
      session?.activeActionId || session?.triggerRuntime || session?.monsterActionContext) return [];
  const meta=caster.metadata[ID+"/meta"],card=meta.initiativeCard;
  const release=session?.readiedRelease;
  const heldId=release?.instanceId || (session?.phase==="resolve" ? session.activeConcentration?.instanceId : "");
  if (release || session?.phase==="resolve") {
    // At release only the physical rerolls are still open. Never spend on another hold of the same spell.
    if (!targeting?.rollOption || !heldId) return [];
    const held=meta[ID+"/spells"]?.find(entry=>entry.instanceId===heldId && entry.spellId===spell.id);
    const context=held?.castContext;
    if (context?.phase!=="prepare" || !!context.readied!==!!release ||
        (context.slotLevel!=null && Number(context.slotLevel)!==Number(session.slotLevel)) ||
        (targeting.rollOption===EMPOWERED ? context.empoweredSpell : context.seekingSpell)) return [];
  }
  const offers=[];
  for(const feature of getEnabledClassFeatures(card)) {
    const id=feature.sourceFeatureId || feature.id;
    if (targeting?.rollOption) {
      if (![SEEKING,EMPOWERED].includes(id) || targeting.rollOption!==id) continue;
      const [cost]=feature.resourceCosts;
      const reservations=Array.isArray(targeting.reserved) ? targeting.reserved : [targeting.reserved];
      const reserved=reservations.reduce((sum,o)=>o?.poolId===cost.poolId ? sum+o.amount : sum,0);
      const priced={...feature,resourceCosts:[{...cost,amount:cost.amount+reserved}]};
      if (!classFeatureResourceStatus(priced,card,meta.classFeatureState).ready) continue;
      offers.push({id,poolId:cost.poolId,amount:cost.amount,
        value:JSON.stringify([caster.id,spell.id,feature.id,currentInitiativeTurnKey(state),session?.slotLevel,...(heldId?[heldId]:[])]),
        ...(id===EMPOWERED ? {limit:Math.max(1,Math.trunc(Number(card.abilityModifiers?.cha)||0))} : {}),
        label:(id===EMPOWERED ? "Potenziato" : "Mirato")+(feature.sourceFeatureId?" (Adepto)":"")});
      continue;
    }
    if (id===QUICKENED) {
      if (!spellCastWithOneAction(spell) || surgeSwift(caster,spell,session) || !quickenTurn(caster,state)) continue;
    } else if (id===DISTANT) {
      if ((!targeting?.casterRange && !targeting?.areaPoint && !targeting?.stepRange && !["caster-range","primary-and-secondary-range"].includes(targeting?.spatialRules?.mode)) || !distantRange(spell)) continue;
    } else if (id===EXTENDED) {
      const context={...session?.castContext,slotLevel:session?.slotLevel,extendedSpell:false};
      const duration=getSpellChoiceTiming(spell,session?.variant,context)?.defaultTurns ?? getSpellDurationTurns(spell,context);
      if (!extendedSpellTurns(spell,duration,context)) continue;
    } else if (id===TWINNED) {
      if (canSplitEnchantment(card,spell,session,targeting)) continue;
      const amount=twinCost(spell,session,targeting,card.characterBuild);
      if (!amount) continue;
      const [cost]=feature.resourceCosts;
      const priced={...feature,resourceCosts:[{...cost,variable:false,amount}]};
      if (!classFeatureResourceStatus(priced,card,meta.classFeatureState).ready) continue;
      offers.push({id,amount,poolId:cost.poolId,
        value:JSON.stringify([caster.id,spell.id,feature.id,currentInitiativeTurnKey(state),amount]),
        label:"Raddoppiato · "+amount+(amount===1?" punto":" punti")+(feature.sourceFeatureId?" (Adepto)":"")});
      continue;
    } else if (id===SUBTLE) {
      // Only the list before the parenthesized material description contains component codes.
      const codes = String(targeting?.components || spell.italianReference?.components || "").split("(")[0];
      if (!/\b[VS]\b/u.test(codes)) continue;
      if (!classFeatureResourceStatus(feature,card,meta.classFeatureState).ready) continue;
      const {amount,poolId}=feature.resourceCosts[0];
      offers.push({id,amount,poolId,unseenCast:!/\bM\b/u.test(codes),
        value:JSON.stringify([caster.id,spell.id,feature.id,currentInitiativeTurnKey(state)]),
        label:"Celato · 1 punto"+(feature.sourceFeatureId?" (Adepto)":"")});
      continue;
    } else if (id===CAREFUL || id===HEIGHTENED) {
      if (!targeting?.initialSave || id===HEIGHTENED && surgeEffect(caster,"buff:wild-magic-21-22:save")) continue;
    } else if (id===TRANSMUTED) {
      if (!TYPED_CASTS.has(spell.id)) continue;
    } else continue;
    if (!classFeatureResourceStatus(feature,card,meta.classFeatureState).ready) continue;
    const {amount,poolId}=feature.resourceCosts[0];
    const key=[caster.id,spell.id,feature.id,currentInitiativeTurnKey(state)];
    if (id===CAREFUL || id===HEIGHTENED) {
      const limit=id===HEIGHTENED ? 1 : Math.max(1,Math.trunc(Number(card.abilityModifiers?.cha) || 0));
      offers.push({value:JSON.stringify(key),id,amount,poolId,limit,
        label:(id===HEIGHTENED ? "Intensificato · 3 punti" : "Preciso · 1 punto")+(feature.sourceFeatureId?" (Adepto)":"")});
      continue;
    }
    if (id===TRANSMUTED) {
      // Storm Sphere's initial bludgeoning is unchanged. Its later bolts deal lightning.
      const original=spell.id==="xanathar-sfera-della-tempesta" ? "lightning"
        : spell.id==="tasha-miscela-caustica-di-tasha" ? "acid"
        : spellDamageTypes(spell.id).find(type=>TRANSMUTABLE_TYPES.includes(type));
      if (!original) continue;
      for (const type of TRANSMUTABLE_TYPES) {
        if (type===original) continue;
        offers.push({id,amount,poolId,transmutedType:type,value:JSON.stringify([...key,type]),
          label:"Trasmutato · "+damageTypeLabel(type)+" · 1 punto"+(feature.sourceFeatureId?" (Adepto)":"")});
      }
      continue;
    }
    offers.push({value:JSON.stringify(key),
      label:(id===EXTENDED?"Esteso · 1 punto":id===DISTANT?"Distante · 1 punto":"Rapido · 2 punti")+(feature.sourceFeatureId?" (Adepto)":""),id,amount,poolId});
  }
  return offers;
}

// Follow the original casting even when a later turn opens a separate damage dialog.
export function activeDamageRoll(payload,outcomes,attacks=[],directHit=null) {
  const action=payload?.action;
  if (!payload?.instanceId || !action?.damage) return false;
  if (action.resolutionKind==="single-attack")
    return attacks.some(row=>row.targetId && ["hit","critical"].includes(row.attackOutcome));
  if (action.resolutionKind==="save-area" && action.directHit?.damage && directHit?.targetId &&
      (["hit","critical"].includes(directHit.attackOutcome) ||
        (directHit.attackOutcome==="miss" && action.directHit.onMiss==="half"))) return true;
  if (!["single-save","save-area"].includes(action.resolutionKind)) return false;
  return Object.values(outcomes || {}).some(outcome=>outcome==="failed" ||
    (outcome==="passed" && ["half","full"].includes(action.damage.onSave)));
}

export function activeRollOffers(caster,state,payload,rollOption,reserved) {
  const used=rollOption===EMPOWERED ? "empoweredSpell" : "seekingSpell";
  if (!payload?.instanceId || payload.castContext?.[used] || !mayUseMetamagic(caster)) return [];
  const meta=caster.metadata[ID+"/meta"];
  const active=[...Object.values(meta[ID+"/concentration"] || {}),...(meta[ID+"/spells"] || [])]
    .filter(spell=>spell?.instanceId===payload.instanceId && spell.spellId===payload.spellId);
  if (!active.length || active.some(spell=>spell.castContext?.[used])) return [];
  return metamagicOffers(caster,{id:payload.spellId},state,{slotLevel:payload.slotLevel ?? payload.castContext?.slotLevel},{rollOption,reserved});
}

// A physical reroll can accompany another option. Check the combined cost against the live pool
// and keep separate debits only when the class and the feat actually supply different pools.
export function addRollMetamagic(base,caster,spell,state,session,choice,operationId,rollOption) {
  const prior=base?.pointCost;
  const reserved=[prior,base?.rollCost].filter(Boolean).map(cost=>({
    poolId:cost.pool.id,amount:-cost.adjustment.delta,
  }));
  const roll=metamagicSpend(caster,spell,state,session,choice,operationId+":"+rollOption,{rollOption,reserved});
  if (!prior) return roll;
  const cost=roll.pointCost;
  const field=prior.pool.id===cost.pool.id ? "pointCost" : "rollCost";
  const previous=base[field];
  const combined={[field]:previous
    ? {...previous,adjustment:{delta:previous.adjustment.delta+cost.adjustment.delta}}
    : cost};
  return {...base,...combined,...(roll.empoweredSpell?{empoweredSpell:true}:{}),
    ...(roll.seekingSpell?{seekingSpell:true}:{}),spent:base.spent+" · "+roll.spent};
}

export function metamagicSpend(caster,spell,state,session,choice,operationId,targeting) {
  const option=metamagicOffers(caster,spell,state,session,targeting).find(o=>o.value===choice);
  if (!option) throw new Error("Metamagia non più disponibile. Verifica turno, azione bonus e punti.");
  if (option.id===TWINNED) {
    const ids=session.targetIds || [];
    if (ids.length!==2 || ids.some(id=>!id?.trim()) || ids[0].trim()===ids[1].trim())
      throw new Error("Scegli due creature diverse per Incantesimo Raddoppiato.");
  }
  if (option.id===CAREFUL || option.id===HEIGHTENED) {
    const ids=targeting?.savePicks || [];
    if (!ids.length || ids.length>option.limit || new Set(ids).size!==ids.length ||
        ids.some(id=>!session.targetIds?.includes(id) || (option.id===CAREFUL ? session.outcomes?.[id]!=="passed" : session.outcomes?.[id]==="immune"))) {
      throw new Error("Verifica i bersagli di "+(option.id===CAREFUL ? "Incantesimo Preciso." : "Incantesimo Intensificato."));
    }
  }
  const meta=caster.metadata[ID+"/meta"],card=meta.initiativeCard;
  const fields={initiativeCard:{mode:"assert",expected:bossMetadataSnapshot(meta,"initiativeCard")}};
  const checks=["round","current","order"].filter(field=>state[field]!==undefined)
    .map(field=>({key:ID+"/state",field,value:state[field]}));
  const turn=option.id===QUICKENED ? quickenTurn(caster,state) : {};
  if (turn.turnKey) fields.pcAttackState={expected:bossMetadataSnapshot(meta,"pcAttackState"),
    value:{...meta.pcAttackState,version:1,monkTurn:{...turn,bonus:option.id,elderSpell:spell.id,immediate:false}}};
  const details=option.id===TRANSMUTED ? {transmutedType:option.transmutedType,spent:"1 punto · Trasmutato in "+damageTypeLabel(option.transmutedType)}
    : option.id===TWINNED ? {twinned:true,spent:option.amount+(option.amount===1?" punto":" punti")+" · Raddoppiato"}
    : option.id===EMPOWERED ? {empoweredSpell:true,spent:"1 punto · Potenziato"}
    : option.id===SEEKING ? {seekingSpell:true,spent:"2 punti · Mirato"}
    : option.id===SUBTLE ? {spent:"1 punto · Celato"}
    : option.id===HEIGHTENED ? {spent:"3 punti · Intensificato"}
    : option.id===CAREFUL ? {spent:"1 punto · Preciso"}
    : option.id===EXTENDED ? {extendedSpell:true,spent:"1 punto · Esteso"}
    : option.id===DISTANT ? {distantSpell:true,spent:"1 punto · Distante"} : {spent:"2 punti · azione bonus"};
  return {patch:{id:caster.id,fields},checks,...details,
    pointCost:{type:"class-feature:adjust-resource",sourceId:caster.id,operationId:operationId+":metamagic",
      pool:getClassFeatureResourcePool(option.poolId),characterBuild:card.characterBuild,
      abilityModifiers:card.abilityModifiers,adjustment:{delta:-option.amount},requireAvailable:true}};
}
