import { askDiscard, askValue, dismissQuestion } from "./pluginDialog.js";
import OBR from "@owlbear-rodeo/sdk";
import { ID, RUNTIME_CACHE_CLEANUP_CHANNEL } from "./constants.js";
import { FACTION_CONFIGURATOR_ID } from "./factionRegistry.js";
import { openTrackedPopover } from "./popoverDragHost.js";
import {
  effectiveOptionsPanelShared,
  normalizeOptionsPanelDraft,
  rebaseOptionsPanelDraft,
  saveOptionsPanelDraft,
  verifyOptionsPanelDraft,
} from "./options/optionsPanelCore.js";
import {
  broadcastRuntimeOptionsInvalidation,
  runtimeOptionsService,
  startRuntimeOptions,
} from "./options/optionsRuntime.js";
import { selectOptionsPanelModel, selectRoomProfileFromHost } from "./options/optionsSelectors.js";
import { setTrackerLayout } from "./trackerPopover.js";
import { planPluginDerivedDataCleanup } from "./pluginDataCleanupCore.js";
import { createSceneLifecycleAdapter } from "./sceneLifecycle.js";
import { buildInfoLabel } from "./buildInfo.js";
import { createReactionPromptOption } from "./reactionPromptOption.js";
import { normalizeReactionPromptOptions } from "./reactionPromptOptionsCore.js";
import { reactionTriggerEntry } from "./reactionTriggerCatalog.js";
import { hasHostOptions, onTableOpenChange, platformName, tableOpen, words as platformWords } from "#platform";

const MODAL_ID = `${ID}/options-modal`;
// Lot U11 (UX-18): which build the room is running.
{
  const buildInfoNode = document.getElementById("build-info-label");
  if (buildInfoNode) buildInfoNode.textContent = buildInfoLabel();
}
const TRACKER_POPOVER_TOGGLE_CHANNEL = `${ID}/tracker-popover-toggle`;
const HP_SURFACES = Object.freeze([
  ["trackerClassic", "Tracker esteso"],
  ["trackerCompact", "Tracker compatto"],
  ["map", "Mappa"],
]);
const HP_ATTITUDES = Object.freeze([
  ["pc", "PG"],
  ["ally", "Alleati"],
  ["neutral", "Neutrali"],
  ["enemy", "Nemici"],
]);
const HP_MODES = Object.freeze([
  ["exact", "Valore"],
  ["bar", "Barra"],
  ["status", "Stato"],
  ["hidden", "Nascosti"],
]);

const root = document.getElementById("options-app");
const errorNode = document.getElementById("options-error");
const statusNode = document.getElementById("save-status");
const previewNode = document.getElementById("player-preview");
const hpMatrix = document.getElementById("hp-matrix");
const saveButton = document.querySelector('[data-action="save"]');
const cleanupButton = document.querySelector('[data-action="cleanup-runtime"]');
const sceneLifecycle = createSceneLifecycleAdapter({ obr: OBR });
let draft = null;
let editScope = "room";
let dirty = false;
let saving = false;
let cleaning = false;
let savedLayout = "classic";
// The draft as the panel loaded it, and the scene it was loaded in: Salva writes only what the GM changed since, and
// only in that scene.
let draftBaseline = null;
let draftOperation = null;
// Avvisi di reazione (lot R1): the GM's own options (options-local, "reactions"), saved with Salva like the others.
const reactionOption = createReactionPromptOption();
let reactionDraft = normalizeReactionPromptOptions(undefined);
let reactionBaseline = JSON.stringify(reactionDraft);

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function adoptDraftBaseline() {
  draftBaseline = normalizeOptionsPanelDraft(draft);
  draftOperation = sceneLifecycle.capture({ operationId: "options-draft" });
}

function typedValue(control) {
  if (control.type === "checkbox") return control.checked;
  if (control.dataset.valueType === "boolean") return control.value === "true";
  return control.value;
}

function setControlValue(control, value) {
  if (control.type === "checkbox") control.checked = !!value;
  else control.value = String(value);
  if (control.type === "range") renderRangeOutput(control);
}

