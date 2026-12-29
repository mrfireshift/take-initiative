// The VTT's implementation of Take Initiative's platform layer ("#platform" with the "vtt" condition; lotto L0 of the
// VTT's docs/STUDIO_VTT.md). The capabilities come from the host of take-initiative-vtt; outside it (Node tests, a page
// opened by hand) every capability is off, as on Owlbear. Same exports as src/platform/obr/index.js (mirror rule in
// AGENTS.md, checked by test/platformContract.test.js).
import { handMotion } from "./portraitHand.js";
import { portraitMotion } from "./portraitMotion.js";
import { foresightEcho } from "./revBuffMotion.js";
import { escapeView } from "./portraitEscape.js";
import { normalizeCapabilities } from "../capabilityNames.js";
import { findHost, hostContractError } from "./hostContractCore.js";
import { applyTrackerFit, fitMinimum } from "./trackerFit.js";
import { fiveToolsSourceOf } from "../../fiveToolsArchiveCore.js";
import { createRecordDatabase } from "./recordDatabase.js";
import { RECORDS_MOVED_NOTICE, moveBrowserRecords, recordDatabasePlace } from "./recordMigration.js";

export const platformName = "vtt";

// Contract 1.59, optional. A missing bridge leaves the SDK's manual centre.
export function privateMap() {
  const host=findHost();
  const map=host && !hostContractError(host) && host.privateMap;
  return map && ["current","pick","focus","pins","cancel"].every(k=>typeof map[k]==="function") ? map : null;
}

// The notebook is not an asset or a scene key. No browser fallback on a VTT
// without the GM's campaign memory (also covers a player or table window).
export async function adventureArchive() {
  const memory = hasCapability("serverStorage") && findHost()?.memory;
  const archive = await memory?.open?.("campaign", "take-initiative-vtt/adventure");
  if (!archive?.readVersioned || !archive?.compareWrite) throw Error("Serve la memoria privata del GM con controllo della revisione.");
  return archive;
}

// LA-D45, host 1.54. An older host has only the ordinary text store and the books.
export function placedMonsterText(id, key) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.monsterText !== "function") return null;
  return host.monsterText(id, key);
}

let cached = null;

export function capabilities() {
  if (cached) return cached;
  const host = findHost();
  const usable = host && !hostContractError(host);
  const resolved = normalizeCapabilities(usable ? host.capabilities : {});
  // Remembered only once a host answered: before it, the next call looks again.
  if (usable) cached = resolved;
  return resolved;
}

export function hasCapability(name) {
  return capabilities()[name] === true;
}

// TD-1 of the VTT (docs/STUDIO_TIRADADI.md, contract 1.35, capability serverDice): the host's dice, whose server draws
// the values, delivers each roll to the windows that may see it and keeps the campaign's log ({ roll, onRoll,
// history }). null outside the host or without the capability: the roller's browser draws, as on Owlbear.
export function serverDice() {
  if (!hasCapability("serverDice")) return null;
  const dice = findHost()?.dice;
  return dice && typeof dice.roll === "function" && typeof dice.onRoll === "function" ? dice : null;
}

// TD-9 of the VTT (docs/STUDIO_TIRADADI.md, contract 1.38, capability boardDice): the dice board, a transparent window
// over the map ({ open, close, isOpen, pointOnBoard, view, onViewChange }); null outside the host or without it.
export function diceBoard() {
  if (!hasCapability("boardDice")) return null;
  const board = findHost()?.diceBoard;
  return board && ["open", "close", "isOpen", "pointOnBoard", "view", "onViewChange"].every((name) => typeof board[name] === "function") ? board : null;
}

// AN-1 of the VTT (docs/STUDIO_ANIMAZIONI_INCANTESIMI.md, contract 1.48): the server's clock, the same in every window
// of the campaign (ms, like Date.now()), as a function; null outside the host or with a host of before 1.48. The
// animations' instants are written on it, so that every window plays a clip from the same frame.
export function hostClock() {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.clock !== "function") return null;
  return () => {
    try {
      const now = Number(host.clock());
      return Number.isFinite(now) ? now : Date.now();
    } catch {
      return Date.now();
    }
  };
}

// AN-4 of the VTT (contract 1.48): the reaction of a token hit and the shake ({ hit(tokenId, { color, at }),
// shake({ strength, at }) }, each true when the window takes it); null outside the host or with a host without it.
export function hostAnimation() {
  const host = findHost();
  const animation = host && !hostContractError(host) ? host.animation : null;
  if (!animation || typeof animation.hit !== "function" || typeof animation.shake !== "function") return null;
  const safe = (call) => (...args) => { try { return call(...args) === true; } catch { return false; } };
  return { portraitMotion, handMotion, escapeView, foresightEcho, hit: safe((tokenId, options) => animation.hit(tokenId, options)), shake: safe((options) => animation.shake(options)),
    ...(typeof animation.clipSeconds === "function" ? { clipSeconds(id) {
      try {
        const seconds = animation.clipSeconds(id);
        return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
      } catch { return null; }
    } } : {}) };
}

