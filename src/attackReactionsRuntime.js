// CAP-REACTION, lotto 1: the buttons of the attack consoles' reactions (attackReactionsCore.js). The retaliation's
// damage on the attacker is a command of its own, with its History entry and the usual post-damage projections;
// Shield is cast as the spellbook casts it (slot and reaction in its command); the other reactions open the spell
// panel ready for them.
import { reactionDistanceFunction } from "./reactionSceneContext.js";
import { canRetaliate } from "./revArmsFacts.js";
import { NATURE_SANCTUARY } from "./druidOptions.js";
import { natureSanctuaryAttempt } from "./attackReactionsCore.js";
import { majestyAttempt, majestySaveOperation } from "./bardPresence.js";
import { bossConditionAppliedAt } from "./bossActionExecutionCore.js";
import { announceImpacts } from "./consoleImpacts.js";
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { absorbWard, wardAbsorptionText } from "./wizardWardDamage.js";
import { componentDamageAfterDefense, damageDefenseFor, damageDefensesForItem, damageTypeLabel, RESISTANCE_VULNERABILITY } from "./damageDefensesCore.js";
import { calculateQuickHPChange, QUICK_HP_FACTORS, QUICK_HP_MODES } from "./quickHpCore.js";
import { takesDeathSaveDamage } from "./deathSaveCore.js";
import { currentSceneEpoch, isCurrentSceneEpoch } from "./sceneEpoch.js";