// L6-6 of the VTT: the preview of «Aspetto sulla mappa», from the controls as they are (also while a slider moves).
function renderLookPreview() {
  const preview = document.querySelector("[data-look-preview]");
  if (!preview) return;
  for (const control of document.querySelectorAll("[data-room-look]")) {
    const [family, field] = control.dataset.roomLook.split(".");
    if (field === "place") preview.dataset.barPlace = control.value;
    else preview.style.setProperty(`--look-${family}-${field}`, String(Number(control.value) || 1));
  }
}

// Tracker scale sliders: the current value as a percentage next to the label.
function renderRangeOutput(control) {
  const output = control.closest(".option-range")?.querySelector("output");
  if (output) output.textContent = `${Math.round(Number(control.value) * 100)}%`;
}

function readPath(value, path) {
  return String(path || "").split(".").filter(Boolean)
    .reduce((current, part) => current?.[part], value);
}

function writePath(value, path, next) {
  const parts = String(path || "").split(".").filter(Boolean);
  let current = value;
  for (const part of parts.slice(0, -1)) {
    if (!current[part] || typeof current[part] !== "object") current[part] = {};
    current = current[part];
  }
  current[parts.at(-1)] = next;
}

function activeFamilyValue(family) {
  if (editScope !== "scene") return draft.room[family];
  return draft.scene[family].mode === "override"
    ? draft.scene[family].value
    : draft.room[family];
}

function markDirty() {
  dirty = JSON.stringify(draft) !== JSON.stringify(draftBaseline) || JSON.stringify(reactionDraft) !== reactionBaseline;
  statusNode.textContent = dirty ? "Modifiche non salvate." : "";
}

function buildHpMatrix() {
  const corner = document.createElement("span");
  corner.className = "matrix-head";
  corner.textContent = "Superficie";
  hpMatrix.append(corner);
  for (const [, label] of HP_ATTITUDES) {
    const heading = document.createElement("span");
    heading.className = "matrix-head";
    heading.textContent = label;
    hpMatrix.append(heading);
  }
  for (const [surface, label] of HP_SURFACES) {
    const row = document.createElement("span");
    row.className = "matrix-row";
    row.textContent = label;
    hpMatrix.append(row);
    for (const [attitude] of HP_ATTITUDES) {
      const select = document.createElement("select");
      select.dataset.family = "hp";
      select.dataset.path = `${surface}.${attitude}`;
      select.setAttribute("aria-label", `${label}: ${attitude}`);
      for (const [mode, modeLabel] of HP_MODES) {
        const option = document.createElement("option");
        option.value = mode;
        option.textContent = modeLabel;
        select.append(option);
      }
      hpMatrix.append(select);
    }
  }
}

function renderPreview() {
  const shared = effectiveOptionsPanelShared(draft);
  const hp = shared.hp;
  const reminderHasDetails = shared.reminders.visibility === "full";
  const hpModeLabels = Object.fromEntries(HP_MODES);
  const effectLabels = { all: "dettagli completi", summary: "indicatore", hidden: "nascosti" };
  const reminderLabels = {
    full: "contenuto completo",
    summary: "riepilogo",
    notice: "solo avviso",
    hidden: "nascosti",
  };
  const reminderDetails = reminderHasDetails
    ? `; CD ${shared.reminders.showDc ? "visibile" : "nascosta"}, caster ${shared.reminders.showCaster ? "visibile" : "nascosto"}`
    : "";
  const deathSaveDetail = shared.reminders.visibility !== "hidden" && shared.reminders.showDeathSaves === false
    ? "; TS contro la morte nascosti"
    : "";
  const cards = [
    ["Tracker", `PF nemici: ${hpModeLabels[hp.trackerClassic.enemy]}. Effetti: ${effectLabels[shared.effects.conditions]}.`],
    ["Promemoria", `${reminderLabels[shared.reminders.visibility]}${reminderDetails}${deathSaveDetail}.`],
    ["Turno e mappa", `Avviso di turno ${shared.popup ? "attivo" : "disattivo"}; risoluzione ${shared.directResolution === "assisted" ? "assistita" : "informativa"}; promemoria di movimento ${shared.movementReminder ? "attivo" : "disattivo"}; nome sulla mappa ${shared.activeTurnLabel ? "attivo" : "disattivo"}; dettagli sotto le etichette ${shared.summaryParts ? "attivi" : "disattivati"}.`],
  ];
  previewNode.replaceChildren(...cards.map(([title, copy]) => {
    const card = document.createElement("article");
    card.className = "preview-card";
    const strong = document.createElement("strong");
    strong.textContent = title;
    const paragraph = document.createElement("p");
    paragraph.textContent = copy;
    card.append(strong, paragraph);
    return card;
  }));
}

