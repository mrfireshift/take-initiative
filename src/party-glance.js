import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { createSceneLifecycleAdapter } from "./sceneLifecycle.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { getInitiativeCard, loadInitiativeCard, readInitiativeCardRegistry, rememberedActorAttitudesForItems } from "./initiativeCards.js";
import { openTrackedPopover } from "./popoverDragHost.js";
import { actorArchiveEnabled, createActorArchiveStore } from "./actorArchiveStore.js";
import { mountPartyTabs } from "./partyTabs.js";
import {
  PARTY_GLANCE_POPOVER_ID,
  PARTY_GLANCE_SORTS,
  PARTY_GLANCE_WIDTH,
  partyGlanceArchiveItems,
  partyGlanceBareCandidates,
  partyGlanceCardLooksLikeCharacter,
  partyGlanceNotices,
  partyGlancePassiveTitle,
  partyGlanceRows,
  partyGlanceStateParts,
  partyGlanceThreshold,
  signedNumber,
  sortPartyGlanceRows,
  speedText,
} from "./partyGlanceCore.js";

// «Il gruppo» (docs/STUDIO_INFO_RAPIDE_PG.md, lot Q1): the party's key values for the GM, read only. It opens on the
// GM's client only (the tracker's button is the GM's); a player's client that opens it closes it at once. Nothing is
// written: the order is a preference of this browser, the number of «Chi se ne accorge?» is never saved.
const TRACKER_POPOVER_TOGGLE_CHANNEL = `${ID}/tracker-popover-toggle`;
const SORT_KEY = `${ID}/party-glance/sort`;
const SHEET_POPOVER_ID = `${ID}/initiative-card-modal`;
const lifecycle = createSceneLifecycleAdapter({ obr: OBR });
const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const anchor = { left: Number(query.get("left")) || 80, top: Number(query.get("top")) || 60 };
let rows = [];
let sort = readSort();
let isGM = false;
let unsubscribeItems = null;
let heightFrame = 0;
let archiveStore = null;

const SAVE_NAMES = Object.freeze({ str: "Forza", dex: "Destrezza", con: "Costituzione", int: "Intelligenza", wis: "Saggezza", cha: "Carisma" });
const PASSIVE_COLUMNS = Object.freeze([
  ["passivePerception", "Percezione passiva", "perception"],
  ["passiveInsight", "Intuizione passiva", ""],
  ["passiveInvestigation", "Indagare passiva", ""],
]);

function readSort() {
  try {
    const value = localStorage.getItem(SORT_KEY);
    return PARTY_GLANCE_SORTS.includes(value) ? value : "name";
  } catch {
    return "name";
  }
}

function writeSort(value) {
  sort = PARTY_GLANCE_SORTS.includes(value) ? value : "name";
  try { localStorage.setItem(SORT_KEY, sort); } catch {}
}

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function setStatus(message, tone = "") {
  $("status").textContent = message;
  $("status").dataset.tone = tone;
}

function valueCell(value, { title = "", extra = "" } = {}) {
  const missing = value === null || value === undefined;
  const cell = node("span", `value${extra ? ` ${extra}` : ""}${missing ? " missing" : ""}`, missing ? "—" : String(value));
  cell.setAttribute("role", "cell");
  if (title) cell.title = title;
  return cell;
}

function portrait(row) {
  const frame = node("span", "portrait");
  if (row.portrait) {
    const image = node("img");
    image.src = row.portrait;
    image.alt = "";
    frame.append(image);
  } else {
    frame.textContent = String(row.name || "?").slice(0, 1).toUpperCase();
  }
  return frame;
}

// The character's sheet, beside this panel (as the attack console opens it).
function openSheet(row) {
  void openTrackedPopover({
    id: SHEET_POPOVER_ID,
    url: `/initiative-card-modal.html?source=${encodeURIComponent(row.id)}`,
    width: 440,
    height: 560,
    anchorReference: "POSITION",
    anchorPosition: { left: anchor.left + PARTY_GLANCE_WIDTH + 12, top: anchor.top },
    anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
    transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
    disableClickAway: true,
    marginThreshold: 12,
    hidePaper: true,
  }).catch((error) => setStatus(String(error?.message || error), "error"));
}

