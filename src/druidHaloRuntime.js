import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { SPREAD, cubeStay } from "./druidOptions.js";
import { symbiosisOf } from "./druidSporeAttack.js";
import { haloDice } from "./druidHalo.js";
import { askGame } from "./gameQuestion.js";
import { currentSceneEpoch } from "./sceneEpoch.js";
import { loadReactionSceneGrid } from "./reactionSceneContext.js";
import { reactionCandidates } from "./reactionCandidatesCore.js";
import { movementOnTurn,reactionTurnKey } from "./opportunityAttackCore.js";
import { planReactionSpend } from "./reactionTrackerCore.js";
import { runEffectsMutation,requireAppliedEffectsMutation } from "./effectsMutations.js";
import { absorbWard,wardAbsorptionText } from "./wizardWardDamage.js";
import { componentDamageAfterDefense,damageDefenseFor,damageDefensesForItem } from "./damageDefensesCore.js";
import { calculateQuickHPChange } from "./quickHpCore.js";
import { takesDeathSaveDamage } from "./deathSaveCore.js";

const key=ID+"/meta",stateKey=ID+"/state";
const expected=(meta,field)=>Object.hasOwn(meta,field)?{present:true,value:meta[field]}:{present:false};
export function haloDamage(target,halo,roll,eventId) {
  if (roll==="passed") return {label:"TS superato",operations:[]};
  const amount=Number(roll);
  if (!Number.isInteger(amount) || amount<halo.min || amount>halo.max)
    throw new Error("Indica i danni di "+halo.dice+".");
  const meta=target.metadata[key];
  if (!Number.isFinite(meta.hp) || !(meta.hpMax>0)) throw new Error("Imposta prima i PF del bersaglio.");
  const ward=absorbWard(target,amount);
  const value=componentDamageAfterDefense(ward?.remaining ?? amount,"full",damageDefenseFor(damageDefensesForItem(target,key),"necrotic"));
  const change=calculateQuickHPChange({value,hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp,deathSaveDamage:takesDeathSaveDamage(meta)});
  const operations=ward?[ward.operation]:[];
  if (change.changed) operations.push({type:"hp:set",updates:[{
    itemId:target.id,hp:change.afterHP,hpMax:change.hpMax,tempHp:change.afterTempHp,
    hpIntent:{mode:"damage",amount:value,eventId},expectedHP:expected(meta,"hp"),expectedHPMax:expected(meta,"hpMax"),
  }]});
  return {label:value+(value===1?" necrotico":" necrotici")+wardAbsorptionText(ward),operations};
}

export async function resolveHalo({sourceId,targetId,turn,roll,options,expectedDice}) {
  const sceneEpoch=currentSceneEpoch();
  const [items,metadata,distance,role]=await Promise.all([OBR.scene.items.getItems(),OBR.scene.getMetadata(),
    loadReactionSceneGrid(OBR,{squares:true}),OBR.player.getRole()]);
  const source=items.find(i=>i.id===sourceId),target=items.find(i=>i.id===targetId);
  const state=metadata?.[stateKey];
  const event={trigger:"move-enter",moverId:targetId,reactorIds:[sourceId]};
  const candidate=reactionCandidates(event,{items,state,distance,options}).candidates
    .find(c=>c.reactionId==="halo-of-spores" && c.reactorId===sourceId);
  const meters=source && target && distance(source,target);
  if (role!=="GM" || !candidate?.halo || !movementOnTurn(target,state) || reactionTurnKey(state)!==turn ||
      !Number.isFinite(meters) || meters>3 || (expectedDice && candidate.halo.dice!==expectedDice))
    throw new Error("Alone di Spore non più disponibile.");
  const meta=source.metadata[key];
  const spend=planReactionSpend({casterId:sourceId,casterName:source.name,conditions:meta.conditions,initiativeState:state});
  if (!spend.applies || spend.alreadyUsed) throw new Error("Serve una reazione disponibile.");
  const damage=haloDamage(target,candidate.halo,roll,crypto.randomUUID());
  const label="Alone di Spore · "+damage.label;
  const guards=(item,names)=>({id:item.id,fields:Object.fromEntries(names.map(field=>
    [field,{mode:"assert",expected:expected(item.metadata[key],field)}]))});
  requireAppliedEffectsMutation(await runEffectsMutation([...spend.operations,...damage.operations],{
    sceneEpoch,kind:"class-feature",sourceId,targetIds:[sourceId,targetId],label,
    sceneMetadataPreconditions:["round","current","order"].map(field=>({key:stateKey,field,value:state[field]})),
    metadataPatches:[guards(source,["conditions","initiativeCard","classFeatureState","tempHp","tempHpSource"]),
      guards(target,["conditions","initiativeCard","tempHp","tempHpSource"])],
  }));
  return label;
}

