import { BRAMBLES } from "./classProgression.js";
import { SHADOWS } from "./warlockCombat.js";
import { tokenPortraitUrl } from "./tokenPortraitCore.js";
import { ID } from "./constants.js";
import { buildDeferredEffectResolution, buildEffectSaveReminderResolution } from "./reminderResolutionCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";

const META_KEY = `${ID}/meta`;
export const COMPULSION_SPELL_ID = "compulsion";
export const COMPULSION_MOVEMENT_EFFECT_ID = "compulsion-forced-movement";
// Booming Blade (CAP-LINK): the pill a woven hit leaves; moving willingly sets off its thunder damage.
export const BOOMING_BLADE_SPELL_ID = "tasha-lama-roboante";
export const BOOMING_BLADE_MOVEMENT_EFFECT_ID = "movement-triggered-thunder-damage";

function actorId(value) {
  const id = String(value || "").trim();
  if (!id || id === "__LAIR__" || id.startsWith("__EPIC__")) return "";
  return id.replace(/::p\d+$/, "");
}

function currentActorId(state) {
  const order = Array.isArray(state?.order) ? state.order : [];
  if (!order.length) return "";
  const current = Math.max(
    0,
    Math.min(order.length - 1, Math.floor(Number(state?.current) || 0)),
  );
  return actorId(order[current]);
}

function conditionInstances(item) {
  const conditions = item?.metadata?.[META_KEY]?.conditions;
  if (Array.isArray(conditions)) return conditions;
  return Array.isArray(conditions?.instances) ? conditions.instances : [];
}

function spellSaveDC(item) {
  const value = Number(item?.metadata?.[META_KEY]?.initiativeCard?.spellSaveDC);
  return Number.isFinite(value) ? Math.max(0, Math.min(99, Math.round(value))) : null;
}

function itemPortrait(item) {
  return tokenPortraitUrl(item).slice(0, 2048);
}

function movedTargetIds(changedRecords = []) {
  return Array.from(new Set(
    (Array.isArray(changedRecords) ? changedRecords : [])
      .filter((record) => (
        record?.flags?.movement === true
        || record?.domains?.includes?.("movement")
      ))
      .map((record) => String(record?.after?.item?.id || record?.after?.id || "").trim())
      .filter(Boolean),
  ));
}

function activeCompulsionInstances(item) {
  return conditionInstances(item).filter((instance) => (
    instance?.active !== false
    && String(instance?.effectId || "").trim() === COMPULSION_MOVEMENT_EFFECT_ID
    && String(instance?.spellId || "").trim() === COMPULSION_SPELL_ID
    && String(instance?.id || "").trim()
  ));
}

export function planCompulsionMovementReminderNotices({
  items = [],
  changedRecords = [],
  initiativeState = null,
} = {}) {
  const turnKey = currentInitiativeTurnKey(initiativeState);
  const activeActorId = currentActorId(initiativeState);
  if (!turnKey || !activeActorId) return [];

  const movedIds = new Set(movedTargetIds(changedRecords));
  if (!movedIds.has(activeActorId)) return [];

  const list = Array.isArray(items) ? items : [];
  const itemsById = new Map(list.map((item) => [String(item?.id || "").trim(), item]));
  const target = itemsById.get(activeActorId);
  if (!target) return [];

  const notices = [];
  for (const instance of activeCompulsionInstances(target)) {
    const sourceId = String(instance?.sourceId || "").trim();
    const source = itemsById.get(sourceId);
    const dc = spellSaveDC(source);
    const activationId = `${instance.id}:movement:${turnKey}`;
    const reminder = {
      ability: "wis",
      dcSource: "source-spell",
      success: "remove-effect",
      label: "Dopo il movimento imposto, effettua il TS Saggezza per terminare Compulsione su questo bersaglio.",
    };
    const resolution = buildEffectSaveReminderResolution({
      item: target,
      instance,
      reminder,
      dc,
      activationId,
      turnKey,
      slotLevel: instance?.slotLevel ?? null,
    });
    if (!resolution) continue;

    notices.push({
      activationId,
      turnKey,
      effectName: "Compulsione",
      spellName: "Compulsione",
      spellId: COMPULSION_SPELL_ID,
      saveLabel: `TS Saggezza${dc === null ? "" : ` CD ${dc}`}`,
      instruction: reminder.label,
      timing: "movement-end",
      ability: "SAG",
      ...(dc !== null ? { dc } : {}),
      ...(source?.name ? { sourceName: String(source.name).trim().slice(0, 100) } : {}),
      kind: "effect-save",
      resolution,
      target: {
        id: target.id,
        name: String(target.name || "Token").trim().slice(0, 100) || "Token",
        portrait: itemPortrait(target),
      },
    });
  }

  return notices;
}

