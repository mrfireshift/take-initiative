import { WARD_HP } from "./wizardOptions.js";
import { quickWardChange } from "./wizardWardDamage.js";
import OBR from "@owlbear-rodeo/sdk";
import { buildSharedHpPreview, sharedHpTargetItems, sharedHpIntent, sharedHpCommittedUpdates } from "./sharedHpViewCore.js";
import { renderSharedHpControls } from "./sharedHpControls.js";
import { sendProjectedReminderPayload } from "./options/reminderProjectionBroadcast.js";
import {
  EFFECT_SAVE_REMINDER_NOTICE_CHANNEL,
  ID,
} from "./constants.js";
import { syncHPBarNow, syncHPTextBatchNow } from "./hpbar-items.js";
import { syncHPBatchToMemory } from "./hpMemory.js";
import { fitPopoverToContent } from "./popoverFit.js";
import { getHistoryEntries, undoHistoryThrough } from "./history.js";
import {
  HISTORY_UNDO_OUTCOME,
  normalizeHistoryUndoResult,
} from "./historyUndoResultCore.js";
import {
  QUICK_HP_FACTORS,
  QUICK_HP_MODES,
  createQuickHPVisualTransaction,
  isQuickHPDamageChange,
  quickHPAppliedMessage,
  quickHPModeFromQuery,
  quickHPVisualUpdates,
  shouldHandleQuickHPUndoShortcut,
} from "./quickHpCore.js";
import { APPLICABLE_CONDITION_LIST, getConditionInstances } from "./conditions.js";
import { takesDeathSaveDamage } from "./deathSaveCore.js";
import { previewReactionHp } from "./reactionHpCore.js";
import { currentSceneEpoch, isCurrentSceneEpoch } from "./sceneEpoch.js";
import { createSceneLifecycleAdapter } from "./sceneLifecycle.js";
import {
  conditionMutationOperations,
  getEffectsMutationSceneContext,
  requireAppliedEffectsMutation,
  runEffectsMutation,
} from "./effectsMutations.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { effectSaveReminderNoticesForDamage } from "./effectSaveReminderCore.js";
import { broadcastConcentrationSaveWarnings } from "./concentrationSaveReminder.js";
import { mountCombatLogEventSink } from "./combatLog.js";
import "./popoverDrag.js";
import { perfBootPage } from "./perfProbe.js";

perfBootPage(OBR);

const META_KEY = `${ID}/meta`;
const STATE_KEY = `${ID}/state`;
const MODAL_ID = `${ID}/quick-hp-modal`;
fitPopoverToContent({ id: MODAL_ID, selector: "#targetList" });
const TOGGLE_CHANNEL = `${ID}/tracker-popover-toggle`;
const SAVE_OUTCOMES = Object.freeze({
  PASSED: "passed",
  FAILED: "failed",
  IMMUNE: "immune",
});
const outcomeOptions = [
  { value: SAVE_OUTCOMES.PASSED, label: "Superato", shortLabel: "Superato" },
  { value: SAVE_OUTCOMES.FAILED, label: "Fallito", shortLabel: "Fallito" },
  { value: SAVE_OUTCOMES.IMMUNE, label: "Immune", shortLabel: "Immune" },
];
const factorOptions = [
  { value: QUICK_HP_FACTORS.DOUBLE, label: "×2", title: "Doppio" },
  { value: QUICK_HP_FACTORS.FULL, label: "1", title: "Intero" },
  { value: QUICK_HP_FACTORS.HALF, label: "½", title: "Metà" },
  { value: QUICK_HP_FACTORS.QUARTER, label: "¼", title: "Quarto" },
];

let mode = QUICK_HP_MODES.SAVE;
// Decision D2: a damage entry point opens the console on "Danno"; the toolbar button keeps "Effetti".
mode = quickHPModeFromQuery(location.search) || mode;
let targets = [];
let sharedHpItems = [];
let sharedHpSelection = { policy: "once", chosenTargetIds: {} };
let selectedIds = new Set();
let factors = new Map();
// The PCs at 0 HP whose damage comes from a critical hit: two death save failures instead of one.
let criticalIds = new Set();
let saveOutcomes = new Map();
let selectionWriteDepth = 0;
let selectionPollBusy = false;
let selectionUnsubscribe = null;
let hpUnsubscribe = null;
let selectionTimer = null;
let busy = false;
// While Apply runs: its button reads "Applico…" (busy alone also covers the Undo).
let applying = false;
let lastEntryId = "";
let effectSaveDamageSequence = 0;

const closeButton = document.getElementById("close");
const amountInput = document.getElementById("amount");
const targetList = document.getElementById("targetList");
const bulkActions = document.getElementById("bulkActions");
const summary = document.getElementById("summary");
const status = document.getElementById("status");
const reactionNotes = document.getElementById("reactionNotes");
const applyButton = document.getElementById("apply");
const targetNameFilter = document.getElementById("targetNameFilter");
const saveOptions = document.getElementById("saveOptions");
const conditionSelect = document.getElementById("conditionSelect");
const conditionSourceSelect = document.getElementById("conditionSource");
const conditionExpirySelect = document.getElementById("conditionExpiry");
const conditionActorSelect = document.getElementById("conditionActor");
const conditionDurationInput = document.getElementById("conditionDuration");
const conditionDurationWrap = document.getElementById("conditionDurationWrap");
const conditionActorWrap = document.getElementById("conditionActorWrap");
const conditionSourceWrap = document.getElementById("conditionSourceWrap");
const factionFilterButtons = Array.from(document.querySelectorAll("[data-hp-faction]"));
const activeFactionFilters = new Set();
const sceneLifecycle = createSceneLifecycleAdapter({ obr: OBR });
let sceneLifecycleUnsubscribe = null;

function sceneOperationId(prefix = "quick-hp") {
  return `${prefix}:${Date.now().toString(36)}:${Math.random().toString(36).slice(2)}`;
}

function sceneAvailable() {
  return sceneLifecycle.isReady();
}

function text(value) {
  return String(value ?? "").trim();
}

function uniqueIds(values = []) {
  return Array.from(new Set(
    (Array.isArray(values) ? values : [])
      .map((value) => text(value))
      .filter(Boolean),
  ));
}

function splitVirtualId(value) {
  const id = text(value);
  const index = id.indexOf("::p");
  return index >= 0 ? id.slice(0, index) : id;
}