// UR-2 of the VTT (UR-D7 (a), UR-D8 (a)): no paragraph on the page. A card's description goes in its title; the badge
// of what this window keeps on its own says it once, with the platform's word (this browser, this computer).
export function quietOptionTexts(root = document) {
  for (const note of root.querySelectorAll(".option-card-heading p, .option-note:not([data-profile-from-host]), .player-assignment-help")) {
    const holder = note.closest(".option-card, .options-section");
    const text = note.textContent.trim().replace(/\s+/g, " ");
    if (holder && text) holder.title = holder.title ? `${holder.title} ${text}` : text;
    note.remove();
  }
  const badges = [...root.querySelectorAll(".scope-badge.local")];
  badges.forEach((badge, index) => {
    if (index === 0) badge.textContent = platformWords.localScope;
    else badge.remove();
  });
}

function render() {
  if (!draft || !sceneLifecycle.isReady()) return;
  for (const button of document.querySelectorAll("[data-scope]")) {
    button.setAttribute("aria-pressed", String(button.dataset.scope === editScope));
  }
  // UR-2 of the VTT: what the scope means, in the switch's title.
  document.querySelector(".scope-switch").title = editScope === "room"
    ? "Valori condivisi per tutte le scene."
    : "Eredita dalla stanza o personalizza questa scena.";
  for (const badge of document.querySelectorAll("[data-current-scope-badge]")) {
    badge.textContent = editScope === "room" ? "Stanza" : "Scena";
  }
  for (const node of document.querySelectorAll("[data-room-only]")) node.hidden = editScope !== "room";
  for (const node of document.querySelectorAll("[data-room-section]")) node.hidden = editScope !== "room";
  // The VTT's own sections (SB-D9 of take-initiative-vtt, L6-6): in its version only; a room's section there only in
  // the room's scope.
  for (const node of document.querySelectorAll("[data-platform-only]")) {
    node.hidden = node.dataset.platformOnly !== platformName || (node.matches("[data-room-section]") && editScope !== "room");
  }
  // UR-12 of the VTT: the GM's tracker size (beside «Scala») and «Dati» are in the VTT's «Opzioni».
  if (hasHostOptions()) for (const node of document.querySelectorAll("[data-host-options-elsewhere]")) node.hidden = true;
  for (const node of document.querySelectorAll(".scene-mode, .scene-choice")) node.hidden = editScope !== "scene";
  for (const node of document.querySelectorAll(".room-value")) node.hidden = editScope === "scene";

  // A switch still inherited (null) shows the one it follows (data-local-fallback), down the chain: the Console Boss
  // follows the monsters, which follow the characters.
  for (const control of document.querySelectorAll("[data-local]")) {
    let value = draft.local[control.dataset.local];
    for (let key = control.dataset.localFallback, hops = 0; (value === null || value === undefined) && key && hops < 4; hops += 1) {
      value = draft.local[key];
      key = document.querySelector(`[data-local="${key}"]`)?.dataset.localFallback;
    }
    setControlValue(control, value);
  }
  for (const control of document.querySelectorAll("[data-room]")) {
    setControlValue(control, draft.room[control.dataset.room]);
  }
  // L6-6 of the VTT: the decorations' look (map.look), and its preview.
  for (const control of document.querySelectorAll("[data-room-look]")) {
    setControlValue(control, readPath(draft.room.look, control.dataset.roomLook));
  }
  renderLookPreview();
  // TD-D14 (a) of the VTT: there the campaign's mode is the play mode; the select shows it, and the VTT's options change it.
  const profileFromHost = runtimeOptionsService.get(selectRoomProfileFromHost);
  const profileSelect = document.querySelector('[data-room="profile"]');
  if (profileSelect) {
    if (profileFromHost) profileSelect.value = profileFromHost;
    profileSelect.disabled = Boolean(profileFromHost);
  }
  const profileHint = document.querySelector("[data-profile-from-host]");
  if (profileHint) profileHint.hidden = !profileFromHost;
  // Online profile (lot O5): the tracker's shared place and size are the table screen's; each player chooses theirs.
  const onlineProfile = (profileFromHost ?? draft.room.profile) === "online";
  for (const card of document.querySelectorAll("[data-table-profile-only]")) {
    const placement = card.querySelector('[data-room="trackerPlacement"]');
    const mixed = onlineProfile && !!placement && tableOpen() === true;
    const inactive = onlineProfile && !mixed;
    if (placement) placement.previousElementSibling.textContent = mixed ? "Sincronizza col tavolo" : "Sincronizza";
    card.classList.toggle("is-profile-inactive", inactive);
    card.title = inactive ? "In modalità Online ogni giocatore sceglie da sé, dal menu ⚙ del suo tracker." : "";
    for (const control of card.querySelectorAll("input, select")) control.disabled = inactive;
  }
  renderPlayerAssignmentCard(onlineProfile);
  for (const control of document.querySelectorAll("[data-scene-mode]")) {
    setControlValue(control, draft.scene[control.dataset.sceneMode].mode);
  }
  for (const control of document.querySelectorAll("[data-scene-choice]")) {
    const entry = draft.scene[control.dataset.sceneChoice];
    setControlValue(control, entry.mode === "inherit" ? "inherit" : entry.value);
  }
  for (const control of document.querySelectorAll("[data-family]")) {
    const family = control.dataset.family;
    const familyValue = activeFamilyValue(family);
    const value = control.dataset.path === "value" && typeof familyValue !== "object"
      ? familyValue
      : readPath(familyValue, control.dataset.path);
    setControlValue(control, value);
    const sceneInherited = editScope === "scene" && draft.scene[family].mode === "inherit";
    const inactiveReminderDetail = family === "reminders"
      && (["showDc", "showCaster"].includes(control.dataset.path)
        ? activeFamilyValue("reminders").visibility !== "full"
        : control.dataset.path === "showDeathSaves" && activeFamilyValue("reminders").visibility === "hidden");
    control.disabled = sceneInherited || inactiveReminderDetail;
    const toggle = control.closest(".option-toggle");
    if (toggle) {
      toggle.classList.toggle("is-disabled", control.disabled);
      toggle.title = !inactiveReminderDetail ? ""
        : control.dataset.path === "showDeathSaves" ? "I promemoria sono nascosti ai giocatori" : "Disponibile solo con Contenuto: Completo";
    }
  }
  renderReactionOptions();
  renderPreview();
  filterOptions();
}

