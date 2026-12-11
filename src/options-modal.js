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
import { selectOptionsPanelModel } from "./options/optionsSelectors.js";
import { setTrackerLayout } from "./trackerPopover.js";
import { planPluginDerivedDataCleanup } from "./pluginDataCleanupCore.js";
import { createSceneLifecycleAdapter } from "./sceneLifecycle.js";
import { buildInfoLabel } from "./buildInfo.js";
import { createReactionPromptOption } from "./reactionPromptOption.js";
import { normalizeReactionPromptOptions } from "./reactionPromptOptionsCore.js";
import { reactionTriggerEntry } from "./reactionTriggerCatalog.js";
import { platformName } from "#platform";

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
const exportCampaignButton = document.querySelector('[data-action="export-campaign-data"]');
const exportCampaignStatus = document.querySelector("[data-campaign-export-status]");
const sceneLifecycle = createSceneLifecycleAdapter({ obr: OBR });
let draft = null;
let editScope = "room";
let dirty = false;
let saving = false;
let cleaning = false;
let exportingCampaign = false;
// Lot F3-6 of the VTT: the import of the same file, in two steps (the plan, then the writes).
const importCampaignPlan = document.querySelector("[data-campaign-import-plan]");
const importCampaignStatus = document.querySelector("[data-campaign-import-status]");
const importCampaignFile = document.querySelector("[data-campaign-import-file]");
const importCampaignButtons = {
  choose: document.querySelector('[data-action="campaign-import-choose"]'),
  cancel: document.querySelector('[data-action="campaign-import-cancel"]'),
  apply: document.querySelector('[data-action="campaign-import-apply"]'),
};
let preparedCampaignImport = null;
let importingCampaign = false;
let savedLayout = "classic";
// The draft as the panel loaded it, and the scene it was loaded in: Salva writes only what the GM changed since, and
// only in that scene.
let draftBaseline = null;
let draftOperation = null;
// Avvisi di reazione (lot R1): the GM's own options (options-local, "reactions"), saved with Salva like the others.
const reactionOption = createReactionPromptOption();
let reactionDraft = normalizeReactionPromptOptions(undefined);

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

// Prova (attacchi dei mostri, fase 3): reads the archive's index at the address written, says how many books it holds.
async function testFiveToolsArchive() {
  const status = document.querySelector("[data-fivetools-archive-status]");
  const input = document.getElementById("fiveToolsArchiveInput");
  const setStatus = (text, tone = "") => { if (status) { status.textContent = text; status.dataset.tone = tone; } };
  const { fiveToolsArchiveIndexUrl, parseFiveToolsArchiveIndex } = await import("./fiveToolsArchiveCore.js");
  const url = fiveToolsArchiveIndexUrl(input?.value);
  if (!url) {
    setStatus("Indirizzo non valido: serve un indirizzo https della cartella dei dati.", "error");
    return;
  }
  setStatus("Leggo l'indice dell'archivio…");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!response.ok) throw new Error(`l'archivio risponde ${response.status}`);
    const books = parseFiveToolsArchiveIndex(await response.json());
    if (!books.length) throw new Error("all'indirizzo non c'è un indice di bestiari di 5eTools");
    setStatus(`Archivio raggiungibile: ${books.length} libri, ${books.filter((book) => !book.disabled).length} delle regole 2014. Premi Salva.`, "ok");
  } catch (error) {
    setStatus(`Archivio non raggiungibile: ${error?.name === "AbortError" ? "nessuna risposta in 15 secondi" : error?.message || error}.`, "error");
  } finally {
    clearTimeout(timer);
  }
}

// Prova (fase 4, lotto 3): loads one token image from the folder written (the Goblin of the Monster Manual).
async function testFiveToolsImages() {
  const status = document.querySelector("[data-fivetools-images-status]");
  const input = document.getElementById("fiveToolsImagesInput");
  const setStatus = (text, tone = "") => { if (status) { status.textContent = text; status.dataset.tone = tone; } };
  const { fiveToolsTokenUrl } = await import("./fiveToolsArchiveCore.js");
  const url = fiveToolsTokenUrl(input?.value, "bestiary/tokens/MM/Goblin.webp");
  if (!url) {
    setStatus("Indirizzo non valido: serve un indirizzo https della cartella delle immagini.", "error");
    return;
  }
  setStatus("Carico un'immagine di prova…");
  const image = new Image();
  const loaded = await new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), 15000);
    image.onload = () => { clearTimeout(timer); resolve(true); };
    image.onerror = () => { clearTimeout(timer); resolve(false); };
    image.src = url;
  });
  if (loaded) setStatus(`Immagini raggiungibili (Goblin, ${image.naturalWidth}×${image.naturalHeight}). Premi Salva.`, "ok");
  else setStatus("Immagini non raggiungibili: all'indirizzo non c'è bestiary/tokens/MM/Goblin.webp.", "error");
}