function isRealTokenId(id) {
  const value = text(id);
  return !!value && value !== "__LAIR__" && !value.startsWith("__EPIC__");
}

function itemForId(id) {
  const wanted = text(id);
  return targets.find((item) => item.id === wanted) || null;
}

// The state loadTargets just read, when given, spares a second read of the scene metadata.
async function currentInitiativeActorId(initiativeState = null) {
  const state = initiativeState
    || (await OBR.scene.getMetadata().catch(() => ({})))?.[STATE_KEY]
    || {};
  const order = Array.isArray(state.order) ? state.order : [];
  const current = Math.max(0, Math.min(order.length - 1, Number(state.current) || 0));
  for (let index = current; index < order.length; index += 1) {
    const id = splitVirtualId(order[index]);
    if (isRealTokenId(id) && itemForId(id)) return id;
  }
  return "";
}

function displayName(item) {
  return text(item?.name) || "Token";
}

function hasTrackedHP(item) {
  const meta = item?.metadata?.[META_KEY];
  return !!meta
    && Object.prototype.hasOwnProperty.call(meta, "hp")
    && Object.prototype.hasOwnProperty.call(meta, "hpMax")
    && Number.isFinite(Number(meta.hp))
    && Number.isFinite(Number(meta.hpMax))
    && Number(meta.hpMax) > 0;
}

function factionKey(item) {
  const attitude = text(item?.metadata?.[META_KEY]?.attitude || "neutral").toLowerCase();
  return ["pc", "ally", "neutral", "enemy"].includes(attitude) ? attitude : "neutral";
}

function factionColor(item) {
  return {
    enemy: "#ef4444",
    ally: "#22c55e",
    pc: "#38bdf8",
    neutral: "#eab308",
  }[factionKey(item)];
}

function currentValue() {
  return Math.max(0, Math.floor(Number(amountInput.value) || 0));
}

function factorFor(id) {
  return factors.get(id) || QUICK_HP_FACTORS.FULL;
}

function conditionExpiry() {
  const expiryMode = conditionExpirySelect.value || "manual";
  const expiry = { mode: expiryMode };
  if (["rounds", "turn-start", "turn-end"].includes(expiryMode)) {
    expiry.remaining = Math.max(1, Math.floor(Number(conditionDurationInput.value) || 1));
  }
  if (["turn-start", "turn-end"].includes(expiryMode)) {
    const sourceId = text(conditionSourceSelect.value);
    expiry.actor = conditionActorSelect.value === "source" && sourceId
      ? "source"
      : "target";
    if (expiry.actor === "source") {
      expiry.actorId = sourceId;
      expiry.actorName = displayName(itemForId(sourceId));
    }
  }
  return expiry;
}

function conditionOptions(appliedAt) {
  const sourceId = text(conditionSourceSelect.value);
  const source = itemForId(sourceId);
  return {
    sourceId,
    sourceName: sourceId ? displayName(source) : "",
    appliedAt,
    expiry: conditionExpiry(),
  };
}

function expirySummary() {
  const expiry = conditionExpiry();
  if (expiry.mode === "concentration") return "fino a fine concentrazione";
  if (expiry.mode === "rounds") return `per ${expiry.remaining} round`;
  if (["turn-start", "turn-end"].includes(expiry.mode)) {
    const boundary = expiry.mode === "turn-start" ? "inizio" : "fine";
    const actor = expiry.actor === "source" ? "della fonte" : "del bersaglio";
    return `fino a ${boundary} turno ${actor}`;
  }
  return "rimozione manuale";
}

function appliedAtFromState(state) {
  return {
    round: Math.max(1, Number(state?.round) || 1),
    actorId: "",
    phase: "turn",
    turnKey: currentInitiativeTurnKey(state || {}),
  };
}

function saveOutcomeRequired() {
  return mode === QUICK_HP_MODES.SAVE && (
    !!text(conditionSelect.value)
    || currentValue() > 0
  );
}

// The filters of the target list (faction, name). A selected target they hide received the damage or the healing
// all the same (lot L19): the command reaches only the selected targets in view.
function targetMatchesFilters(item) {
  const query = text(targetNameFilter.value).toLocaleLowerCase("it");
  const factionMatch = activeFactionFilters.size === 0 || activeFactionFilters.has(factionKey(item));
  const nameMatch = !query || displayName(item).toLocaleLowerCase("it").includes(query);
  return factionMatch && nameMatch;
}

function selectedTargetItems() {
  return targets.filter((item) => selectedIds.has(item.id) && targetMatchesFilters(item));
}

function targetSelectable(item) {
  return mode === QUICK_HP_MODES.SAVE || hasTrackedHP(item);
}

function previewFor(item) {
  const meta = item?.metadata?.[META_KEY] || {};
  const outcome = saveOutcomes.get(item.id);
  if (saveOutcomeRequired() && !outcome) return null;
  const effectiveMode = mode === QUICK_HP_MODES.SAVE
    ? QUICK_HP_MODES.DAMAGE
    : mode;
  const factor = mode === QUICK_HP_MODES.SAVE
    ? outcome === SAVE_OUTCOMES.PASSED
      ? QUICK_HP_FACTORS.HALF
      : QUICK_HP_FACTORS.FULL
    : factorFor(item.id);
  return quickWardChange(item,{
    mode: effectiveMode,
    value: outcome === SAVE_OUTCOMES.IMMUNE ? 0 : currentValue(),
    factor,
    hp: meta.hp,
    hpMax: meta.hpMax,
    tempHp: meta.tempHp,
    deathSaveDamage: takesDeathSaveDamage(meta),
  });
}

// Lot U3a: Warding Bond and Death Ward as the coordinator will apply them to this command, for the preview only:
// the command itself still sends previewFor's values and the coordinator plans the reactions.
function currentReactionPreview() {
  const entries = selectedTargetItems()
    .filter(hasTrackedHP)
    .map((item) => ({ item, change: previewFor(item) }))
    .filter((entry) => entry.change);
  const reactions=previewReactionHp({ entries, items: sharedHpItems.length ? sharedHpItems : targets });
  const wards=entries.filter(entry=>entry.change.ward).map(({item,change})=>
    displayName(item)+" · Interdizione Arcana "+change.ward.before+" → "+change.ward.after+" PF");
  return {...reactions,notes:[...wards,...reactions.notes]};
}