// TD-D14 (a) of the VTT (docs/STUDIO_TIRADADI.md, contract 1.37): how the GM plays the campaign in the VTT, "tavolo" or
// "online", which is Take Initiative's play mode there (its room profile): one switch, the VTT's. null outside the host
// or with a host of before 1.37: the room profile of Take Initiative's options, as on Owlbear.
export function campaignMode() {
  const host = findHost();
  if (typeof host?.campaignMode !== "function") return null;
  try {
    const mode = host.campaignMode();
    return mode === "tavolo" || mode === "online" ? mode : null;
  } catch {
    return null;
  }
}

// listener(mode) after each change of the campaign's mode; returns the unsubscribe. Nothing to hear without the host.
export function onCampaignModeChange(listener) {
  const host = findHost();
  if (typeof host?.onCampaignModeChange !== "function" || typeof listener !== "function") return () => {};
  try {
    const stop = host.onCampaignModeChange((mode) => { if (mode === "tavolo" || mode === "online") listener(mode); });
    return typeof stop === "function" ? stop : () => {};
  } catch {
    return () => {};
  }
}

// TD-4 of the VTT (contract 1.36, capability tableDice): whether the GM may send a roll to the table.
export function canRollToTable() {
  return hasCapability("tableDice") && serverDice() !== null;
}

// TD-17 of the VTT (contract 1.39, capability tableDice): whether a table's window is connected to the campaign now.
// null when the host does not say (outside the host, or before 1.39): «Al tavolo» stays as before.
export function tableOpen() {
  if (!hasCapability("tableDice")) return null;
  const host = findHost();
  if (typeof host?.tableOpen !== "function") return null;
  try {
    return host.tableOpen() === true;
  } catch {
    return null;
  }
}

// listener(open) after each change; returns the unsubscribe. Nothing to hear without the host.
export function onTableOpenChange(listener) {
  const host = findHost();
  if (!hasCapability("tableDice") || typeof host?.onTableOpenChange !== "function" || typeof listener !== "function") return () => {};
  try {
    const stop = host.onTableOpenChange((open) => listener(open === true));
    return typeof stop === "function" ? stop : () => {};
  } catch {
    return () => {};
  }
}

// TD-4 of the VTT: the table's measures in the table's window ({ pxPerMm, calibrated }), for the others' rolls shown
// there big enough to read from the table's edge; null in every other window, outside the host or without tableDice.
export function tableScreen() {
  if (!hasCapability("tableDice")) return null;
  const host = findHost();
  if (typeof host?.tableScreen !== "function") return null;
  try {
    const screen = host.tableScreen();
    return screen && Number.isFinite(screen.pxPerMm) && screen.pxPerMm > 0 ? { pxPerMm: screen.pxPerMm, calibrated: screen.calibrated === true } : null;
  } catch {
    return null;
  }
}

// Lot F3-6 of the VTT (docs/PIANO_FASE_3.md): the host's list of where the items' pictures came from, so the data
// Take Initiative keys by a picture's address (factions, cards, the memory by name) follow the picture to its address
// in the VTT. { items: [{ from, to }], library: [{ id, to }] }: `from` is the address in Owlbear's backup (a remote
// address or a path in the package), `id` the id of a library entry imported from Owlbear (the id of Owlbear's asset).
// null outside the host or with a host older than contract 1.1.
export async function imageSources() {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.imageSources !== "function") return null;
  try {
    return await host.imageSources();
  } catch {
    return null;
  }
}

// F3-D9 of the VTT (docs/PIANO_FASE_3.md, contract 1.2): the animations' clips handed to the host, which keeps them in
// the campaign's archive ahead of play (JB2A's server lets only Owlbear's pages read them). { kept, failed, ignored }, or
// null outside the host or with a host older than contract 1.2.
export async function cacheAnimations(urls) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.cacheAnimations !== "function") return null;
  try {
    return await host.cacheAnimations([...urls]);
  } catch {
    return null;
  }
}

// UR-2 of the VTT (UR-D8 (a)): the words that name the platform's own things: the VTT's names, no word of Owlbear; the
// options kept by this window are of this computer.
export const words = Object.freeze({
  localScope: "Questo computer",
  textMissing: "Il testo non c'è",
  ownerNotChanged: (name) => `${name} è assegnato, ma il proprietario del token non è cambiato: usa il menu «Giocatore» del token.`,
  ownOnlyHint: "Per far muovere a ogni giocatore solo il proprio token, scegli «I propri personaggi» in «Muovere», nel pannello «Giocatori».",
});

// UR-6 of the VTT: whether the host takes the offers, without making one (its ↶ and Ctrl+Z undo Take Initiative too).
export function canOfferUndo() {
  const host = findHost();
  return !!host && !hostContractError(host) && typeof host.offerUndo === "function";
}

