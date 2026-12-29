// Owlbear Rodeo's implementation of Take Initiative's platform layer ("#platform", package.json "imports"; lotto L0 of
// the VTT's docs/STUDIO_VTT.md). Owlbear is the host the plugin was written for: none of the extra capabilities exists
// here, and the plugin keeps its own compensations. The "vtt" condition picks src/platform/vtt/index.js instead; the
// two must keep the same exports (mirror rule in AGENTS.md, checked by test/platformContract.test.js).
import { normalizeCapabilities } from "../capabilityNames.js";

export const platformName = "obr";

export function privateMap() { return null; }

// Only this GM's profile in this room. Nothing is written to Owlbear metadata.
export async function adventureArchive(room, player) {
  if (!room || !player) throw Error("Stanza o profilo GM non disponibile.");
  const { openLocalArchive } = await import("./adventureArchive.js");
  return openLocalArchive(room, player);
}

const CAPABILITIES = normalizeCapabilities({});

export function capabilities() {
  return CAPABILITIES;
}

export function hasCapability(name) {
  return CAPABILITIES[name] === true;
}

// TD-1 of the VTT (docs/STUDIO_TIRADADI.md): the dice of the host's server. Owlbear has none: the roller's browser draws
// the values, as before (diceServiceCore.js).
export function serverDice() {
  return null;
}

// TD-9 of the VTT: Owlbear has no window over its map that lets the clicks through; the dice stay in the tray.
export function diceBoard() {
  return null;
}

// AN-1 of the VTT (docs/STUDIO_ANIMAZIONI_INCANTESIMI.md): Owlbear has no common clock; each client plays the animations
// from when it draws them, as before.
export function hostClock() {
  return null;
}

// LA-D45: Owlbear has no private VTT asset catalog.
export function placedMonsterText() {
  return null;
}

// AN-4: no token reaction, shake or playback clock here. Loops use their ordinary timed fade.
export function hostAnimation() {
  return null;
}

// TD-D14 of the VTT: on Owlbear the play mode is the room profile of Take Initiative's options.
export function campaignMode() {
  return null;
}

export function onCampaignModeChange() {
  return () => {};
}

// TD-4 of the VTT: Owlbear has no table screen and no roll sent to it (an account watching sees what a player sees).
export function canRollToTable() {
  return false;
}

export function tableScreen() {
  return null;
}

// TD-17 of the VTT: no table's window on Owlbear to wait for.
export function tableOpen() {
  return null;
}

export function onTableOpenChange() {
  return () => {};
}

// Lot F3-6 of the VTT: where the pictures of the items came from, for the data Take Initiative keys by a picture's
// address. On Owlbear the addresses are the ones the data were written with: nothing to move.
export async function imageSources() {
  return null;
}

// F3-D9 of the VTT: the animations kept by the host ahead of play. On Owlbear the browser reads them from JB2A's
// server as they are needed: nothing to keep.
export async function cacheAnimations() {
  return null;
}

// F3-D10 of the VTT: Take Initiative's latest action offered to the host's Ctrl+Z. On Owlbear Ctrl+Z never reaches the
// plugin, and its undo is Alt+Z: nobody takes the offer.
export function offerUndo() {
  return false;
}

// UR-11 and UR-12 of the VTT: on Owlbear Take Initiative keeps its own options; there is no host panel.
export function hasHostOptions() {
  return false;
}

export function openHostOptions() {
  return false;
}

export function offerHostOptions() {
  return false;
}

export function offerHostSettings() {
  return false;
}

// UR-2 of the VTT (UR-D8 (a)): the words that name the platform's own things. Owlbear keeps its own names.
export const words = Object.freeze({
  localScope: "Questo browser",
  textMissing: "Il testo non è in questo browser",
  ownerNotChanged: (name) => `${name} è assegnato, ma Owlbear non ha cambiato il proprietario del token: usa il menu Owner di Owlbear.`,
  ownOnlyHint: "Per far muovere a ogni giocatore solo il proprio token, accendi «Update» e «Owner Only» nella sezione Character dei permessi dei giocatori di Owlbear.",
});

// UR-6 of the VTT: Owlbear's undo never reaches Take Initiative: the column keeps «Annulla (Take Initiative)».
export function canOfferUndo() {
  return false;
}