// Scope, profile and platform own [hidden]. A search must never undo their decisions.
const searchOptions = document.getElementById("options-search");
const jumpOptions = document.getElementById("options-jump");
const optionsScroll = document.getElementById("options-scroll");
const folded = text => text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("it");
function filterOptions() {
  const query = folded(searchOptions.value.trim());
  const matches = element => !query || folded(element.innerText + " " + element.title).includes(query);
  const choices = [];
  for (const section of optionsScroll.querySelectorAll(".options-section")) {
    if (section.hidden) continue;
    section.classList.remove("search-miss");
    const heading = section.querySelector("h2");
    const rows = section.querySelectorAll(":scope > .option-toggle, :scope > .option-field, .option-card");
    for (const row of rows) row.classList.remove("search-miss");
    const whole = matches(heading);
    if (!whole) {
      const keep = matches(section);
      if (!keep) { section.classList.add("search-miss"); continue; }
      const rejected = [...rows].filter(row => !row.closest("[hidden]") && !matches(row));
      for (const row of rejected) row.classList.add("search-miss");
    }
    choices.push(new Option(heading.textContent.trim(), heading.id));
  }
  jumpOptions.replaceChildren(new Option("Vai alla sezione", ""), ...choices);
  jumpOptions.disabled = !choices.length;
  document.getElementById("options-empty").hidden = choices.length > 0;
}