// F3-D10 of the VTT (docs/PIANO_FASE_3.md, contract 1.3): Take Initiative's latest action that the host's Ctrl+Z may
// undo, { at, label, undo }, or null when there is none. The host compares it with its own latest gesture, and Ctrl+Z
// undoes the more recent of the two. true when the host took it; false outside the host or with a host older than 1.3.
export function offerUndo(offer) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.offerUndo !== "function") return false;
  try {
    host.offerUndo(offer ?? null);
    return true;
  } catch {
    return false;
  }
}

// UR-11 and UR-12 of the VTT (docs/STUDIO_REVISIONE_UI.md, UR-D5 (a), contracts 1.49 and 1.50): one «Opzioni», the
// VTT's. hasHostOptions: whether the host has the panel (the tracker's ⚙ opens it, the options there leave Take
// Initiative's); openHostOptions shows it; offerHostOptions([{ id, label, open }]) puts Take Initiative's entries there,
// offerHostSettings([{ id, label, value, choices, set }]) its settings of this window. false outside the host or with an
// older one.
export function hasHostOptions() {
  const host = findHost();
  return !!host && !hostContractError(host) && typeof host.openOptions === "function"
    && typeof host.offerOptions === "function" && typeof host.offerSettings === "function";
}

export function openHostOptions() {
  if (!hasHostOptions()) return false;
  try { findHost().openOptions(); return true; } catch { return false; }
}

export function offerHostOptions(entries) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.offerOptions !== "function") return false;
  try { host.offerOptions(entries ?? null); return true; } catch { return false; }
}

export function offerHostSettings(settings) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.offerSettings !== "function") return false;
  try { host.offerSettings(settings ?? null); return true; } catch { return false; }
}

// UI-6 of the VTT (docs/PIANO_INTERFACCIA.md, UI-D9, contract 1.4): a page dragged by its header moves its window while
// the pointer moves. canDragWindow: whether the host can; dragWindow(id, { phase, dx, dy }): one step of the gesture
// ("start", "move", "end", "cancel"; the travel since "start" in CSS pixels). false outside the host or with a host older
// than 1.4: the page keeps its HTML5 drag.
export function canDragWindow() {
  const host = findHost();
  return Boolean(host && !hostContractError(host) && typeof host.dragWindow === "function");
}

export function dragWindow(id, step) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.dragWindow !== "function") return false;
  try {
    host.dragWindow(id, step);
    return true;
  } catch {
    return false;
  }
}

// UI-10 of the VTT (docs/PIANO_INTERFACCIA.md, UI-D13 (a), contract 1.7): the page in this frame moves its window by its
// own handle, so the host's tab over the window is not needed. `page`: the page's window, which the host matches with
// its frame. true when the host took it; false outside the host or with a host older than 1.7 (the tab stays).
export function claimWindowDrag(page) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.claimWindowDrag !== "function") return false;
  try {
    host.claimWindowDrag(page);
    return true;
  } catch {
    return false;
  }
}

// MP-3 of the VTT (docs/PIANO_MULTIPIANO.md, MP-D2, contract 1.5): the floors of the active scene, so the distances in
// 3D use the absolute height (the floor's base plus the token's elevation). floors(): { ground, floors: [{ id, name, base
// }], items: { <itemId>: <floorId> } } for the items off the ground floor, or null outside the host or with a host older
// than 1.5. onFloorsChange(listener): called with the new snapshot after a change; returns the unsubscribe.
export function floors() {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.floors !== "function") return null;
  try {
    return host.floors() ?? null;
  } catch {
    return null;
  }
}

export function onFloorsChange(listener) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.onFloorsChange !== "function") return () => {};
  try {
    const stop = host.onFloorsChange(listener);
    return typeof stop === "function" ? stop : () => {};
  } catch {
    return () => {};
  }
}

// UI-16 of the VTT (docs/PIANO_INTERFACCIA.md, UI-D24 (a), contract 1.6): the rule of what the GM may copy
// (vttCopyRuleCore.js), or null to take it back. true when the host took it; false outside the host or with a host
// older than 1.6.
export function offerCopyRule(rule) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.offerCopyRule !== "function") return false;
  try {
    host.offerCopyRule(rule ?? null);
    return true;
  } catch {
    return false;
  }
}

// FQ-1 of the VTT (docs/STUDIO_FRECCETTE_QUOTA.md, FQ-D1 (a), contract 1.8): buttons on the tokens, drawn by the host on
// the GM's map: { buttons: [{ id, item, icon: "up" | "down", title, disabled }], press({ id, item }) }, or null to take
// them back. true when the host took the offer; false outside the host or with a host older than 1.8.
export function itemCompassAvailable() {
  const host = findHost();
  return !!host && !hostContractError(host) && host.itemButtonIcons?.includes("ne") === true;
}