function activeChanges() {
  return selectedTargetItems()
    .filter(hasTrackedHP)
    .map((item) => ({ item, change: previewFor(item) }))
    .filter((entry) => entry.change?.changed);
}

function sameSelection(nextIds) {
  if (nextIds.size !== selectedIds.size) return false;
  return [...nextIds].every((id) => selectedIds.has(id));
}

function orderedTargets() {
  return [
    ...targets.filter((item) => selectedIds.has(item.id)),
    ...targets.filter((item) => !selectedIds.has(item.id)),
  ];
}

function signed(value) {
  const number = Math.floor(Number(value) || 0);
  return number > 0 ? `+${number}` : String(number);
}

function modeLabel() {
  if (mode === QUICK_HP_MODES.HEAL) return "cura";
  if (mode === QUICK_HP_MODES.TEMP) return "PF temporanei";
  if (mode === QUICK_HP_MODES.SAVE) return "effetto manuale";
  return "danno";
}

async function updateSceneSelection(ids, selected, replace = false) {
  const operation = sceneLifecycle.capture({ operationId: sceneOperationId("quick-hp-selection") });
  if (!sceneLifecycle.isCurrent(operation)) return false;
  selectionWriteDepth += 1;
  try {
    if (selected) await OBR.player.select(ids, replace);
    else await OBR.player.deselect(ids);
    if (!sceneLifecycle.isCurrent(operation)) return false;
  } finally {
    selectionWriteDepth -= 1;
    if (sceneLifecycle.isCurrent(operation)) await refreshSelectionFromScene(operation);
  }
  return true;
}

function setSelectedFromScene(ids) {
  const available = new Set(targets.map((item) => item.id));
  const nextIds = new Set(
    (Array.isArray(ids) ? ids : [])
      .map(splitVirtualId)
      .filter((id) => available.has(id)),
  );
  if (sameSelection(nextIds)) return;
  for (const id of selectedIds) {
    if (!nextIds.has(id)) saveOutcomes.delete(id);
  }
  selectedIds = nextIds;
  renderTargets();
}

async function refreshSelectionFromScene(operation = null) {
  if (selectionPollBusy || selectionWriteDepth > 0) return;
  const context = operation || sceneLifecycle.capture({ operationId: sceneOperationId("quick-hp-selection-read") });
  if (!sceneLifecycle.isCurrent(context)) return;
  selectionPollBusy = true;
  try {
    const nextSelection = await OBR.player.getSelection();
    if (sceneLifecycle.isCurrent(context)) setSelectedFromScene(nextSelection);
  } catch {}
  finally {
    selectionPollBusy = false;
  }
}

// Undo can also be handled by the tracker. Refresh only the data used by the
// existing rows, keeping the GM's selection, entered amount and save outcomes.
function syncHpPreview(items) {
  if (!sceneAvailable() || !Array.isArray(items) || !targets.length) return;
  const byId=new Map(items.map(item=>[item.id,item]));
  const changed=targets.some(item=>{
    const before=item.metadata?.[META_KEY],after=byId.get(item.id)?.metadata?.[META_KEY];
    return before?.hp!==after?.hp || before?.hpMax!==after?.hpMax || before?.tempHp!==after?.tempHp ||
      before?.classFeatureState?.resources?.[WARD_HP]?.current!==after?.classFeatureState?.resources?.[WARD_HP]?.current;
  });
  if (!changed) return;
  sharedHpItems=items;
  targets=targets.map(item=>byId.get(item.id)).filter(item=>item?.metadata?.[META_KEY]);
  if (!busy) renderTargets();
}

function mountSelectionSync() {
  if (!hpUnsubscribe) hpUnsubscribe=OBR.scene.items.onChange?.(syncHpPreview);
  if (!selectionUnsubscribe) {
    selectionUnsubscribe = OBR.player.onChange((player) => {
      if (sceneAvailable() && selectionWriteDepth === 0 && Array.isArray(player?.selection)) {
        setSelectedFromScene(player.selection);
      }
    });
  }
  if (!selectionTimer) selectionTimer = window.setInterval(() => {
    if (sceneAvailable()) void refreshSelectionFromScene();
  }, 150);
}

function renderFactorButtons(item, disabled) {
  const group = document.createElement("div");
  group.className = "factor-group";
  for (const option of factorOptions) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `factor${factorFor(item.id) === option.value ? " active" : ""}`;
    button.textContent = option.label;
    button.title = option.title;
    button.disabled = disabled || busy || !sceneAvailable();
    button.dataset.factor = option.value;
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      if (button.disabled) return;
      factors.set(item.id, option.value);
      if (!selectedIds.has(item.id)) {
        selectedIds.add(item.id);
        void updateSceneSelection([item.id], true);
      }
      renderTargets();
    });
    group.appendChild(button);
  }
  // A PC at 0 HP: the damage counts on its death saves, a critical hit twice.
  if (mode === QUICK_HP_MODES.DAMAGE && takesDeathSaveDamage(item?.metadata?.[META_KEY] || {})) {
    group.classList.add("with-critical");
    const button = document.createElement("button");
    button.type = "button";
    button.className = `factor${criticalIds.has(item.id) ? " active" : ""}`;
    button.textContent = "Crit";
    button.title = "Colpo critico: due fallimenti ai TS contro la morte";
    button.disabled = disabled || busy || !sceneAvailable();
    button.dataset.critical = "1";
    button.setAttribute("aria-pressed", criticalIds.has(item.id) ? "true" : "false");
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      if (button.disabled) return;
      if (criticalIds.has(item.id)) criticalIds.delete(item.id);
      else criticalIds.add(item.id);
      if (!selectedIds.has(item.id)) {
        selectedIds.add(item.id);
        void updateSceneSelection([item.id], true);
      }
      renderTargets();
    });
    group.appendChild(button);
  }
  return group;
}

function renderOutcomeButtons(item, disabled) {
  const group = document.createElement("div");
  group.className = "outcome-group";
  for (const option of outcomeOptions) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `outcome${saveOutcomes.get(item.id) === option.value ? " active" : ""}`;
    button.textContent = option.shortLabel;
    button.title = option.label;
    button.dataset.outcome = option.value;
    button.disabled = disabled || busy || !sceneAvailable();
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      if (button.disabled) return;
      saveOutcomes.set(item.id, option.value);
      if (!selectedIds.has(item.id)) {
        selectedIds.add(item.id);
        void updateSceneSelection([item.id], true);
      }
      renderTargets();
    });
    group.appendChild(button);
  }
  return group;
}