// UI-6 of the VTT: a window dragged live by its page. Owlbear moves a popover only when the plugin opens it again: the
// pages keep their HTML5 drag, and the popover moves at the end of it.
export function canDragWindow() {
  return false;
}

export function dragWindow() {
  return false;
}

// UI-10 of the VTT: the host's tab over a window. Owlbear has none, and moves its popovers by the pages' HTML5 drag.
export function claimWindowDrag() {
  return false;
}

// MP-3 of the VTT: the floors of a scene, for the absolute height. Owlbear has no floors: every token is on one ground
// at height 0, and its elevation is its height, as before.
export function floors() {
  return null;
}

export function onFloorsChange() {
  return () => {};
}

// UI-16 of the VTT: what the GM may copy. On Owlbear Ctrl+C and Ctrl+V stay Owlbear's own, which copy everything, PCs
// included: a declared difference between the two versions (D6 of the VTT's docs/STUDIO_VTT.md). Nobody takes the rule.
export function offerCopyRule() {
  return false;
}

// FQ-1 of the VTT: Owlbear has no button on a token that the hand can click. The elevation stays in the «Quota» item of
// the context menu, in both versions: a declared difference (FQ-D1 (a) of the VTT's docs/STUDIO_FRECCETTE_QUOTA.md,
// approved on 04/12/2026). Nobody takes the buttons.
export function offerItemButtons() {
  return false;
}

export function itemCompassAvailable() { return false; }
export function fallPending() { return false; }

// SB-0 of the VTT: Owlbear's middle button moves the view and never reaches an extension. A monster's stat block opens
// from the «Statblock» item of the token's context menu, in both versions: a declared difference (SB-D5 (b) of the VTT's
// docs/STUDIO_STATBLOCK_CLIC_CENTRALE.md, approved on 05/12/2026). Nobody takes the answer.
export function offerItemInspect() {
  return false;
}

// SB-5 of the VTT: a window that follows a token is the VTT's (SB-D11 (a)); on Owlbear the stat block opens from the
// token's menu where Take Initiative puts it.
export function keepWindowBesideItem() {
  return false;
}

// L4-1 of the VTT: Owlbear does not tell where its popovers are, which is in front, nor raises one; Take Initiative keeps
// its own ways there (docs/STUDIO_ORDINE_RIQUADRI.md).
// GG-18 of the VTT (contract 1.45): Owlbear has one size per popover; the tracker's view is not told.
export function windowView() {
  return {};
}

// Owlbear already uses the size requested by the page.
export function fixedWindowSize() {
  return {};
}

// GG-19 of the VTT (contract 1.46): Owlbear's popovers have the size Take Initiative asks; the tracker keeps its fixed
// layout there.
export function windowFit() {
  return {};
}

export function fitTrackerPage() {
  return false;
}

export function windowState() {
  return null;
}

export function onWindowChange() {
  return () => {};
}

export function raiseWindow() {
  return false;
}

// L9-2 of the VTT: Owlbear gives no measures of its own; the probes measure from outside, as before.
export async function hostMeasures() {
  return null;
}

// L6-0 of the VTT: Owlbear draws only items. HP bars, labels and pills stay the items Take Initiative writes, in this
// version: a declared difference (F5-D27 (a) of the VTT's docs/PIANO_FASE_5.md, approved on 11/12/2026).
export function offerDecorations() {
  return false;
}

// VFX-D1 / VFX-D2 of the VTT: Owlbear has no portrait-look primitive (D6 declared difference).
export function offerTokenLooks() {
  return false;
}

// FV-8 of the VTT: Owlbear has no dynamic vision; nothing takes the senses (tokenSenses.js does not mount there).
export function offerSenses() {
  return false;
}

// L10-2 of the VTT: Owlbear draws no zone's effects; the zones stay as they are (D6, EV-D12).
export function setZoneEffects() {
  return false;
}

// FV-10 of the VTT: Owlbear knows no walls nor lights for the rules; every answer is "unknown" and Take Initiative
// proposes as it always did (D6, EV-D12).
const UNKNOWN_SEEING = Object.freeze({ sees: "unknown", obscured: "unknown", light: "unknown" });
const UNKNOWN_COVER = Object.freeze({ grade: "unknown", method: "dmg" });
export const spatial = Object.freeze({
  lineOfSight: () => "unknown",
  lineOfEffect: () => "unknown",
  cover: () => UNKNOWN_COVER,
  lightLevelAt: () => "unknown",
  canSee: () => UNKNOWN_SEEING,
  clipCells: () => null,
  path: () => null,
  zoneHolds: () => null,
});