export function fallPending(itemId) {
  const host = findHost();
  return !!host && !hostContractError(host) && host.fallPending?.(itemId) === true;
}

export function offerItemButtons(offer) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.offerItemButtons !== "function") return false;
  try {
    host.offerItemButtons(offer ?? null);
    return true;
  } catch {
    return false;
  }
}

// SB-0 of the VTT (docs/STUDIO_STATBLOCK_CLIC_CENTRALE.md, SB-D1 (a), contract 1.12): the answer to a middle click on a
// token of the GM's map, ({ id }) => …, or null to take it back. true when the host took it; false outside the host or
// with a host older than 1.12.
export function offerItemInspect(offer) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.offerItemInspect !== "function") return false;
  try {
    host.offerItemInspect(offer ?? null);
    return true;
  } catch {
    return false;
  }
}

// SB-5 (contract 1.14, SB-D11 (a)): the window `windowId` kept beside the token `itemId` by the host, as the view or the
// token moves, until the user moves it by hand or it closes; null lets it go. false when the host is older.
export function keepWindowBesideItem(windowId, itemId) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.keepWindowBesideItem !== "function") return false;
  try {
    host.keepWindowBesideItem(String(windowId || ""), itemId ? String(itemId) : null);
    return true;
  } catch {
    return false;
  }
}

// GG-18 of the VTT's docs/STUDIO_GESTIONE_GIOCATORI.md (GG-D22 (a), contract 1.45): the view a window opens in, a field
// of its popover options: the host remembers the size the user gave it per view (the tracker's compact and extended).
// An older host ignores the field.
export function windowView(view) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof view !== "string" || !view) return {};
  return { view };
}

// Keep the requested size even if the user resized an earlier version of this page.
export function fixedWindowSize() {
  return { resizable: false };
}

// GG-19 of the VTT's docs/STUDIO_GESTIONE_GIOCATORI.md (GG-D23 (a), contract 1.46, capability fitWindows): the
// tracker's window takes any size the user gives it, down to the smallest its view fills, and its page gets that size;
// fitTrackerPage switches the tracker's own rules on (trackerFit.js). Without the capability, nothing changes.
export function windowFit(view, height) {
  return hasCapability("fitWindows") ? { fit: fitMinimum(view, height) } : {};
}

export function fitTrackerPage(parts) {
  return hasCapability("fitWindows") && applyTrackerFit(globalThis.document, parts, tableScreen() !== null);
}

// L4-1 of the VTT's docs/PIANO_FASE_5.md (contract 1.27, capability windowManagement): Take Initiative's windows as the
// host shows them. windowState(id): { id, front, modal, left, top, width, height } or null when it is not open (or the
// host is older). onWindowChange(listener): { id, change: "open" | "close" | "front" }; returns the function that stops
// it. raiseWindow(id): to the front without reloading its page; false when it is not open or the host is older.
function windowHost() {
  const host = findHost();
  return host && !hostContractError(host) && hasCapability("windowManagement") ? host : null;
}

export function windowState(id) {
  const host = windowHost();
  if (!host || typeof host.windowState !== "function") return null;
  try {
    return host.windowState(String(id || "")) ?? null;
  } catch {
    return null;
  }
}

export function onWindowChange(listener) {
  const host = windowHost();
  if (!host || typeof host.onWindowChange !== "function" || typeof listener !== "function") return () => {};
  try {
    const stop = host.onWindowChange((change) => listener({ id: change?.id, change: change?.change }));
    return typeof stop === "function" ? stop : () => {};
  } catch {
    return () => {};
  }
}

export function raiseWindow(id) {
  const host = windowHost();
  if (!host || typeof host.raiseWindow !== "function") return false;
  try {
    return host.raiseWindow(String(id || "")) === true;
  } catch {
    return false;
  }
}

// L9-2 (contract 1.29): the host window's measures for the probes ({ at, roundTripMs, changeToDrawMs: { last, p50,
// p95, samples }, memoryMB }); null on an older host or when it fails.
export async function hostMeasures() {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.measures !== "function") return null;
  try {
    return (await host.measures()) ?? null;
  } catch {
    return null;
  }
}

// L5-3 (contract 1.32): the GM tracker's game events (gameEventsCore.js) to the host, for the VTT's shell («Segui il
// turno» of the floors). Nothing on an older host.
export function reportGameEvent(event) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.reportGameEvent !== "function") return false;
  try {
    host.reportGameEvent(event);
    return true;
  } catch {
    return false;
  }
}

// A7 (1.63). Only this GM's optional desk, never a room message. Recheck the host on delivery.
export function stageDesk() {
  try {
    const host = findHost();
    if (!host || hostContractError(host) || typeof host.clock !== "function" || typeof host.reportStageCue !== "function") return null;
    return (cue, anchors) => {
      try {
        if (findHost() !== host || typeof host.reportStageCue !== "function") return false;
        if (cue.kind === "vfx" && anchors) host.reportStageCue(cue, anchors);
        else host.reportStageCue(cue);
        return true;
      } catch {
        return false;
      }
    };
  } catch {
    return null;
  }
}