function renderTargets() {
  targetList.replaceChildren();
  if (!targets.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "Nessun token in iniziativa.";
    targetList.appendChild(empty);
    updateControls();
    return;
  }
  const visible = orderedTargets().filter(targetMatchesFilters);
  const hiddenSelected = targets.filter((item) => selectedIds.has(item.id) && !targetMatchesFilters(item)).length;
  if (hiddenSelected) {
    const note = document.createElement("div");
    note.className = "empty";
    note.textContent = hiddenSelected === 1
      ? "1 bersaglio selezionato è nascosto dal filtro: resta escluso."
      : `${hiddenSelected} bersagli selezionati sono nascosti dal filtro: restano esclusi.`;
    targetList.appendChild(note);
  }
  if (!visible.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "Nessun bersaglio corrisponde ai filtri.";
    targetList.appendChild(empty);
    updateControls();
    return;
  }
  const reactions = currentReactionPreview().byId;
  for (const item of visible) {
    const trackedHP = hasTrackedHP(item);
    const disabled = mode !== QUICK_HP_MODES.SAVE && !trackedHP;
    const selected = selectedIds.has(item.id) && !disabled;
    const row = document.createElement("div");
    row.className = `target${mode === QUICK_HP_MODES.SAVE ? " save-target" : ""}${selected ? " selected" : ""}${disabled ? " disabled" : ""}`;
    row.dataset.itemId = item.id;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = selected;
    checkbox.disabled = disabled || busy || !sceneAvailable();
    checkbox.setAttribute("aria-label", `Seleziona ${displayName(item)}`);
    const identity = document.createElement("div");
    identity.className = "identity";
    const faction = document.createElement("span");
    faction.className = "faction";
    faction.style.background = factionColor(item);
    faction.style.color = factionColor(item);
    const name = document.createElement("span");
    name.className = "name";
    name.textContent = displayName(item);
    if (item.metadata?.[META_KEY]?.sharedHpSourceId) name.title = "PF condivisi · token secondario";
    identity.append(faction, name);

    const preview = document.createElement("div");
    preview.className = "hp-preview";
    if (!trackedHP) {
      preview.classList.add("untracked");
      preview.textContent = mode === QUICK_HP_MODES.SAVE
        ? "PF non tracciati · solo condizioni"
        : "PF non tracciati";
    } else if (saveOutcomeRequired() && !saveOutcomes.has(item.id)) {
      preview.textContent = "Esito mancante";
    } else {
      const result = previewFor(item);
      if (result) {
        // CAP-TEMP: the temporary hit points beside the HP, "+N" (quickHpCore.js).
        const temp = (value) => (value > 0 ? ` +${value}` : "");
        const before = document.createElement("span");
        before.className = "before";
        before.textContent = `${result.hp}/${result.hpMax}${temp(result.tempHp)} → `;
        // U3a: a selected creature the reactions change shows what the command will really leave it with.
        const reaction = selected ? reactions.get(item.id) : null;
        const after = document.createElement("strong");
        after.textContent = reaction
          ? `${reaction.hp}${temp(reaction.tempHp)}`
          : `${result.afterHP}${temp(result.afterTempHp)}`;
        const delta = document.createElement("span");
        delta.className = `delta ${mode === QUICK_HP_MODES.SAVE ? QUICK_HP_MODES.DAMAGE : mode}`;
        delta.textContent = ` (${signed(reaction?.ward
          ? reaction.hp + reaction.tempHp - result.hp - result.tempHp
          : result.delta)})`;
        preview.append(before, after, delta);
        if (reaction?.bondDamage) {
          const bond = document.createElement("span");
          bond.className = "delta damage";
          bond.textContent = ` · Vincolo −${reaction.bondDamage}`;
          bond.title = "Vincolo di interdizione: subisce anche i danni del protetto";
          preview.append(bond);
        }
        if (reaction?.ward) {
          const ward = document.createElement("span");
          ward.className = "delta heal";
          ward.textContent = " · Interdizione: resta a 1";
          ward.title = "Interdizione alla morte: resta a 1 PF e l'interdizione termina";
          preview.append(ward);
        }
        if (result.deathSaveDamage) {
          const deathSave = document.createElement("span");
          deathSave.className = "delta damage";
          deathSave.textContent = criticalIds.has(item.id) ? " · TS morte +2 fallimenti" : " · TS morte +1 fallimento";
          preview.append(deathSave);
        }
      }
    }
    row.append(
      checkbox,
      identity,
      preview,
      mode === QUICK_HP_MODES.SAVE
        ? renderOutcomeButtons(item, disabled)
        : renderFactorButtons(item, disabled),
    );

    const toggle = () => {
      if (disabled || busy) return;
      const next = !selectedIds.has(item.id);
      if (next) selectedIds.add(item.id);
      else saveOutcomes.delete(item.id), selectedIds.delete(item.id);
      renderTargets();
      void updateSceneSelection([item.id], next);
    };
    checkbox.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      toggle();
    });
    row.addEventListener("click", (event) => {
      if (event.target.closest("[data-factor], [data-outcome], [data-critical]")) return;
      toggle();
    });
    targetList.appendChild(row);
  }
  updateControls();
}

function renderBulkActions() {
  bulkActions.replaceChildren();
  const options = mode === QUICK_HP_MODES.SAVE ? outcomeOptions : factorOptions;
  for (const option of options) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "small";
    button.textContent = mode === QUICK_HP_MODES.SAVE ? option.label : option.title;
    button.title = `Imposta ${option.title || option.label} sui bersagli selezionati`;
    button.addEventListener("click", () => {
      for (const item of selectedTargetItems()) {
        if (mode === QUICK_HP_MODES.SAVE) saveOutcomes.set(item.id, option.value);
        else factors.set(item.id, option.value);
      }
      renderTargets();
    });
    bulkActions.appendChild(button);
  }
}