// Lot GA4 of docs/STUDIO_GIOCO_ONLINE.md: the «Giocatori» card, in the Online profile and the room scope only. Its
// module reads the card registry (a heavy one), so it is loaded the first time the card shows; it writes at once,
// outside the draft and «Salva».
let playerAssignmentPanel = null;
let playerAssignmentPanelLoading = false;
function renderPlayerAssignmentCard(online) {
  const card = document.querySelector("[data-player-assignment-card]");
  if (!card) return;
  card.hidden = editScope !== "room" || !online;
  if (card.hidden || playerAssignmentPanel || playerAssignmentPanelLoading) return;
  playerAssignmentPanelLoading = true;
  import("./playerAssignmentPanel.js").then(({ mountPlayerAssignmentPanel }) => {
    playerAssignmentPanel = mountPlayerAssignmentPanel(card.querySelector("[data-player-assignment-list]"), {
      obr: OBR,
      isCurrent: () => sceneLifecycle.isReady(),
      summary: card.querySelector("[data-player-assignment-summary]"),
      notify: (message, variant = "INFO") => { void OBR.notification.show(message, variant).catch(() => {}); },
    });
  }, (error) => {
    playerAssignmentPanelLoading = false;
    console.warn("[options-panel] pannello Giocatori:", error?.message || error);
  });
}

// The switches, then the reactions muted with «Non chiedere più», one row each with its ↺ (it takes effect at Salva).
function renderReactionOptions() {
  for (const control of document.querySelectorAll("[data-reaction]")) {
    setControlValue(control, readPath(reactionDraft, control.dataset.reaction));
    if (control.dataset.reaction !== "enabled") {
      control.disabled = !reactionDraft.enabled;
      control.closest(".option-toggle")?.classList.toggle("is-disabled", !reactionDraft.enabled);
    }
  }
  const list = document.querySelector("[data-reaction-muted]");
  if (!list) return;
  const rows = reactionDraft.muted.map((row, index) => {
    const line = document.createElement("div");
    line.className = "reaction-muted-row";
    const label = document.createElement("span");
    label.textContent = `${row.name || "Creatura"} · ${reactionTriggerEntry(row.reaction)?.label || row.reaction}`;
    const restore = document.createElement("button");
    restore.type = "button";
    restore.className = "secondary";
    restore.dataset.action = "unmute-reaction";
    restore.dataset.reactionIndex = String(index);
    restore.textContent = "↺ Chiedi di nuovo";
    line.append(label, restore);
    return line;
  });
  if (!rows.length) {
    const empty = document.createElement("p");
    empty.className = "reaction-muted-empty";
    empty.textContent = "Nessuna.";
    rows.push(empty);
  }
  list.replaceChildren(...rows);
}

async function closeModal() {
  if (saving || cleaning) return;
  if (dirty && !await askDiscard("Opzioni")) return;
  void OBR.broadcast.sendMessage(TRACKER_POPOVER_TOGGLE_CHANNEL, {
    type: "closed",
    id: MODAL_ID,
  }, { destination: "LOCAL" }).catch(() => {});
  void OBR.popover.close(MODAL_ID).catch(() => {});
}

async function openFactionConfigurator() {
  if (!sceneLifecycle.isReady()) return;
  const operation = sceneLifecycle.capture({ operationId: `options-open-factions:${Date.now().toString(36)}` });
  if (!sceneLifecycle.isCurrent(operation)) return;
  const viewportWidth = Number(await OBR.viewport.getWidth().catch(() => 1200)) || 1200;
  const viewportHeight = Number(await OBR.viewport.getHeight().catch(() => 900)) || 900;
  if (!sceneLifecycle.isCurrent(operation)) return;
  const width = 420;
  // Its content whole, the two buttons at the bottom (Importa dalla scena, Azzera registro) included: 497 px at the bench.
  const height = 500;
  try {
    await openTrackedPopover({
      id: FACTION_CONFIGURATOR_ID,
      url: "/faction-configurator.html",
      width,
      height,
      anchorReference: "POSITION",
      anchorPosition: {
        left: Math.max(12, viewportWidth - width - 12),
        top: Math.max(12, Math.min(52, viewportHeight - height - 12)),
      },
      anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
      transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
      disableClickAway: true,
      marginThreshold: 12,
      hidePaper: true,
    });
    if (!sceneLifecycle.isCurrent(operation)) return;
  } catch (error) {
    if (!sceneLifecycle.isCurrent(operation)) return;
    console.warn("[options-panel] configuratore fazioni:", error?.message || error);
    await OBR.notification.show("Impossibile aprire il configuratore fazioni.", "ERROR").catch(() => {});
  }
}

// The store's codes (sceneOptionsStore.js) in words; any other error keeps its own message.
const OPTIONS_SAVE_ERROR_TEXT = Object.freeze({
  "scene-options-changed-during-write": "le opzioni della scena sono cambiate durante il salvataggio. Riapri il pannello e riprova.",
  "scene-stale-after-options-layout": "la scena è cambiata durante il salvataggio. Riapri il pannello Opzioni.",
});