// L6-0 of the VTT (docs/PIANO_FASE_5.md, F5-D27 (a), contract 1.34): what a part of Take Initiative draws on the tokens
// of this window, given whole each time, by source ("hp", "turn", "effects"…): [{ id, attachedTo, type: "LABEL" |
// "SHAPE" | "TEXT", offset: { x, y } from the token's position, …the fields of the item it builds on Owlbear }], or null
// to take them back. The host draws them, never as items. true when the host took them; false outside the host or with
// a host older than 1.34: then the items, as on Owlbear.
export function offerDecorations(source, decorations) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.offerDecorations !== "function") return false;
  try {
    host.offerDecorations(source, decorations ?? null);
    return true;
  } catch {
    return false;
  }
}

// VFX-D1 / VFX-D2 of the VTT (contract 1.57): temporary visual alterations of token portraits ([{ id, kind, at?,
// durationMs?, removing? }]), offered by source from this window's visible state, or null to clear. false outside
// the host or with a host older than 1.57.
export function offerTokenLooks(source, looks) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.offerTokenLooks !== "function") return false;
  try {
    host.offerTokenLooks(source, looks ?? null);
    return true;
  } catch {
    return false;
  }
}

// FV-8 of the VTT (contract 1.41): the tokens' senses ([{ id, darkvision?, blindsight?, tremorsense?, truesight?,
// devilsSight?, blind? }], metres) for the host's dynamic vision, or null to take them back. true when the host took
// them; false outside the host or with a host older than 1.41.
export function offerSenses(source, senses) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.offerSenses !== "function") return false;
  try {
    host.offerSenses(source, senses ?? null);
    return true;
  } catch {
    return false;
  }
}

// L10-2 of the VTT (contract 1.42): a zone's physical effects ([{ kind: "obscure" | "darkness" | "light" | "silence" |
// "block" | "terrain", … }]) for the host to keep on the zone's item and draw; null or [] takes them away. true when the
// host took them (the GM's window, an item of the scene shown); false outside the host or with one older than 1.42.
export function setZoneEffects(zoneId, effects) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.environment?.setEffects !== "function") return false;
  const environment = host.environment;
  try {
    return environment.setEffects(zoneId, effects ?? null) === true;
  } catch {
    return false;
  }
}

// FV-10 of the VTT (contract 1.43, capability spatialQueries): the facts of the map with walls, lights, zones and
// senses, for the rules' proposals. Synchronous. Each answer is "unknown" (or null) outside the host, with one older
// than 1.43, or when the host cannot answer: Take Initiative then does as without them. Places: a token's id or a point
// { x, y } of the scene; cells: { x, y, width, height } (the rest ignored), the answer their indices.
const UNKNOWN_SEEING = Object.freeze({ sees: "unknown", obscured: "unknown", light: "unknown" });
const UNKNOWN_COVER = Object.freeze({ grade: "unknown", method: "dmg" });
function askSpatial(fallback, question) {
  const host = findHost();
  const spatial = host && !hostContractError(host) ? host.spatial : null;
  if (!spatial || typeof spatial !== "object") return fallback;
  try {
    return question(spatial) ?? fallback;
  } catch {
    return fallback;
  }
}
export const spatial = Object.freeze({
  lineOfSight: (from, to) => askSpatial("unknown", (s) => s.lineOfSight(from, to)),
  lineOfEffect: (from, to) => askSpatial("unknown", (s) => s.lineOfEffect(from, to)),
  cover: (attacker, target) => askSpatial(UNKNOWN_COVER, (s) => s.cover(attacker, target)),
  lightLevelAt: (point, observer) => askSpatial("unknown", (s) => s.lightLevelAt(point, observer)),
  canSee: (observer, target) => askSpatial(UNKNOWN_SEEING, (s) => s.canSee(observer, target)),
  clipCells: (origin, cells, block) => askSpatial(null, (s) => s.clipCells(origin, cells, block)),
  path: (token, waypoints) => askSpatial(null, (s) => s.path(token, waypoints)),
  // 1.55: which of the points are in a zone that spreads, as the walls cut it; null: no wall cuts it, or unknown.
  zoneHolds: (zone, points) => askSpatial(null, (s) => s.zoneHolds(zone, points)),
});

// SB-4 (contract 1.13): the phases of the middle button on a token of the GM's map ({ id, phase: "press" | "release" |
// "cancel", box }, box in the units of anchorPosition). false when the host is older: then offerItemInspect.
export function offerItemPeek(offer) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.offerItemPeek !== "function") return false;
  try {
    host.offerItemPeek(offer ?? null);
    return true;
  } catch {
    return false;
  }
}