function updateControls() {
  document.querySelectorAll("[data-mode]").forEach((button) => {
    button.classList.toggle("active", button.dataset.mode === mode);
  });
  saveOptions.hidden = mode !== QUICK_HP_MODES.SAVE;
  const selected = selectedTargetItems();
  const changes = activeChanges();
  const failedIds = mode === QUICK_HP_MODES.SAVE
    ? selected.filter((item) => saveOutcomes.get(item.id) === SAVE_OUTCOMES.FAILED).map((item) => item.id)
    : [];
  const counts = outcomeOptions.map((option) => selected.filter(
    (item) => saveOutcomes.get(item.id) === option.value,
  ).length);
  const missing = selected.length - counts.reduce((sum, count) => sum + count, 0);
  if (mode === QUICK_HP_MODES.SAVE) {
    const condition = text(conditionSelect.value);
    summary.textContent = `${selected.length} bersagli · Superati ${counts[0]} · Falliti ${counts[1]} · Immune ${counts[2]}${missing ? ` · ${missing} senza esito` : ""}${condition && failedIds.length ? ` · ${condition}, ${expirySummary()}` : ""}`;
  } else {
    const total = changes.reduce((sum, entry) => sum + Math.abs(entry.change.delta), 0);
    summary.textContent = !selected.length
      ? "Nessun bersaglio selezionato"
      : `${selected.length} ${selected.length===1?"bersaglio":"bersagli"} · ${changes.length} ${changes.length===1?"modificato":"modificati"} · ${total} PF`;
  }
  reactionNotes?.replaceChildren(...currentReactionPreview().notes.map((note) => {
    const line = document.createElement("div");
    line.textContent = note;
    return line;
  }));
  const outcomesComplete = !saveOutcomeRequired()
    || selected.every((item) => saveOutcomes.has(item.id));
  const hasManualCondition = mode === QUICK_HP_MODES.SAVE && failedIds.length > 0 && !!text(conditionSelect.value);
  const hasEffect = changes.length > 0 || hasManualCondition;
  const sharedPreview = buildSharedHpPreview(sharedHpItems, selected.filter(hasTrackedHP)
    .map(item => ({ item, change: previewFor(item) })), sharedHpSelection);
  renderSharedHpControls(document.getElementById("sharedHpControls"), sharedPreview, sharedHpSelection,
    next => { sharedHpSelection = next; renderTargets(); }, { disabled: busy });
  applyButton.className = `apply ${mode === QUICK_HP_MODES.SAVE ? QUICK_HP_MODES.DAMAGE : mode}`;
  applyButton.textContent = applying
    ? "Applico…"
    : mode === QUICK_HP_MODES.HEAL
    ? "Applica cura"
    : mode === QUICK_HP_MODES.TEMP
      ? "Applica PF temp."
      : mode === QUICK_HP_MODES.SAVE
        ? "Applica effetti"
        : "Applica danno";
  applyButton.disabled = busy
    || !sceneAvailable()
    || !selected.length
    || !outcomesComplete
    || !hasEffect || sharedPreview.conflicts.length > 0;
  const targetCountEl = document.getElementById("targetCount");
  if (targetCountEl) {
    targetCountEl.textContent = selected.length === 1 ? "1 selezionato" : `${selected.length} selezionati`;
  }
  targetNameFilter.disabled = busy || !sceneAvailable();
  amountInput.disabled = busy || !sceneAvailable();
  for (const button of factionFilterButtons) button.disabled = busy || !sceneAvailable();
  renderBulkActions();
}

async function loadTargets() {
  const operation = sceneLifecycle.capture({ operationId: sceneOperationId("quick-hp-load") });
  if (!sceneLifecycle.isCurrent(operation)) return false;
  // The order and the tokens are read together: neither read depends on the other.
  const [metadata, sceneItems] = await Promise.all([
    OBR.scene.getMetadata().catch(() => ({})),
    OBR.scene.items.getItems(),
  ]);
  if (!sceneLifecycle.isCurrent(operation)) return false;
  const state = metadata?.[STATE_KEY] || { order: [] };
  const orderedIds = uniqueIds(
    (Array.isArray(state.order) ? state.order : [])
      .map(splitVirtualId)
      .filter(isRealTokenId),
  );
  const orderIndex = new Map(orderedIds.map((id, index) => [id, index]));
  const orderedSet = new Set(orderedIds);
  sharedHpItems = sceneItems;
  const items = sharedHpTargetItems(sharedHpItems, [...orderedSet]);
  items.sort((a, b) => {
    const ai = orderIndex.has(a.id) ? orderIndex.get(a.id) : Number.MAX_SAFE_INTEGER;
    const bi = orderIndex.has(b.id) ? orderIndex.get(b.id) : Number.MAX_SAFE_INTEGER;
    return ai !== bi ? ai - bi : displayName(a).localeCompare(displayName(b), "it");
  });
  targets = items;
  for (const item of targets) {
    if (!factors.has(item.id)) factors.set(item.id, QUICK_HP_FACTORS.FULL);
  }
  // The initiative state it read (truthy, like the former true), for the condition sources.
  return state;
}

async function refreshConditionSourceOptions(initiativeState = null) {
  const operation = sceneLifecycle.capture({ operationId: sceneOperationId("quick-hp-condition-sources") });
  if (!sceneLifecycle.isCurrent(operation)) return false;
  const previous = text(conditionSourceSelect.value);
  const activeId = await currentInitiativeActorId(initiativeState);
  if (!sceneLifecycle.isCurrent(operation)) return false;
  conditionSourceSelect.replaceChildren(new Option("Nessuna fonte", ""));
  for (const item of targets) {
    conditionSourceSelect.appendChild(new Option(displayName(item), item.id));
  }
  const next = previous && itemForId(previous) ? previous : activeId;
  conditionSourceSelect.value = next || "";
  conditionActorSelect.value = next ? conditionActorSelect.value : "target";
  return true;
}

async function appliedAt() {
  const metadata = await OBR.scene.getMetadata().catch(() => ({}));
  return appliedAtFromState(metadata?.[STATE_KEY] || {});
}

function syncHPVisualUpdates(updates = [], isCurrent = null) {
  if (typeof isCurrent === "function" && !isCurrent()) return;
  for (const update of updates) syncHPBarNow(update.tokenId, update.hp, update.hpMax);
  return syncHPTextBatchNow(updates);
}

async function readAuthoritativeHPVisualUpdates(
  itemIds = [],
  sceneEpoch = currentSceneEpoch(),
  isCurrent = null,
) {
  const current = typeof isCurrent === "function"
    ? () => isCurrent()
    : () => isCurrentSceneEpoch(sceneEpoch);
  if (!current()) return [];
  const ids = uniqueIds(itemIds);
  if (!ids.length) return [];
  const items = await OBR.scene.items.getItems(ids);
  if (!current()) return [];
  return items.filter(hasTrackedHP).map((item) => ({
    tokenId: item.id,
    hp: Math.max(0, Math.floor(Number(item.metadata?.[META_KEY]?.hp) || 0)),
    hpMax: Math.max(0, Math.floor(Number(item.metadata?.[META_KEY]?.hpMax) || 0)),
  }));
}

