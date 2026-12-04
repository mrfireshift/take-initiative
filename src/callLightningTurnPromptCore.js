import { ID } from "./constants.js";
import { getSpellDefinition } from "./spells-srd.js";
import {
  buildSpellActiveResolutionPayload,
  getSpellResolutionAction,
} from "./spellActiveResolutionCore.js";
import { getSpellActiveAction } from "./spellActiveActionCore.js";
import { spellOverviewGroups } from "./spellsPanelViewCore.js";
import { SPELL_STATIC_ZONE_META_KEY } from "./spellStaticZoneCore.js";
import { SPELL_BOARD_TOKEN_META_KEY } from "./spellBoardTokenCore.js";
import {
  TELEKINESIS_MAINTAIN_ACTION_ID,
  TELEKINESIS_RETARGET_ACTION_ID,
  telekinesisActivationAlreadyUsed,
} from "./telekinesisRules.js";

const META_KEY = `${ID}/meta`;
const SPELLS_KEY = `${ID}/spells`;
const CONC_META_KEY = `${ID}/concentration`;

export const CALL_LIGHTNING_TURN_PROMPT_ACTION_ID = "call-lightning-strike";
export const STORM_SPHERE_TURN_PROMPT_ACTION_ID = "storm-sphere-lightning";
export const WIND_INVESTITURE_TURN_PROMPT_ACTION_ID = "wind-investiture-gust";
export const FLAME_INVESTITURE_TURN_PROMPT_ACTION_ID = "flame-investiture-line";
export const STONE_INVESTITURE_TURN_PROMPT_ACTION_ID = "stone-investiture-quake";
export const MAXIMILIAN_GRAB_TURN_PROMPT_ACTION_ID = "maximilian-earth-grasp-grab";
export const MAXIMILIAN_CRUSH_TURN_PROMPT_ACTION_ID = "maximilian-earth-grasp-crush";
export const EYEBITE_SAVED_TURN_PROMPT_ACTION_ID = "eyebite-saved";
export const EYEBITE_ASLEEP_TURN_PROMPT_ACTION_ID = "eyebite-asleep";
export const EYEBITE_PANICKED_TURN_PROMPT_ACTION_ID = "eyebite-panicked";
export const EYEBITE_SICKENED_TURN_PROMPT_ACTION_ID = "eyebite-sickened";
export const ENERVATION_TURN_PROMPT_ACTION_ID = "enervation-repeat";
export const HEAT_METAL_TURN_PROMPT_ACTION_ID = "heat-metal-repeat";
export const CROWN_OF_STARS_TURN_PROMPT_ACTION_ID = "crown-of-stars-launch";
export const MELF_METEOR_TURN_PROMPT_ACTION_ID = "melf-meteor";
export const FAR_STEP_TURN_PROMPT_ACTION_ID = "far-step-teleport";
export const FLAME_ARROWS_TURN_PROMPT_ACTION_ID = "flame-arrows-consume";
export const WALL_OF_LIGHT_TURN_PROMPT_ACTION_ID = "wall-of-light-beam";
export const HOLY_WEAPON_TURN_PROMPT_ACTION_ID = "holy-weapon-dismiss";
export const AURA_OF_VITALITY_TURN_PROMPT_ACTION_ID = "aura-of-vitality-heal";
export const CONTROL_WINDS_GUSTS_TURN_PROMPT_ACTION_ID = "control-winds-gusts";
export const CONTROL_WINDS_DOWNDRAFT_TURN_PROMPT_ACTION_ID = "control-winds-downdraft";
export const CONTROL_WINDS_UPDRAFT_TURN_PROMPT_ACTION_ID = "control-winds-updraft";
export const CONTROL_WINDS_PAUSE_TURN_PROMPT_ACTION_ID = "control-winds-pause";
export const TELEKINESIS_MAINTAIN_TURN_PROMPT_ACTION_ID = TELEKINESIS_MAINTAIN_ACTION_ID;
export const TELEKINESIS_RETARGET_TURN_PROMPT_ACTION_ID = TELEKINESIS_RETARGET_ACTION_ID;
export const SPIRIT_SHROUD_TURN_PROMPT_ACTION_ID = "spirit-shroud-mark-hit";
export const ARCANE_HAND_TURN_PROMPT_ACTION_IDS = Object.freeze([
  "arcane-hand-clenched",
  "arcane-hand-grasping",
  "arcane-hand-crush",
  "arcane-hand-forceful",
  "arcane-hand-interposing",
]);