// ME-3 of the VTT (docs/PIANO_MULTIPIANO_EVOLUTIVO.md, contract 1.18): a token takes a link from one floor to another.
// provide(name, handler): a service of Take Initiative by name, or null to take it back; today "transfer", the validator
// the GM's window asks before a transfer ({ rid, items, link: { id, kind, length, modes }, from, to, by, override } →
// { accept: true, patch, charge } | { accept: false, reason }). true when the host took it; false outside the host or
// with a host older than 1.18. onTransfer(listener): called in the GM's window after a transfer was written ({ rid,
// items, from, to, reason, linkId, length, charge, override, by, at }); returns the unsubscribe.
export function provide(name, handler) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.provide !== "function") return false;
  try {
    host.provide(String(name || ""), typeof handler === "function" ? handler : null);
    return true;
  } catch {
    return false;
  }
}

export function onTransfer(listener) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.onTransfer !== "function") return () => {};
  try {
    const stop = host.onTransfer(listener);
    return typeof stop === "function" ? stop : () => {};
  } catch {
    return () => {};
  }
}

// ME-7 of the VTT (docs/PIANO_MULTIPIANO_EVOLUTIVO.md, contract 1.20): the loss of support. supportBelow(itemId, at):
// the floor that holds under a token, at its place and absolute height unless `at` ({ x, y, height }) says otherwise,
// as { floor, base, drop } in the unit of the scene's grid; null outside the host, with a host older than 1.20, or for a
// token that is not there. proposeFall(itemId): the GM's window looks whether the token falls now (its flight ended),
// asks the service "fall" (provide) and shows the GM «Cade» and «Resta»; true when the host took it.
export function supportBelow(itemId, at) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.supportBelow !== "function") return null;
  try {
    const result = host.supportBelow(String(itemId || ""), at && typeof at === "object" ? at : undefined);
    return result && typeof result === "object" && typeof result.floor === "string" && Number.isFinite(result.drop) ? { floor: result.floor, base: Number(result.base) || 0, drop: result.drop } : null;
  } catch {
    return null;
  }
}

export function proposeFall(itemId) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.proposeFall !== "function" || !itemId) return false;
  try {
    host.proposeFall(String(itemId));
    return true;
  } catch {
    return false;
  }
}

// ME-8 of the VTT (docs/PIANO_MULTIPIANO_EVOLUTIVO.md, contract 1.21): the flight between floors. floorAt(itemId, at):
// the floor of reference at the token's absolute height, where it is there under it (its support or its extent), as
// { floor, base, current, height, crosses } in the unit of the scene's grid; `at` ({ x, y, height, from }) asks for
// another point; null outside the host, with a host older than 1.21, with «Il volo cambia piano» off. requestTransfer
// (request): the GM's window moves the token to that floor with the patch (reason "flight"); true when it took it.
export function floorAt(itemId, at) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.floorAt !== "function" || !itemId) return null;
  try {
    const result = host.floorAt(String(itemId), at && typeof at === "object" ? at : undefined);
    if (!result || typeof result !== "object" || typeof result.floor !== "string" || !Number.isFinite(result.height)) return null;
    return {
      floor: result.floor,
      base: Number(result.base) || 0,
      current: typeof result.current === "string" ? result.current : "",
      height: result.height,
      crosses: Array.isArray(result.crosses) ? result.crosses.map(String) : [],
    };
  } catch {
    return null;
  }
}

export function requestTransfer(request) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.requestTransfer !== "function" || !request || typeof request !== "object") return false;
  try {
    return host.requestTransfer(request) === true;
  } catch {
    return false;
  }
}

// L1b of the VTT's docs/PIANO_FASE_5.md (F5-D11 (a)): where Take Initiative's stores keep their records. In the GM's
// window of a host with serverStorage (contract 1.22), the database of src/platform/vtt/recordDatabase.js on the host's
// memory: on the server, the campaign's or the library's. Elsewhere (the table, a player, a host before 1.22, Node), the
// browser's IndexedDB, as on Owlbear. Before a page reads a database for the first time, the records this browser
// already has go to the server (L1b-3, src/platform/vtt/recordMigration.js), with one notice per page.
const recordDatabases = new WeakMap();
let movedNotice = false;

function bringBrowserRecords(name, archive) {
  const host = findHost();
  return moveBrowserRecords({ name, archive, roomId: host?.sdk?.room?.id }).then((result) => {
    if (!result?.moved || movedNotice) return;
    movedNotice = true;
    try { host?.sdk?.notification?.show?.(RECORDS_MOVED_NOTICE); } catch { /* the notice is a courtesy */ }
  });
}

function memoryRecordDatabase() {
  const memory = hasCapability("serverStorage") ? findHost()?.memory : null;
  if (!memory || typeof memory.open !== "function") return null;
  if (!recordDatabases.has(memory)) {
    recordDatabases.set(memory, createRecordDatabase(memory, { placeOf: recordDatabasePlace, prepare: bringBrowserRecords }));
  }
  return recordDatabases.get(memory);
}