async function showConcentrationWarnings(
  entries,
  { causeHistoryEntryId = "", sceneEpoch, warningRuntimeScope = "" } = {},
) {
  const damage = entries
    .filter((entry) => isQuickHPDamageChange(entry.change))
    .map((entry) => ({ itemId: entry.item.id, damage: entry.change.requested }));
  if (damage.length) {
    await broadcastConcentrationSaveWarnings(damage, {
      causeHistoryEntryId,
      sceneEpoch,
      warningRuntimeScope,
    });
  }
}

async function showEffectSaveDamageWarnings(entries) {
  const damageById = new Map(entries
    .filter((entry) => isQuickHPDamageChange(entry.change))
    .map((entry) => [entry.item.id, entry.change.requested]));
  if (!damageById.size) return;
  const notices = effectSaveReminderNoticesForDamage({
    items: targets,
    damageById,
    eventId: `${Date.now()}-${++effectSaveDamageSequence}`,
  });
  if (!notices.length) return;
  await sendProjectedReminderPayload(EFFECT_SAVE_REMINDER_NOTICE_CHANNEL, {
    type: "show-effect-save-notices",
    notices,
  });
}

// Lot U4: the console is busy from the click, before the reads below, so a second click cannot apply twice; every
// way out of applyOperationNow, an error included, frees it.
async function applyOperation() {
  if (busy || !sceneAvailable()) {
    if (!sceneAvailable()) status.textContent = "Scena cambiata: riapri la console Effetti.";
    return;
  }
  busy = true;
  applying = true;
  renderTargets();
  try {
    await applyOperationNow();
  } finally {
    busy = false;
    applying = false;
    renderTargets();
  }
}