function render() {
  const list = $("members");
  list.replaceChildren();
  const threshold = partyGlanceThreshold($("threshold").value);
  // S5 (30/11): the characters with a token in the scene, then those read from the archive.
  const inScene = rows.filter((row) => !row.offScene);
  const offScene = rows.filter((row) => row.offScene);
  $("summary").textContent = [inScene.length === 1 ? "1 personaggio nella scena" : `${inScene.length} personaggi nella scena`,
    ...(offScene.length ? [`${offScene.length} fuori scena`] : [])].join(" · ");
  $("sortName").setAttribute("aria-pressed", String(sort === "name"));
  $("sortPerception").setAttribute("aria-pressed", String(sort === "passivePerception"));
  if (!rows.length) list.append(node("div", "empty", "Nessun personaggio (PG) nella scena."));
  let noticing = 0;
  let unknown = 0;
  const ordered = [...sortPartyGlanceRows(inScene, sort), ...sortPartyGlanceRows(offScene, sort)];
  for (const row of ordered) {
    if (offScene.length && (row === ordered[0] || row === ordered[inScene.length])) {
      list.append(node("div", "group-heading", row.offScene ? "Fuori scena" : "In scena"));
    }
    const notices = partyGlanceNotices(row, threshold);
    if (notices === true) noticing += 1;
    if (threshold !== null && notices === null) unknown += 1;
    const element = node("div", `row${notices === true ? " notices" : notices === false ? " misses" : ""}`);
    element.setAttribute("role", "row");
    const values = node("div", "values");
    const identity = node("button", "identity");
    identity.type = "button";
    identity.title = row.offScene ? `${row.name}: fuori scena, letto dall'archivio degli attori` : `Apri la scheda di ${row.name}`;
    identity.append(portrait(row), node("span", "name", row.name));
    // A character out of the scene has no token whose sheet could open.
    if (row.offScene) identity.disabled = true;
    else identity.addEventListener("click", () => openSheet(row));
    // First the boxed combat values, then the passive checks (29/11: two groups, full words in the header).
    const passives = node("div", "group passives");
    for (const [field, label, extra] of PASSIVE_COLUMNS) {
      passives.append(valueCell(row[field], { title: partyGlancePassiveTitle(row, field, label), extra }));
    }
    const combat = node("div", "group combat");
    combat.append(
      valueCell(row.armorClass, { title: row.form ? `Classe Armatura di ${row.form}, finché dura la forma` : "Classe Armatura" }),
      valueCell(row.spellSaveDC, { title: "CD dei tiri salvezza contro i suoi incantesimi" }),
      valueCell(row.speed === null ? null : speedText(row.speed), { title: "Velocità a piedi", extra: "speed" }),
    );
    values.append(identity, combat, passives);
    const details = node("div", "details");
    details.append(node("span", "saves-title", "Tiri salvezza"));
    for (const save of row.saves) {
      const part = node("span", `save${save.proficient ? " proficient" : ""}`, `${save.label} ${signedNumber(save.value)}`);
      part.title = `Tiro salvezza su ${SAVE_NAMES[save.key] || save.label}${save.proficient ? ", con competenza" : ""}`;
      details.append(part);
    }
    for (const text of partyGlanceStateParts(row)) {
      details.append(node("span", `state${/^Morto$|a 0 PF/.test(text) ? " down" : text.startsWith("mai entrato") ? " outside" : ""}`, text));
    }
    element.append(values, details);
    list.append(element);
  }
  $("noticeSummary").textContent = threshold === null ? ""
    : `${noticing === 1 ? "1 se ne accorge" : `${noticing} se ne accorgono`}${unknown ? ` · ${unknown} senza percezione passiva` : ""}`;
  scheduleHeight();
}

// The panel as tall as its rows, within the viewport.
function scheduleHeight() {
  if (heightFrame) return;
  heightFrame = setTimeout(() => {
    heightFrame = 0;
    void fitHeight();
  }, 30);
}

async function fitHeight() {
  const main = document.querySelector("main");
  const table = document.querySelector(".table");
  if (!main || !table) return;
  const style = getComputedStyle(main);
  const fixed = [...document.querySelector(".glass-shell").children]
    .filter((child) => child !== main && child.tagName !== "SCRIPT")
    // With their margins: the tabs stand 8px below the header.
    .reduce((sum, child) => {
      const box = getComputedStyle(child);
      return sum + child.getBoundingClientRect().height + parseFloat(box.marginTop || 0) + parseFloat(box.marginBottom || 0);
    }, 0);
  const needed = Math.ceil(fixed + table.getBoundingClientRect().height
    + parseFloat(style.paddingTop || 0) + parseFloat(style.paddingBottom || 0) + 2);
  const viewportHeight = Number(await OBR.viewport.getHeight().catch(() => 900)) || 900;
  const height = Math.max(180, Math.min(needed, 680, Math.floor(viewportHeight - 92)));
  await OBR.popover.setHeight(PARTY_GLANCE_POPOVER_ID, height).catch(() => {});
}

