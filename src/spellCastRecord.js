// Records a cast the plugin does not automate (spells-srd.js, isSpellCastRecordOnly): Counterspell, Cure Wounds,
// Wish... One command spends what the cast costs (spellSlotSpendCore.js: a slot, a Pact Magic slot, a use of the quick
// action), so the History entry, its Undo and its combat log entry name the spell. No pill and no effect: the table
// resolves the spell. A cast that spends nothing changes nothing and has no History entry: it goes to the combat log
// only. executeSpellApplication delegates here when the request is recordOnly.
import OBR from "@owlbear-rodeo/sdk";
import {
  requireAppliedEffectsMutation,
  runEffectsMutation,
} from "./effectsMutations.js";
import { emitMatchedSpellVisual } from "./embersMatchedVisualRenderer.js";
import { currentSceneEpoch } from "./sceneEpoch.js";
import { createSpellInstanceId } from "./spells.js";
import {packSpells} from "./summonPackCore.js";
import { attachSpellExecutionHistory } from "./spellExecutionHistoryCore.js";
import {
  buildSpellCastRecordCausality,
  buildSpellCastRecordLogEntry,
  spellCastRecordLabel,
} from "./spellCastRecordCore.js";
import { mockeryFacts } from "./mockeryFacts.js";
import { recordedGust } from "./catalogueTerrainFacts.js";
import { recordedCantrip } from "./catalogueCantripBranches.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { REPELLING } from "./warlockCombat.js";
import { spellMovementOffers } from "./spellMovementOffers.js";
import { appendPush, pushPatches } from "./spellPushCore.js";
import { recordedThorn } from "./catalogueThornFacts.js";
import { recordedAttacks } from "./catalogueRecordedAttacks.js";
import { ID } from "./constants.js";
import { counterspellLabel } from "./counterspellCore.js";
import { counterspellFacts } from "./revHitsRules.js";

const uniqueIds = (values = []) => Array.from(new Set(
  (Array.isArray(values) ? values : [])
    .map((value) => String(value || "").trim())
    .filter(Boolean),
));

// The combat log of this page: the History owner writes the log of a History entry, a cast without one is written
// here, once the options say whether the log is on (combatLog.js, as the Quick HP console does).
export async function recordInCombatLog(entry, sceneEpoch) {
  const [{ startRuntimeOptions }, combatLog] = await Promise.all([
    import("./options/optionsRuntime.js"),
    import("./combatLog.js"),
  ]);
  await startRuntimeOptions().catch(() => {});
  combatLog.mountCombatLogEventSink();
  return combatLog.recordHistoryInCombatLog(entry, { sceneEpoch });
}