const TURN_PROMPT_SPELLS = Object.freeze([
  Object.freeze({
    spellId: "call-lightning",
    actionId: CALL_LIGHTNING_TURN_PROMPT_ACTION_ID,
  }),
  Object.freeze({
    spellId: "xanathar-sfera-della-tempesta",
    actionId: STORM_SPHERE_TURN_PROMPT_ACTION_ID,
    availableOnCastTurn: true,
  }),
  // Lotto L3: Sunbeam's new line and the Illusory Dragon's breath.
  Object.freeze({
    spellId: "sunbeam",
    actionId: "sunbeam-line",
    ownerContext: "caster",
    availableAfterCast: true,
  }),
  Object.freeze({
    spellId: "xanathar-drago-illusorio",
    actionId: "illusory-dragon-breath",
    // CAP-ORIGIN, lotto O6: the dragon is a token; its popup opens on it. A bonus action: on the cast turn too.
    ownerContext: "boardToken",
    availableAfterCast: true,
    availableOnCastTurn: true,
  }),
  Object.freeze({
    spellId: "xanathar-investitura-del-vento",
    actionId: WIND_INVESTITURE_TURN_PROMPT_ACTION_ID,
    ownerContext: "caster",
    availableAfterCast: true,
  }),
  Object.freeze({
    spellId: "xanathar-investitura-della-fiamma",
    actionId: FLAME_INVESTITURE_TURN_PROMPT_ACTION_ID,
    ownerContext: "mobileAura",
    availableAfterCast: true,
  }),
  Object.freeze({
    spellId: "xanathar-investitura-del-ghiaccio",
    actionId: "ice-investiture-cone",
    ownerContext: "mobileAura",
    availableAfterCast: true,
  }),
  Object.freeze({
    spellId: "xanathar-investitura-della-pietra",
    actionId: STONE_INVESTITURE_TURN_PROMPT_ACTION_ID,
    ownerContext: "caster",
    availableAfterCast: true,
  }),
  Object.freeze({
    spellId: "xanathar-debilitazione",
    actionId: ENERVATION_TURN_PROMPT_ACTION_ID,
    ownerContext: "target",
    availableAfterCast: true,
  }),
  // Witch Bolt (CAP-LINK): the caster's action on the next turns, like Enervation's.
  Object.freeze({
    spellId: "phb2014-dardo-stregato",
    actionId: "witch-bolt-repeat",
    ownerContext: "target",
    availableAfterCast: true,
  }),
  Object.freeze({
    spellId: "heat-metal",
    actionId: HEAT_METAL_TURN_PROMPT_ACTION_ID,
    ownerContext: "caster",
    availableAfterCast: true,
  }),
  Object.freeze({
    spellId: "xanathar-corona-di-stelle",
    actionId: CROWN_OF_STARS_TURN_PROMPT_ACTION_ID,
    ownerContext: "caster",
    availableAfterCast: true,
    availableOnCastTurn: true,
  }),
  // Melf's Minute Meteors: on each turn after the cast; the cast's own second meteor is the panel's action.
  Object.freeze({
    spellId: "xanathar-minuscole-meteore-di-melf",
    actionId: MELF_METEOR_TURN_PROMPT_ACTION_ID,
    ownerContext: "caster",
  }),
  // Far Step (CAP-TELEPORT, lotto T1): the bonus action of the turns after the cast.
  Object.freeze({
    spellId: "xanathar-passo-remoto",
    actionId: FAR_STEP_TURN_PROMPT_ACTION_ID,
    ownerContext: "caster",
    availableAfterCast: true,
  }),
  Object.freeze({
    spellId: "xanathar-frecce-infuocate",
    actionId: FLAME_ARROWS_TURN_PROMPT_ACTION_ID,
    ownerContext: "caster",
    availableAfterCast: true,
    executionKind: "active-action",
    choice: true,
    choiceHint: "Dopo aver effettuato l'attacco, consuma una munizione infuocata. Il tiro per colpire e il danno restano risolti manualmente al tavolo.",
  }),
  Object.freeze({
    spellId: "xanathar-muro-di-luce",
    actionId: WALL_OF_LIGHT_TURN_PROMPT_ACTION_ID,
    ownerContext: "caster",
    availableAfterCast: true,
  }),
  Object.freeze({
    spellId: "xanathar-arma-sacra",
    actionId: HOLY_WEAPON_TURN_PROMPT_ACTION_ID,
    ownerContext: "caster",
    availableAfterCast: true,
  }),
  Object.freeze({
    spellId: "phb2014-aura-di-vitalita",
    actionId: AURA_OF_VITALITY_TURN_PROMPT_ACTION_ID,
    ownerContext: "caster",
    availableOnCastTurn: true,
  }),
  // CAP-LINK: the mark moves only once the marked creature is at 0 hit points (or gone from the scene).
  Object.freeze({
    spellId: "hunters-mark",
    actionId: "hunters-mark-move",
    ownerContext: "caster",
    availableAfterCast: true,
    choice: true,
    executionKind: "active-action",
    targetSelection: true,
    requiresLinkedTargetDown: true,
    choiceHint: "La creatura marchiata è a 0 PF o non è più sulla mappa: con un'azione bonus puoi spostare il marchio su una nuova creatura.",
  }),
  Object.freeze({
    spellId: "phb2014-sortilegio",
    actionId: "hex-move",
    ownerContext: "caster",
    availableAfterCast: true,
    choice: true,
    executionKind: "active-action",
    targetSelection: true,
    requiresLinkedTargetDown: true,
    choiceHint: "La creatura maledetta è a 0 PF o non è più sulla mappa: con un'azione bonus puoi maledire una nuova creatura, con la stessa caratteristica.",
  }),
  Object.freeze({
    spellId: "tasha-sudario-spirituale",
    actionId: SPIRIT_SHROUD_TURN_PROMPT_ACTION_ID,
    ownerContext: "caster",
    availableOnCastTurn: true,
    choice: true,
    executionKind: "active-action",
    targetSelection: true,
    targetSelectionMode: "free",
    choiceHint: "Dopo un attacco che ha inflitto il danno in più, seleziona il bersaglio colpito per segnare che non può recuperare PF. L'attacco, il danno e il divieto di guarire restano da gestire al tavolo.",
  }),
  Object.freeze({
    spellId: "xanathar-controllare-venti",
    actionIds: Object.freeze([
      CONTROL_WINDS_GUSTS_TURN_PROMPT_ACTION_ID,
      CONTROL_WINDS_DOWNDRAFT_TURN_PROMPT_ACTION_ID,
      CONTROL_WINDS_UPDRAFT_TURN_PROMPT_ACTION_ID,
      CONTROL_WINDS_PAUSE_TURN_PROMPT_ACTION_ID,
    ]),
    ownerContext: "caster",
    availableAfterCast: true,
    choice: true,
    executionKind: "active-action",
    choiceHint: "Cambia la modalità attiva di Controllare Venti.",
  }),
  Object.freeze({
    spellId: "xanathar-stretta-della-terra-di-maximilian",
    actionIds: Object.freeze([
      MAXIMILIAN_GRAB_TURN_PROMPT_ACTION_ID,
      MAXIMILIAN_CRUSH_TURN_PROMPT_ACTION_ID,
    ]),
    ownerContext: "boardToken",
    availableAfterCast: true,
    choice: true,
  }),
  // CAP-ORIGIN, lotto O1: the vine lashes at the cast and then on each of the caster's turns, from its token.
  Object.freeze({
    spellId: "phb2014-rampicante-afferrante",
    actionId: "grasping-vine-lash",
    ownerContext: "boardToken",
    availableOnCastTurn: true,
  }),
  // CAP-ORIGIN, lotto O2: the hound bites at the start of each of the caster's turns, from the next one. A caster farther
  // than 30 m from it has ended the spell (D5): then the prompt offers the dismissal instead of the bite (leash).
  Object.freeze({
    spellId: "faithful-hound",
    actionId: "faithful-hound-bite",
    ownerContext: "boardToken",
    leash: Object.freeze({ meters: 30, keep: "within" }),
  }),
  Object.freeze({
    spellId: "faithful-hound",
    actionId: "faithful-hound-dismiss",
    ownerContext: "boardToken",
    choice: true,
    executionKind: "active-action",
    leash: Object.freeze({ meters: 30, keep: "beyond" }),
    choiceHint: "Sei a più di 30 m dal segugio: l'incantesimo finisce.",
  }),
  // Mano arcana (Bigby): one effect of the hand when the spell is cast, and then per bonus action on the following turns.
  Object.freeze({
    spellId: "arcane-hand",
    actionIds: ARCANE_HAND_TURN_PROMPT_ACTION_IDS,
    ownerContext: "boardToken",
    availableOnCastTurn: true,
    choice: true,
    choiceHint: "Muovi la mano fino a 18 m, poi scegli il suo effetto.",
  }),
  Object.freeze({
    spellId: "eyebite",
    actionIds: Object.freeze([
      EYEBITE_SAVED_TURN_PROMPT_ACTION_ID,
      EYEBITE_ASLEEP_TURN_PROMPT_ACTION_ID,
      EYEBITE_PANICKED_TURN_PROMPT_ACTION_ID,
      EYEBITE_SICKENED_TURN_PROMPT_ACTION_ID,
    ]),
    ownerContext: "caster",
    availableAfterCast: true,
    choice: true,
  }),
  Object.freeze({
    spellId: "telekinesis",
    actionIds: Object.freeze([
      TELEKINESIS_MAINTAIN_TURN_PROMPT_ACTION_ID,
      TELEKINESIS_RETARGET_TURN_PROMPT_ACTION_ID,
    ]),
    ownerContext: "caster",
    availableAfterCast: true,
    choice: true,
    choiceHint: "Contesa For vs For. Trattenuto su vittoria; movimento e sospensione manuali al tavolo.",
  }),
]);