// The PCs whose tokens never entered the tracker (no faction on the token): the faction the actor archive remembers, or
// a card of the registry with classes. Their card is the registry's, read without writing anything (hydrate false).
async function bareCharacters(items) {
  const candidates = partyGlanceBareCandidates(items);
  const found = new Map();
  if (!candidates.length) return found;
  const [{ registry }, remembered] = await Promise.all([
    readInitiativeCardRegistry(),
    rememberedActorAttitudesForItems(candidates).catch(() => new Map()),
  ]);
  for (const item of candidates) {
    // A PC, or an ally whose card follows it between scenes (a recurring NPC, decision F4).
    const attitude = remembered.get(item.id);
    if (attitude && attitude !== "pc" && attitude !== "ally") continue;
    const profile = await loadInitiativeCard(item, { hydrate: false, registry }).catch(() => null);
    const member = attitude === "pc" || (attitude === "ally" ? profile?.followsCharacter === true : partyGlanceCardLooksLikeCharacter(profile));
    if (member) found.set(item.id, profile || {});
  }
  return found;
}

// S5: the room's actors in the archive (only with the archive on), read only.
async function archiveRecords() {
  if (!actorArchiveEnabled()) return [];
  let roomId = "";
  try { roomId = String(OBR.room.id || ""); } catch {}
  if (!roomId) return [];
  archiveStore ||= createActorArchiveStore();
  return archiveStore.list(roomId);
}

async function load() {
  const items = await OBR.scene.items.getItems();
  const [bare, records] = await Promise.all([
    bareCharacters(items).catch((error) => {
      console.warn("[party-glance] personaggi fuori dal tracker:", error?.message || error);
      return new Map();
    }),
    archiveRecords().catch((error) => {
      console.warn("[party-glance] archivio degli attori:", error?.message || error);
      return [];
    }),
  ]);
  const virtual = partyGlanceArchiveItems(records, items);
  rows = partyGlanceRows([...items, ...virtual], { profileOf: getInitiativeCard, bareCharacters: bare });
  render();
}

function close() {
  void OBR.broadcast.sendMessage(TRACKER_POPOVER_TOGGLE_CHANNEL, { type: "closed", id: PARTY_GLANCE_POPOVER_ID },
    { destination: "LOCAL" }).catch(() => {});
  void OBR.popover.close(PARTY_GLANCE_POPOVER_ID).catch(() => {});
}

$("close").addEventListener("click", close);
// «Colpo d'occhio» and «Riposo», two tabs of the same popover (29/11).
mountPartyTabs("glance");
$("threshold").addEventListener("input", () => {
  const input = $("threshold");
  const digits = input.value.replace(/\D/g, "").slice(0, 2);
  if (digits !== input.value) input.value = digits;
  render();
});
$("sortName").addEventListener("click", () => { writeSort("name"); render(); });
$("sortPerception").addEventListener("click", () => { writeSort("passivePerception"); render(); });
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") close();
});

OBR.onReady(async () => {
  try {
    isGM = (await OBR.player.getRole()) === "GM";
    if (!isGM) {
      // Never on a player's screen (the table's players' window included).
      await OBR.popover.close(PARTY_GLANCE_POPOVER_ID).catch(() => {});
      return;
    }
    await lifecycle.mount();
    await load();
    unsubscribeItems = subscribeSceneItemChanges(() => {
      void load().catch(() => {});
    }, { filter: (event) => event.flags.tracker || event.flags.trackerStructure || event.flags.hpBars
      || event.flags.conditions || event.flags.concentration || event.flags.attitude || event.flags.added || event.flags.removed });
    if (document.activeElement === document.body) $("threshold").focus({ preventScroll: true });
  } catch (error) {
    setStatus(error?.message || "Pannello non disponibile.", "error");
  }
});
lifecycle.subscribe((event) => {
  if (event.phase === "unavailable") setStatus("Scena cambiata: riapri «Il gruppo».", "error");
  if (event.phase === "ready" && isGM) void load().catch(() => {});
});
window.addEventListener("pagehide", () => { unsubscribeItems?.(); lifecycle.dispose(); });