export function sheetLinks() {
  const host = findHost();
  return !!host && !hostContractError(host) && host.sheetLinks === true && !!host.memory;
}

export async function watchSheetArchive(name, listener) {
  if (!sheetLinks()) return () => {};
  const memory = findHost().memory;
  const archive = await memory.open(recordDatabasePlace(name),name);
  await archive.readVersioned();
  return archive.onChange(keys => {
    if (findHost()?.memory === memory) listener(keys);
  });
}

export function recordDatabase() {
  return memoryRecordDatabase() ?? globalThis.indexedDB;
}

// DG-0 of the VTT's docs/STUDIO_DATI_DI_GIOCO.md (DG-D6 (a)): in the GM's window with the server's memory (the window
// where the actor archive lives on the server, L1b-2) the archive is always on, with no switch, and no outside server:
// neither the PHP archive server nor the library («~libreria») is used, the VTT's server is already where the records
// live. { alwaysOn, externalServer }. Elsewhere (the table, a player, a host before 1.22) null: the browser's switch
// decides, as on Owlbear.
export function actorArchivePolicy() {
  const memory = hasCapability("serverStorage") ? findHost()?.memory : null;
  return memory && typeof memory.open === "function" ? Object.freeze({ alwaysOn: true, externalServer: false }) : null;
}

// DG-0 of the VTT: once per campaign and per browser address, the monsters' cards of the browser's old copy of the card
// registry (shared by every room, never on the server) go into the campaign's actor archive, which the always-on archive
// reads in its place. `adopt()` does it and gives how many; the mark is written only when it worked, so a failure is
// tried again at the next start. 0 outside the server's memory window.
const MONSTER_CARDS_MOVED_KEY ="take-initiative-vtt/monster-cards-moved";

export async function bringLocalMonsterCards({ roomId, adopt } = {}) {
  const room = String(roomId || "");
  if (!room || typeof adopt !== "function" || !actorArchivePolicy()?.alwaysOn) return 0;
  const mark = `${MONSTER_CARDS_MOVED_KEY}/${room}`;
  let storage = null;
  try { storage = globalThis.localStorage ?? null; } catch { storage = null; }
  if (!storage || storage.getItem(mark)) return 0;
  const brought = Number(await adopt()) || 0;
  storage.setItem(mark, new Date().toISOString());
  return brought;
}

// ET-3 of the VTT (docs/STUDIO_5ETOOLS_LOCALE.md, contract 1.23, ET-D7 (a)): the copy of 5eTools on the VTT's server,
// { data, images, version, updatedAt }, its bases full addresses of the server with its key. In the GM's window of a
// host with the copy; null elsewhere (the table, a player, a host before 1.23, a server without copy, Node).
export async function fiveToolsSource() {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.fiveTools !== "function") return null;
  try {
    return fiveToolsSourceOf(await host.fiveTools());
  } catch {
    return null;
  }
}

// DG-3 of the VTT (docs/STUDIO_DATI_DI_GIOCO.md, contract 1.28, DG-D5 (b)): the copy of 5eTools of the VTT's server,
// managed from the centre «Dati»: { state, update, setSource }, the host's fiveToolsState, fiveToolsUpdate and
// fiveToolsSetSource. In the GM's window of a host of 1.28; null elsewhere (the table, a player, an older host, Node).
export function fiveToolsCopyManager() {
  const host = findHost();
  if (!host || hostContractError(host)) return null;
  if (typeof host.fiveToolsState !== "function" || typeof host.fiveToolsUpdate !== "function" || typeof host.fiveToolsSetSource !== "function") return null;
  return {
    state: () => host.fiveToolsState(),
    update: () => host.fiveToolsUpdate(),
    setSource: (source) => host.fiveToolsSetSource(source),
  };
}

// ET-4 of the VTT (docs/STUDIO_5ETOOLS_LOCALE.md, contract 1.24, ET-D8 (a)): the address a portrait is written with on
// a token. A picture of the VTT's copy of 5eTools is kept in the campaign by the host, and its address there
// (/files/<hash>) is written instead: the token never carries the copy's key, and the picture travels with the
// campaign. Any other address comes back as it is; so does every address outside the host or with a host before 1.24.
// Fails, with the host's reason, when the copy's picture cannot be kept.
export async function portraitAddress(url) {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.keepImage !== "function") return url;
  return host.keepImage(url);
}