function setControlValue(control, value) {
  if (control.type === "checkbox") control.checked = !!value;
  else control.value = String(value);
  if (control.type === "range") renderRangeOutput(control);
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
  dirty = true;
  statusNode.textContent = "Modifiche non salvate.";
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

function render() {
  if (!draft || !sceneLifecycle.isReady()) return;
  for (const button of document.querySelectorAll("[data-scope]")) {
    button.setAttribute("aria-pressed", String(button.dataset.scope === editScope));
  }
  document.getElementById("scope-help").textContent = editScope === "room"
    ? "Valori condivisi per tutte le scene."
    : "Eredita dalla stanza o personalizza questa scena.";
  for (const badge of document.querySelectorAll("[data-current-scope-badge]")) {
    badge.textContent = editScope === "room" ? "Stanza" : "Scena";
  }
  for (const node of document.querySelectorAll("[data-room-only]")) node.hidden = editScope !== "room";
  // The VTT's own section (SB-D9 of take-initiative-vtt): in its version only.
  for (const node of document.querySelectorAll("[data-platform-only]")) node.hidden = node.dataset.platformOnly !== platformName;
  for (const node of document.querySelectorAll("[data-room-section]")) node.hidden = editScope !== "room";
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
  // Online profile (lot O5): the tracker's shared place and size are the table screen's; each player chooses theirs.
  const onlineProfile = draft.room.profile === "online";
  for (const card of document.querySelectorAll("[data-table-profile-only]")) {
    card.classList.toggle("is-profile-inactive", onlineProfile);
    card.title = onlineProfile ? "In modalità Online ogni giocatore sceglie da sé, dal menu ⚙ del suo tracker." : "";
    for (const control of card.querySelectorAll("input, select")) control.disabled = onlineProfile;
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

function closeModal() {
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

// A 5eTools address that is not https (or a local http), or carries credentials, was replaced in silence by the
// empty default when saved (lot L19): the save stops and says which field.
async function invalidFiveToolsFields() {
  const { normalizeFiveToolsArchiveBase, normalizeFiveToolsImagesBase } = await import("./fiveToolsArchiveCore.js");
  return [
    ["fiveToolsArchiveInput", "Archivio 5eTools", normalizeFiveToolsArchiveBase],
    ["fiveToolsImagesInput", "Immagini 5eTools", normalizeFiveToolsImagesBase],
  ].filter(([id, , normalize]) => {
    const value = String(document.getElementById(id)?.value || "").trim();
    return value && !normalize(value);
  }).map(([, label]) => label);
}

async function save() {
  if (saving || !draft) return;
  const invalidUrls = await invalidFiveToolsFields().catch(() => []);
  if (invalidUrls.length) {
    const message = `Indirizzo non valido in «${invalidUrls.join("» e «")}»: serve un indirizzo https completo, senza nome utente né password.`;
    errorNode.textContent = message;
    errorNode.hidden = false;
    statusNode.textContent = message;
    return;
  }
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
  const confirmed = window.confirm(
    "Pulire i dati derivati orfani di questa scena? I metadata dei token, PF, condizioni, incantesimi, concentrazione e iniziativa non verranno modificati.",
  );
  if (!confirmed) return;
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
      ? `Pulizia completata: ${total} derivati rimossi (${zones} zone, ${boardTokens} pedine).`
      : "Pulizia completata: nessun derivato orfano trovato.";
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

// Lot F3-5 (take-initiative-vtt, docs/PIANO_FASE_3.md): Take Initiative's data to a file, for the VTT. The same in the
// two versions; the file is downloaded by this page.
async function exportCampaignDataFile() {
  if (exportingCampaign) return;
  exportingCampaign = true;
  if (exportCampaignButton) exportCampaignButton.disabled = true;
  if (exportCampaignStatus) { exportCampaignStatus.dataset.tone = ""; exportCampaignStatus.textContent = "Esportazione in corso…"; }
  try {
    const { exportCampaignData } = await import("./campaignTransfer.js");
    const { campaignCountsText } = await import("./campaignTransferCore.js");
    const file = await exportCampaignData();
    const url = URL.createObjectURL(new Blob([file.json], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = file.name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    const size = file.json.length >= 1048576 ? `${(file.json.length / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(file.json.length / 1024))} KB`;
    const message = `Esportato ${file.name} (${size}): ${campaignCountsText(file.counts)}.`;
    if (exportCampaignStatus) { exportCampaignStatus.dataset.tone = "ok"; exportCampaignStatus.textContent = message; }
  } catch (error) {
    const message = `Esportazione non riuscita: ${error?.message || error}`;
    if (exportCampaignStatus) { exportCampaignStatus.dataset.tone = "error"; exportCampaignStatus.textContent = message; }
    await OBR.notification.show(message, "ERROR").catch(() => {});
  } finally {
    exportingCampaign = false;
    if (exportCampaignButton) exportCampaignButton.disabled = false;
  }
}

function downloadJson(name, json) {
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showCampaignImport({ lines = [], status = "", tone = "", ready = false } = {}) {
  if (importCampaignPlan) {
    importCampaignPlan.replaceChildren(...lines.map((line) => {
      const item = document.createElement("li");
      item.textContent = line;
      return item;
    }));
    importCampaignPlan.hidden = !lines.length;
  }
  if (importCampaignStatus) { importCampaignStatus.dataset.tone = tone; importCampaignStatus.textContent = status; }
  if (importCampaignButtons.choose) { importCampaignButtons.choose.hidden = ready; importCampaignButtons.choose.disabled = importingCampaign; }
  if (importCampaignButtons.cancel) { importCampaignButtons.cancel.hidden = !ready; importCampaignButtons.cancel.disabled = importingCampaign; }
  if (importCampaignButtons.apply) { importCampaignButtons.apply.hidden = !ready; importCampaignButtons.apply.disabled = importingCampaign; }
}

// The file chosen: read, planned, shown. Nothing is written yet.
async function planCampaignImportFile(file) {
  if (!file || importingCampaign) return;
  importingCampaign = true;
  preparedCampaignImport = null;
  showCampaignImport({ status: `Lettura di ${file.name}…` });
  try {
    const { prepareCampaignImport } = await import("./campaignImport.js");
    const prepared = await prepareCampaignImport({ text: await file.text() });
    importingCampaign = false;
    if (!prepared.ok) { showCampaignImport({ status: prepared.error, tone: "error" }); return; }
    if (!prepared.plan.writesSomething) { showCampaignImport({ lines: prepared.lines, status: "Niente da importare.", tone: "ok" }); return; }
    preparedCampaignImport = prepared;
    showCampaignImport({ lines: prepared.lines, status: "«Importa» scarica prima i dati di adesso, poi scrive.", ready: true });
  } catch (error) {
    importingCampaign = false;
    showCampaignImport({ status: `Lettura non riuscita: ${error?.message || error}`, tone: "error" });
  }
}

// The plan confirmed: the data as they are now downloaded first, then the writes.
async function applyCampaignImportFile() {
  const prepared = preparedCampaignImport;
  if (!prepared || importingCampaign) return;
  importingCampaign = true;
  showCampaignImport({ lines: prepared.lines, status: "Importazione in corso…", ready: true });
  try {
    downloadJson(prepared.safety.name, prepared.safety.json);
    const { applyCampaignImport } = await import("./campaignImport.js");
    const result = await applyCampaignImport(prepared);
    preparedCampaignImport = null;
    importingCampaign = false;
    const count = (value, one, many) => `${value} ${value === 1 ? one : many}`;
    const parts = [count(result.room, "registro della stanza", "registri della stanza"), count(result.local, "chiave del browser", "chiavi del browser"), `${result.records} record`];
    if (result.archive?.ok) parts.push(count(result.archive.actors + result.archive.hpOnly + result.archive.cards, "voce dell'archivio degli attori", "voci dell'archivio degli attori"));
    if (result.library) parts.push(count(result.library, "elemento della libreria", "elementi della libreria"));
    showCampaignImport({
      status: `Importato: ${parts.join(", ")}. I dati di prima sono in ${prepared.safety.name}. Ricarica la stanza.`,
      tone: "ok",
    });
  } catch (error) {
    importingCampaign = false;
    const message = `Importazione non riuscita: ${error?.message || error}`;
    showCampaignImport({ lines: prepared.lines, status: message, tone: "error", ready: true });
    await OBR.notification.show(message, "ERROR").catch(() => {});
  }
}

function bindControls() {
  importCampaignFile?.addEventListener("change", () => {
    const file = importCampaignFile.files?.[0];
    importCampaignFile.value = "";
    void planCampaignImportFile(file);
  });
  root.addEventListener("click", (event) => {
    const scope = event.target.closest("[data-scope]")?.dataset.scope;
    if (scope === "room" || scope === "scene") {
      editScope = scope;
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
    if (action === "close") closeModal();
    if (action === "open-faction-configurator") void openFactionConfigurator();
    if (action === "cleanup-runtime") void cleanRuntimeData();
    if (action === "export-campaign-data") void exportCampaignDataFile();
    if (action === "campaign-import-choose") importCampaignFile?.click();
    if (action === "campaign-import-cancel") { preparedCampaignImport = null; showCampaignImport(); }
    if (action === "campaign-import-apply") void applyCampaignImportFile();
    if (action === "test-fivetools-archive") void testFiveToolsArchive();
    if (action === "test-fivetools-images") void testFiveToolsImages();
    if (action === "save") void save();
  });
  root.addEventListener("input", (event) => {
    if (event.target.matches?.('input[type="range"]')) renderRangeOutput(event.target);
  });
  root.addEventListener("change", (event) => {
    const control = event.target;
    if (control.matches("[data-local]")) {
      draft.local[control.dataset.local] = typedValue(control);
    } else if (control.matches("[data-room]")) {
      draft.room[control.dataset.room] = typedValue(control);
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

OBR.onReady(async () => {
  sceneLifecycle.subscribe((event) => {
    if (event.phase === "unavailable") {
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
      render();
    }).catch((error) => console.warn("[options-panel] reaction prompts:", error?.message || error));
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

// Archivio degli attori, lotto A3: the section's own module, outside the draft and «Salva» as the «Giocatori» panel.
let actorArchivePanel = null;
const actorArchiveSection = document.querySelector("[data-actor-archive]");
if (actorArchiveSection) {
  import("./actorArchivePanel.js").then(({ mountActorArchivePanel }) => {
    // Lot A6: the panel's file buttons and status are for the room open, known once OBR is ready.
    actorArchivePanel = mountActorArchivePanel(actorArchiveSection, {
      getRoomId: () => OBR.room.id,
      // Lot R1 of docs/STUDIO_RIUNIRE_IDENTITA.md: the open scene's tokens of each identity.
      getSceneItems: async () => (await OBR.scene.isReady()) ? OBR.scene.items.getItems() : [],
      // Lot R2: «Riunisci», loaded when the GM uses it.
      mergeIdentities: (args) => import("./actorIdentityMerge.js").then(({ mergeActorIdentities }) => mergeActorIdentities(args)),
    });
    OBR.onReady(() => actorArchivePanel?.refresh?.());
  }, (error) => {
    console.warn("[options-panel] archivio degli attori:", error?.message || error);
  });
}

// La libreria dei contenuti (docs/STUDIO_LIBRERIA_CONTENUTI.md, lot L5): its switch, beside the archive it shares the server with.
let contentLibraryPanel = null;
if (actorArchiveSection) {
  import("./contentLibraryPanel.js").then(({ mountContentLibraryPanel }) => {
    contentLibraryPanel = mountContentLibraryPanel(actorArchiveSection);
  }, (error) => console.warn("[options-panel] libreria:", error?.message || error));
}

// ET-3 of the VTT (its docs/STUDIO_5ETOOLS_LOCALE.md, ET-D7 (a)): the VTT's copy of 5eTools comes before the two
// addresses of 5eTools, which stay as the fallback for a server without the copy. On Owlbear there is none.
import("./fiveToolsSource.js").then(async ({ loadFiveToolsSource }) => {
  const source = await loadFiveToolsSource();
  if (!source) return;
  const { fiveToolsSourceLabel } = await import("./fiveToolsArchiveCore.js");
  for (const status of document.querySelectorAll("[data-fivetools-archive-status], [data-fivetools-images-status]")) {
    status.textContent = `In uso: ${fiveToolsSourceLabel(source)}.`;
    status.dataset.tone = "ok";
  }
}, (error) => console.warn("[options-panel] 5eTools:", error?.message || error));

window.addEventListener("pagehide", () => {
  playerAssignmentPanel?.dispose();
  actorArchivePanel?.dispose();
  contentLibraryPanel?.dispose();
  sceneLifecycle.dispose();
});