const META_KEY = `${ID}/meta`;
const SPELLS_POPOVER_ID = `${ID}/spells-modal`;
const snapshot = (meta, field) => (Object.hasOwn(meta || {}, field) ? { present: true, value: meta[field] } : { present: false });
const newId = () => `attack-reaction:${globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}:${Math.random().toString(36).slice(2)}`}`;

// The damage the attacker takes, after its own defense against the type: { ok, damage, message }.
export async function recordNatureSanctuary(row) {
  const sceneEpoch=currentSceneEpoch();
  const ids=[row.attackerId,row.targetId];
  const [items,metadata,{runEffectsMutation,requireAppliedEffectsMutation}]=await Promise.all([
    OBR.scene.items.getItems(ids),OBR.scene.getMetadata(),import("./effectsMutations.js")]);
  const turn=metadata?.[ID+"/state"];
  const [actor,druid]=ids.map(id=>items.find(i=>i.id===id));
  const live=natureSanctuaryAttempt(actor,druid,turn);
  if (!live || live.key!==row.key || live.short!==row.short || !isCurrentSceneEpoch(sceneEpoch))
    throw new Error("Turno o Rifugio della Natura cambiati. Ricontrolla il bersaglio.");
  const operation={type:"condition:add",targetIds:[actor.id],conditionName:"Immunità a Rifugio della Natura",
    options:{type:"automatic",effectId:NATURE_SANCTUARY,sourceId:druid.id,sourceName:druid.name,
      expiry:{mode:"manual"},manualRemoval:true,effectDetail:"TS superato. Immunità contro "+(druid.name || "il Druido")+" per 24 ore di gioco."}};
  requireAppliedEffectsMutation(await runEffectsMutation([operation],{
    sceneEpoch,kind:"class-feature",sourceId:druid.id,targetIds:[actor.id],label:"Rifugio della Natura · TS superato",
    ...(row.key?{sceneMetadataPreconditions:["round","current","order"].map(field=>({key:ID+"/state",field,value:turn[field]}))}:{}),
    metadataPatches:[actor,druid].map(item=>({id:item.id,fields:Object.fromEntries(
      (item===actor?["conditions","initiativeCard","creatureType","creatureTypeName","creatureTypeLabel"]:["initiativeCard"])
        .map(field=>[field,{mode:"assert",expected:snapshot(item.metadata[META_KEY],field)}]))})),
  }));
  return "TS superato. Immunità per 24 ore contro "+(druid.name || "il Druido")+".";
}

export async function recordMajestySave(row,success) {
  const sceneEpoch=currentSceneEpoch();
  const ids=[row.attackerId,row.bardId];
  const [items,metadata,{runEffectsMutation,requireAppliedEffectsMutation}]=await Promise.all([
    OBR.scene.items.getItems(ids),OBR.scene.getMetadata(),import("./effectsMutations.js")]);
  const turn=metadata?.[ID+"/state"];
  const [actor,bard]=ids.map(id=>items.find(i=>i.id===id));
  const live=majestyAttempt(actor,bard,turn);
  if (!row.key || !live || row.key!==live.key || row.instanceId!==live.instanceId || row.short!==live.short ||
    !isCurrentSceneEpoch(sceneEpoch)) throw new Error("Turno o Maestà cambiati. Ricontrolla il bersaglio.");
  const operation=majestySaveOperation(live,success,bossConditionAppliedAt(turn));
  const label="Maestà Inviolabile · TS "+(success?"superato":"fallito");
  requireAppliedEffectsMutation(await runEffectsMutation([operation],{
    sceneEpoch,kind:"class-feature",sourceId:bard.id,targetIds:[actor.id],label,
    sceneMetadataPreconditions:["round","current","order"].map(field=>({key:ID+"/state",field,value:turn[field]})),
    metadataPatches:[actor,bard].map(item=>({id:item.id,fields:{
      conditions:{mode:"assert",expected:snapshot(item.metadata[META_KEY],"conditions")},
      ...(item===bard?{initiativeCard:{mode:"assert",expected:snapshot(item.metadata[META_KEY],"initiativeCard")}}:{}),
    }})),
  }));
  return success?"TS superato. Puoi attaccare.":"TS fallito. Cambia bersaglio o perdi l’attacco.";
}

export async function applyRetaliationDamage({ attackerId = "", amount = 0, type = "", label = "Ritorsione", moil = null, obr = OBR } = {}) {
  const rolled = Math.max(0, Math.floor(Number(amount) || 0));
  if (!rolled) return { ok: false, message: "Inserisci il danno tirato." };
  const sceneEpoch = currentSceneEpoch();
  const actors = await obr.scene.items.getItems(moil ? [attackerId,moil.defenderId] : [attackerId]);
  const item = actors.find(i=>i.id===attackerId);
  if (moil) {
    const defender = actors.find(i=>i.id===moil.defenderId);
    const [dpi,scale] = await Promise.all([obr.scene.grid.getDpi(),obr.scene.grid.getScale()]);
    const distance = item && defender && dpi>0 && scale?.parsed?.multiplier>0
      ? reactionDistanceFunction({dpi,scale})(item,defender) : null;
    if (!canRetaliate(defender,moil.conditionId,distance))
      return {ok:false,message:"Ombra di Moil richiede un effetto attivo e un attaccante entro 3 m."};
  }
  const meta = item?.metadata?.[META_KEY] || {};
  if (!item || !Object.hasOwn(meta, "hp") || !Object.hasOwn(meta, "hpMax")) return { ok: false, message: "L'attaccante non ha punti ferita nel tracker." };
  const defense = damageDefenseFor(damageDefensesForItem(item, META_KEY), type);
  const ward=absorbWard(item,rolled);
  const damage = componentDamageAfterDefense(ward?.remaining ?? rolled, "full", defense);
  const change = calculateQuickHPChange({ mode: QUICK_HP_MODES.DAMAGE, value: damage, factor: QUICK_HP_FACTORS.FULL,
    hp: meta.hp, hpMax: meta.hpMax, tempHp: meta.tempHp, deathSaveDamage: takesDeathSaveDamage(meta) });
  const name = item.name || item.id;
  const message = `${label}: ${damage} ${damage===1?"danno":"danni"} da ${damageTypeLabel(type)} a ${name}${defense === "resistance" ? " (resistenza)" : defense === "immunity" ? " (immune)"
    : defense === "vulnerability" ? " (vulnerabilità)" : defense === RESISTANCE_VULNERABILITY ? " (resistenza e vulnerabilità)" : ""}${wardAbsorptionText(ward)}.`;
  if (!change.changed && !ward) return { ok: true, damage, message };
  const commandId = newId();
  const [{ getEffectsMutationSceneContext, requireAppliedEffectsMutation, runEffectsMutation }, { postBossDamage }] = await Promise.all([
    import("./effectsMutations.js"), import("./bossActionExecution.js"),
  ]);
  const scene = await getEffectsMutationSceneContext({ commandId });
  if (!isCurrentSceneEpoch(sceneEpoch)) return { ok: false, message: "Scena cambiata: riprova." };
  const historyLabel = `${label} · ${name}${wardAbsorptionText(ward)}`;
  const operations=ward?[ward.operation]:[];
  if (change.changed) operations.push({ type: "hp:set", updates: [{
    itemId: item.id, hp: change.afterHP, hpMax: change.hpMax, tempHp: change.afterTempHp,
    hpIntent: { mode: "damage", amount: change.requested, eventId: commandId },
    expectedHP: snapshot(meta, "hp"), expectedHPMax: snapshot(meta, "hpMax"),
  }] });
  const result = await runEffectsMutation(operations, {
    commandId, correlationId: commandId, kind: "spell-retaliation", label: historyLabel, targetIds: [item.id],
    sceneIdentity: scene?.sceneIdentity, sceneEpoch,
    history: { kind: "spell-retaliation", label: historyLabel, payload: { retaliation: { label, damage, type, ...(moil ? { moil:{...moil,attackerId,commandId} } : {}), ...(ward ? {wardAbsorbed:ward.absorbed} : {}) } } },
  });
  requireAppliedEffectsMutation(result);
  if (!result.duplicate) announceImpacts([item.id], sceneEpoch);
  if (change.changed) await postBossDamage({ item, change, result, sceneEpoch, sceneIdentity: scene?.sceneIdentity, isCurrent: () => isCurrentSceneEpoch(sceneEpoch) });
  return { ok: true, damage, message };
}

// The spell panel ready for a reaction: its caster, the targets and the variant (Absorb Elements' type).
export async function openReactionSpellPanel({ spellId = "", casterId = "", targetIds = [], variant = "", obr = OBR } = {}) {
  const { buildSpellUnifiedPanelRouteQuery } = await import("./spellUnifiedPanelRoutingCore.js");
  const query = buildSpellUnifiedPanelRouteQuery({ spellId, casterId, targetIds, ...(variant ? { variant } : {}) });
  try { await obr.popover.close(SPELLS_POPOVER_ID); } catch {}
  await obr.popover.open({
    id: SPELLS_POPOVER_ID,
    url: `/spell-unified-panel.html?${query}`,
    width: 640,
    height: 640,
    anchorReference: "POSITION",
    anchorPosition: { left: 60, top: 60 },
    anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
    transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
    disableClickAway: true,
  });
}

// Shield cast as the spellbook casts it: its slot and the reaction in its command. Without a slot left, or a choice to
// make, the panel opens instead. { ok, message }.
export async function castReactionSpell({ spellId = "", casterId = "", obr = OBR } = {}) {
  const [{ executeDirectQuickAction }, { spellbookQuickAction }] = await Promise.all([
    import("./quickActionExecution.js"), import("./spellbookCatalog.js"),
  ]);
  const [caster] = await obr.scene.items.getItems([casterId]);
  const action = spellbookQuickAction(spellId);
  if (!caster || !action) return { ok: false, message: "Incantesimo non disponibile." };
  const result = await executeDirectQuickAction({
    action, sourceItem: caster, selectedTargetIds: [],
    confirmConcentration: async () => false,
    confirmSpellSlot: async () => false,
  });
  if (result?.mode === "executed") return { ok: true, message: "" };
  if (result?.mode === "cancelled") {
    await openReactionSpellPanel({ spellId, casterId, obr });
    return { ok: false, message: "Nessuno slot o reazione disponibile: completa il lancio nel pannello." };
  }
  await openReactionSpellPanel({ spellId, casterId, obr });
  return { ok: false, message: "Completa il lancio nel pannello incantesimi." };
}