// DG-5c of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG5-D9 (a), contract 1.33): the portraits of the monsters of
// «Dati» kept in the VTT's Raccolta, shared by the library's campaigns, so that they show in every campaign.
// portraitSharing: whether the host keeps them (the GM's window from 1.33). sharedPortrait: the address of the portrait
// in the Raccolta (/raccolta/files/<hash>), the host keeping it there as an entry named `name`; an address already
// there, and every address without the host's keeper, comes back as it is. Fails with the host's reason.
const SHARED_PORTRAIT = /^(?:https?:\/\/[^/]+)?\/raccolta\/files\/[0-9a-f]{64}$/;

export function portraitSharing() {
  const host = findHost();
  return !!host && !hostContractError(host) && typeof host.keepPortrait === "function";
}

export async function sharedPortrait(url, name = "") {
  if (!url || SHARED_PORTRAIT.test(String(url)) || !portraitSharing()) return url;
  return findHost().keepPortrait(url, String(name || ""));
}

// L2-3 of the VTT (docs/PIANO_FASE_5.md): the largest message between the pages of one window (LOCAL). The host keeps
// LOCAL in the window, with no limit: null. Outside a host (Node, a page without the VTT), Owlbear's 16 kB.
export function localMessageLimit() {
  const host = findHost();
  return host && !hostContractError(host) ? null : 16 * 1024;
}

// L2 of the VTT (docs/PIANO_FASE_5.md, contract 1.25, capability addressedMessages): a message of Take Initiative's to
// some players (by OBR.player.id) and/or the GM ({ players, gm }), which the server delivers to their windows alone;
// they hear it as OBR.broadcast.onMessage hears a broadcast. true when the host sent it; false without the capability,
// and the caller broadcasts as on Owlbear. Fails with the host's reason.
export async function sendTo(recipients, channel, data) {
  if (!hasCapability("addressedMessages")) return false;
  const host = findHost();
  if (!host || typeof host.sendTo !== "function") return false;
  const players = Array.isArray(recipients?.players) ? recipients.players.map(String).filter(Boolean) : [];
  await host.sendTo({ players, gm: recipients?.gm === true }, channel, data);
  return true;
}

export { mountImageRelink } from "./imageRelink.js";

// Dock requests a distinct command so a plugin predating hidden placement cannot place a visible monster.
export function monsterPlacementRequest(request) {
  if (request?.type !== "place" && request?.type !== "placeHidden") return null;
  const { key, at, type } = request;
  return {
    key: typeof key === "string" ? key : "",
    at: Number.isFinite(at?.x) && Number.isFinite(at?.y) ? { x: at.x, y: at.y } : null,
    visible: type === "place",
  };
}

// DG-5 of the VTT (docs/STUDIO_DATI_DI_GIOCO.md, DG5-D2 (a)): the picture of a token «Posa» makes for a monster without
// a portrait: the red circle with the initials, as the creatures of the VTT's dock.
export function monsterTokenImage(name = "") {
  const words = String(name).replace(/^\(\d+\)\s*/, "").split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? words.slice(0, 2).map((word) => [...word][0]).join("") : [...(words[0] || "?")].slice(0, 2).join("")).toUpperCase();
  const escaped = initials.replace(/[<>&"']/g, (char) => `&#${char.charCodeAt(0)};`);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><circle cx="128" cy="128" r="122" fill="#b91c1c" stroke="#fff" stroke-width="10"/>'
    + `<text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="96" font-weight="700" fill="#fff">${escaped}</text></svg>`;
  return { url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, width: 256, height: 256, mime: "image/svg+xml" };
}

// An editor ticket belongs only to this GM window. It never goes to the room,
// server, extension messages, URL payloads or browser storage.
const editorEvent = ticket => "take-initiative-vtt/editor/" + ticket;
export async function beginSheetEditor(initial, open) {
  if (!sheetLinks()) return null;
  const ticket = crypto.randomUUID();
  const target = window.top;
  let finish;
  const done = new Promise(resolve => {finish = resolve;});
  let timer;
  const claim = event => {
    clearTimeout(timer);
    event.detail.receive(structuredClone(initial),result => finish(structuredClone(result)));
  };
  const cancel = () => finish(null);
  target.addEventListener(editorEvent(ticket),claim,{once:true});
  window.addEventListener("pagehide",cancel,{once:true});
  try {
    timer = setTimeout(cancel,30000);
    await open(ticket);
    return await done;
  } finally {
    clearTimeout(timer);
    target.removeEventListener(editorEvent(ticket),claim);
    window.removeEventListener("pagehide",cancel);
  }
}

export function claimSheetEditor(ticket) {
  if (!sheetLinks() || !ticket) return null;
  let session = null;
  window.top.dispatchEvent(new CustomEvent(editorEvent(ticket),{detail:{
    receive(initial,finish) {
      session = {initial,finish};
      window.addEventListener("pagehide",()=>finish(null),{once:true});
    },
  }}));
  return session;
}


export async function catalogueToken(id,name) {
  const host=findHost();
  if (!sheetLinks() || !host?.catalogueToken) throw Error("Catalogazione non disponibile.");
  return host.catalogueToken(id,name);
}