function optionsSaveErrorText(error) {
  const message = String(error?.message || error || "");
  return OPTIONS_SAVE_ERROR_TEXT[message] || message;
}

async function save() {
  if (saving || !draft) return;
  const operation = sceneLifecycle.capture({ operationId: `options-save:${Date.now().toString(36)}` });
  if (!sceneLifecycle.isCurrent(operation)) return;
  saving = true;
  saveButton.disabled = true;
  errorNode.hidden = true;
  statusNode.textContent = "Salvataggio in corso…";
  // A draft taken in another scene: its scene overrides belong to that scene, never to this one.
  if (!draftOperation || !sceneLifecycle.isCurrent(draftOperation)) {
    saving = false;
    errorNode.hidden = false;
    errorNode.textContent = "Scena cambiata: riapri il pannello Opzioni.";
    statusNode.textContent = "Scena cambiata: riapri il pannello Opzioni.";
    return;
  }
  // Only what the GM changed here: the rest takes its current value (the tracker may have changed it meanwhile).
  const requestedDraft = rebaseOptionsPanelDraft(draft, draftBaseline,
    runtimeOptionsService.get(selectOptionsPanelModel));
  const layout = requestedDraft.local.layout;
  try {
    await saveOptionsPanelDraft(runtimeOptionsService, requestedDraft, {
      isCurrent: () => sceneLifecycle.isCurrent(operation),
    });
    await reactionOption.set(reactionDraft);
    if (!sceneLifecycle.isCurrent(operation)) throw new Error("scene-stale-after-options-save");
    draft = await verifyOptionsPanelDraft(runtimeOptionsService, requestedDraft);
    if (!sceneLifecycle.isCurrent(operation)) throw new Error("scene-stale-after-options-verify");
    adoptDraftBaseline();
    await broadcastRuntimeOptionsInvalidation("options-panel-save").catch((error) => {
      console.warn("[options-panel] invalidation broadcast:", error?.message || error);
    });
    if (layout !== savedLayout) {
      await setTrackerLayout(layout).catch((error) => {
        console.warn("[options-panel] bridge layout:", error?.message || error);
      });
    }
    if (!sceneLifecycle.isCurrent(operation)) throw new Error("scene-stale-after-options-layout");
    savedLayout = draft.local.layout;
    reactionBaseline = JSON.stringify(reactionDraft);
    dirty = false;
    statusNode.textContent = "Opzioni salvate.";
    if (!sceneLifecycle.isCurrent(operation)) return;
    await OBR.notification.show("Opzioni salvate.", "SUCCESS").catch(() => {});
    if (!sceneLifecycle.isCurrent(operation)) return;
    render();
  } catch (error) {
    if (!sceneLifecycle.isCurrent(operation)) {
      errorNode.hidden = false;
      errorNode.textContent = "Scena cambiata: riapri il pannello Opzioni.";
      statusNode.textContent = "Scena cambiata: riapri il pannello Opzioni.";
      return;
    }
    let details = "";
    if (String(error?.message || error).includes("Room")) {
      const diagnostics = await runtimeOptionsService.inspectRoomStorage().catch(() => null);
      if (diagnostics) {
        const largest = diagnostics.ownedEntries
          .slice(0, 3)
          .map((entry) => `${entry.key} ${entry.bytes} B`)
          .join(", ");
        details = ` Metadata della stanza: ${diagnostics.totalBytes}/${diagnostics.limitBytes} B; `
          + `liberi ${diagnostics.availableBytes} B`
          + (largest ? `; chiavi maggiori: ${largest}.` : ".");
      }
    }
    const message = `Impossibile salvare le opzioni: ${optionsSaveErrorText(error)}${details}`;
    errorNode.textContent = message;
    errorNode.hidden = false;
    statusNode.textContent = message;
    await OBR.notification.show(message, "ERROR").catch(() => {});
  } finally {
    saving = false;
    saveButton.disabled = !sceneLifecycle.isReady();
  }
}