// A drag may be forced or a GM correction. Do not remove invisibility without the table's decision.
export function planShadowMovementNotices({items = [], changedRecords = [], initiativeState = null} = {}) {
  const moved = new Set(movedTargetIds(changedRecords));
  if (!moved.size) return [];
  const turnKey = currentInitiativeTurnKey(initiativeState) || "outside";
  const notices = [];
  for (const target of items || []) {
    if (!moved.has(target.id)) continue;
    for (const pill of conditionInstances(target)) {
      if (!pill?.id || pill.active === false || pill.effectId !== SHADOWS || pill.sourceId !== target.id) continue;
      notices.push({activationId:pill.id+":shadows:"+turnKey, turnKey, kind:"effect-reminder", timing:"movement-end",
        effectName:"Tutt’Uno con le Ombre", spellName:"Tutt’Uno con le Ombre", saveLabel:"Movimento",
        instruction:"Se si è mosso, termina Invisibile dalla scheda. Ignora uno spostamento imposto o una correzione.",
        target:{id:target.id,name:target.name || "Warlock",portrait:itemPortrait(target)}});
    }
  }
  return notices;
}

// Grasping Arrow can also trigger on forced movement outside the creature's turn.
// The GM distinguishes a drag of at least one foot from a teleport or a map correction.
export function planBrambleMovementNotices({items=[],changedRecords=[],initiativeState=null}={}) {
  const turnKey=currentInitiativeTurnKey(initiativeState);
  const moved=new Set(movedTargetIds(changedRecords));
  if (!turnKey || !moved.size) return [];
  const notices=[];
  for (const target of items || []) {
    if (!moved.has(target.id)) continue;
    for (const instance of conditionInstances(target)) {
      if (!instance?.id || instance.active===false || instance.effectId!==BRAMBLES) continue;
      const dice=instance.mechanics?.movementDamage?.dice || "2d6";
      const activationId=instance.id+":brambles:"+turnKey;
      const instruction="Primo movimento di almeno 30 cm nel turno, anche forzato. Escludi teletrasporto e correzioni. I rovi restano.";
      const resolution=buildDeferredEffectResolution({item:target,instance,activationId,turnKey,
        deferredEffect:{id:"brambles",resolution:{mode:"manual-damage",damage:{dice,type:"taglienti",onSave:"none"}}}});
      if (!resolution) continue;
      notices.push({activationId,turnKey,kind:"effect-reminder",timing:"movement-end",
        effectName:"Rovi Afferranti",spellName:"Freccia Afferrante",sourceName:instance.sourceName,
        saveLabel:dice+" taglienti",instruction,resolution:{...resolution,effect:{...resolution.effect,removeOnResolve:false}},
        target:{id:target.id,name:target.name||target.id,portrait:itemPortrait(target)}});
    }
  }
  return notices;
}

// Booming Blade: the creature with the pill moves during its own turn (the nearest the tracker gets to "willingly").
// The GM enters the thunder damage and confirms; resolving it removes the pill, which ends the spell on that creature.
// A forced move is dismissed by the GM.
export function planBoomingBladeMovementNotices({
  items = [],
  changedRecords = [],
  initiativeState = null,
} = {}) {
  const turnKey = currentInitiativeTurnKey(initiativeState);
  const activeActorId = currentActorId(initiativeState);
  if (!turnKey || !activeActorId) return [];
  if (!new Set(movedTargetIds(changedRecords)).has(activeActorId)) return [];
  const list = Array.isArray(items) ? items : [];
  const itemsById = new Map(list.map((item) => [String(item?.id || "").trim(), item]));
  const target = itemsById.get(activeActorId);
  if (!target) return [];
  const notices = [];
  for (const instance of conditionInstances(target)) {
    if (instance?.active === false || String(instance?.effectId || "").trim() !== BOOMING_BLADE_MOVEMENT_EFFECT_ID) continue;
    const damage = instance?.mechanics?.movementDamage;
    if (!String(instance?.id || "").trim() || !String(damage?.dice || "").trim()) continue;
    const activationId = `${instance.id}:booming-blade:${turnKey}`;
    const source = itemsById.get(String(instance?.sourceId || "").trim());
    const reminder = `Si muove volontariamente: ${damage.dice} danni da tuono, poi Lama Roboante termina. Se lo spostamento è forzato, chiudi l'avviso.`;
    const resolution = buildDeferredEffectResolution({
      item: target,
      instance,
      deferredEffect: {
        id: "booming-blade-movement",
        reminder,
        resolution: { mode: "manual-damage", damage: { dice: String(damage.dice), type: String(damage.type || "tuono"), onSave: "none" } },
      },
      activationId,
      turnKey,
    });
    if (!resolution) continue;
    notices.push({
      activationId,
      turnKey,
      effectName: "Lama Roboante",
      spellName: "Lama Roboante",
      spellId: BOOMING_BLADE_SPELL_ID,
      saveLabel: `${damage.dice} tuono`,
      instruction: reminder,
      timing: "movement-end",
      ...(source?.name ? { sourceName: String(source.name).trim().slice(0, 100) } : {}),
      kind: "effect-reminder",
      eyebrow: "Promemoria effetto",
      resolution,
      target: {
        id: target.id,
        name: String(target.name || "Token").trim().slice(0, 100) || "Token",
        portrait: itemPortrait(target),
      },
    });
  }
  return notices;
}