function baseActorId(value) {
  return String(value || "").trim().replace(/::p\d+$/u, "");
}

export function spellTurnPromptSelectedCandidateId(request = null, selection = []) {
  if (request?.kind !== "choice") return "";
  const candidates = Array.isArray(request?.candidateTargets) ? request.candidateTargets : [];
  const exact = new Set(candidates.map((entry) => String(entry?.id || "").trim()).filter(Boolean));
  const byActor = new Map(
    candidates
      .map((entry) => [baseActorId(entry?.id), String(entry?.id || "").trim()])
      .filter(([actorId, itemId]) => actorId && itemId),
  );
  for (const value of Array.isArray(selection) ? selection : []) {
    const id = String(value || "").trim();
    if (exact.has(id)) return id;
    const mapped = byActor.get(baseActorId(id));
    if (mapped) return mapped;
  }
  return "";
}

function turnPromptOwnerInstanceIds(items, actorId, prompt, turnKey = "") {
  const ownerIds = new Set();
  const spellDefinition = getSpellDefinition(prompt?.spellId);
  const expectedSpellKeys = new Set([
    prompt?.spellId,
    spellDefinition?.name,
    spellDefinition?.displayName,
  ].map((value) => String(value || "").trim().toLocaleLowerCase("it")).filter(Boolean));
  const matchesSpell = (key, spell) => [
    key,
    spell?.spellId,
    spell?.name,
  ].some((value) => expectedSpellKeys.has(String(value || "").trim().toLocaleLowerCase("it")));
  for (const item of Array.isArray(items) ? items : []) {
    const spells = item?.metadata?.[META_KEY]?.[SPELLS_KEY];
    for (const spell of Array.isArray(spells) ? spells : []) {
      const instanceId = String(spell?.instanceId || "").trim();
      const casterId = baseActorId(spell?.casterId || item?.id);
      const ownsPrompt = prompt?.ownerContext === "mobileAura"
        ? spell?.castContext?.mobileAura === true
        : prompt?.ownerContext === "boardToken"
          ? spell?.castContext?.boardToken === true
          : prompt?.ownerContext === "caster"
            ? baseActorId(item?.id) === casterId
            : prompt?.ownerContext === "target"
              ? baseActorId(item?.id) !== casterId
              : spell?.castContext?.staticZoneOwner === true;
      const appliedTurnKey = String(spell?.appliedAt?.turnKey || "").trim();
      const castOnCurrentTurn = !!turnKey && !!appliedTurnKey && appliedTurnKey === turnKey;
      if (
        spell?.spellId === prompt?.spellId
        && ownsPrompt
        && instanceId
        && casterId === actorId
        && (!castOnCurrentTurn || prompt?.availableOnCastTurn === true)
      ) {
        ownerIds.add(instanceId);
      }
    }
  }
  if (prompt?.ownerContext === "caster") {
    for (const item of Array.isArray(items) ? items : []) {
      if (baseActorId(item?.id) !== actorId) continue;
      const concentrations = item?.metadata?.[META_KEY]?.[CONC_META_KEY];
      for (const [key, concentration] of Object.entries(
        concentrations && typeof concentrations === "object" ? concentrations : {},
      )) {
        const instanceId = String(concentration?.instanceId || "").trim();
        const casterId = baseActorId(concentration?.casterId || item?.id);
        const appliedTurnKey = String(concentration?.appliedAt?.turnKey || "").trim();
        const castOnCurrentTurn = !!turnKey && !!appliedTurnKey && appliedTurnKey === turnKey;
        if (
          matchesSpell(key, concentration)
          && instanceId
          && casterId === actorId
          && (!castOnCurrentTurn || prompt?.availableOnCastTurn === true)
        ) {
          ownerIds.add(instanceId);
        }
      }
    }
  }
  return ownerIds;
}