async function cleanRuntimeData() {
  if (cleaning) return;
  const operation = sceneLifecycle.capture({ operationId: `options-cleanup:${Date.now().toString(36)}` });
  if (!sceneLifecycle.isCurrent(operation)) return;
  const confirmed = await askValue({ title: "Rimuovere zone e pedine orfane?", subject: "Scena corrente", action: "Pulisci", danger: true });
  if (!confirmed || !sceneLifecycle.isCurrent(operation) || cleaning) return;
  cleaning = true;
  if (cleanupButton) cleanupButton.disabled = true;
  errorNode.hidden = true;
  statusNode.textContent = "Pulizia in corso…";
  try {
    const items = await OBR.scene.items.getItems();
    if (!sceneLifecycle.isCurrent(operation)) return;
    const plan = planPluginDerivedDataCleanup(items);
    if (plan.deleteIds.length) {
      if (!sceneLifecycle.isCurrent(operation)) return;
      await OBR.scene.items.deleteItems(plan.deleteIds);
    }
    if (!sceneLifecycle.isCurrent(operation)) return;
    await OBR.broadcast.sendMessage(
      RUNTIME_CACHE_CLEANUP_CHANNEL,
      { type: "clear-runtime-caches", reason: "options-maintenance" },
      { destination: "ALL" },
    ).catch((error) => {
      console.warn("[options-panel] runtime cleanup broadcast:", error?.message || error);
    });
    const zones = plan.staleZoneIds.length;
    const boardTokens = plan.staleBoardTokenIds.length;
    const total = plan.deleteIds.length;
    const message = total
      ? `Pulizia completata. Zone rimosse: ${zones}. Pedine rimosse: ${boardTokens}.`
      : "Nessuna zona o pedina da rimuovere.";
    statusNode.textContent = message;
    if (!sceneLifecycle.isCurrent(operation)) return;
    await OBR.notification.show(message, "SUCCESS").catch(() => {});
  } catch (error) {
    if (!sceneLifecycle.isCurrent(operation)) {
      errorNode.hidden = false;
      errorNode.textContent = "Scena cambiata: riapri il pannello Opzioni.";
      statusNode.textContent = "Scena cambiata: riapri il pannello Opzioni.";
      return;
    }
    const message = `Pulizia non riuscita: ${error?.message || error}`;
    errorNode.textContent = message;
    errorNode.hidden = false;
    statusNode.textContent = message;
    await OBR.notification.show(message, "ERROR").catch(() => {});
  } finally {
    cleaning = false;
    if (cleanupButton) cleanupButton.disabled = !sceneLifecycle.isReady();
  }
}

function bindControls() {
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || event.repeat) return;
    if (event.target === searchOptions && searchOptions.value) return;
    event.preventDefault();
    void closeModal();
  });
  searchOptions.addEventListener("input", () => { filterOptions(); optionsScroll.scrollTop = 0; });
  jumpOptions.addEventListener("change", () => {
    const section = document.getElementById(jumpOptions.value)?.closest(".options-section");
    if (section) optionsScroll.scrollTop += section.getBoundingClientRect().top - optionsScroll.getBoundingClientRect().top - 8;
    jumpOptions.value = "";
  });
  root.addEventListener("click", (event) => {
    const scope = event.target.closest("[data-scope]")?.dataset.scope;
    if (scope === "room" || scope === "scene") {
      editScope = scope;
      optionsScroll.scrollTop = 0;
      render();
      return;
    }
    const actionNode = event.target.closest("[data-action]");
    const action = actionNode?.dataset.action;
    if (action === "unmute-reaction") {
      reactionDraft.muted.splice(Number(actionNode.dataset.reactionIndex), 1);
      markDirty();
      render();
      return;
    }
    if (action === "close") void closeModal();
    if (action === "open-faction-configurator") void openFactionConfigurator();
    if (action === "cleanup-runtime") void cleanRuntimeData();
    // DG-2 of the VTT (docs/STUDIO_DATI_DI_GIOCO.md): the archive, the library, the addresses of 5eTools and the
    // transfer of the data are in the centre «Dati».
    if (action === "open-data-center") void import("./dataCenterPopover.js").then(({ openDataCenter }) => openDataCenter({ section: "fonti" }))
      .catch((error) => console.warn("[options-panel] Dati:", error?.message || error));
    if (action === "save") void save();
  });
  root.addEventListener("input", (event) => {
    if (event.target.matches?.('input[type="range"]')) renderRangeOutput(event.target);
    if (event.target.matches?.("[data-room-look]")) renderLookPreview();
  });
  root.addEventListener("change", (event) => {
    const control = event.target;
    if (control.matches("[data-local]")) {
      draft.local[control.dataset.local] = typedValue(control);
    } else if (control.matches("[data-room]")) {
      draft.room[control.dataset.room] = typedValue(control);
    } else if (control.matches("[data-room-look]")) {
      const field = control.dataset.roomLook.split(".")[1];
      writePath(draft.room.look, control.dataset.roomLook, field === "place" ? control.value : Number(control.value));
      renderLookPreview();
    } else if (control.matches("[data-scene-mode]")) {
      const family = control.dataset.sceneMode;
      draft.scene[family].mode = control.value;
      draft.scene[family].value = clone(draft.room[family]);
    } else if (control.matches("[data-scene-choice]")) {
      const family = control.dataset.sceneChoice;
      if (control.value === "inherit") {
        draft.scene[family] = { mode: "inherit", value: clone(draft.room[family]) };
      } else {
        draft.scene[family] = { mode: "override", value: typedValue(control) };
      }
    } else if (control.matches("[data-reaction]")) {
      writePath(reactionDraft, control.dataset.reaction, typedValue(control));
    } else if (control.matches("[data-family]")) {
      const family = control.dataset.family;
      const value = typedValue(control);
      if (control.dataset.path === "value" && typeof activeFamilyValue(family) !== "object") {
        if (editScope === "scene") draft.scene[family].value = value;
        else draft.room[family] = value;
      } else {
        writePath(activeFamilyValue(family), control.dataset.path, value);
      }
    } else {
      return;
    }
    markDirty();
    render();
  });
}