// L5-3 of the VTT: nobody on Owlbear listens to the fight's events.
export function reportGameEvent() {
  return false;
}

// AU-D4 / EV-D11: the sound desk belongs to the VTT. No cue buttons, audio or new broadcasts on Owlbear.
export function stageDesk() {
  return null;
}

// SB-4 of the VTT: the same difference, for the preview held under the middle button (SB-D7).
export function offerItemPeek() {
  return false;
}

// ME-3 of the VTT: floors, links and transfers are the VTT's. On Owlbear there is no host to offer a service to, and
// no transfer to hear.
export function provide() {
  return false;
}

export function onTransfer() {
  return () => {};
}

// ME-7 of the VTT: what holds under a token, and a fall proposed to the GM. Owlbear has no floors: nothing to ask.
export function supportBelow() {
  return null;
}

export function proposeFall() {
  return false;
}

// ME-8 of the VTT: the floor of reference of a flyer, and the transfer to it. Owlbear has no floors.
export function floorAt() {
  return null;
}

export function requestTransfer() {
  return false;
}

// ET-3 of the VTT: the copy of 5eTools on the VTT's server. Owlbear has none: Take Initiative reads the addresses the GM
// wrote in the options, as before.
export async function fiveToolsSource() {
  return null;
}

// DG-3 of the VTT: the copy of 5eTools of the VTT's server, managed from the centre «Dati». Owlbear has none: the
// centre shows only the addresses of this browser (Dati → Fonti → 5eTools).
export function fiveToolsCopyManager() {
  return null;
}

// ET-4 of the VTT: the address a portrait is written with on a token. On Owlbear, the address as it is.
export async function portraitAddress(url) {
  return url;
}

// DG-5c of the VTT: the portraits of «Dati» kept in the VTT's Raccolta. On Owlbear no Raccolta: the address as it is.
export function portraitSharing() {
  return false;
}

export async function sharedPortrait(url) {
  return url;
}

// DG-0 of the VTT (docs/STUDIO_DATI_DI_GIOCO.md, DG-D6 (a)): how the actor archive is used. On Owlbear null: the
// browser's switch decides, and the archive server and the library are the GM's own, as before.
export function actorArchivePolicy() {
  return null;
}

// DG-0 of the VTT: the monsters' cards of the browser's old copy brought into the archive. Owlbear keeps that copy as it
// is: nothing to bring.
export async function bringLocalMonsterCards() {
  return 0;
}

// L2-3 of the VTT: the largest message between the pages of one window (LOCAL). Owlbear's broadcast refuses one over
// 16 kB: the plugin sends larger ones in chunks.
export function localMessageLimit() {
  return 16 * 1024;
}

// L2 of the VTT: a message to some players or to the GM alone. Owlbear has no recipients: the caller broadcasts as
// before, and each page keeps what is its own.
export async function sendTo() {
  return false;
}

// The Owlbear host never requests a relink of a stored VTT image.
export function mountImageRelink() {
  return () => {};
}

// L1b of the VTT (F5-D11): where Take Initiative's stores keep their records. On Owlbear, the browser's IndexedDB.
// The local IDB transaction already serializes tabs. There is no host service to offer.
export function sheetLinks() { return false; }
export async function watchSheetArchive() { return () => {}; }

export function recordDatabase() {
  return globalThis.indexedDB;
}

// Owlbear has no Dock and provide() does not install its monster service.
export function monsterPlacementRequest() {
  return null;
}

// DG-5 of the VTT (docs/STUDIO_DATI_DI_GIOCO.md, DG5-D2 (a)): the picture of a token «Posa» makes for a monster without
// a portrait. Owlbear does not take a picture written in the page: Take Initiative's own.
export function monsterTokenImage() {
  return { url: new URL("/tokens/monster.svg", String(globalThis.location?.origin || "http://localhost")).href, width: 256, height: 256, mime: "image/svg+xml" };
}

// No host-initiated editor on Owlbear. It opens the local editor directly.
export async function beginSheetEditor() { return null; }
export function claimSheetEditor() { return null; }


export async function catalogueToken() { return null; }