function turnPromptZoneItemId(items, instanceId, casterId, prompt = null) {
  return (Array.isArray(items) ? items : []).find((item) => {
    if (prompt?.ownerContext === "boardToken") {
      const metadata = item?.metadata?.[SPELL_BOARD_TOKEN_META_KEY];
      return metadata?.kind === "spell-board-token"
        && String(metadata.instanceId || "") === String(instanceId || "")
        && String(metadata.casterId || "") === String(casterId || "");
    }
    const metadata = item?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
    return metadata?.role === "root"
      && String(metadata.instanceId || "") === String(instanceId || "")
      && String(metadata.casterId || "") === String(casterId || "");
  })?.id || "";
}

function promptActionIds(prompt) {
  if (Array.isArray(prompt?.actionIds)) return prompt.actionIds;
  return prompt?.actionId ? [prompt.actionId] : [];
}

// CAP-ORIGIN, D5: a prompt with a leash shows only on its side of the distance between the caster and the spell's token
// (the hound's bite within 30 m, its dismissal beyond). Without a measure (no grid read, no token) the caster is within.
function turnPromptLeashAllows(leash, items, group, zoneItemId, distanceMeters) {
  const meters = Number(leash?.meters);
  let within = true;
  if (typeof distanceMeters === "function" && Number.isFinite(meters) && String(zoneItemId || "").trim()) {
    const byId = new Map((Array.isArray(items) ? items : []).map((item) => [String(item?.id || "").trim(), item]));
    const caster = byId.get(String(group?.casterId || "").trim());
    const token = byId.get(String(zoneItemId).trim());
    const raw = caster && token ? distanceMeters(caster, token) : null;
    const measured = raw === null || raw === undefined ? NaN : Number(raw);
    if (Number.isFinite(measured)) within = measured <= meters + 1e-9;
  }
  return leash?.keep === "beyond" ? !within : within;
}