export async function executeSpellCastRecord({
  spell = null,
  enteredName = "",
  casterId = "",
  casterName = "",
  targetIds = [],
  saveOutcomes,
  attackOutcome,
  castContext = {},
  sceneEpoch = null,
  visualSceneEpoch = null,
  sceneIdentity = null,
  commandId = "",
  isCurrent = null,
  extraOperations = [],
  elderCast = null,
  // What the cast spends, for the combat log (planSpellCastCost's spent): "slot di 3° livello".
  castCost = "",
} = {}) {
  const stale = () => typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch);
  const caster = String(casterId || "").trim();
  const targets = uniqueIds(targetIds);
  const cantrip = recordedCantrip(spell?.id,caster,targets,castContext?.cantripVisual,saveOutcomes);
  const gust = recordedGust(spell?.id,caster,targets,castContext?.gustVisual);
  const spellName = String(spell?.displayName || spell?.name || enteredName || spell?.id || "").trim();
  const items = await OBR.scene.items.getItems(uniqueIds([caster, ...targets])).catch(() => []);
  if (stale()) throw new Error("scene-epoch-stale-before-spell-record");
  const names = new Map((Array.isArray(items) ? items : []).map((item) => [item?.id, String(item?.name || "")]));
  // Counterspell names what it countered (counterspellCore.js): in its label and in the entry's payload.
  const counterspell = castContext?.counterspell && typeof castContext.counterspell === "object" ? castContext.counterspell : null;
  const blocked = spell?.id === "dimension-door" && castContext?.blocked === true;
  const label = counterspell ? counterspellLabel(counterspell)
    : spellCastRecordLabel(blocked ? spellName + " · Destinazione occupata" : spellName);
  const extraPayload = counterspell ? { counterspell } : null;
  const causality = buildSpellCastRecordCausality({
    spellId: spell?.id,
    spellName,
    slotLevel: castContext?.slotLevel,
    casterId: caster,
    casterName: casterName || names.get(caster) || "",
    targets: targets.map((id) => ({ id, name: names.get(id) || "" })),
    cost: castCost,
  });
  const operations = (Array.isArray(extraOperations) ? extraOperations : []).filter(Boolean);
  let result, confirmed = true;
  const source=items.find(t=>t.id===caster);
  const card=source?.metadata?.[ID+"/meta"]?.initiativeCard;
  const attack=recordedAttacks({spellId:spell?.id,casterId:caster,ids:targets,slotLevel:castContext?.slotLevel,
    card,choice:castContext?.attackVisual,outcomes:saveOutcomes,attackOutcome});
  const recorded=recordedThorn({spellId:spell?.id,casterId:caster,ids:targets,items,after:items,
    choice:castContext?.thornVisual,native:saveOutcomes,attack:attackOutcome});
  const pushes=pushPatches({spellId:spell?.id,caster:items.find(i=>i.id===caster),items,
    eventId:commandId || createSpellInstanceId(),
    failedIds:targets.filter(id=>["failed","hit","critical"].includes((gust || recorded)?.outcomes?.[id])),
    directionsById:Object.fromEntries(Object.entries(recorded?.thornSteps || {}).map(([id,d])=>[id,typeof d==="string"?d[0]:null])),
  });
  if (spell?.id==="eldritch-blast" && card && getEnabledClassFeatures(card).some(f=>f.id===REPELLING)) {
    const event=commandId || createSpellInstanceId();
    const hits=attack.shots.filter(shot=>["hit","critical"].includes(shot.outcome));
    for (const {targetId,index} of hits) appendPush(pushes,{item:items.find(t=>t.id===targetId),
      origin:source.position,event:event+":"+index,spellId:REPELLING,mode:"straight",distance:3,
      title:"Deflagrazione respingente",optional:true,index,total:attack.shots.length});
  }
  await spellMovementOffers(pushes,{source,targets:targets.map(id=>items.find(t=>t.id===id)),
    event:commandId || createSpellInstanceId(),outcome:id=>{
      const shots=attack?.shots?.filter(s=>s.targetId===id);
      if (shots?.length) return shots.some(s=>["hit","critical"].includes(s.outcome)) ? "hit" : "miss";
      return saveOutcomes?.[id] || (gust || recorded || cantrip)?.outcomes?.[id] || attackOutcome;
    }});
  if (stale()) throw new Error("scene-epoch-stale-before-spell-record");
  const rule=castContext.pack && packSpells[spell?.id];
  const spawn=rule?.renew || rule?.record;
  const renew=rule?.renew && castContext.pack.choices?.renew;
  const patches=[];
  if(rule?.bond==="homunculus"){
    const {creationCost}=await import("./summonHomunculus.js");
    operations.push(creationCost(source,castContext.pack.choices?.roll));
  }
  if(renew){
    if(await OBR.player.getRole()!=="GM")throw Error("Rinnovo riservato al GM.");
    const {renewPatches}=await import("./summonUndead.js");
    patches.push(...await renewPatches(OBR,caster,spell.id,castContext));
  }
  if (operations.length || elderCast || pushes.length || spawn) {
    if (stale()) throw new Error("scene-epoch-stale-before-spell-record");
    const mutation = await runEffectsMutation(operations, {
      metadataPatches:[...pushes,...patches,...(elderCast?[elderCast.patch]:[])],
      ...(spawn && !renew ? {sideEffects:[{type:"pack:cast",spellId:spell.id,casterId:caster,
        instanceId:createSpellInstanceId(),placement:castContext.packPlacement,
        record:{pack:castContext.pack,slotLevel:castContext.slotLevel}}]}:{}),
      ...(elderCast?{sceneMetadataPreconditions:elderCast.checks}:{}),
      kind: "spell",
      label,
      targetIds: uniqueIds([caster, ...targets]),
      history: { kind: "spell", label, payload: { ...(extraPayload || {}), causality } },
      ...(sceneIdentity ? { sceneIdentity } : {}),
      ...(commandId ? { commandId } : {}),
    });
    requireAppliedEffectsMutation(mutation);
    if (mutation.duplicate) confirmed = false;
    result = attachSpellExecutionHistory([...mutation.changedIds], mutation);
  } else {
    await recordInCombatLog(buildSpellCastRecordLogEntry({ label, causality, extraPayload }), sceneEpoch ?? currentSceneEpoch())
      .catch((error) => {
        confirmed = false;
        console.warn("[spell] cast record log:", error?.message || error);
      });
    result = attachSpellExecutionHistory([], { undoAvailable: false });
  }
  // The lifecycle adapter reports a scene that changed after the commit; no animation on the next scene.
  if (stale() || !confirmed) return result;
  const choice=castContext?.thornVisual;
  const after=choice?.origins && Object.keys(choice.origins).length
    ? await OBR.scene.items.getItems(uniqueIds([caster,...targets])).catch(()=>[]) : null;
  if (stale()) return result;
  const thorn=recordedThorn({spellId:spell?.id,casterId:caster,ids:targets,items,after,choice,
    native:saveOutcomes,attack:attackOutcome});
  if (attack && !attack.shots.length) return result;
  // Only the one-shot layers of its animation: a recorded cast leaves no pill for a loop to last with.
  const eventId = createSpellInstanceId();
  void emitMatchedSpellVisual({
    spellId: spell?.id,
    casterId: caster,
    targetIds: blocked ? uniqueIds([caster, ...targets]) : attack?.targetIds || targets,
    eventId,
    lifecycleId: eventId,
    sceneEpoch: Number.isInteger(visualSceneEpoch) ? visualSceneEpoch : currentSceneEpoch(),
    ...(blocked ? { facts: { blocked, passengerId:targets.find(t => t !== caster) } } : {}),
    ...(gust ? { facts:gust } : {}),
    ...(cantrip ? { facts:cantrip } : {}),
    ...(thorn ? { facts:thorn } : {}),
    ...(spell?.id === "counterspell" ? { facts: counterspellFacts(counterspell, targets) } : {}),
    // Scatter records the selection. Only a later, confirmed movement can
    // authorize departure and arrival on the map.
    ...(spell?.id === "xanathar-disperdere" ? { facts:{ selected:targets } } : {}),
    ...(spell?.id === "vicious-mockery" && targets.length === 1 && targets[0] === castContext?.mockeryTarget
      ? { facts: mockeryFacts(items.find(t => t.id === targets[0]), "failed") } : {}),
    ...(attack ? { facts:{ recordedShots:attack.shots } } : {}),
    // The attack console alone confirms individual strikes and the optional teleport.
    ...(spell?.id === "xanathar-colpo-del-vento-dacciaio" ? { facts: { recordOnly: true } } : {}),
    persistent: false,
  }).catch((error) => {
    console.warn("[spell] matched visual:", error?.message || error);
  });
  return result;
}