// DR7h3. The DM selects the creatures that failed, including those that crossed the cube and left.
// Keep this turn's damage on the symbiosis so replacing the cube cannot grant a second hit.
export async function resolveCube({sourceId,targetIds,roll,expectedCube,expectedTurn,expectedDice}) {
  const sceneEpoch=currentSceneEpoch();
  const ids=[...new Set(targetIds || [])];
  const all=[...new Set([sourceId,...ids])];
  const [items,metadata,role]=await Promise.all([OBR.scene.items.getItems(all),OBR.scene.getMetadata(),OBR.player.getRole()]);
  const source=items.find(i=>i.id===sourceId);
  const state=metadata?.[stateKey];
  const turn=currentInitiativeTurnKey(state);
  if (expectedTurn!==undefined && turn!==expectedTurn) throw new Error("Il turno è cambiato.");
  const meta=source?.metadata?.[key];
  const cube=cubeStay(meta?.conditions);
  const parent=symbiosisOf(source,state?.round);
  const halo=haloDice(source,state?.round);
  if (role!=="GM" || !parent || !cube || cube.parentId!==expectedCube || !halo ||
      (expectedDice && expectedDice!==halo.dice) ||
      !getEnabledClassFeatures(meta.initiativeCard).some(f=>f.id===SPREAD) ||
      !activeClassFeatureInstances(meta.classFeatureState,state?.round).some(i=>i.featureId===SPREAD &&
        i.instanceId===cube.parentId && i.parentInstanceId===parent.instanceId))
    throw new Error("Ricontrolla il cubo di spore.");
  const targets=ids.map(id=>items.find(i=>i.id===id));
  if (!ids.length || targets.some(t=>!t?.metadata?.[key] || t.layer!=="CHARACTER" || t.attachedTo))
    throw new Error("Seleziona chi ha fallito il tiro salvezza.");
  const conditions=meta.conditions.instances ?? meta.conditions;
  const pill=conditions.find(c=>c.id===meta.tempHpSource);
  const previous=pill.mechanics?.sporeHits;
  const hit=turn && previous?.turn===turn ? previous.ids : [];
  if (ids.some(id=>hit.includes(id))) throw new Error("Una delle creature ha già subito questi danni nel turno.");
  if (roll===undefined) {
    const value=await askGame(OBR,{actorId:sourceId,targetIds:ids,checkSelection:true,title:"Diffusione di Spore",
      subject:targets.map(t=>t.name).join(", "),action:"Applica",
      field:{label:"Necrotici · "+halo.dice,integer:true,min:halo.min,max:halo.max}});
    if (value==null) return null;
    return resolveCube({sourceId,targetIds:ids,roll:Number(value),expectedCube,expectedTurn:turn,expectedDice:halo.dice});
  }
  if (roll==="passed") return "TS superato";
  const damages=targets.map(t=>haloDamage(t,halo,roll,crypto.randomUUID()));
  const ops=damages.flatMap(d=>d.operations);
  if (!ops.length) return "Nessun danno";
  if (turn) {
    const damaged=ids.filter((id,i)=>damages[i].operations.length);
    const sporeHits={turn,ids:[...hit,...damaged]};
    const next=conditions.map(c=>c.id!==pill.id?c:{...c,mechanics:{...c.mechanics,sporeHits}});
    ops.unshift({type:"condition:set-instances",instancesByTarget:{[sourceId]:next}});
  }
  const label="Diffusione di Spore";
  requireAppliedEffectsMutation(await runEffectsMutation(ops,{sceneEpoch,kind:"class-feature",sourceId,targetIds:all,label,
    ...(turn?{sceneMetadataPreconditions:["round","current","order"].map(field=>({key:stateKey,field,value:state[field]}))}:{}),
    metadataPatches:items.map(item=>({id:item.id,fields:Object.fromEntries(
      ["conditions","initiativeCard","classFeatureState","tempHp","tempHpSource"].map(field=>
        [field,{mode:"assert",expected:expected(item.metadata[key],field)}]))})),
  }));
  return label;
}