const LEASH_SPELL_IDS = new Set(TURN_PROMPT_SPELLS.filter((prompt) => prompt.leash).map((prompt) => prompt.spellId));

// Whether the prompts need a distance: the controller reads the grid only when a leashed spell's token is on the map.
export function spellTurnPromptNeedsDistance(items = []) {
  return (Array.isArray(items) ? items : []).some((item) => (
    LEASH_SPELL_IDS.has(String(item?.metadata?.[SPELL_BOARD_TOKEN_META_KEY]?.spellId || ""))
  ));
}

function buildSpellTurnActiveActionPayload({
  spell,
  action,
  group,
  sceneEpoch,
  zoneItemId = "",
  turnKey = "",
} = {}) {
  const actionId = String(action?.id || "").trim();
  return {
    type: `${ID}/spell-active-action-prompt`,
    version: 1,
    executionKind: "active-action",
    spellId: String(spell?.id || "").trim(),
    spellName: String(spell?.displayName || spell?.name || group?.name || "Incantesimo").trim(),
    instanceId: String(group?.instanceId || "").trim(),
    casterId: String(group?.casterId || "").trim(),
    casterName: String(group?.casterName || "").trim(),
    castContext: group?.castContext && typeof group.castContext === "object"
      ? { ...group.castContext }
      : {},
    slotLevel: Number.isInteger(Number(group?.castContext?.slotLevel))
      ? Number(group.castContext.slotLevel)
      : Math.max(0, Number(spell?.level) || 0),
    sceneEpoch: Number(sceneEpoch),
    actionId,
    action,
    ...(String(zoneItemId || "").trim() ? { zoneItemId: String(zoneItemId).trim() } : {}),
    ...(String(turnKey || "").trim() ? { turnKey: String(turnKey).trim() } : {}),
  };
}