async function applyOperationNow() {
  const operation = sceneLifecycle.capture({ operationId: sceneOperationId() });
  if (!sceneLifecycle.isCurrent(operation)) {
    status.textContent = "Scena cambiata: riapri la console Effetti.";
    renderTargets();
    return;
  }
  const selected = selectedTargetItems();
  const conditionName = text(conditionSelect.value);
  const failedIds = mode === QUICK_HP_MODES.SAVE
    ? selected.filter((item) => saveOutcomes.get(item.id) === SAVE_OUTCOMES.FAILED).map((item) => item.id)
    : [];
  if (saveOutcomeRequired() && selected.some((item) => !saveOutcomes.has(item.id))) {
    status.textContent = "Imposta un esito per ogni bersaglio.";
    return;
  }

  const operationSceneEpoch = operation.epoch;
  const liveSceneItems = await OBR.scene.items.getItems();
  const selectedInView = new Set(selected.map((item) => item.id));
  const liveItems = liveSceneItems.filter(item => selectedInView.has(item.id));
  sharedHpItems = liveSceneItems;
  if (!sceneLifecycle.isCurrent(operation)) {
    status.textContent = "Scena cambiata: riapri la console Effetti.";
    return;
  }
  const entries = liveItems.filter(hasTrackedHP).map((item) => ({
    item,
    change: previewFor(item),
  })).filter((entry) => entry.change);
  const sharedPreview = buildSharedHpPreview(liveSceneItems, entries, sharedHpSelection);
  if (sharedPreview.conflicts.length) {
    status.textContent = "Verifica il collegamento dei PF e scegli un importo per ogni riserva con esiti diversi.";
    renderTargets(); return;
  }
  let effectOperations = [];
  if (failedIds.length && conditionName) {
    const appliedAtState = await appliedAt();
    if (!sceneLifecycle.isCurrent(operation)) {
      status.textContent = "Scena cambiata: riapri la console Effetti.";
      return;
    }
    effectOperations = conditionMutationOperations({
      targetIds: failedIds,
      conditionName,
      options: conditionOptions(appliedAtState),
      automate: true,
    });
  }
  if (!entries.length && !effectOperations.length) {
    status.textContent = "Nessuna modifica da applicare.";
    return;
  }

  let hpVisualTransaction = null;
  let recordedEntry = null;
  let concentrationCauseHistoryEntryId = "";
  let coordinatedMutation = null;
  const ids = entries.map((entry) => entry.item.id);
  const affectedIds = uniqueIds([...ids, ...failedIds]);
  if (!sceneLifecycle.isCurrent(operation)) {
    status.textContent = "Scena cambiata: riapri la console Effetti.";
    return;
  }
  const optimisticUpdates = sharedPreview.updates;

  const hpEntries=entries.filter(({change})=>!change.ward || change.requested>0);
  const coordinatedOperations = [
    ...entries.flatMap(({change})=>change.ward ? [change.ward.operation] : []),
    ...(hpEntries.length ? [{ type: "hp:set", updates: hpEntries.map(({ item, change }) => ({
      itemId: item.id, hp: change.afterHP, hpMax: change.hpMax, tempHp: change.afterTempHp,
      hpIntent: { ...sharedHpIntent({ change }, operation.operationId),
        ...(change.deathSaveDamage && criticalIds.has(item.id) ? { critical: true } : {}) },
      expectedHP: { present: true, value: item.metadata[META_KEY].hp },
      expectedHPMax: { present: true, value: item.metadata[META_KEY].hpMax },
    })) }] : []),
    ...effectOperations,
  ];
  let ownerSceneContext = null;
  if (coordinatedOperations.length) {
    try {
      ownerSceneContext = await getEffectsMutationSceneContext({
        commandId: operation.operationId,
      });
    } catch (error) {
      console.warn("[quick-hp] scene context:", error?.message || error);
      status.textContent = "La scena non è disponibile: riapri la console Effetti.";
      return;
    }
    if (!sceneLifecycle.isCurrent(operation)) {
      status.textContent = "Scena cambiata: riapri la console Effetti.";
      return;
    }
  }
  let canonicalCommitted = false;

  try {
    if (optimisticUpdates.length && sceneLifecycle.isCurrent(operation)) {
      hpVisualTransaction = createQuickHPVisualTransaction(optimisticUpdates, {
        syncVisuals: (updates) => syncHPVisualUpdates(updates, () => sceneLifecycle.isCurrent(operation)),
        onPreviewError: (error) => console.warn("[quick-hp] visual sync:", error?.message || error),
      });
    }
    coordinatedMutation = await runEffectsMutation(coordinatedOperations, {
      history: true,
      kind: mode === QUICK_HP_MODES.SAVE ? "save-resolution" : "hp",
      label: mode === QUICK_HP_MODES.SAVE
        ? `Effetto manuale: ${conditionName || currentValue()} · ${affectedIds.length} bersagli`
        : `${modeLabel().replace(/^./, (value) => value.toUpperCase())} rapido: ${currentValue()} · ${ids.length} bersagli`,
      targetIds: affectedIds,
      sharedHp: sharedHpSelection,
      commandId: ownerSceneContext?.commandId || operation.operationId,
      sceneIdentity: ownerSceneContext?.sceneIdentity || null,
    });
    canonicalCommitted = coordinatedMutation.committed === true;
    requireAppliedEffectsMutation(coordinatedMutation);
    recordedEntry = coordinatedMutation.historyEntry || null;
    concentrationCauseHistoryEntryId = recordedEntry?.id || "";
    if (!sceneLifecycle.isCurrent(operation)) {
      status.textContent = canonicalCommitted
        ? "PF applicati nella scena precedente; riapri la console Effetti per i passaggi successivi."
        : "Scena cambiata: riapri la console Effetti.";
      return;
    }
    if (hpVisualTransaction) await hpVisualTransaction.completion;
    const committedUpdates = sharedHpCommittedUpdates(coordinatedMutation, entries);
    await syncHPVisualUpdates(committedUpdates, () => sceneLifecycle.isCurrent(operation));
    const committedItems = await OBR.scene.items.getItems(committedUpdates.map(update => update.tokenId));
    if (!sceneLifecycle.isCurrent(operation)) {
      status.textContent = canonicalCommitted
        ? "PF applicati nella scena precedente; riapri la console Effetti per i passaggi successivi."
        : "Scena cambiata: riapri la console Effetti.";
      return;
    }
    await Promise.all([
      syncHPBatchToMemory(committedUpdates.map((update) => ({
        itemId: update.tokenId,
        hp: update.hp,
        hpMax: update.hpMax,
      })), {
        sceneEpoch: operationSceneEpoch,
        items: committedItems,
        isCurrent: () => sceneLifecycle.isCurrent(operation),
      }),
      showConcentrationWarnings(entries, {
        causeHistoryEntryId: concentrationCauseHistoryEntryId,
        sceneEpoch: operationSceneEpoch,
        warningRuntimeScope: ownerSceneContext?.sceneIdentity || "",
      }),
      showEffectSaveDamageWarnings(entries),
    ]);
    if (!sceneLifecycle.isCurrent(operation)) {
      status.textContent = canonicalCommitted
        ? "PF applicati nella scena precedente; riapri la console Effetti per i passaggi successivi."
        : "Scena cambiata: riapri la console Effetti.";
      return;
    }
    lastEntryId = recordedEntry?.id || "";
    // Only the targets the command changed are counted (lot L20); a heal on full HP is said apart.
    const changedHPIds = entries.filter((entry) => entry.change?.changed).map((entry) => entry.item.id);
    const changedIds = mode === QUICK_HP_MODES.SAVE ? uniqueIds([...changedHPIds, ...failedIds]) : changedHPIds;
    const reachedCount = mode === QUICK_HP_MODES.SAVE ? affectedIds.length : entries.length;
    status.textContent = quickHPAppliedMessage({
      save: mode === QUICK_HP_MODES.SAVE,
      changedCount: changedIds.length,
      unchangedCount: reachedCount - changedIds.length,
    });
    if (coordinatedMutation.historyPending) status.textContent += " Cronologia in recupero; non ripetere l'azione.";
    // Trasformazioni, lotto W7e: the temporary hit points Mass Polymorph kept, and why.
    const lockedTempHp = (coordinatedMutation.plan?.reactionRecords || []).filter((record) => record?.kind === "temp-hp-locked");
    if (lockedTempHp.length) status.textContent += ` ${lockedTempHp.map((record) => record.text).join(" · ")}.`;
    sharedHpSelection = { policy: "once", chosenTargetIds: {} };
    // «Crit» belongs to the hit just applied: the next one at 0 HP counts once unless chosen again.
    criticalIds = new Set();
    await refreshConditionSourceOptions(await loadTargets() || null);
    if (!sceneLifecycle.isCurrent(operation)) return;
  } catch (error) {
    console.error("[quick-hp] apply:", error);
    if (!sceneLifecycle.isCurrent(operation)) {
      status.textContent = canonicalCommitted
        ? "PF applicati nella scena precedente; riapri la console Effetti per i passaggi successivi."
        : "Scena cambiata: riapri la console Effetti.";
      return;
    }
    if (hpVisualTransaction) {
      await hpVisualTransaction.recover((itemIds) => (
        readAuthoritativeHPVisualUpdates(
          itemIds,
          operationSceneEpoch,
          () => sceneLifecycle.isCurrent(operation),
        )
      )).catch(() => {});
    }
    status.textContent = canonicalCommitted
      ? "Modifica applicata; aggiornamento degli output incompleto. Non ripetere l'azione."
      : "Applicazione non riuscita.";
  }
}