buildHpMatrix();
bindControls();

quietOptionTexts();

OBR.onReady(async () => {
  sceneLifecycle.subscribe((event) => {
    if (event.phase === "unavailable") {
      dismissQuestion();
      document.querySelectorAll("input, select, textarea, button").forEach((control) => { control.disabled = true; });
      statusNode.textContent = "Scena non disponibile: riapri il pannello Opzioni.";
    } else if (event.phase === "ready" && event.reason !== "scene-bootstrap-ready") {
      document.querySelectorAll("input, select, textarea, button").forEach((control) => { control.disabled = false; });
      statusNode.textContent = "Scena pronta: riapri il pannello Opzioni se necessario.";
    }
  });
  await sceneLifecycle.mount();
  if (!sceneLifecycle.isReady()) {
    statusNode.textContent = "Scena non disponibile: riapri il pannello Opzioni.";
    return;
  }
  const role = await OBR.player.getRole().catch(() => "PLAYER");
  if (role !== "GM") {
    await OBR.notification.show("Le opzioni condivise sono disponibili solo al GM.", "WARNING").catch(() => {});
    closeModal();
    return;
  }
  try {
    await startRuntimeOptions();
    if (!sceneLifecycle.isReady()) return;
    draft = normalizeOptionsPanelDraft(runtimeOptionsService.get(selectOptionsPanelModel));
    adoptDraftBaseline();
    savedLayout = draft.local.layout;
    // The reactions' options: kept while the GM edits, followed otherwise (a «Non chiedere più» from a console).
    await reactionOption.subscribe((value) => {
      if (dirty || saving) return;
      reactionDraft = value;
      reactionBaseline = JSON.stringify(value);
      render();
    }).catch((error) => console.warn("[options-panel] reaction prompts:", error?.message || error));
    window.addEventListener("pagehide", onTableOpenChange(render), { once: true });
    // TD-D14 (a): the VTT's campaign mode changed (the draft is the same).
    runtimeOptionsService.subscribe(selectRoomProfileFromHost, () => render(), { emitCurrent: false });
    runtimeOptionsService.subscribe(selectOptionsPanelModel, (model) => {
      if (dirty || saving) return;
      draft = normalizeOptionsPanelDraft(model);
      adoptDraftBaseline();
      render();
    }, { emitCurrent: false });
    render();
  } catch (error) {
    errorNode.textContent = `Impossibile caricare le opzioni: ${error?.message || error}`;
    errorNode.hidden = false;
    statusNode.textContent = "Opzioni non disponibili.";
    saveButton.disabled = true;
  }
});

window.addEventListener("pagehide", () => {
  playerAssignmentPanel?.dispose();
  sceneLifecycle.dispose();
});