// A linked spell's targets other than its caster: one at 0 hit points, or no longer in the scene, frees the mark.
function linkedTargetDown(items, group) {
  const casterId = baseActorId(group?.casterId);
  const targets = group?.targets instanceof Map ? [...group.targets.keys()]
    : Array.isArray(group?.targets) ? group.targets
      : group?.targets && typeof group.targets === "object" ? Object.keys(group.targets) : [];
  const ids = targets.map((value) => String(value || "").trim()).filter((id) => id && baseActorId(id) !== casterId);
  const byId = new Map((Array.isArray(items) ? items : []).map((item) => [String(item?.id || "").trim(), item]));
  return ids.some((id) => {
    const item = byId.get(id);
    if (!item) return true;
    const hp = Number(item.metadata?.[META_KEY]?.hp);
    return Number.isFinite(hp) && hp <= 0;
  });
}

function choiceCandidateTargets(items, group, actions) {
  const excludedEffectIds = new Set(
    (Array.isArray(actions) ? actions : [])
      .flatMap((action) => [
        ...(Array.isArray(action?.excludedTargetEffectIds)
          ? action.excludedTargetEffectIds
          : []),
        ...(Array.isArray(action?.rejectActiveEffectIds)
          ? action.rejectActiveEffectIds
          : []),
      ])
      .map((value) => String(value || "").trim())
      .filter(Boolean),
  );
  const excludedItemIds = new Set(
    (Array.isArray(group?.effectInstances) ? group.effectInstances : [])
      .filter((effect) => excludedEffectIds.has(String(effect?.effectId || "").trim()))
      .map((effect) => String(effect?.itemId || "").trim())
      .filter(Boolean),
  );
  const casterId = baseActorId(group?.casterId);
  return (Array.isArray(items) ? items : [])
    .filter((item) => (
      item?.layer === "CHARACTER"
      && baseActorId(item?.id) !== casterId
      && !excludedItemIds.has(String(item?.id || "").trim())
    ))
    .map((item) => ({
      id: String(item.id || "").trim(),
      name: String(item.name || "").trim() || "Token",
    }))
    .filter((item) => item.id);
}