async function undoLastOperation() {
  if (busy || !lastEntryId || !sceneAvailable()) {
    if (!sceneAvailable() && lastEntryId) status.textContent = "Scena cambiata: riapri la console Effetti.";
    return;
  }
  const operation = sceneLifecycle.capture({ operationId: sceneOperationId("quick-hp-undo") });
  if (!sceneLifecycle.isCurrent(operation)) {
    status.textContent = "Scena cambiata: riapri la console Effetti.";
    return;
  }
  busy = true;
  renderTargets();
  try {
    const history = await getHistoryEntries();
    if (!sceneLifecycle.isCurrent(operation)) {
      status.textContent = "Scena cambiata: riapri la console Effetti.";
      return;
    }
    const latest = history[history.length - 1];
    if (!latest || latest.id !== lastEntryId) {
      status.textContent = "Sono presenti modifiche successive: usa la Cronologia.";
      lastEntryId = "";
      return;
    }
    const undone = await undoHistoryThrough(lastEntryId, {
      sceneEpoch: operation.epoch,
    });
    if (!sceneLifecycle.isCurrent(operation)) {
      status.textContent = "Annullamento della scena precedente completato o sospeso; riapri la console Effetti.";
      return;
    }
    const outcome = normalizeHistoryUndoResult(undone);
    if (outcome.outcome !== HISTORY_UNDO_OUTCOME.COMMITTED) {
      if (outcome.outcome === HISTORY_UNDO_OUTCOME.CONFLICT) {
        status.textContent = "Annullamento non applicato: la scena è cambiata; usa la Cronologia.";
      } else if (outcome.outcome === HISTORY_UNDO_OUTCOME.RECOVERY_REQUIRED) {
        status.textContent = "Annullamento sospeso: verifica la scena prima di ritentare.";
      } else if (outcome.outcome === HISTORY_UNDO_OUTCOME.REJECTED) {
        status.textContent = "Annullamento rifiutato o non più valido; l’operazione resta disponibile per un nuovo tentativo.";
      } else if (outcome.outcome === HISTORY_UNDO_OUTCOME.NOOP) {
        status.textContent = "Nessuna modifica annullata; l’operazione resta disponibile.";
      } else {
        status.textContent = "Annullamento non riuscito; l’operazione resta disponibile per un nuovo tentativo.";
      }
      return;
    }
    lastEntryId = "";
    status.textContent = "Ultima applicazione annullata.";
    await refreshConditionSourceOptions(await loadTargets() || null);
  } catch (error) {
    console.error("[quick-hp] undo:", error);
    if (!sceneLifecycle.isCurrent(operation)) {
      status.textContent = "Annullamento della scena precedente completato o sospeso; riapri la console Effetti.";
      return;
    }
    status.textContent = "Annullamento non riuscito.";
  } finally {
    busy = false;
    renderTargets();
  }
}

function closePopover() {
  sceneLifecycle.dispose();
  void OBR.broadcast.sendMessage(
    TOGGLE_CHANNEL,
    { type: "closed", id: MODAL_ID },
    { destination: "LOCAL" },
  ).catch(() => {});
  void OBR.popover.close(MODAL_ID);
}

function populateConditionOptions() {
  conditionSelect.replaceChildren(new Option("Nessuna condizione", ""));
  for (const condition of APPLICABLE_CONDITION_LIST) {
    conditionSelect.appendChild(new Option(condition, condition));
  }
}

document.querySelectorAll("[data-mode]").forEach((button) => {
  button.addEventListener("click", () => {
    if (busy) return;
    mode = button.dataset.mode;
    saveOutcomes.clear();
    status.textContent = "";
    renderTargets();
  });
  // The requested tab shows as active from the first paint, before the scene is ready.
  button.classList.toggle("active", button.dataset.mode === mode);
});
saveOptions.hidden = mode !== QUICK_HP_MODES.SAVE;
conditionSelect.addEventListener("change", () => {
  status.textContent = "";
  renderTargets();
});
conditionSourceSelect.addEventListener("change", () => {
  conditionActorSelect.value = conditionSourceSelect.value ? "source" : "target";
  renderTargets();
});
conditionExpirySelect.addEventListener("change", renderTargets);
conditionActorSelect.addEventListener("change", renderTargets);
conditionDurationInput.addEventListener("input", renderTargets);
amountInput.addEventListener("input", () => {
  amountInput.value = text(amountInput.value).replace(/\D+/g, "").slice(0, 5);
  status.textContent = "";
  renderTargets();
});
amountInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !applyButton.disabled) void applyOperation();
});
targetNameFilter.addEventListener("input", renderTargets);
for (const button of factionFilterButtons) {
  button.addEventListener("click", () => {
    const faction = button.dataset.hpFaction;
    if (activeFactionFilters.has(faction)) activeFactionFilters.delete(faction);
    else activeFactionFilters.add(faction);
    button.classList.toggle("active", activeFactionFilters.has(faction));
    button.setAttribute("aria-pressed", String(activeFactionFilters.has(faction)));
    renderTargets();
  });
}
applyButton.addEventListener("click", () => void applyOperation());
closeButton.addEventListener("click", closePopover);
window.addEventListener("keydown", (event) => {
  if (!shouldHandleQuickHPUndoShortcut({
    key: event.key,
    ctrlKey: event.ctrlKey,
    metaKey: event.metaKey,
    shiftKey: event.shiftKey,
    busy,
    hasHistoryEntry: !!lastEntryId,
  })) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  void undoLastOperation();
}, true);
window.addEventListener("beforeunload", () => {
  sceneLifecycleUnsubscribe?.();
  sceneLifecycle.dispose();
  hpUnsubscribe?.();
  if (selectionUnsubscribe) selectionUnsubscribe();
  if (selectionTimer) window.clearInterval(selectionTimer);
});

OBR.onReady(async () => {
  sceneLifecycleUnsubscribe = sceneLifecycle.subscribe((event) => {
    if (event.phase === "unavailable") {
      selectedIds.clear();
      saveOutcomes.clear();
      targets = [];
      lastEntryId = "";
      status.textContent = "Scena cambiata: riapri la console Effetti.";
      renderTargets();
      return;
    }
    if (event.phase === "ready" && event.reason !== "scene-bootstrap-ready") {
      mountSelectionSync();
      status.textContent = "Nuova scena pronta: seleziona di nuovo i bersagli.";
      void loadTargets().then((state) => refreshConditionSourceOptions(state || null)).then(() => {
        if (sceneAvailable()) renderTargets();
      }).catch(() => {});
    }
  });
  sceneLifecycle.registerSceneCleanup(() => {
    if (selectionUnsubscribe) selectionUnsubscribe();
    selectionUnsubscribe = null;
    hpUnsubscribe?.();
    hpUnsubscribe = null;
    if (selectionTimer) window.clearInterval(selectionTimer);
    selectionTimer = null;
  });
  await sceneLifecycle.mount();
  if (!sceneLifecycle.isReady()) {
    status.textContent = "Scena non disponibile: riapri la console Effetti.";
    renderTargets();
    return;
  }
  await mountCombatLogEventSink();
  if (await OBR.player.getRole() !== "GM") {
    targetList.textContent = "La console Effetti è disponibile solo per il GM.";
    return;
  }
  populateConditionOptions();
  renderBulkActions();
  mountSelectionSync();
  await refreshConditionSourceOptions(await loadTargets() || null);
  renderTargets();
  await refreshSelectionFromScene();
  amountInput.focus();
  amountInput.select();
});