// distanceMeters: (item, item) => meters or null, for the prompts with a leash (spellTurnPromptNeedsDistance).
export function spellTurnPromptRequests({
  items = [],
  actorId = "",
  sceneEpoch = 0,
  turnKey = "",
  distanceMeters = null,
} = {}) {
  const actor = baseActorId(actorId);
  if (!actor) return [];
  const normalizedTurnKey = String(turnKey || "").trim();
  const groups = spellOverviewGroups(items);
  const requests = [];
  for (const prompt of TURN_PROMPT_SPELLS) {
    const spell = getSpellDefinition(prompt.spellId);
    const activeActionPrompt = prompt.executionKind === "active-action";
    const actions = promptActionIds(prompt)
      .map((actionId) => activeActionPrompt
        ? getSpellActiveAction(spell, actionId)
        : getSpellResolutionAction(prompt.spellId, actionId))
      .filter(Boolean);
    const ownerInstanceIds = turnPromptOwnerInstanceIds(
      items,
      actor,
      prompt,
      normalizedTurnKey,
    );
    if (!spell || !actions.length || !ownerInstanceIds.size) continue;
    for (const group of groups.filter((candidate) => (
      candidate?.spellId === prompt.spellId
      && baseActorId(candidate?.casterId) === actor
      && ownerInstanceIds.has(String(candidate?.instanceId || "").trim())
    ))) {
      const zoneItemId = turnPromptZoneItemId(
        items,
        group?.instanceId,
        group?.casterId,
        prompt,
      );
      if (prompt.spellId === "telekinesis"
        && telekinesisActivationAlreadyUsed(group?.castContext, normalizedTurnKey)) {
        continue;
      }
      if (prompt.requiresLinkedTargetDown === true && !linkedTargetDown(items, group)) continue;
      if (prompt.leash && !turnPromptLeashAllows(prompt.leash, items, group, zoneItemId, distanceMeters)) continue;
      const payloads = activeActionPrompt
        ? actions.map((action) => buildSpellTurnActiveActionPayload({
          spell,
          action,
          group,
          sceneEpoch,
          ...(zoneItemId ? { zoneItemId } : {}),
          ...(normalizedTurnKey ? { turnKey: normalizedTurnKey } : {}),
        }))
        : actions.map((action) => buildSpellActiveResolutionPayload({
          spell,
          action,
          group,
          sceneEpoch,
          ...(zoneItemId ? { zoneItemId } : {}),
          ...(normalizedTurnKey ? { turnKey: normalizedTurnKey } : {}),
        }));
      const useChoicePopup = prompt.choice === true
        && (payloads.length > 1 || activeActionPrompt);
      if (useChoicePopup) {
        const targetSelection = prompt.targetSelection === true
          || prompt.spellId === "eyebite";
        const candidateTargets = targetSelection
          ? choiceCandidateTargets(items, group, actions)
          : [];
        if (targetSelection && !candidateTargets.length) continue;
        requests.push({
          kind: "choice",
          spellId: prompt.spellId,
          spellName: payloads[0]?.spellName || spell.displayName || spell.name,
          instanceId: String(group?.instanceId || "").trim(),
          casterId: String(group?.casterId || "").trim(),
          casterName: payloads[0]?.casterName || "",
          zoneItemId,
          turnKey: normalizedTurnKey,
          sceneEpoch,
          actions: payloads,
          ...(prompt.choiceHint ? { choiceHint: prompt.choiceHint } : {}),
          ...(targetSelection
            ? { candidateTargets }
            : {}),
          ...(targetSelection ? { targetSelection: true } : {}),
          ...(prompt.targetSelectionMode
            ? { targetSelectionMode: prompt.targetSelectionMode }
            : {}),
        });
      } else {
        requests.push(...payloads.map((payload) => ({ kind: "action", payload })));
      }
    }
  }
  return requests;
}

export function callLightningTurnPromptPayloads({
  items = [],
  actorId = "",
  sceneEpoch = 0,
  turnKey = "",
} = {}) {
  return spellTurnPromptRequests({ items, actorId, sceneEpoch, turnKey })
    .flatMap((request) => request.kind === "action"
      ? [request.payload]
      : Array.isArray(request.actions) ? request.actions : []);
}
