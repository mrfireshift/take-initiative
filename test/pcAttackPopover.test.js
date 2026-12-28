import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { FakeNode, textOf } from "../test-support/fakeBossActionsDom.js";

const META = "com.thebigpicture.initiative/meta";
const sheetOpened = [];
const sdk = { onReady() {}, broadcast: { onMessage: () => () => {}, sendMessage: async () => {} }, scene: { items: { getItems: async () => [] } },
  popover: { close: async () => {}, open: async (options) => { sheetOpened.push(options); } } };
mock.module("@owlbear-rodeo/sdk", { exports: { default: sdk, buildLabel() {}, buildImage() {}, buildPath() {}, buildShape() {}, buildText() {}, Command: class {} } });
const { bootPcAttack, defaultCantripId, resultSummary, areaSummary } = await import("../src/pc-attack.js");
const { sanitizeQuickAction } = await import("../src/quickActionsCore.js");
const { pcAttackPickerEntries } = await import("../src/pcAttackPickerCore.js");
const { spellbookActiveSpellIds, spellbookAttackAction } = await import("../src/spellbookCatalog.js");
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));
// The line under the picker, whose short parts keep their words together with no-break spaces.
// Above the damage, the attack's figures; under the picker, only the name when the picker does not say it.
const facts = (f) => f.$("pc-attack-facts").textContent.replaceAll("\u00a0", " ");
const nameLine = (f) => f.$("pc-attack-subtitle").textContent.replaceAll("\u00a0", " ");

const IDS = ["pc-attack-hp-options", "pc-attack-reaction", "pc-attack-turn", "pc-attack-picker-search", "pc-attack-minimize", "pc-attack-picker-dropdown", "pc-attack-picker-dropdown-button", "pc-attack-picker-menu", "pc-attack-use-selected-row", "pc-attack-title", "pc-attack-subtitle", "pc-attack-facts", "pc-attack-close", "pc-attack-form", "pc-attack-target", "pc-attack-target-hint", "pc-attack-target-note",
  "pc-attack-outcomes", "pc-attack-damage", "pc-attack-defenses", "pc-attack-total", "pc-attack-apply", "pc-attack-status", "pc-attack-undo",
  "pc-attack-extras-section", "pc-attack-riders", "pc-attack-extras", "pc-attack-add-extra", "pc-attack-cantrip-row", "pc-attack-cantrip",
  "pc-attack-cantrip-note", "pc-attack-extras-caption", "pc-attack-woven", "pc-attack-activations", "pc-attack-activations-caption",
  "pc-attack-palm", "pc-attack-palm-note", "pc-attack-palm-outcomes", "pc-attack-palm-amount", "pc-attack-palm-apply",
  "pc-attack-mode", "pc-attack-outcome-block", "pc-attack-target-caption", "pc-attack-area", "pc-attack-area-list",
  "pc-attack-area-propose", "pc-attack-area-all-failed", "pc-attack-area-all-passed", "pc-attack-picker", "pc-attack-picker-tabs", "pc-attack-picker-select",
  "pc-attack-auto-open-row", "pc-attack-auto-open", "pc-attack-attack-view", "pc-attack-launch", "pc-attack-caster", "pc-attack-follow", "pc-attack-picker-list",
  "pc-attack-launch-button", "pc-attack-spell-details", "pc-attack-spell-details-body", "pc-attack-use-selected",
  "pc-attack-grapple", "pc-attack-maneuver", "pc-attack-maneuver-target", "pc-attack-maneuver-hint", "pc-attack-maneuver-effects", "pc-attack-maneuver-contest",
  "pc-attack-maneuver-outcomes", "pc-attack-maneuver-note", "pc-attack-multiattack", "pc-attack-monster-note", "pc-attack-auto-open-monsters", "pc-attack-mode-caption", "pc-attack-picker-caption", "pc-attack-target-dropdown", "pc-attack-target-button", "pc-attack-target-menu", "pc-attack-maneuver-button", "pc-attack-maneuver-menu", "pc-attack-spell-controls", "pc-attack-more", "pc-attack-more-menu",
  "pc-attack-turn-action", "pc-attack-help-mode-row", "pc-attack-help-modes", "pc-attack-help-target-row", "pc-attack-help-caption", "pc-attack-help-dropdown",
  "pc-attack-help-button", "pc-attack-help-menu", "pc-attack-hide-row", "pc-attack-hide-stealth",
  "pc-attack-ready-mode-row", "pc-attack-ready-modes", "pc-attack-ready-spell-row", "pc-attack-ready-spell", "pc-attack-ready-slot-row", "pc-attack-ready-slot"];
const BUTTONS = new Set(["pc-attack-target-button", "pc-attack-maneuver-button", "pc-attack-help-button", "pc-attack-more", "pc-attack-close", "pc-attack-apply", "pc-attack-launch-button", "pc-attack-use-selected", "pc-attack-undo", "pc-attack-add-extra", "pc-attack-palm-apply",
  "pc-attack-area-propose", "pc-attack-area-all-failed", "pc-attack-area-all-passed"]);
function createDocument() {
  const doc = {
    listeners: {},
    createElement: (tag) => new FakeNode(doc, tag),
    getElementById: (id) => doc.root.querySelector("#" + id),
    addEventListener(type, callback) { (doc.listeners[type] ||= []).push(callback); },
  };
  doc.root = new FakeNode(doc, "body"); doc.body = doc.root;
  for (const id of IDS) {
    const node = new FakeNode(doc, ["pc-attack-target", "pc-attack-cantrip", "pc-attack-mode", "pc-attack-picker-select", "pc-attack-maneuver-target", "pc-attack-ready-spell", "pc-attack-ready-slot"].includes(id) ? "select" : BUTTONS.has(id) ? "button"
      : ["pc-attack-auto-open", "pc-attack-auto-open-monsters", "pc-attack-picker-search", "pc-attack-hide-stealth"].includes(id) ? "input" : id === "pc-attack-spell-details" ? "details" : "div");
    node.id = id; doc.root.appendChild(node);
  }
  return doc;
}

const sword = sanitizeQuickAction({ id: "holy-sword", label: "Spada sacra", kind: "attack", range: "melee",
  components: [{ type: "slashing", formula: "1d8+3" }, { type: "radiant", formula: "2d8" }] });

// actions: the actor's quick actions, for the picker (the runtime then loads the one asked for, like pcAttackExecution).
function fixture({ defenses = null, attacker = {}, turnState = null, action = sword, nearby = () => [], actions = null, card = null, featureState = null, featureRuntime, placeArea, withTurnControls=false, withPrompt=false, actionId = "holy-sword", confirm, broadcast, autoOpenOption, autoOpenMonstersOption, metas = {}, openTracker, statblockText } = {}) {
  const documentRef = createDocument();
  if(withTurnControls) for(const id of ["monk-options","monk-mode","monk-mode-label","monk-ability","monk-note"]){
    const control=documentRef.createElement(["monk-mode","monk-ability"].includes(id)?"select":"div");
    control.id=id;documentRef.root.appendChild(control);
  }
  if(withPrompt) {
    const prompt=documentRef.createElement("div");
    prompt.id="pc-attack-reaction-prompt";
    documentRef.root.appendChild(prompt);
  }
  const creature = (id, name, hp, extra = {}) => ({ id, name, type: "IMAGE", layer: "CHARACTER", metadata: { [META]: { hp, hpMax: hp, inInitiative: true, ...extra } } });
  // metas: more metadata for the ghoul and the imp (their cards, for the off-turn actions).
  const items = [creature("aria", "Aria", 40, attacker), creature("ghoul", "Ghoul", 30, { ...(defenses ? { initiativeCard: { damageDefenses: defenses } } : {}), ...metas.ghoul }),
    creature("imp", "Imp", 10, metas.imp || {})];
  const listeners = { player: new Set(), items: new Set(), metadata: new Set() };
  const subscribe = (set, listener) => { set.add(listener); return () => set.delete(listener); };
  let selection = [];
  const calls = [], undoCalls = [], nearbyCalls = [], loads = [], sources = [], closed = [];
  const api = {
    player: { getRole: async () => "GM", getSelection: async () => selection, onChange: (listener) => subscribe(listeners.player, listener) },
    scene: { getMetadata:async()=>({"com.thebigpicture.initiative/state":turnState}), isReady: async () => true, onReadyChange: () => () => {}, onMetadataChange: (listener) => subscribe(listeners.metadata, listener),
      items: { getItems: async (ids) => Array.isArray(ids) ? items.filter((item) => ids.includes(item.id)) : items, onChange: (listener) => subscribe(listeners.items, listener) } },
    popover: { close: async (id) => { closed.push(id); } },
    ...(broadcast ? { broadcast } : {}),
  };
  const runtime = {
    getPcAttackPresentation: async (sourceId, asked) => {
      loads.push(asked); sources.push(sourceId);
      const attackerItem = items.find((item) => item.id === sourceId) || items[0];
      if (!actions && !card) return { item: attackerItem, action, targets: items.filter((item) => item !== attackerItem), turnState, sceneIdentity: "scene-A" };
      const picker = pcAttackPickerEntries(card || actions);
      const list = card ? card.quickActions || [] : actions;
      // Without an action asked for, like the runtime: an attack of the picker, else none (an actor with spells only).
      const chosen = list.find((entry) => entry.id === asked)
        || (asked ? null : list.find((entry) => picker.some((item) => item.mode === "attack" && item.actionId === entry.id))) || null;
      return { item: items[0], action: chosen, actionId: chosen?.id || "", picker, featureState, targets: items.slice(1), turnState, sceneIdentity: "scene-A" };
    },
    endQuiveringPalm: async (request) => {
      calls.push({ palm: request });
      return { historyEntryId: `entry-${calls.length}`, undoAvailable: true, warnings: [], outcome: request.outcome, quiveringPalm: true,
        target: { id: request.targetId, name: "Ghoul" }, hpChange: { before: 30, after: 0, hpMax: 30 } };
    },
    getPcAttackNearby: async (request) => { nearbyCalls.push(request); return nearby(request); },
    executePcManeuver: async (request) => {
      calls.push({ maneuver: request });
      return { historyEntryId: `entry-${calls.length}`, undoAvailable: true, warnings: [], target: { id: request.targetId, name: "Ghoul" },
        maneuver: { kind: request.kind, outcome: request.outcome, ...(request.effect ? { effect: request.effect } : {}) },
        ...(request.effect === "push" && request.outcome === "success" ? { manualText: "Sposta Ghoul di 1,5 m lontano da Aria sulla mappa." } : {}) };
    },
    // Preparare → Un incantesimo (after lot T6e): the hold in one command, as the runtime answers it.
    executePcReadiedSpell: async (request) => {
      calls.push({ readiedSpell: request });
      return { historyEntryId: `entry-${calls.length}`, undoAvailable: true, warnings: [],
        hold: { instanceId: "hold-1", spellId: request.spellId, name: "Benedizione", ...(request.slotLevel ? { slotLevel: request.slotLevel } : {}) },
        spent: request.castWithoutSlot ? "" : `slot di ${request.slotLevel}° livello` };
    },
    // Lot T4b: a movement without opportunity attacks granted by a feature.
    executePcNoOpportunity: async (request) => {
      calls.push({ noOpportunity: request });
      return { historyEntryId: `entry-${calls.length}`, undoAvailable: true, warnings: [], target: { id: request.sourceId, name: "Aria" },
        turnAction: { kind: "no-opportunity", movers: ["Aria"], reaction: true, via: { featureId: request.via, name: "Schermagliatore" } } };
    },
    executePcTurnAction: async (request) => {
      calls.push({ turnAction: request });
      // The pill's bearer: the creature helped, else the actor.
      const holder = items.find((item) => item.id === (request.kind === "help" ? request.targetId : request.sourceId));
      return { historyEntryId: `entry-${calls.length}`, undoAvailable: true, warnings: [], target: { id: holder?.id || request.sourceId, name: holder?.name || "Aria" },
        turnAction: { kind: request.kind, ...(request.kind === "dash" ? { dashes: 1 } : {}), ...(request.mode ? { mode: request.mode } : {}),
          ...(Number.isFinite(request.stealth) ? { stealth: request.stealth } : {}) } };
    },
    endPcGrapple: async (request) => {
      calls.push({ grappleEnd: request });
      return { historyEntryId: `entry-${calls.length}`, undoAvailable: true, warnings: [], target: { id: request.grappledId, name: "Ghoul" },
        maneuver: { kind: "grapple-end", outcome: request.outcome, grapplerName: "Aria", grappledName: request.grappledId === "aria" ? "Aria" : "Ghoul" } };
    },
    executePcAttackArea: async (request) => {
      calls.push({ area: request });
      return { historyEntryId: `entry-${calls.length}`, undoAvailable: true, warnings: [], area: true,
        rows: request.members.map((member) => ({ id: member.targetId, name: member.targetId === "ghoul" ? "Ghoul" : "Imp", outcome: member.outcome,
          damage: member.outcome === "failed" ? 6 : 0, before: 30, after: member.outcome === "failed" ? 24 : 30 })) };
    },
    executePcAttack: async (request) => {
      calls.push(request);
      return { historyEntryId: `entry-${calls.length}`, undoAvailable: true, warnings: [], outcome: request.outcome, target: { id: request.targetId, name: "Ghoul" },
        damageComponents: [{ amount: 17 }], hpChange: { before: 30, after: 13, hpMax: 30 } };
    },
  };
  const controller = bootPcAttack(documentRef, { api, runtime, sourceId: "aria", actionId, confirm, autoOpenOption, autoOpenMonstersOption, featureRuntime, placeArea, openTracker, statblockText, launchAckTimeoutMs: 40, schedule: (callback) => setTimeout(callback, 0),
    undo: async (entryId) => { undoCalls.push(entryId); return { ok: true }; } });
  const $ = (id) => documentRef.getElementById(id);
  // keydown: a key pressed in the console, its target the element focused (or the one given).
  const keydown = async (key, target = documentRef.activeElement) => {
    for (const callback of documentRef.listeners.keydown || []) await callback({ key, target, preventDefault() {} });
    await tick();
  };
  return { $, controller, calls, undoCalls, nearbyCalls, loads, sources, closed, runtime, items, documentRef, keydown, api,
    // The turn moves on in the scene: the next presentation reads it.
    turn: async (next) => { turnState = next; for (const listener of listeners.metadata) listener({ "com.thebigpicture.initiative/state": next }); await tick(); await tick(); },
    select: async (ids) => { selection = ids; for (const listener of listeners.player) listener({ selection: ids }); await tick(); },
    // Something changed on the tokens: the console reads them again.
    itemsChanged: async () => { for (const listener of listeners.items) listener(items); await tick(); await tick(); await tick(); },
    outcome: (value) => $("pc-attack-outcomes").querySelector(`[data-outcome="${value}"]`),
    inputs: () => $("pc-attack-damage").querySelectorAll("input"),
    demote: async()=>{for(const listener of listeners.player) listener({role:"PLAYER"});await tick();},
    listenerCount: () => listeners.player.size + listeners.items.size };
}
async function typeAmounts(f, values) {
  for (const [index, input] of f.inputs().entries()) { input.value = values[index]; await input.emit("input"); }
}

test("the console shows the attack and asks for a target first", async () => {
  const f = fixture(); await f.controller.ready; await tick();
  assert.equal(f.$("pc-attack-form").hidden, false);
  assert.equal(f.$("pc-attack-title").textContent, "Aria");
  assert.deepEqual([textOf(f.$("pc-attack-subtitle")).trim(), facts(f)], ["Spada sacra Mischia", ""], "no menu: unified weapon identity strip with name and range");
  assert.match(textOf(f.$("pc-attack-damage")), /taglienti .*1d8\+3 .*radiosi .*2d8/i);
  assert.equal(f.$("pc-attack-apply").disabled, true);
  assert.equal(f.$("pc-attack-total").textContent, "Scegli il bersaglio.");
  assert.equal(f.$("pc-attack-target-hint").hidden, true, "nothing selected is the normal start: the fixed row asks, once");
  assert.equal(f.$("pc-attack-target").children[0].textContent, "—");
  await f.select(["ghoul", "imp"]);
  assert.match(f.$("pc-attack-target-hint").textContent, /Più token selezionati/, "what is wrong with the selection is still said");
  assert.equal(f.$("pc-attack-target-hint").hidden, false);
});

test("map selection updates the target even after choosing the outcome", async () => {
  const f = fixture(); await f.controller.ready;
  await f.select(["ghoul"]);
  assert.equal(f.$("pc-attack-target").value, "ghoul");
  await f.select(["aria"]);
  assert.equal(f.controller.getDraft().targetId, "ghoul", "selecting the attacker never becomes the target");
  await f.outcome("hit").click();
  await f.select(["imp"]);
  assert.equal(f.controller.getDraft().targetId, "imp");
  assert.equal(f.controller.getDraft().outcome, "hit");
  await f.select(["ghoul","imp"]);
  await f.select([]);
  assert.equal(f.controller.getDraft().targetId, "imp", "a change requires a single eligible target");
});

test("cambiare bersaglio conserva i danni e ricalcola le difese prima di registrare", async () => {
  const defenses = { resistances: ["slashing"], immunities: [], vulnerabilities: [] };
  const f = fixture({ defenses, metas: { imp: { initiativeCard: { damageDefenses: defenses } } } });
  await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  await typeAmounts(f, ["8", "2"]);
  const field = f.inputs()[0];
  await f.$("pc-attack-defenses").querySelector("button").click();
  assert.match(textOf(f.$("pc-attack-total")), /10 danni · PF 30 → 20/);
  await f.select(["imp"]);
  assert.equal(f.$("pc-attack-target").value, "imp");
  assert.equal(f.inputs()[0], field);
  assert.match(textOf(f.$("pc-attack-total")), /6 danni · PF 10 → 4/);
  await f.$("pc-attack-apply").click(); await tick();
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].targetId, "imp");
  assert.equal(f.calls[0].outcome, "hit");
  assert.deepEqual(f.calls[0].componentAmounts, { c1: 8, c2: 2 });
  assert.deepEqual(f.calls[0].ignoredDefenses, []);
});

test("rileggere la stessa selezione non annulla la scelta manuale del bersaglio", async () => {
  const f = fixture(); await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("critical").click();
  const target = f.$("pc-attack-target");
  target.value = "imp"; await target.emit("change");
  await f.select(["ghoul"]);
  assert.equal(f.controller.getDraft().targetId, "imp");
  await f.select([]);
  await f.select(["ghoul"]);
  assert.equal(f.controller.getDraft().targetId, "ghoul");
  assert.equal(f.controller.getDraft().outcome, "critical");
});

test("selection updates never rebuild the outcome buttons or the amount fields (no lost click, no lost caret)", async () => {
  const f = fixture(); await f.controller.ready;
  await f.select(["ghoul"]);
  const button = f.outcome("critical"), [field] = f.inputs();
  await f.select(["imp"]);
  await f.select([]);
  assert.equal(f.outcome("critical"), button);
  assert.equal(f.inputs()[0], field);
  assert.equal(f.controller.getDraft().targetId, "imp", "a pristine draft still follows the selection");
});

test("hit with defenses: preview, ignore a defense, register, then a fresh attack on the same target", async () => {
  const defenses = { resistances: ["slashing"], immunities: [], vulnerabilities: [] };
  const f = fixture({ defenses }); await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  await typeAmounts(f, ["8", "9"]);
  assert.match(textOf(f.$("pc-attack-total")), /13 danni · PF 30 → 17/);
  const chip = f.$("pc-attack-defenses").querySelector("button");
  assert.equal(chip.textContent, "Res. taglienti: 8 → 4", "what it did to the damage typed");
  await chip.click();
  assert.match(textOf(f.$("pc-attack-total")), /17 danni · PF 30 → 13/);
  assert.equal(f.$("pc-attack-defenses").querySelector("button").textContent, "Res. taglienti", "ignored: nothing to count");
  assert.equal(f.$("pc-attack-apply").disabled, false);
  await f.$("pc-attack-apply").click(); await tick();
  const request = f.calls[0];
  assert.deepEqual([request.sourceId, request.actionId, request.targetId, request.outcome], ["aria", "holy-sword", "ghoul", "hit"]);
  assert.deepEqual(request.componentAmounts, { c1: 8, c2: 9 });
  assert.deepEqual(request.ignoredDefenses, ["slashing"]);
  assert.deepEqual(request.expectedDefenses, { immunities: [], resistances: ["slashing"], vulnerabilities: [] });
  assert.deepEqual(request.expectedAction, sword);
  assert.match(f.$("pc-attack-status").textContent, /Colpito, 17 danni a Ghoul\. PF 30 → 13\./);
  assert.equal(f.$("pc-attack-undo").hidden, false);
  const draft = f.controller.getDraft();
  assert.deepEqual([draft.targetId, draft.outcome, draft.amounts.c1], ["ghoul", "", ""], "ready for the next attack");
  assert.notEqual(draft.attackInstanceId, request.attackInstanceId);
  await f.$("pc-attack-undo").click(); await tick();
  assert.deepEqual(f.undoCalls, ["entry-1"]);
  assert.equal(f.$("pc-attack-undo").hidden, true);
});

test("a miss needs no damage and disables the amounts", async () => {
  const f = fixture(); await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("miss").click();
  assert.equal(f.inputs().every((input) => input.disabled), true);
  assert.equal(f.$("pc-attack-apply").disabled, false);
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual(f.calls[0].componentAmounts, {});
  assert.equal(resultSummary({ outcome: "miss", target: { name: "Ghoul" } }), "Registrato: Mancato su Ghoul.");
});

test("closing removes the live subscriptions", async () => {
  const f = fixture(); await f.controller.ready;
  assert.equal(f.listenerCount() > 0, true);
  await f.$("pc-attack-close").click();
  assert.equal(f.listenerCount(), 0);
});

const rogueCard = { initiativeCard: { characterBuild: [{ classId: "ladro", level: 5 }] } };
const ownTurn = { round: 1, order: ["aria", "ghoul", "imp"], current: 0 };
const riderRow = (f, id) => f.$("pc-attack-riders").querySelector(`[data-rider-id="${id}"]`);
const riderField = (row, name) => row.querySelector(`[data-rider-field="${name}"]`);

test("extras appear on a hit: the attacker's riders with dice (doubled on a critical) and components added on the fly", async () => {
  const f = fixture({ attacker: rogueCard, turnState: ownTurn }); await f.controller.ready;
  await f.select(["ghoul"]);
  assert.equal(f.$("pc-attack-extras-section").hidden, true, "no extras before a hit");
  await f.outcome("hit").click();
  assert.equal(f.$("pc-attack-extras-section").hidden, false);
  const row = riderRow(f, "ladro-attacco-furtivo");
  assert.match(textOf(row), /Attacco Furtivo/);
  assert.equal(riderField(row, "dice").textContent, "3d6");
  assert.equal(riderField(row, "amount").hidden, true);
  await f.outcome("critical").click();
  assert.equal(riderField(row, "dice").textContent, "3d6 · critico 6d6");
  const toggle = riderField(row, "on"); toggle.checked = true; await toggle.emit("change");
  assert.equal(riderField(row, "amount").hidden, false);
  await typeAmounts(f, ["16", "18"]);
  const amount = riderField(row, "amount"); amount.value = "21"; await amount.emit("input");
  await f.$("pc-attack-add-extra").click();
  const extra = f.$("pc-attack-extras").querySelector("[data-extra-index=\"0\"]");
  const extraField = (name) => extra.querySelector(`[data-extra-field="${name}"]`);
  const [type, extraAmount, label] = ["type", "amount", "label"].map(extraField);
  assert.equal(f.$("pc-attack-apply").disabled, true, "an extra without type blocks the commit");
  type.value = "thunder"; await type.emit("change");
  extraAmount.value = "4"; await extraAmount.emit("input");
  label.value = "Lama Roboante"; await label.emit("input");
  assert.match(textOf(f.$("pc-attack-total")), /59 danni/);
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual(f.calls[0].riders, [{ id: "ladro-attacco-furtivo", type: "slashing", amount: 21 }]);
  assert.deepEqual(f.calls[0].extras, [{ type: "thunder", amount: 4, label: "Lama Roboante" }]);
  // After the commit: the summary, and a clean draft for the next attack.
  assert.match(f.$("pc-attack-status").textContent, /^Registrato: Critico/);
  const fresh = riderRow(f, "ladro-attacco-furtivo");
  assert.deepEqual([riderField(fresh, "on").checked, riderField(fresh, "amount").value], [false, ""]);
  assert.equal(f.$("pc-attack-extras").children.length, 0);
  assert.equal(resultSummary({ outcome: "hit", target: { name: "Ghoul" }, damageComponents: [{ amount: 24 }], hpChange: { before: 30, after: 6 },
    riders: [{ name: "Attacco Furtivo" }], extras: [{ label: "Lama Roboante" }, { typeLabel: "fuoco" }] }),
    "Registrato: Colpito, 24 danni a Ghoul. PF 30 → 6. Extra: Attacco Furtivo, Lama Roboante, fuoco.");
  // Vampiric Bite: the dhampir's healing, or its bonus.
  const bite = { outcome: "hit", target: { name: "Orco" }, damageComponents: [{ amount: 6 }], hpChange: { before: 30, after: 24 } };
  assert.equal(resultSummary({ ...bite, vampiricBite: { mode: "heal", amount: 6, before: 30, after: 36 } }),
    "Registrato: Colpito, 6 danni a Orco. PF 30 → 24. Morso vampirico: recuperi 6 PF (30 → 36).");
  assert.equal(resultSummary({ ...bite, vampiricBite: { mode: "bonus", amount: 6 } }),
    "Registrato: Colpito, 6 danni a Orco. PF 30 → 24. Morso vampirico: bonus +6 alla prossima prova o tiro per colpire.");
});

test("a rider already used this turn is disabled with its reason; a miss sends no extras", async () => {
  const spent = { ...rogueCard, pcAttackState: { version: 1, riderUses: [{ riderId: "ladro-attacco-furtivo", turnKey: "1:0:aria" }] } };
  const f = fixture({ attacker: spent, turnState: ownTurn }); await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  const row = riderRow(f, "ladro-attacco-furtivo");
  assert.equal(riderField(row, "on").disabled, true);
  assert.equal(riderField(row, "reason").textContent, "Già usato in questo turno.");
  await f.$("pc-attack-add-extra").click();
  await f.outcome("miss").click();
  assert.equal(f.$("pc-attack-extras-section").hidden, true);
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual([f.calls[0].riders, f.calls[0].extras], [[], []]);
});

test("Improved Divine Smite ticks itself on a melee hit, leaves the target free to follow the map, and stays off once unticked", async () => {
  const f = fixture({ attacker: { initiativeCard: { characterBuild: [{ classId: "paladino", level: 11 }] } }, turnState: ownTurn }); await f.controller.ready;
  await f.select(["ghoul"]);
  const row = () => riderRow(f, "paladino-punizione-divina-migliorata");
  assert.equal(riderField(row(), "on").checked, true, "ticked by itself");
  await f.select(["imp"]);
  assert.equal(f.controller.getDraft().targetId, "imp", "not a decision: the map still drives the target");
  await f.outcome("hit").click();
  assert.equal(riderField(row(), "amount").hidden, false, "its amount to type");
  assert.equal(riderField(row(), "amount").placeholder, "Tot.");
  const [first, second] = f.inputs(); first.value = "6"; await first.emit("input"); second.value = "7"; await second.emit("input");
  assert.match(textOf(f.$("pc-attack-total")), /Inserisci il danno di ogni extra/, "its damage is asked");
  await f.keydown("Enter", second);
  assert.ok(f.documentRef.activeElement === riderField(row(), "amount"), "Enter goes on to the amount still empty");
  const toggle = riderField(row(), "on"); toggle.checked = false; await toggle.emit("change");
  await f.select(["ghoul"]);
  assert.equal(riderField(row(), "on").checked, false, "unticked by the GM, it stays off");
  await f.keydown("Enter", second);
  assert.equal(f.calls.length, 1, "and the attack registers without it");
  assert.deepEqual(f.calls[0].riders, []);
});

test("Divine Smite in the console: slot level and undead/fiend bonus drive the dice; the slot note follows the commit", async () => {
  const f = fixture({ attacker: { initiativeCard: { characterBuild: [{ classId: "paladino", level: 9 }] } }, turnState: ownTurn }); await f.controller.ready;
  f.runtime.executePcAttack = async (request) => { f.calls.push(request); return { historyEntryId: "entry-1", undoAvailable: true, warnings: [], outcome: request.outcome,
    target: { id: request.targetId, name: "Ghoul" }, damageComponents: [{ amount: 30 }], hpChange: { before: 30, after: 0, hpMax: 30 },
    riders: [{ name: "Punizione Divina" }], followUps: ["Punizione Divina: slot di 3° livello speso."] }; };
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  const row = riderRow(f, "paladino-punizione-divina");
  assert.equal(riderField(row, "options").hidden, true, "slot and bonus only once the smite is ticked");
  const toggle = riderField(row, "on"); toggle.checked = true; await toggle.emit("change");
  assert.equal(riderField(row, "options").hidden, false);
  assert.equal(riderField(row, "dice").textContent, "2d8");
  const slot = riderField(row, "slot"); slot.value = "3"; await slot.emit("change");
  assert.equal(riderField(row, "dice").textContent, "4d8");
  const bonus = riderField(row, "bonus"); bonus.checked = true; await bonus.emit("change");
  assert.equal(riderField(row, "dice").textContent, "5d8");
  await f.outcome("critical").click();
  assert.equal(riderField(row, "dice").textContent, "5d8 · critico 10d8");
  await typeAmounts(f, ["14", "0"]);
  const amount = riderField(row, "amount"); amount.value = "16"; await amount.emit("input");
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual(f.calls[0].riders, [{ id: "paladino-punizione-divina", type: "radiant", amount: 16, slotLevel: 3, bonus: true }]);
  assert.match(f.$("pc-attack-status").textContent, /slot di 3° livello speso/);
});

const cantripAction = sanitizeQuickAction({ id: "cantrip", label: "Trucchetto", kind: "attack",
  source: { kind: "cantrip", spellIds: ["fire-bolt", "eldritch-blast", "shocking-grasp"] } });

test("a cantrip action: pick the cantrip, its dice follow the character level, notes for beams and on-hit effects", async () => {
  const f = fixture({ action: cantripAction, attacker: { initiativeCard: { characterBuild: [{ classId: "warlock", level: 5 }] },
    pcAttackState: { version: 1, lastAttack: { spellId: "eldritch-blast" } } }, turnState: ownTurn });
  await f.controller.ready;
  const picker = f.$("pc-attack-cantrip");
  assert.equal(f.$("pc-attack-cantrip-row").hidden, false);
  assert.deepEqual(picker.children.map((option) => option.textContent), ["Dardo di fuoco", "Deflagrazione occulta", "Stretta folgorante"]);
  assert.equal(picker.value, "eldritch-blast", "the cantrip used last comes first");
  assert.deepEqual([nameLine(f), facts(f)], ["Deflagrazione occulta · Trucchetto", "Distanza"]);
  assert.match(textOf(f.$("pc-attack-damage")), /Forza 1d10/);
  assert.match(f.$("pc-attack-cantrip-note").textContent, /Raggio 1 di 2/);
  picker.value = "shocking-grasp"; await picker.emit("change");
  assert.deepEqual([nameLine(f), facts(f)], ["Stretta folgorante · Trucchetto", "Mischia"]);
  assert.match(textOf(f.$("pc-attack-damage")), /Fulmine 2d8/);
  assert.equal(f.$("pc-attack-cantrip-note").textContent,
    "Vantaggio al tiro per colpire contro un bersaglio con armatura di metallo. Al colpo: etichetta «Niente reazioni».");
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  await typeAmounts(f, ["9"]);
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual([f.calls[0].spellId, f.calls[0].componentAmounts], ["shocking-grasp", { c1: 9 }]);
  assert.equal(f.controller.getDraft().spellId, "shocking-grasp", "the next attack keeps the cantrip (another beam, another target)");
});

test("CH4a · cambiando trucchetto cambiano anche tipo e bonus visibili",async()=>{
  const action=sanitizeQuickAction({id:"cantrip",label:"Trucchetto",kind:"attack",
    source:{kind:"cantrip",spellIds:["fire-bolt","sacred-flame"]}});
  const initiativeCard={characterBuild:[{classId:"chierico",level:8,subclassId:"chierico-dominio-della-luce"}],
    abilityModifiers:{wis:3}};
  const f=fixture({action,attacker:{initiativeCard},turnState:ownTurn});
  await f.controller.ready;
  await f.select(["ghoul"]);
  const picker=f.$("pc-attack-cantrip");
  picker.value="sacred-flame";
  await picker.emit("change");
  await f.outcome("failed").click();
  const row=riderRow(f,"chierico-dominio-della-luce-incantesimi-potenti");
  assert.match(textOf(row),/radios/i);
  assert.ok(riderField(row,"on").checked);
  assert.equal(riderField(row,"amount").value,"3");
  picker.value="fire-bolt";
  await picker.emit("change");
  assert.ok(!f.controller.getDraft().riders["chierico-dominio-della-luce-incantesimi-potenti"].on);
});

test("a weapon action shows no cantrip picker", async () => {
  const f = fixture(); await f.controller.ready;
  assert.equal(f.$("pc-attack-cantrip-row").hidden, true);
});

test("a saving throw cantrip: TS outcomes, the save above the damage, Toll the Dead's die follows the target", async () => {
  const action = sanitizeQuickAction({ id: "cantrip", label: "Trucchetto", kind: "attack",
    source: { kind: "cantrip", spellIds: ["fire-bolt", "xanathar-rintocco-dei-morti"] } });
  const f = fixture({ action, attacker: { initiativeCard: { characterBuild: [{ classId: "chierico", level: 5 }], spellSaveDC: 14 } }, turnState: ownTurn });
  await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  const picker = f.$("pc-attack-cantrip");
  assert.equal(picker.children[1].textContent, "Rintocco dei Morti · TS Saggezza");
  picker.value = "xanathar-rintocco-dei-morti"; await picker.emit("change");
  assert.equal(f.controller.getDraft().outcome, "", "an attack outcome does not carry over to a save");
  assert.deepEqual(f.$("pc-attack-outcomes").children.map((button) => button.textContent), ["Fallito", "Superato"], "the save is named once, above them");
  assert.deepEqual([nameLine(f), facts(f)], ["Rintocco dei Morti · Trucchetto", "TS Saggezza (CD 14)"]);
  assert.match(textOf(f.$("pc-attack-damage")), /Necrotici 2d8/);
  assert.equal(f.$("pc-attack-cantrip-note").hidden, true, "Toll the Dead has no note");
  picker.value = "fire-bolt"; await picker.emit("change");
  assert.match(f.$("pc-attack-cantrip-note").textContent, /^Al colpo, da applicare a mano/);
  picker.value = "xanathar-rintocco-dei-morti"; await picker.emit("change");
  f.items[1].metadata["com.thebigpicture.initiative/meta"].hp = 20;
  await f.select(["imp"]); await f.select(["ghoul"]);
  assert.match(textOf(f.$("pc-attack-damage")), /Necrotici 2d12/, "a hurt target: the d12s");
  await f.outcome("failed").click();
  assert.equal(f.$("pc-attack-extras-section").hidden, false);
  assert.equal(f.$("pc-attack-extras-caption").textContent, "Extra al danno");
  await typeAmounts(f, ["15"]);
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual([f.calls[0].spellId, f.calls[0].outcome, f.calls[0].componentAmounts], ["xanathar-rintocco-dei-morti", "failed", { c1: 15 }]);
  assert.equal(resultSummary({ outcome: "passed", target: { name: "Ghoul" } }), "Registrato: TS superato su Ghoul.");
});

test("Eldritch Blast: the console counts the beams registered; Potent Cantrip is noted on saving throw cantrips", async () => {
  const action = sanitizeQuickAction({ id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip", spellIds: ["eldritch-blast", "poison-spray"] } });
  const f = fixture({ action, attacker: { initiativeCard: { characterBuild: [{ classId: "warlock", level: 5 }] } }, turnState: ownTurn });
  await f.controller.ready;
  await f.select(["ghoul"]);
  const note = () => f.$("pc-attack-cantrip-note").textContent;
  assert.match(note(), /^Raggio 1 di 2/);
  const execute=f.runtime.executePcAttack;
  f.runtime.executePcAttack=async request=>{
    const result=await execute(request);
    const {castId,beamIndex:index}=request.spellCast;
    f.items[0].metadata[META].pcAttackState={version:1,spellCast:{spellId:request.spellId,turnKey:"1:0:aria",
      cantrip:true,castId,index,total:2,complete:index===2}};
    return result;
  };
  for (const amount of ["7", "4"]) {
    await f.outcome("hit").click(); await typeAmounts(f, [amount]);
    await f.$("pc-attack-apply").click(); await tick();
  }
  assert.equal(f.calls.length, 2);
  assert.match(note(), /^Lancio completo · 2 raggi/);
  assert.equal(f.calls[1].spellCast.castId,f.calls[0].spellCast.castId);
  assert.deepEqual(f.calls.map(c=>c.spellCast.beamIndex),[1,2]);
  const wizard = fixture({ action, attacker: { initiativeCard: { characterBuild: [{ classId: "mago", level: 6, subclassId: "mago-scuola-di-invocazione" }] } } });
  await wizard.controller.ready;
  const picker = wizard.$("pc-attack-cantrip"); picker.value = "poison-spray"; await picker.emit("change");
  assert.match(wizard.$("pc-attack-cantrip-note").textContent, /Trucchetto Potente: con il TS superato subisce metà danni/);
  await wizard.outcome("passed").click();
  assert.equal(wizard.inputs()[0].disabled, false, "half damage to enter on a passed save");
});

test("Trucchetti · l’arma perde il conteggio, il Cantore sostituisce esplicitamente, il secondo raggio non offre l’azione",async()=>{
  const fighter={classId:"guerriero",level:5};
  const warlock={classId:"warlock",level:2};
  const blade={...cantripAction,source:{kind:"cantrip",spellIds:["tasha-lama-roboante"]}};
  const attacker={initiativeCard:{characterBuild:[fighter,warlock],quickActions:[sword,blade]},
    pcAttackState:{version:1,monkTurn:{turnKey:"1:0:aria",attacks:1}}};
  const f=fixture({attacker,turnState:ownTurn,withTurnControls:true});
  await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  const mode=f.$("monk-mode");
  assert.ok(mode.children.some(o=>o.value==="attack"));
  mode.value="attack";await mode.emit("change");
  const picker=f.$("pc-attack-woven").querySelector('[data-woven-field="spell"]');
  picker.value="tasha-lama-roboante";await picker.emit("change");
  assert.equal(f.$("monk-options").hidden,true);
  assert.equal(f.controller.getDraft().monkMode,"");
  const cast=async actor=>{
    const view=fixture({action:cantripAction,attacker:actor,turnState:ownTurn,withTurnControls:true});
    await view.controller.ready;return view;
  };
  assert.equal((await cast(attacker)).$("monk-options").hidden,true);
  const singer={initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-canto-della-lama",level:6},warlock]},
    pcAttackState:{version:1,lastAttack:{spellId:"eldritch-blast"},monkTurn:{turnKey:"1:0:aria",attacks:1}}};
  const view=await cast(singer);
  assert.match(view.$("monk-mode").children.find(o=>o.value==="attack").textContent,/Sostituisci/);
  assert.doesNotMatch(view.$("monk-note").textContent,/1\/2/);
  const resumed=await cast({...singer,pcAttackState:{...singer.pcAttackState,spellCast:{
    castId:"a",cantrip:true,spellId:"eldritch-blast",turnKey:"1:0:aria",index:1,total:2}}});
  assert.equal(resumed.$("monk-options").hidden,true);
  assert.match(resumed.$("pc-attack-cantrip-note").textContent,/Raggio 2 di 2 · stesso lancio/);
});

test("weapon cantrips in a melee weapon attack: Booming Blade's pill note, Green-Flame Blade's second creature", async () => {
  const attacker = { initiativeCard: { characterBuild: [{ classId: "ladro", level: 5 }],
    quickActions: [sword, { id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip", spellIds: ["tasha-lama-roboante", "tasha-lama-verdefiamma"] } }] } };
  const f = fixture({ attacker, turnState: ownTurn }); await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  const woven = f.$("pc-attack-woven");
  const field = (name) => woven.querySelector(`[data-woven-field="${name}"]`);
  assert.equal(woven.hidden, false);
  assert.deepEqual(field("spell").children.map((option) => option.textContent), ["Nessuno", "Lama Roboante", "Lama Verdefiamma"]);
  field("spell").value = "tasha-lama-roboante"; await field("spell").emit("change");
  assert.match(field("meta").textContent, /1d8 tuono · etichetta «Movimento: danni tuono» \(2d8\)/);
  assert.equal(field("amount").hidden, false);
  field("spell").value = "tasha-lama-verdefiamma"; await field("spell").emit("change");
  assert.deepEqual(field("secondary").children.map((option) => option.value), ["", "imp"], "the target is never its own second creature");
  field("secondary").value = "imp"; await field("secondary").emit("change");
  await typeAmounts(f, ["8", "0"]);
  field("amount").value = "4"; await field("amount").emit("input");
  field("secondaryAmount").value = "5"; await field("secondaryAmount").emit("input");
  assert.match(field("secondaryMeta").textContent, /1d8 \+ mod\. fuoco · PF 10 → 5/);
  assert.match(textOf(f.$("pc-attack-total")), /12 danni · PF 30 → 18 · seconda: 5/);
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual(f.calls[0].weaponCantrip, { spellId: "tasha-lama-verdefiamma", amount: 4, secondary: { targetId: "imp", amount: 5 } });
  assert.deepEqual(f.calls[0].expectedSecondaryDefenses, { immunities: [], resistances: [], vulnerabilities: [] });
  assert.match(f.$("pc-attack-status").textContent, /^Registrato/, "no error after the commit");
  assert.equal(field("spell").value, "", "a fresh draft for the next attack");
  assert.equal(field("secondary"), null);
});

test("the result summary names the weapon cantrip, the second creature and Potent Cantrip's half damage", () => {
  assert.equal(resultSummary({ outcome: "hit", target: { name: "Dars" }, damageComponents: [{ amount: 8 }, { amount: 4 }], hpChange: { before: 60, after: 48 },
    weaponCantrip: { name: "Lama Verdefiamma" }, secondary: { name: "Sera", before: 38, after: 33 } }),
    "Registrato: Colpito, 12 danni a Dars. PF 60 → 48. Extra: Lama Verdefiamma. Sera: PF 38 → 33.");
  assert.equal(resultSummary({ outcome: "passed", target: { name: "Goblin" }, damageComponents: [{ amount: 5 }], hpChange: { before: 30, after: 25 } }),
    "Registrato: TS superato, 5 danni a Goblin. PF 30 → 25.");
});

test("the cantrip console points to the melee weapon attack for Booming Blade and Green-Flame Blade", async () => {
  const action = sanitizeQuickAction({ id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip" } });
  const withSword = fixture({ action, attacker: { initiativeCard: { characterBuild: [{ classId: "mago", level: 5 }], quickActions: [sword, action] } } });
  await withSword.controller.ready;
  assert.equal(withSword.$("pc-attack-cantrip").children.some((option) => /Lama/.test(option.textContent)), false);
  assert.match(withSword.$("pc-attack-cantrip-note").textContent,
    /Lama Roboante e Lama Verdefiamma: usale dall'attacco con arma da mischia \(Extra al colpo › Trucchetto con l'arma\)\./);
  const onlyCantrips = fixture({ action, attacker: { initiativeCard: { characterBuild: [{ classId: "mago", level: 5 }], quickActions: [action] } } });
  await onlyCantrips.controller.ready;
  assert.match(onlyCantrips.$("pc-attack-cantrip-note").textContent, /aggiungi all'attore un'azione Attacco con arma da mischia per usarle\./);
  const fireOnly = fixture({ action: sanitizeQuickAction({ id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip", spellIds: ["fire-bolt"] } }) });
  await fireOnly.controller.ready;
  assert.doesNotMatch(fireOnly.$("pc-attack-cantrip-note").textContent, /Lama/);
});

const battleMasterCard = { initiativeCard: { characterBuild: [{ classId: "guerriero", level: 10, subclassId: "guerriero-maestro-di-battaglia" }],
  abilityModifiers: { str: 4, dex: 2, con: 3, int: 0, wis: 1, cha: 0 }, classFeaturesConfigured: true,
  enabledClassFeatureIds: ["guerriero-maestro-di-battaglia-manovre", "guerriero-maestro-di-battaglia-manovre-attacco-minaccioso",
    "guerriero-maestro-di-battaglia-manovre-colpo-distraente"] } };
const activationRow = (f, slug) => f.$("pc-attack-activations").querySelector(`[data-activation-id="guerriero-maestro-di-battaglia-manovre-${slug}"]`);
const activationField = (row, name) => row.querySelector(`[data-activation-field="${name}"]`);

test("activations on a hit: the maneuver's die, dice left and DC; one maneuver per attack; the save outcome is sent", async () => {
  const f = fixture({ attacker: battleMasterCard, turnState: ownTurn }); await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  assert.equal(f.$("pc-attack-activations-caption").hidden, true, "fused into extras section head when maneuvers are the sole extra group");
  const menacing = activationRow(f, "attacco-minaccioso"), distracting = activationRow(f, "colpo-distraente");
  assert.equal(activationField(menacing, "meta").textContent, "1d10", "not ticked: its die alone");
  assert.match(textOf(f.$("pc-attack-extras-caption")), /Manovre · Dadi di Superiorità/, "the resource they share, fused in the header");
  if (f.$("pc-attack-extras-uses")) assert.equal(f.$("pc-attack-extras-uses").textContent, "5/5");
  else assert.match(textOf(f.$("pc-attack-extras-caption")), /5\/5/);
  assert.equal(activationField(menacing, "options").hidden, true, "options only once ticked");
  assert.equal(activationField(menacing, "amount").placeholder, "Tot.", "formula shown beside title, neutral placeholder in box");
  const check = async (row) => { const box = activationField(row, "on"); box.checked = true; await box.emit("change"); };
  await check(distracting);
  await check(menacing);
  assert.equal(activationField(menacing, "meta").textContent.replace(/\u00a0/gu, " "), "1d10 · TS Saggezza CD 16", "ticked: its save too");
  assert.match(activationField(menacing, "meta").textContent, /TS\u00a0Saggezza\u00a0CD\u00a016/u, "a part never wraps inside");
  assert.equal(activationField(distracting, "on").checked, false, "ticking a maneuver unticks the other one");
  assert.equal(activationField(menacing, "options").hidden, false);
  assert.equal(activationField(menacing, "effect").textContent, "Se fallisce: Spaventato");
  await typeAmounts(f, ["8", "9"]);
  assert.equal(f.$("pc-attack-apply").disabled, true, "the die's damage and the save outcome are still missing");
  const amount = activationField(menacing, "amount"); amount.value = "6"; await amount.emit("input");
  assert.match(textOf(f.$("pc-attack-total")), /scegli l'esito del tiro salvezza/);
  await activationField(menacing, "save-failed").click();
  assert.equal(activationField(menacing, "save-failed").getAttribute("aria-pressed"), "true");
  assert.match(textOf(f.$("pc-attack-total")), /23 danni/);
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual(f.calls[0].activations, [{ id: "guerriero-maestro-di-battaglia-manovre-attacco-minaccioso", type: "slashing", amount: 6, saveOutcome: "failed" }]);
  assert.equal(resultSummary({ outcome: "hit", target: { name: "Ghoul" }, damageComponents: [{ amount: 23 }], hpChange: { before: 30, after: 7 },
    activations: [{ name: "Attacco Minaccioso", save: { outcome: "failed" } }], conditions: ["Spaventato"] }),
    "Registrato: Colpito, 23 danni a Ghoul. PF 30 → 7. Extra: Attacco Minaccioso (TS fallito). Ghoul: Spaventato.");
});

test("a miss sends no activations", async () => {
  const f = fixture({ attacker: battleMasterCard, turnState: ownTurn }); await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  const box = activationField(activationRow(f, "colpo-distraente"), "on"); box.checked = true; await box.emit("change");
  await f.outcome("miss").click();
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual(f.calls[0].activations, []);
});

const sweepingCard = { initiativeCard: { characterBuild: [{ classId: "guerriero", level: 10, subclassId: "guerriero-maestro-di-battaglia" }],
  abilityModifiers: { str: 4, dex: 2, con: 3, int: 0, wis: 1, cha: 0 }, classFeaturesConfigured: true,
  enabledClassFeatureIds: ["guerriero-maestro-di-battaglia-manovre", "guerriero-maestro-di-battaglia-manovre-attacco-con-spazzata",
    "guerriero-maestro-di-battaglia-manovre-attacco-preciso"] } };

test("Sweeping Attack in the console: pick the second creature, its die and HP in the total; the second creature is sent", async () => {
  const f = fixture({ attacker: sweepingCard, turnState: ownTurn }); await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  const row = activationRow(f, "attacco-con-spazzata");
  const box = activationField(row, "on"); box.checked = true; await box.emit("change");
  const second = activationField(row, "secondary");
  assert.deepEqual(second.children.map((option) => option.value), ["", "imp"], "any other creature than the target");
  assert.match(activationField(row, "effect").textContent, /Seconda creatura entro 1,5 m dal bersaglio/);
  await typeAmounts(f, ["8", "9"]);
  const amount = activationField(row, "amount"); amount.value = "6"; await amount.emit("input");
  assert.match(textOf(f.$("pc-attack-total")), /scegli la seconda creatura/);
  second.value = "imp"; await second.emit("change");
  assert.match(textOf(f.$("pc-attack-total")), /17 danni · PF 30 → 13 · seconda: 6/);
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual(f.calls[0].activations, [{ id: "guerriero-maestro-di-battaglia-manovre-attacco-con-spazzata", type: "slashing", amount: 6, secondaryTargetId: "imp" }]);
  assert.deepEqual(f.calls[0].expectedSecondaryDefenses, { immunities: [], resistances: [], vulnerabilities: [] });
});

test("on a miss the console groups roll corrections without requiring a choice before the die", async () => {
  const f = fixture({ attacker: sweepingCard, turnState: ownTurn }); await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("miss").click();
  assert.equal(f.$("pc-attack-extras-section").hidden, false);
  assert.equal(f.$("pc-attack-extras-caption").textContent, "Tiro per colpire");
  assert.equal(f.$("pc-attack-activations-caption").hidden, true, "no second caption");
  assert.equal(activationRow(f, "attacco-con-spazzata").hidden, true);
  const precise = activationRow(f, "attacco-preciso");
  assert.equal(precise.hidden, false);
  assert.equal(activationField(precise, "meta").textContent.replace(/ /gu, " "), "+1d10 al tiro per colpire");
  assert.deepEqual([activationField(precise, "uses").textContent, activationField(precise, "uses").title], ["5/5", "Dadi di Superiorità 5/5"], "the number on the right, what it counts in its tooltip");
  assert.equal(f.$("pc-attack-add-extra").hidden, true, "no components on a miss");
  const box = activationField(precise, "on"); box.checked = true; await box.emit("change");
  assert.equal(activationField(precise, "amount").hidden, true, "nothing to enter");
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual(f.calls[0].activations, [{ id: "guerriero-maestro-di-battaglia-manovre-attacco-preciso" }]);
});

const openHandCard = { initiativeCard: { characterBuild: [{ classId: "monaco", level: 17, subclassId: "monaco-via-della-mano-aperta" }],
  abilityModifiers: { str: 1, dex: 4, con: 2, int: 0, wis: 3, cha: 0 }, classFeaturesConfigured: true,
  enabledClassFeatureIds: ["monaco-via-della-mano-aperta-tecnica-della-mano-aperta", "monaco-via-della-mano-aperta-palmo-tremante"] } };
const rowById = (f, id) => f.$("pc-attack-activations").querySelector(`[data-activation-id="${id}"]`);

test("Open Hand Technique in the console: pick the effect; its save shows only when it has one; the choice is sent", async () => {
  const f = fixture({ attacker: openHandCard, turnState: ownTurn }); await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  const row = rowById(f, "monaco-via-della-mano-aperta-tecnica-della-mano-aperta");
  const box = activationField(row, "on"); box.checked = true; await box.emit("change");
  const choice = activationField(row, "choice");
  assert.deepEqual(choice.children.map((option) => option.value), ["", "prone", "push", "no-reactions"]);
  await typeAmounts(f, ["8", "9"]);
  assert.match(textOf(f.$("pc-attack-total")), /scegli l'effetto/);
  choice.value = "prone"; await choice.emit("change");
  assert.equal(activationField(row, "save").hidden, false);
  assert.match(activationField(row, "meta").textContent.replace(/\u00a0/gu, " "), /TS Destrezza CD 17/);
  assert.match(activationField(row, "effect").textContent, /Se fallisce: Prono .*Raffica di Colpi/);
  choice.value = "no-reactions"; await choice.emit("change");
  assert.equal(activationField(row, "save").hidden, true, "no save for no reactions");
  assert.match(activationField(row, "effect").textContent, /Effetto: Niente reazioni/);
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual(f.calls[0].activations, [{ id: "monaco-via-della-mano-aperta-tecnica-della-mano-aperta", choice: "no-reactions" }]);
});

test("Quivering Palm in the console: a target with the monk's vibrations shows «Termina le vibrazioni», committed apart", async () => {
  const f = fixture({ attacker: openHandCard, turnState: ownTurn });
  f.items[1].metadata[META].conditions = [{ id: "palm-pill", condition: "Palmo Tremante", active: true, sourceId: "aria" }];
  await f.controller.ready;
  assert.equal(f.$("pc-attack-palm").hidden, true, "no target yet");
  await f.select(["ghoul"]);
  assert.equal(f.$("pc-attack-palm").hidden, false);
  assert.equal(f.$("pc-attack-palm-note").textContent, "vibrazioni attive · TS Costituzione CD 17 · conferma lo stesso piano e il limite di 17 giorni.");
  assert.equal(f.$("pc-attack-palm-apply").disabled, true);
  const button = (outcome) => f.$("pc-attack-palm-outcomes").querySelector(`[data-outcome="${outcome}"]`);
  await button("passed").click();
  assert.equal(f.$("pc-attack-palm-amount").hidden, false);
  assert.equal(f.$("pc-attack-palm-apply").disabled, true, "the 10d10 is missing");
  await button("failed").click();
  assert.equal(f.$("pc-attack-palm-amount").hidden, true);
  assert.equal(f.$("pc-attack-palm-apply").disabled, false);
  await f.$("pc-attack-palm-apply").click(); await tick();
  assert.equal(f.calls[0].palm.outcome, "failed");
  assert.equal(f.calls[0].palm.targetId, "ghoul");
  assert.match(f.$("pc-attack-status").textContent, /^Registrato: Palmo Tremante su Ghoul, TS fallito\. PF 30 → 0\./);
  await f.select(["imp"]);
  assert.equal(f.$("pc-attack-palm").hidden, true, "another target has no vibrations");
});

// Lot L11 of the bugfix pass (AT-08): after a conflict the palm kept its identity, and every click replayed the plan
// the runtime had stored for it.
test("L11: dopo un conflitto il Palmo tremante riprova con una nuova identità", async () => {
  const f = fixture({ attacker: openHandCard, turnState: ownTurn });
  f.items[1].metadata[META].conditions = [{ id: "palm-pill", condition: "Palmo Tremante", active: true, sourceId: "aria" }];
  const ids = [];
  let refuse = true;
  const end = f.runtime.endQuiveringPalm;
  f.runtime.endQuiveringPalm = async (request) => {
    ids.push(request.attackInstanceId);
    if (refuse) throw Object.assign(new Error("Lo stato è cambiato prima del commit."), { status: "conflict", result: { committed: false } });
    return end(request);
  };
  await f.controller.ready;
  await f.select(["ghoul"]);
  await f.$("pc-attack-palm-outcomes").querySelector('[data-outcome="failed"]').click();
  await f.$("pc-attack-palm-apply").click(); await tick();
  assert.match(f.$("pc-attack-status").textContent, /Lo stato è cambiato/);
  refuse = false;
  await f.$("pc-attack-palm-apply").click(); await tick();
  assert.equal(ids.length, 2);
  assert.notEqual(ids[1], ids[0], "the retry plans again");
  assert.match(f.$("pc-attack-status").textContent, /^Registrato: Palmo Tremante su Ghoul/);
});

test("Inspiring Smite in the console: the total and its distribution among other creatures are sent", async () => {
  const card = { initiativeCard: { characterBuild: [{ classId: "paladino", level: 7, subclassId: "paladino-giuramento-di-gloria" }],
    abilityModifiers: { str: 4, dex: 0, con: 2, int: 0, wis: 1, cha: 3 }, classFeaturesConfigured: true,
    enabledClassFeatureIds: ["paladino-punizione-divina", "paladino-giuramento-di-gloria-incanalare-divinita-punizione-ispiratrice"] } };
  const f = fixture({ attacker: card, turnState: ownTurn }); await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  const smite = riderRow(f, "paladino-punizione-divina");
  const smiteBox = riderField(smite, "on"); smiteBox.checked = true; await smiteBox.emit("change");
  const smiteAmount = riderField(smite, "amount"); smiteAmount.value = "9"; await smiteAmount.emit("input");
  const row = rowById(f, "paladino-giuramento-di-gloria-incanalare-divinita-punizione-ispiratrice");
  assert.equal(activationField(row, "on").disabled, false);
  assert.match(activationField(row, "meta").textContent.replace(/\u00a0/gu, " "), /^2d8\+7 PF temporanei/);
  const box = activationField(row, "on"); box.checked = true; await box.emit("change");
  await typeAmounts(f, ["8", "9"]);
  const total = activationField(row, "amount"); total.value = "12"; await total.emit("input");
  const list = activationField(row, "temp-hp");
  const who = list.querySelector('[data-temp-hp-field="target"]');
  assert.deepEqual(who.children.map((option) => option.value), ["", "aria", "ghoul", "imp"], "damage first, temporary HP after it, including on the target");
  who.value = "aria"; await who.emit("change");
  const amount = list.querySelector('[data-temp-hp-field="amount"]'); amount.value = "12"; await amount.emit("input");
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual(f.calls[0].activations, [{ id: "paladino-giuramento-di-gloria-incanalare-divinita-punizione-ispiratrice", amount: 12,
    tempHp: [{ targetId: "aria", amount: 12 }] }]);
  assert.equal(resultSummary({ outcome: "hit", target: { name: "Ghoul" }, damageComponents: [{ amount: 26 }], hpChange: { before: 30, after: 4 },
    tempHp: [{ name: "Aria", before: 40, after: 52 }] }), "Registrato: Colpito, 26 danni a Ghoul. PF 30 → 4. PF temporanei: Aria 40 → 52.");
});

const areaRow = (f, id) => f.$("pc-attack-area-list").querySelector(`[data-area-id="${id}"]`);
const areaField = (row, name) => row.querySelector(`[data-area-field="${name}"]`);

test("MG5d · Proteggi mantiene il TS nelle scelte di gruppo e ripristina il tiro alla revoca",async()=>{
  const open=async(subclassId,spellId)=>{
    const action=sanitizeQuickAction({id:"cantrip",label:"Trucchetto",kind:"attack",source:{kind:"cantrip",spellIds:[spellId]}});
    const f=fixture({action,attacker:{initiativeCard:{characterBuild:[{classId:"mago",subclassId,level:6}]}},
      turnState:ownTurn,nearby:()=>["ghoul","imp"]});
    await f.controller.ready; await tick();
    return f;
  };
  const id="xanathar-rombo-di-tuono",school="mago-scuola-di-invocazione";
  for(const [sub,spell] of [["mago-scuola-di-divinazione",id],[school,"tasha-turbine-di-spade"]]) {
    const other=await open(sub,spell);
    assert.ok(!areaField(areaRow(other,"imp"),"sculpt"));
  }
  const f=await open(school,id),field=(target,key)=>areaField(areaRow(f,target),key);
  await f.$("pc-attack-area-all-failed").click();
  await typeAmounts(f,["11"]);
  await field("ghoul","sculpt").click();
  assert.equal(field("imp","sculpt").disabled,true);
  await f.$("pc-attack-area-all-passed").click();
  assert.match(textOf(f.$("pc-attack-total")),/5 danni/);
  await field("ghoul","sculpt").click();
  assert.equal(field("ghoul","failed").getAttribute("aria-pressed"),"true");
  await field("imp","sculpt").click();
  await f.$("pc-attack-apply").click();await tick();
  assert.deepEqual(f.calls[0].area.members,[{targetId:"ghoul",outcome:"failed"},{targetId:"imp",outcome:"passed",sculpted:true}]);
});

test("an area cantrip: the creatures near the caster proposed, a save for each, one roll, one command", async () => {
  const action = sanitizeQuickAction({ id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip", spellIds: ["tasha-turbine-di-spade"] } });
  const f = fixture({ action, attacker: { initiativeCard: { characterBuild: [{ classId: "mago", level: 5 }], spellSaveDC: 14 } }, turnState: ownTurn,
    nearby: () => ["ghoul"] });
  await f.controller.ready; await tick();
  assert.deepEqual(f.nearbyCalls, [{ sourceId: "aria", centerId: "aria", radiusFeet: 5 }]);
  assert.equal(f.$("pc-attack-area").hidden, false);
  assert.equal(f.$("pc-attack-target").hidden, true);
  assert.equal(f.$("pc-attack-target-dropdown").hidden, true, "no target to choose: its menu goes too");
  assert.equal(f.$("pc-attack-target-caption").hidden, true, "and its label");
  assert.equal(f.$("pc-attack-attack-view").dataset.area, "true", "the creatures under the damage");
  assert.equal(f.$("pc-attack-outcomes").hidden, true, "no single outcome: a save for each creature");
  assert.match(facts(f), /Entro 1,5 m da Aria, alleati compresi · TS Destrezza \(CD 14\)$/);
  assert.deepEqual(["ghoul", "imp"].map((id) => areaField(areaRow(f, id), "on").checked), [true, false], "proposed from the map");
  assert.deepEqual([areaField(areaRow(f, "ghoul"), "name").textContent, areaField(areaRow(f, "ghoul"), "hp").textContent, areaField(areaRow(f, "ghoul"), "name").title], ["Ghoul", "30/30", "Ghoul · 30/30 PF"], "the name gives way, its hit points stay apart");
  assert.equal(f.$("pc-attack-total").textContent, "Scegli l'esito del tiro salvezza di ogni creatura.");
  await f.$("pc-attack-area-all-failed").click();
  await areaField(areaRow(f, "imp"), "passed").click();
  assert.equal(areaField(areaRow(f, "imp"), "on").checked, true, "an outcome ticks the creature");
  assert.equal(areaField(areaRow(f, "imp"), "passed").getAttribute("aria-pressed"), "true");
  assert.equal(areaField(areaRow(f, "ghoul"), "failed").getAttribute("aria-pressed"), "true");
  await typeAmounts(f, ["6"]);
  assert.match(textOf(f.$("pc-attack-total")), /6 danni · 2 creature$/);
  assert.equal(f.$("pc-attack-apply").disabled, false);
  await f.$("pc-attack-apply").click(); await tick();
  const request = f.calls[0].area;
  assert.deepEqual([request.spellId, request.members, request.componentAmounts], ["tasha-turbine-di-spade",
    [{ targetId: "ghoul", outcome: "failed" }, { targetId: "imp", outcome: "passed" }], { c1: 6 }]);
  assert.deepEqual(Object.keys(request.expectedDefenses), ["ghoul", "imp"]);
  assert.equal(f.$("pc-attack-status").textContent, "Registrato: Turbine di Spade su 2 creature. Ghoul TS fallito, PF 30 → 24; Imp TS superato, PF 30 → 30.");
  assert.equal(f.$("pc-attack-status").dataset.kind, "ok", "a registration reads as done");
  assert.equal(f.$("pc-attack-apply").textContent, "Registra", "and Registra is back once saved");
  assert.equal(areaSummary({ rows: [] }, "Rombo di Tuono"), "Registrato: Rombo di Tuono su 0 creature.");
});

test("an area: on each creature's row what it takes, under it what its defenses did, once its save and the roll are known", async () => {
  const action = sanitizeQuickAction({ id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip", spellIds: ["tasha-turbine-di-spade"] } });
  const f = fixture({ action, attacker: { initiativeCard: { characterBuild: [{ classId: "mago", level: 5 }], spellSaveDC: 14 } }, turnState: ownTurn,
    defenses: { resistances: ["force"], immunities: [], vulnerabilities: [] }, nearby: () => ["ghoul"] });
  await f.controller.ready; await tick();
  const line = (id) => areaField(areaRow(f, id), "damage");
  const amount = (id) => areaField(areaRow(f, id), "amount").textContent;
  assert.deepEqual([line("ghoul").hidden, amount("ghoul")], [true, ""], "no save yet");
  await areaField(areaRow(f, "ghoul"), "failed").click();
  await areaField(areaRow(f, "imp"), "failed").click();
  assert.deepEqual([line("ghoul").hidden, amount("ghoul")], [true, ""], "no roll yet");
  await typeAmounts(f, ["7"]);
  assert.deepEqual([amount("ghoul"), line("ghoul").hidden, line("ghoul").textContent], ["−3", false, "Res. forza: 7 → 3"]);
  assert.deepEqual([amount("imp"), line("imp").hidden], ["−7", true], "no defense: nothing under its row");
  assert.match(textOf(f.$("pc-attack-total")), /10 danni · 2 creature$/);
  assert.equal(f.$("pc-attack-defenses").children.length, 0, "no button in an area: the rows say it");
  await areaField(areaRow(f, "imp"), "passed").click();
  assert.equal(amount("imp"), "0");
  const on = areaField(areaRow(f, "ghoul"), "on");
  on.checked = false; await on.emit("change");
  assert.deepEqual([line("ghoul").hidden, amount("ghoul")], [true, ""], "out of the area, nothing to say");
});

// Lot T5 of docs/STUDIO_AZIONI_DI_TURNO.md: a creature in Dodge saves on Dexterity with advantage, said before the save.
test("an area's row: a creature in Dodge, «vant. (Schivata)» under it for a Dexterity save, before its Evasion; not for another save", async () => {
  const monster = { initiativeCard: { monster: { source: "manual" } } };
  const dodging = { conditions: { version: 2, instances: [{ id: "dodge-1", condition: "Schivata", sourceId: "ghoul", active: true }] } };
  const breath = sanitizeQuickAction({ id: "breath", label: "Soffio di fuoco", kind: "attack", range: "ranged", components: [{ id: "c1", type: "fire", formula: "18d6" }], save: "dex", saveDC: 21, saveHalf: true, area: { shape: "cone", sizeFeet: 60 } });
  const f = fixture({ action: breath, attacker: monster, turnState: ownTurn,
    metas: { ghoul: { ...dodging, initiativeCard: { monster: { source: "manual", evasion: true } } }, imp: dodging } });
  await f.controller.ready; await tick();
  const line = (id) => areaField(areaRow(f, id), "damage");
  assert.deepEqual([line("ghoul").hidden, line("ghoul").textContent], [false, "vant. (Schivata) · Elusione"]);
  assert.deepEqual([line("imp").hidden, line("imp").textContent], [false, "vant. (Schivata)"]);
  const presence = sanitizeQuickAction({ id: "presence", label: "Presenza terrificante", kind: "attack", components: [], save: "wis", saveDC: 19, area: { shape: "sphere", sizeFeet: 120 }, onFail: { condition: "Spaventato" } });
  const g = fixture({ action: presence, attacker: monster, turnState: ownTurn, metas: { imp: dodging } });
  await g.controller.ready; await tick();
  assert.equal(areaField(areaRow(g, "imp"), "damage").hidden, true, "a Wisdom save: nothing to say");
});

test("an area's row: the bonus to the save in its column; its Evasion and what it is immune to under it; no title over nothing", async () => {
  const monster = { initiativeCard: { monster: { source: "manual" } } };
  const breath = sanitizeQuickAction({ id: "breath", label: "Soffio di fuoco", kind: "attack", range: "ranged", components: [{ id: "c1", type: "fire", formula: "18d6" }], save: "dex", saveDC: 21, saveHalf: true, area: { shape: "cone", sizeFeet: 60 } });
  const f = fixture({ action: breath, attacker: monster, turnState: ownTurn, metas: { ghoul: { initiativeCard: { savingThrows: { dex: 4 }, monster: { source: "manual", evasion: true } } } } });
  await f.controller.ready; await tick();
  const ghoul = areaRow(f, "ghoul"), imp = areaRow(f, "imp");
  assert.deepEqual([areaField(ghoul, "save").textContent, areaField(imp, "save").textContent], ["+4", ""], "the save is named once, above");
  assert.equal(areaField(ghoul, "name").title, "Ghoul · 30/30 PF · TS +4", "the name may be cut: its tooltip says it all");
  assert.deepEqual([areaField(ghoul, "damage").hidden, areaField(ghoul, "damage").textContent], [false, "Elusione"], "said before the save, it changes what to roll");
  assert.equal(areaField(imp, "damage").hidden, true, "nothing to say, no line");
  assert.equal(f.$("pc-attack-extras-caption").hidden, true, "no row to title: only its button");
  assert.equal(f.$("pc-attack-add-extra").hidden, false);
  await f.$("pc-attack-add-extra").click();
  assert.equal(f.$("pc-attack-extras-caption").hidden, false, "a component added: its title");
  const presence = sanitizeQuickAction({ id: "presence", label: "Presenza terrificante", kind: "attack", components: [], save: "wis", saveDC: 19, area: { shape: "sphere", sizeFeet: 120 }, onFail: { condition: "Spaventato" } });
  const g = fixture({ action: presence, attacker: monster, turnState: ownTurn, metas: { ghoul: { initiativeCard: { monster: { source: "manual", conditionImmunities: ["spaventato"] } } } } });
  await g.controller.ready; await tick();
  assert.equal(areaField(areaRow(g, "ghoul"), "damage").textContent, "immune a spaventato");
});

// Lot L11 of the bugfix pass (AT-04): the saves of an area attack were not decisions: Esc, ⇄ or a turn change dropped
// them without asking.
test("L11: gli esiti di un attacco ad area trattengono la console come le altre scelte", async () => {
  const action = sanitizeQuickAction({ id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip", spellIds: ["tasha-turbine-di-spade"] } });
  const bus = followBroadcast();
  const asked = [];
  const f = fixture({ action, attacker: { initiativeCard: { characterBuild: [{ classId: "mago", level: 5 }], spellSaveDC: 14 } }, turnState: ownTurn,
    nearby: () => ["ghoul"], broadcast: bus.broadcast, confirm: (message) => { asked.push(message); return false; } });
  await f.controller.ready; await tick();
  await areaField(areaRow(f, "ghoul"), "failed").click();
  await bus.follow("imp", "Imp");
  assert.equal(f.sources.includes("imp"), false, "the turn change waits for the GM");
  assert.match(textOf(f.$("pc-attack-follow")), /È il turno di Imp./);
  await f.keydown("Escape");
  assert.equal(asked[0].action, "Scarta");
  assert.deepEqual(f.closed, [], "declined: the console stays open");
});

test("the arrows of the Arcane Archer: Seeking replaces the roll with a save; Piercing turns the target into a line", async () => {
  const bow = sanitizeQuickAction({ id: "holy-sword", label: "Arco lungo", kind: "attack", range: "ranged", components: [{ type: "piercing" }] });
  const ARROW = (slug) => `guerriero-arciere-arcano-tiro-arcano-freccia-${slug}`;
  const archer = { initiativeCard: { characterBuild: [{ classId: "guerriero", level: 7, subclassId: "guerriero-arciere-arcano" }],
    abilityModifiers: { str: 1, dex: 4, con: 2, int: 1, wis: 1, cha: 0 }, classFeaturesConfigured: true,
    enabledClassFeatureIds: ["guerriero-arciere-arcano-tiro-arcano", ...["cercatrice", "perforante"].map(ARROW)] } };
  const f = fixture({ action: bow, attacker: archer, turnState: ownTurn }); await f.controller.ready;
  const mode = f.$("pc-attack-mode");
  assert.equal(mode.hidden, false);
  assert.equal(f.$("pc-attack-mode-caption").hidden, false, "«Tiro» beside it");
  assert.deepEqual(mode.children.map((option) => option.textContent),
    ["Tiro per colpire", "Freccia Cercatrice · TS Destrezza CD 12", "Freccia Perforante · linea, TS Destrezza CD 12"]);
  await f.select(["ghoul"]);
  mode.value = ARROW("cercatrice"); await mode.emit("change");
  assert.deepEqual(f.$("pc-attack-outcomes").children.map((button) => button.dataset.outcome), ["failed", "passed"]);
  assert.equal(f.inputs().length, 2, "the weapon's damage and the arrow's die");
  await f.outcome("passed").click();
  await typeAmounts(f, ["9", "4"]);
  assert.equal(f.$("pc-attack-apply").disabled, false);
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual([f.calls[0].attackMode, f.calls[0].modeAmount, f.calls[0].outcome, f.calls[0].componentAmounts], [ARROW("cercatrice"), 4, "passed", { c1: 9 }]);
  assert.equal(mode.value, ARROW("cercatrice"), "the arrow stays chosen for the next attack");
  mode.value = ARROW("perforante"); await mode.emit("change");
  assert.equal(f.$("pc-attack-area").hidden, false);
  assert.equal(f.$("pc-attack-area-propose").hidden, true, "a line: ticked by hand");
  assert.match(facts(f), /Linea di 9 m · TS Destrezza \(CD 12\)/);
  assert.deepEqual(f.nearbyCalls, [], "nothing proposed for a line");
  await areaField(areaRow(f, "imp"), "failed").click();
  await typeAmounts(f, ["8", "3"]);
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual([f.calls[1].area.attackMode, f.calls[1].area.modeAmount, f.calls[1].area.members], [ARROW("perforante"), 3, [{ targetId: "imp", outcome: "failed" }]]);
});

test("Bursting Arrow in the console: the creatures around the target proposed and sent with their defenses", async () => {
  const bow = sanitizeQuickAction({ id: "holy-sword", label: "Arco lungo", kind: "attack", range: "ranged", components: [{ type: "piercing" }] });
  const archer = { initiativeCard: { characterBuild: [{ classId: "guerriero", level: 7, subclassId: "guerriero-arciere-arcano" }],
    abilityModifiers: { str: 1, dex: 4, con: 2, int: 1, wis: 1, cha: 0 }, classFeaturesConfigured: true,
    enabledClassFeatureIds: ["guerriero-arciere-arcano-tiro-arcano", "guerriero-arciere-arcano-tiro-arcano-freccia-esplosiva"] } };
  const f = fixture({ action: bow, attacker: archer, turnState: ownTurn, nearby: () => ["imp", "ghoul"] }); await f.controller.ready;
  assert.equal(f.$("pc-attack-mode").hidden, true, "no arrow replaces the roll");
  assert.equal(f.$("pc-attack-mode-caption").hidden, true);
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  const row = rowById(f, "guerriero-arciere-arcano-tiro-arcano-freccia-esplosiva");
  const box = activationField(row, "on"); box.checked = true; await box.emit("change"); await tick();
  assert.deepEqual(f.nearbyCalls, [{ sourceId: "aria", centerId: "ghoul", radiusFeet: 10 }]);
  const list = activationField(row, "burst");
  assert.deepEqual(list.querySelectorAll("[data-burst-id]").map((entry) => [entry.dataset.burstId, entry.checked]), [["aria", false], ["imp", true]],
    "the attacker can be in the burst; never the target");
  await typeAmounts(f, ["9"]);
  const amount = activationField(row, "amount"); amount.value = "7"; await amount.emit("input");
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual(f.calls[0].activations, [{ id: "guerriero-arciere-arcano-tiro-arcano-freccia-esplosiva", type: "force", amount: 7, burstTargetIds: ["imp"] }]);
  assert.deepEqual(Object.keys(f.calls[0].expectedBurstDefenses), ["imp"]);
});

test("Create Bonfire is pointed to the spell panel from the cantrip console", async () => {
  const action = sanitizeQuickAction({ id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip", spellIds: ["fire-bolt", "xanathar-creare-falo"] } });
  const f = fixture({ action, attacker: { initiativeCard: { characterBuild: [{ classId: "mago", level: 5 }] } } }); await f.controller.ready;
  assert.deepEqual(f.$("pc-attack-cantrip").children.map((option) => option.value), ["fire-bolt"]);
  assert.match(f.$("pc-attack-cantrip-note").textContent, /Creare Falò: lancialo dal pannello incantesimi/);
});

const axe = sanitizeQuickAction({ id: "axe", label: "Ascia", kind: "attack", range: "melee", components: [{ type: "slashing", formula: "1d12+3" }] });
const knownCantrips = sanitizeQuickAction({ id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip", spellIds: ["fire-bolt", "ray-of-frost"] } });
const attackSpells = sanitizeQuickAction({ id: "spells", label: "Incantesimi", kind: "attack", source: { kind: "spell", spellIds: ["guiding-bolt"] } });
const pickerTabs = (f) => f.$("pc-attack-picker-tabs").querySelectorAll("button");
const pickerOptions = (f) => f.$("pc-attack-picker-select").children.map((option) => option.value);
async function pick(f, value) { const select = f.$("pc-attack-picker-select"); select.value = value; await select.emit("change"); await tick(); }
// Grapple and Shove live in the Azioni tab (docs/STUDIO_AZIONI_DI_TURNO.md, D1): the tab first, then the entry.
async function pickAction(f, value) {
  const tab = [...pickerTabs(f)].find((button) => button.textContent === "Azioni");
  if (tab && tab.getAttribute("aria-pressed") !== "true") { await tab.click(); await tick(); }
  await pick(f, value);
}

test("the picker: four tabs (Attacco, Magia, Capacità, Azioni), attack cantrips join Attacco", async () => {
  const f = fixture({ actions: [sword, axe, knownCantrips, attackSpells] }); await f.controller.ready; await tick();
  assert.equal(f.$("pc-attack-picker").hidden, false);
  assert.deepEqual(pickerTabs(f).map((button) => [button.textContent, button.getAttribute("aria-pressed")]),
    [["Attacco", "true"], ["Magia", "false"], ["Azioni", "false"]]);
  assert.deepEqual(pickerOptions(f), ["holy-sword", "axe", "cantrip::fire-bolt", "cantrip::ray-of-frost"], "attack cantrips sit right beside weapons in Attacco");
  assert.equal(f.$("pc-attack-picker-select").value, "holy-sword");
  await pick(f, "cantrip::fire-bolt");
  assert.equal(f.$("pc-attack-title").textContent, "Aria");
  assert.deepEqual([nameLine(f), facts(f)], ["", ""], "no line: its name, its tab and its kind are on the menu's button");
  assert.equal(f.$("pc-attack-picker-dropdown-button").querySelector(".picker-row-range").textContent, "Distanza");
  assert.equal(f.$("pc-attack-picker-select").value, "cantrip::fire-bolt");
  assert.equal(f.controller.getDraft().spellId, "fire-bolt");
  assert.equal(f.$("pc-attack-cantrip").hidden, true, "the picker replaces the cantrip select");
  assert.equal(f.$("pc-attack-cantrip-row").hidden, false, "the cantrip notes stay");
});

test("another weapon loads its action with a fresh draft; the target stays and the attack registers on it", async () => {
  const f = fixture({ actions: [sword, axe] }); await f.controller.ready;
  await f.select(["ghoul"]);
  assert.equal(f.$("pc-attack-picker-tabs").hidden, false, "Attacchi and Azioni: every creature has the turn's actions");
  await pick(f, "axe");
  assert.equal(f.$("pc-attack-title").textContent, "Aria");
  assert.equal(f.$("pc-attack-picker-select").value, "axe");
  assert.deepEqual(f.loads, ["holy-sword", "axe"]);
  assert.equal(f.controller.getDraft().targetId, "ghoul");
  await f.outcome("hit").click();
  await typeAmounts(f, ["9"]);
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual([f.calls[0].actionId, f.calls[0].targetId], ["axe", "ghoul"]);
  assert.deepEqual(f.calls[0].expectedAction, axe);
});

test("another cantrip of the same action changes in place, without loading the action again", async () => {
  const f = fixture({ actions: [knownCantrips, sword], actionId: "cantrip" }); await f.controller.ready; await tick();
  const loads = f.loads.length;
  await pick(f, "cantrip::ray-of-frost");
  assert.equal(f.controller.getDraft().spellId, "ray-of-frost");
  assert.equal(f.loads.length, loads);
  assert.equal(f.$("pc-attack-picker-select").value, "cantrip::ray-of-frost");
});

test("an attack with decisions asks before switching, and stays when the GM declines", async () => {
  let answer = false;
  const asked = [];
  const f = fixture({ actions: [sword, axe], confirm: (message) => { asked.push(message); return answer; } }); await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  // Bare outcome click without typed data does not prompt (CA-D6).
  await pick(f, "axe");
  assert.equal(asked.length, 0);
  await pick(f, "holy-sword");
  await f.outcome("hit").click();
  f.inputs()[0].value = "9"; await f.inputs()[0].emit("input");
  await pick(f, "axe");
  assert.equal(asked.length, 1);
  assert.equal(f.$("pc-attack-title").textContent, "Aria");
  assert.equal(f.$("pc-attack-picker-select").value, "holy-sword", "the select goes back to the attack in use");
  assert.equal(f.controller.getDraft().outcome, "hit");
  answer = true;
  await pick(f, "axe");
  assert.equal(f.$("pc-attack-title").textContent, "Aria");
  assert.equal(f.$("pc-attack-picker-select").value, "axe");
  assert.equal(f.controller.getDraft().outcome, "");
});

test("the kind of attack stands only on the selector, not in the menu's rows", async () => {
  const f = fixture({ actions: [sword, axe], attacker: { initiativeCard: { quickActions: [sword, axe] } } }); await f.controller.ready; await tick();
  assert.equal(f.$("pc-attack-picker-dropdown-button").querySelector(".picker-row-range").textContent, "Mischia");
  const rows = f.$("pc-attack-picker-menu").querySelectorAll("button");
  assert.ok(rows.length >= 2);
  for (const row of rows) {
    assert.equal(row.querySelector(".picker-row-range"), null);
    assert.doesNotMatch(textOf(row), /Mischia/);
  }
});

const noRollSpells = sanitizeQuickAction({ id: "spells", label: "Incantesimi", kind: "attack", source: { kind: "spell", spellIds: ["magic-missile", "guiding-bolt"] } });
const noRollCaster = { initiativeCard: { characterBuild: [{ classId: "mago", level: 5 }] }, classFeatureState: { resources: { "spell-slot-1": { current: 3 } } } };
const spellRow = (f, key) => f.$("pc-attack-picker-list").querySelector(`[data-picker-key="${key}"]`);
const pressedOutcomes = (f) => f.$("pc-attack-outcomes").querySelectorAll("button").filter((button) => button.getAttribute("aria-pressed") === "true").map((button) => button.dataset.outcome);

test("a spell that hits without a roll: its only outcome is already pressed, and that is no decision of the GM", async () => {
  const asked = [];
  const f = fixture({ actions: [sword, noRollSpells], attacker: noRollCaster, confirm: (message) => { asked.push(message); return false; } });
  await f.controller.ready; await tick();
  await pickerTabs(f)[1].click(); await tick();
  assert.equal(f.controller.getDraft().spellId, "magic-missile");
  assert.equal(f.controller.getDraft().outcome, "hit");
  assert.deepEqual(pressedOutcomes(f), ["hit"], "no click needed");
  assert.deepEqual([f.$("pc-attack-outcomes").hidden, f.$("pc-attack-outcome-block").hidden], [true, true], "nothing to choose: no button");
  assert.equal(facts(f), "Senza tiro per colpire", "the line above the damage says why");
  assert.equal(f.$("pc-attack-cantrip-note").textContent, "Dardi: 3 con questo slot; il primo spende lo slot. Registra un dardo alla volta, anche sullo stesso bersaglio. Lanciato dal pannello incantesimi è già registrato: non registrarlo qui.", "and the note does not say it again");
  assert.equal(f.$("pc-attack-apply").disabled, true, "nothing is recorded by itself: the target and the damage are still to come");
  await f.select(["ghoul"]);
  assert.equal(f.controller.getDraft().targetId, "ghoul");
  await f.select(["imp"]);
  assert.equal(f.controller.getDraft().targetId, "imp", "the map still drives the target");
  await f.keydown("Escape");
  assert.deepEqual(asked, [], "nothing to lose: it closes without asking");
  assert.deepEqual(f.closed.length, 1);
});

test("a spell that hits without a roll keeps the damage when the target changes", async () => {
  const f = fixture({ actions: [sword, noRollSpells], attacker: noRollCaster }); await f.controller.ready; await tick();
  await pickerTabs(f)[1].click(); await tick();
  await f.select(["ghoul"]);
  await typeAmounts(f, ["4"]);
  await f.select(["imp"]);
  assert.equal(f.controller.getDraft().targetId, "imp");
  assert.equal(f.inputs()[0].value, "4");
  await spellRow(f, "spells::guiding-bolt").click(); await tick();
  assert.equal(f.controller.getDraft().spellId, "guiding-bolt");
  assert.equal(f.controller.getDraft().outcome, "", "a roll to make: nothing is pressed for it");
  assert.deepEqual(pressedOutcomes(f), []);
  assert.deepEqual([f.$("pc-attack-outcomes").hidden, f.$("pc-attack-outcome-block").hidden], [false, false], "and its outcomes are back");
  await f.outcome("hit").click();
  await f.select(["ghoul"]);
  assert.equal(f.controller.getDraft().targetId, "ghoul");
  assert.equal(f.controller.getDraft().outcome, "hit");
  await spellRow(f, "spells::magic-missile").click(); await tick();
  assert.deepEqual(pressedOutcomes(f), ["hit"], "and back: pressed again");
  assert.equal(f.$("pc-attack-outcomes").hidden, true, "and out of sight");
});

test("a spell that hits without a roll: dart after dart, type and Enter; the focus moves only inside a panel in use", async () => {
  const quiet = fixture({ actions: [noRollSpells, sword], actionId: "spells", attacker: noRollCaster }); await quiet.controller.ready; await tick();
  assert.deepEqual(pressedOutcomes(quiet), ["hit"]);
  assert.ok(!quiet.inputs().includes(quiet.documentRef.activeElement), "opening on its own, the console leaves the keyboard to the map");
  const f = fixture({ actions: [sword, noRollSpells], attacker: noRollCaster }); await f.controller.ready; await tick();
  f.documentRef.hasFocus = () => true;
  await f.select(["ghoul"]);
  await pickerTabs(f)[1].click(); await tick();
  assert.equal(f.documentRef.activeElement, f.inputs()[0], "chosen in the panel: straight to the damage");
  await typeAmounts(f, ["4"]);
  await f.keydown("Enter"); await tick();
  assert.equal(f.calls.length, 1);
  assert.deepEqual([f.calls[0].outcome, f.calls[0].targetId, f.calls[0].componentAmounts], ["hit", "ghoul", { c1: 4 }]);
  assert.deepEqual(pressedOutcomes(f), ["hit"], "the next dart is ready");
  assert.equal(f.controller.getDraft().targetId, "ghoul");
  assert.equal(f.documentRef.activeElement, f.inputs()[0], "and its damage waits for the keyboard");
});

test("the attack spells tab and a single entry", async () => {
  const f = fixture({ actions: [sword, attackSpells] }); await f.controller.ready; await tick();
  await pickerTabs(f)[1].click(); await tick();
  assert.equal(pickerTabs(f)[1].textContent, "Magia");
  assert.equal(f.controller.getDraft().spellId, "guiding-bolt");
  assert.equal(f.$("pc-attack-picker-select").hidden, true, "one entry in the tab: no select");
  // A single weapon still shows the picker: the Azioni tab beside Attacco (Scatto, Disimpegno, Schivata, Lotta, Spinta).
  const single = fixture({ actions: [sword] }); await single.controller.ready;
  assert.equal(single.$("pc-attack-picker").hidden, false);
  assert.deepEqual(pickerOptions(single), ["holy-sword"]);
  assert.deepEqual(pickerTabs(single).map((button) => button.textContent), ["Attacco", "Azioni"]);
});

test("the console answers the turn controller's ping while it is open, and stops once closed", async () => {
  const listeners = new Set(), sent = [];
  const broadcast = { onMessage: (channel, listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    sendMessage: async (channel, data, options) => { sent.push({ channel, data, options }); } };
  const f = fixture({ broadcast }); await f.controller.ready;
  for (const listener of listeners) listener({ data: { type: "ping" } });
  await tick();
  assert.deepEqual(sent, [{ channel: "com.thebigpicture.initiative/pc-attack-console", data: { type: "pong", sourceId: "aria", actionId: "holy-sword" },
    options: { destination: "LOCAL" } }]);
  await f.$("pc-attack-close").click();
  assert.equal(listeners.size, 0);
});

test("the header's ⋯ holds the turn auto-open: it toggles, and Esc closes it before the console", async () => {
  const autoOpenOption = { subscribe: async (listener) => { listener(false); return () => {}; }, set: async () => {}, stop() {} };
  const f = fixture({ autoOpenOption }); await f.controller.ready; await tick();
  const more = f.$("pc-attack-more"), menu = f.$("pc-attack-more-menu");
  assert.equal(menu.hidden, true, "closed at first");
  await more.click();
  assert.deepEqual([menu.hidden, more.getAttribute("aria-expanded")], [false, "true"]);
  await more.click();
  assert.deepEqual([menu.hidden, more.getAttribute("aria-expanded")], [true, "false"]);
  await more.click();
  await f.keydown("Escape");
  assert.equal(menu.hidden, true);
  assert.deepEqual(f.closed, [], "the console stays open");
  await f.keydown("Escape");
  assert.equal(f.closed.length, 1, "the next Esc closes it");
});

test("the header switch shows and changes the turn auto-open option", async () => {
  const values = [];
  let notify = null;
  const autoOpenOption = { subscribe: async (listener) => { notify = listener; listener(false); return () => { notify = null; }; },
    set: async (value) => { values.push(value); }, stop() {} };
  const f = fixture({ autoOpenOption }); await f.controller.ready; await tick();
  const box = f.$("pc-attack-auto-open");
  assert.equal(f.$("pc-attack-auto-open-row").hidden, false);
  assert.equal(box.checked, false);
  box.checked = true; await box.emit("change"); await tick();
  assert.deepEqual(values, [true]);
  assert.match(f.$("pc-attack-status").textContent, /si aprirà da sola a ogni turno di un personaggio o alleato/);
  notify(false);
  assert.equal(box.checked, false, "a change made in the options panel shows here");
  await f.$("pc-attack-close").click();
  assert.equal(notify, null);
});

// A cleric with a cantrip attack, a book and a slot spent; concentrating on Bless.
const clericCard = { characterBuild: [{ classId: "chierico", level: 3 }], quickActions: [sword, sanitizeQuickAction({ id: "cantrip", label: "Trucchetto", kind: "attack",
  source: { kind: "cantrip" } })], spellbook: { spellIds: ["sacred-flame", "light", "bless", "shield-of-faith", "spiritual-weapon"] } };
const clericMeta = { initiativeCard: clericCard, classFeatureState: { resources: { "spell-slot-1": { current: 1 } } },
  "com.thebigpicture.initiative/concentration": { bless: { spellId: "bless", name: "Benedizione" } } };
// online(): whether the tracker answers now (a closed tracker answers nothing; open it with goOnline).
test("A1 · la console riapre il tracker senza duplicare il lancio razziale", async () => {
  const card = {species:{id:"tiefling"},characterBuild:[{classId:"mago",level:5}],abilityModifiers:{cha:2}};
  let open = false;
  const bus = launchBroadcast({online:()=>open});
  const f = fixture({card,attacker:{initiativeCard:card},broadcast:bus.broadcast,openTracker:async()=>open=true});
  await f.controller.ready; await tick();
  await pickerTabs(f).find(b=>b.textContent==="Magia").click(); await tick();
  await f.$("pc-attack-picker-list").querySelectorAll("button").find(b=>/Oscurità/.test(textOf(b))).click();
  await tick();
  const button=f.$("pc-attack-launch-button");
  assert.equal(button.textContent,"Lancia");
  assert.doesNotMatch(textOf(f.$("pc-attack-launch")),/Su di sé/);
  const before=sheetOpened.length;
  await Promise.all([button.click(),button.click()]);
  await new Promise(resolve=>setTimeout(resolve,110));
  const sent=bus.sent.filter(s=>s.data.type==="launch").map(s=>s.data);
  assert.equal(sent.length,2);
  assert.equal(new Set(sent.map(m=>m.requestId)).size,1);
  assert.deepEqual(sent[0].featureSpell,{featureId:"specie-tiefling-eredita-infernale-oscurita",spellId:"darkness"});
  assert.equal(sheetOpened.length,before);
  assert.equal(button.disabled,false);
  f.controller.destroy();
});

function launchBroadcast({ ack = true, result = { ok: true, mode: "review" }, online = () => true } = {}) {
  const listeners = new Set(), sent = [];
  return { sent, broadcast: {
    onMessage: (channel, listener) => { const entry = { channel, listener }; listeners.add(entry); return () => listeners.delete(entry); },
    sendMessage: async (channel, data) => {
      sent.push({ channel, data });
      if (data.type !== "launch" || !online()) return;
      const reply = (message) => { for (const entry of [...listeners]) if (entry.channel === channel) entry.listener({ data: message }); };
      setTimeout(() => {
        if (ack) reply({ type: "launch-accepted", requestId: data.requestId });
        if (result) reply({ type: "launch-result", requestId: data.requestId, ...result });
      }, 0);
    } } };
}

test("a spell's card shares the fixed row: the attack's defenses leave with the attack and come back with it", async () => {
  const f = fixture({ card: clericCard, attacker: clericMeta, defenses: { resistances: ["slashing", "bludgeoning", "piercing"], immunities: [], vulnerabilities: [] } });
  await f.controller.ready; await tick();
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  assert.ok(f.$("pc-attack-defenses").children.length > 0, "the attack shows them");
  await pickerTabs(f)[1].click(); await tick();
  assert.equal(f.$("pc-attack-launch-button").hidden, false);
  assert.equal(f.$("pc-attack-defenses").children.length, 0, "not under Lancia");
  await pickerTabs(f)[0].click(); await tick();
  assert.equal(f.$("pc-attack-apply").hidden, false);
  assert.ok(f.$("pc-attack-defenses").children.length > 0, "back with the attack");
});

test("a spell the console does not resolve shows its card instead of the form; the attack waits behind it", async () => {
  const f = fixture({ card: clericCard, attacker: clericMeta }); await f.controller.ready; await tick();
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  const tabs = pickerTabs(f).map((button) => button.textContent);
  assert.deepEqual(tabs, ["Attacco", "Magia", "Capacità", "Azioni"], "a cleric has four tabs");
  await pickerTabs(f)[1].click(); await tick();
  assert.equal(f.$("pc-attack-attack-view").hidden, true);
  assert.equal(f.$("pc-attack-launch").hidden, false);
  assert.equal(f.$("pc-attack-title").textContent, "Aria");
  assert.equal(nameLine(f), "", "the list's row names it, its group says the level");
  const list = f.$("pc-attack-picker-list");
  assert.deepEqual(list.querySelectorAll(".picker-level").map((header) => header.textContent), ["Trucchetti", "1° livello", "2° livello"], "non-attack cantrips and spells by level");
  assert.deepEqual(list.querySelectorAll(".picker-level").filter((header) => header.dataset.slots).map((header) => header.dataset.slots), ["slot 1/4", "slot 2/2"], "the slots by level");
  const rows = list.querySelectorAll("button");
  assert.deepEqual(rows.map((row) => textOf(row).trim()), ["Luce Azione", "Benedizione C Azione", "Scudo della fede C Bonus", "Arma spirituale Bonus"],
    "the casting time and aligned circular C/R micro-badges at a glance");
  await rows[1].click(); await tick();
  assert.match(textOf(f.$("pc-attack-picker-list").querySelector('[aria-pressed="true"]')), /Benedizione/);
  assert.match(textOf(f.$("pc-attack-launch")), /Concentrazione/);
  assert.equal(f.$("pc-attack-launch-button").textContent, "Lancia");
  assert.equal(f.$("pc-attack-launch-button").hidden, false, "Lancia waits in the fixed row");
  assert.equal(f.$("pc-attack-apply").hidden, true, "Registra gives way to it");
  const accordion = f.$("pc-attack-launch").querySelector("details");
  assert.equal(accordion.querySelector("summary").textContent, "Dettagli");
  assert.ok(accordion.querySelectorAll(".spell-text").length > 0, "with the text of the spell");
  accordion.open = true; await accordion.emit("toggle");
  assert.equal(textOf(f.$("pc-attack-caster")).trim(), "Concentrazione: Benedizione", "only the concentration in progress");
  assert.equal(list.hidden, false);
  assert.equal(f.$("pc-attack-picker-select").hidden, true, "the spells tab is a list, not a select");
  await rows[2].click(); await tick();
  assert.equal(f.$("pc-attack-title").textContent, "Aria");
  assert.match(textOf(list.querySelectorAll("button")[2]), /Scudo della fede/);
  assert.equal(list.querySelectorAll("button")[2].getAttribute("aria-pressed"), "true");
  assert.match(textOf(f.$("pc-attack-launch")), /Lanciandolo termina la concentrazione su Benedizione/);
  await pickerTabs(f)[0].click(); await tick();
  assert.equal(f.$("pc-attack-attack-view").hidden, false);
  assert.equal(f.controller.getDraft().outcome, "hit", "the attack in progress is still there");
  assert.equal(f.$("pc-attack-caster").hidden, true, "the attacks tab shows no slots");
});

test("Lancia casts a 1st-level spell with the slot the GM chooses, by default the first level with one left", async () => {
  const ok = launchBroadcast();
  const f = fixture({ card: clericCard, attacker: clericMeta, broadcast: ok.broadcast }); await f.controller.ready; await tick();
  await pickerTabs(f)[1].click(); await tick();
  await f.$("pc-attack-picker-list").querySelectorAll("button")[1].click(); await tick();
  const select = f.$("pc-attack-launch").querySelector("select");
  assert.deepEqual([select.getAttribute("aria-label"), select.value], ["Slot del lancio", "1"]);
  assert.deepEqual(select.children.map((option) => option.textContent), ["1° · 1/4", "2° · 2/2"]);
  select.value = "2"; await select.emit("change");
  await f.$("pc-attack-launch-button").click(); await tick(); await tick();
  assert.equal(ok.sent.find((message) => message.data.type === "launch").data.slotLevel, 2);
  // A 2nd-level spell has one level of slots to spend: nothing to choose.
  await f.$("pc-attack-picker-list").querySelectorAll("button")[3].click(); await tick();
  assert.equal(f.$("pc-attack-launch").querySelector("select"), null);
});

test("Lancia asks the tracker; its answer, or its silence, is the status", async () => {
  const ok = launchBroadcast();
  const f = fixture({ card: clericCard, attacker: clericMeta, broadcast: ok.broadcast }); await f.controller.ready; await tick();
  await pickerTabs(f)[1].click(); await tick();
  await f.$("pc-attack-picker-list").querySelectorAll("button")[1].click(); await tick();
  await f.$("pc-attack-launch-button").click(); await tick(); await tick();
  const launch = ok.sent.find((message) => message.data.type === "launch");
  assert.equal(launch.channel, "com.thebigpicture.initiative/pc-attack-spell-launch");
  assert.deepEqual([launch.data.sourceId, launch.data.actionId], ["aria", "book:bless"]);
  assert.equal(f.$("pc-attack-status").textContent, "Benedizione: pannello incantesimi aperto.");
  // The tracker closed: the console opens it and asks again while it loads.
  let open = false, opened = 0;
  const closed = launchBroadcast({ online: () => open });
  const g = fixture({ card: clericCard, attacker: clericMeta, broadcast: closed.broadcast,
    openTracker: async () => { opened += 1; setTimeout(() => { open = true; }, 60); } });
  await g.controller.ready; await tick();
  await pickerTabs(g)[1].click(); await tick();
  await g.$("pc-attack-picker-list").querySelectorAll("button")[1].click(); await tick();
  await g.$("pc-attack-launch-button").click();
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(opened, 1, "the tracker opened once");
  assert.equal(g.$("pc-attack-status").textContent, "Benedizione: pannello incantesimi aperto.");
  assert.equal(closed.sent.filter((message) => message.data.type === "launch").length >= 2, true, "asked again once open");
  // A tracker that cannot open: the 🪄 menu, by hand.
  const dead = launchBroadcast({ online: () => false });
  const h = fixture({ card: clericCard, attacker: clericMeta, broadcast: dead.broadcast, openTracker: async () => { throw new Error("no"); } });
  await h.controller.ready; await tick();
  await pickerTabs(h)[1].click(); await tick();
  await h.$("pc-attack-picker-list").querySelectorAll("button")[1].click(); await tick();
  await h.$("pc-attack-launch-button").click();
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.match(h.$("pc-attack-status").textContent, /Il tracker non risponde: lancia Benedizione dal suo menu 🪄\./);
});

test("an actor with spells and no attack opens on its spells", async () => {
  const card = { characterBuild: [{ classId: "chierico", level: 1 }], quickActions: [], spellbook: { spellIds: ["light", "bless"] } };
  const f = fixture({ card, attacker: { initiativeCard: card }, actionId: "" }); await f.controller.ready; await tick();
  assert.equal(f.controller.getDraft(), null);
  assert.equal(f.$("pc-attack-form").hidden, false);
  assert.equal(f.$("pc-attack-attack-view").hidden, true);
  assert.equal(f.$("pc-attack-title").textContent, "Aria");
  assert.match(textOf(f.$("pc-attack-picker-list").querySelector('[aria-pressed="true"]')), /Luce/);
});

test("a blade cantrip points to the weapon attack", async () => {
  const card = { quickActions: [sword], spellbook: { spellIds: ["tasha-lama-roboante", "light"] } };
  const f = fixture({ card, attacker: { initiativeCard: card } }); await f.controller.ready; await tick();
  await pickerTabs(f)[1].click(); await tick();
  assert.equal(f.$("pc-attack-title").textContent, "Aria");
  assert.match(textOf(f.$("pc-attack-picker-list").querySelector('[aria-pressed="true"]')), /Lama Roboante/);
  assert.match(textOf(f.$("pc-attack-launch")), /Si lancia con un attacco con arma da mischia/);
  assert.equal(f.$("pc-attack-launch-button").hidden, true, "no Lancia for a blade cantrip");
});

function followBroadcast() {
  const listeners = new Set();
  return {
    broadcast: { onMessage: (channel, listener) => { listeners.add(listener); return () => listeners.delete(listener); }, sendMessage: async () => {} },
    follow: async (sourceId, name) => { for (const listener of [...listeners]) listener({ data: { type: "follow", sourceId, name } }); await tick(); await tick(); },
  };
}

test("a clean console follows the turn: the new actor in place, a fresh attack, no undo of the previous one", async () => {
  const bus = followBroadcast();
  const f = fixture({ broadcast: bus.broadcast }); await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  await typeAmounts(f, ["8", "9"]);
  await f.$("pc-attack-apply").click(); await tick();
  assert.equal(f.$("pc-attack-undo").hidden, false);
  await bus.follow("imp", "Imp");
  assert.equal(f.sources.at(-1), "imp");
  assert.equal(f.loads.at(-1), "", "the new actor opens on its own last attack");
  assert.equal(f.$("pc-attack-title").textContent, "Imp", "the title names the new actor");
  assert.equal(f.controller.getDraft().outcome, "");
  assert.equal(f.$("pc-attack-undo").hidden, true);
  assert.equal(f.$("pc-attack-status").textContent, "Turno di Imp.");
  await bus.follow("imp", "Imp");
  assert.equal(f.sources.filter((id) => id === "imp").length, 1, "the same actor again changes nothing");
});

// Lot L11 of the bugfix pass (AT-06): a turn change during a load was set aside like one that waits for the GM, and a
// clean console stayed on the previous actor.
test("L11: un cambio turno arrivato mentre la console carica la sposta sul nuovo personaggio a fine caricamento", async () => {
  const bus = followBroadcast();
  const f = fixture({ broadcast: bus.broadcast, turnState: { order: ["aria", "imp"], current: 0, round: 2 } }); await f.controller.ready; await tick();
  const load = f.runtime.getPcAttackPresentation;
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  f.runtime.getPcAttackPresentation = async (...args) => { await gate; return load(...args); };
  // The turn moves to the imp: the console loads it (a load in progress)…
  await bus.follow("imp", "Imp");
  assert.equal(f.sources.includes("imp"), false, "still loading the imp");
  // …and the turn moves on again before the load ends.
  await bus.follow("ghoul", "Ghoul");
  f.runtime.getPcAttackPresentation = load;
  release(); await tick(); await tick(); await tick();
  assert.equal(f.sources.at(-1), "ghoul");
  assert.equal(f.$("pc-attack-title").textContent, "Ghoul");
  assert.equal(f.$("pc-attack-follow").hidden, true);
});

test("a console holding decisions waits: the bar offers the move, after a confirmation", async () => {
  const bus = followBroadcast();
  let answer = false;
  const f = fixture({ broadcast: bus.broadcast, confirm: () => answer }); await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  f.inputs()[0].value = "9"; await f.inputs()[0].emit("input");
  await bus.follow("imp", "Imp");
  assert.equal(f.sources.includes("imp"), false);
  const bar = f.$("pc-attack-follow");
  assert.equal(bar.hidden, false);
  assert.match(textOf(bar), /È il turno di Imp\./);
  const button = bar.querySelector("button");
  assert.equal(button.textContent, "Passa a Imp");
  await button.click(); await tick();
  assert.equal(f.sources.includes("imp"), false, "the GM declined: the attack stays");
  answer = true;
  await button.click(); await tick(); await tick();
  assert.equal(f.sources.at(-1), "imp");
  assert.equal(bar.hidden, true);
});

test("a spell that hits without a roll: the turn moves on freely until a damage is typed", async () => {
  const open = async (bus) => {
    const f = fixture({ broadcast: bus.broadcast, actions: [sword, noRollSpells], attacker: noRollCaster }); await f.controller.ready; await tick();
    await pickerTabs(f)[1].click(); await tick();
    await f.select(["ghoul"]);
    return f;
  };
  const freeBus = followBroadcast(), free = await open(freeBus);
  assert.deepEqual(pressedOutcomes(free), ["hit"]);
  await freeBus.follow("imp", "Imp"); await tick();
  assert.equal(free.sources.at(-1), "imp", "only the outcome it pressed itself: nothing holds the console");
  const heldBus = followBroadcast(), held = await open(heldBus);
  await typeAmounts(held, ["4"]);
  await heldBus.follow("imp", "Imp");
  assert.equal(held.sources.includes("imp"), false, "a damage typed holds it");
  assert.match(textOf(held.$("pc-attack-follow")), /È il turno di Imp\./);
});

test("a turn back to the console's actor clears the bar; a clean console closes on a turn with nothing to show", async () => {
  const bus = followBroadcast();
  const f = fixture({ broadcast: bus.broadcast }); await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  f.inputs()[0].value = "9"; await f.inputs()[0].emit("input");
  await bus.follow("imp", "Imp");
  assert.equal(f.$("pc-attack-follow").hidden, false);
  await bus.follow("aria", "Aria");
  assert.equal(f.$("pc-attack-follow").hidden, true);
  await bus.follow("", "");
  assert.deepEqual(f.closed, [], "a held console never closes by itself");
  assert.equal(f.$("pc-attack-follow").querySelector("button").textContent, "Chiudi");
  const clean = followBroadcast();
  const h = fixture({ broadcast: clean.broadcast }); await h.controller.ready;
  await clean.follow("", "");
  assert.deepEqual(h.closed, ["com.thebigpicture.initiative/pc-attack"]);
});

// A 3rd level barbarian, 2 rages left of 3: its features fill the Capacità tab (Rage first, the usable ones first).
const barbarianCard = { characterBuild: [{ classId: "barbaro", level: 3 }], quickActions: [sword, { id: "rage", label: "Ira", kind: "feature", featureId: "barbaro-ira" }] };
const rageStatus = (active = false) => ({ enabledIds: ["barbaro-ira"], activeFeatureIds: active ? ["barbaro-ira"] : [],
  active: active ? { "barbaro-ira": [{ instanceId: "rage-1", remainingRounds: 9 }] } : {},
  resources: { "barbaro-ira": [{ poolId: "barbaro-ira-usi", name: "Ire", current: 2, maximum: 3, unlimited: false }] } });
// The runtime the console calls for a feature, as the character sheet does (classFeatureRuntime.js).
function fakeFeatureRuntime() {
  const calls = [];
  const record = (fn) => async (...args) => { calls.push([fn, ...args]); return {}; };
  return { calls, runtime: { activateClassFeature: record("activateClassFeature"), deactivateClassFeature: record("deactivateClassFeature"),
    applyLayOnHands: record("applyLayOnHands"), purifyClassFeatureSpell: record("purifyClassFeatureSpell"),
    adjustClassFeatureResource: record("adjustClassFeatureResource"), createClassFeatureSpellSlot: record("createClassFeatureSpellSlot"),
    convertClassFeatureSpellSlot: record("convertClassFeatureSpellSlot"), applySorcerousRestoration: record("applySorcerousRestoration") } };
}

test("the Capacità tab lists the features by group with their activation and uses; Attiva runs the feature in the console", async () => {
  const runtime = fakeFeatureRuntime();
  const f = fixture({ card: barbarianCard, attacker: { initiativeCard: barbarianCard }, featureState: rageStatus(), featureRuntime: runtime.runtime });
  await f.controller.ready; await tick();
  assert.deepEqual(pickerTabs(f).map((button) => button.textContent), ["Attacco", "Capacità", "Azioni"]);
  await pickerTabs(f)[1].click(); await tick();
  const list = f.$("pc-attack-picker-list");
  assert.equal(list.hidden, false, "the features tab is a list");
  assert.deepEqual(list.querySelectorAll(".picker-level").map((header) => header.textContent), ["Utilizzabili", "Altre capacità"]);
  assert.match(textOf(list.querySelectorAll("button")[0]), /Ira.*Azione bonus 2\/3/);
  assert.equal(f.$("pc-attack-title").textContent, "Aria");
  assert.match(textOf(f.$("pc-attack-picker-list").querySelector('[aria-pressed="true"]')), /Ira/);
  assert.equal(nameLine(f), "");
  assert.deepEqual([f.$("pc-attack-launch").querySelector(".launch-title").textContent, f.$("pc-attack-launch").querySelector(".launch-status-pill").textContent], ["Ira", "Su di sé"], "the card says what its words refer to");
  assert.doesNotMatch(textOf(f.$("pc-attack-launch")), /Azione bonus/, "its cost is on its row: once");
  const firstRow = list.querySelectorAll("button")[0];
  assert.deepEqual([firstRow.querySelector(".picker-row-cost").querySelector("[data-cost]").dataset.cost, textOf(firstRow.querySelector(".picker-row-marks")).trim()], ["bonus", "2/3"], "the cost in its column, the uses in theirs");
  assert.doesNotMatch(textOf(list.querySelectorAll("button")[0]), /\p{Extended_Pictographic}/u, "no emoji in the panel's rows");
  assert.deepEqual([f.$("pc-attack-total").textContent, f.$("pc-attack-total").title], ["", "Ire 2/3"], "the uses left on the row too: their name in the tooltip beside the button");
  assert.ok(f.$("pc-attack-launch").querySelector("details"), "its text in the accordion");
  assert.equal(f.$("pc-attack-launch-button").textContent, "Attiva");
  await f.$("pc-attack-launch-button").click(); await tick();
  assert.deepEqual(runtime.calls, [["activateClassFeature", { sourceId: "aria", featureId: "barbaro-ira" }]], "the sheet's call, never through the tracker");
  assert.match(f.$("pc-attack-status").textContent, /Capacità attivata: Ira\./);
});

test("opened without an entry asked, the console goes back to the entry last used with the actor", async () => {
  const stored = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => { stored.set(key, String(value)); } } });
  try {
    const runtime = fakeFeatureRuntime();
    const f = fixture({ card: barbarianCard, attacker: { initiativeCard: barbarianCard }, featureState: rageStatus(), featureRuntime: runtime.runtime, actionId: "" });
    await f.controller.ready; await tick();
    assert.equal(f.$("pc-attack-picker-select").value, "holy-sword", "nothing used yet: the first attack");
    await pickerTabs(f)[1].click(); await tick();
    assert.equal(stored.size, 0, "choosing an entry is not using it");
    await f.$("pc-attack-launch-button").click(); await tick();
    assert.deepEqual([...stored.values()], ["feature::barbaro-ira"]);

    const again = fixture({ card: barbarianCard, attacker: { initiativeCard: barbarianCard }, featureState: rageStatus(), featureRuntime: runtime.runtime, actionId: "" });
    await again.controller.ready; await tick();
    assert.match(textOf(again.$("pc-attack-picker-list").querySelector('[aria-pressed="true"]')), /Ira/, "the card's 🗡️ reopens on Rage");
    const asked = fixture({ card: barbarianCard, attacker: { initiativeCard: barbarianCard }, featureState: rageStatus(), featureRuntime: runtime.runtime, actionId: "holy-sword" });
    await asked.controller.ready; await tick();
    assert.equal(asked.$("pc-attack-picker-select").value, "holy-sword", "an entry asked wins over the remembered one");
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous); else delete globalThis.localStorage;
  }
});

test("an active Rage ends as a bonus action and a passive feature is only read", async () => {
  const runtime = fakeFeatureRuntime();
  const f = fixture({ card: barbarianCard, attacker: { initiativeCard: barbarianCard }, featureState: rageStatus(true), featureRuntime: runtime.runtime });
  await f.controller.ready; await tick();
  await pickerTabs(f)[1].click(); await tick();
  assert.match(textOf(f.$("pc-attack-launch")), /Attiva · 9 r/);
  assert.equal(f.$("pc-attack-launch-button").textContent, "Fine Ira · bonus");
  await f.$("pc-attack-launch-button").click(); await tick();
  assert.deepEqual(runtime.calls, [["deactivateClassFeature", "aria", "rage-1", {voluntary:true}]]);
  assert.match(f.$("pc-attack-status").textContent, /Capacità terminata: Ira\./);
  await f.$("pc-attack-picker-list").querySelectorAll("button")[2].click(); await tick();
  assert.match(textOf(f.$("pc-attack-picker-list").querySelector('[aria-pressed="true"]')), /Difesa Senza Armatura/);
  assert.match(textOf(f.$("pc-attack-picker-list").querySelector('[aria-pressed="true"]')), /Passiva/, "what it is, on its row");
  assert.doesNotMatch(textOf(f.$("pc-attack-launch")), /Passiva/);
  assert.equal(f.$("pc-attack-launch-button").hidden, true, "a passive feature has no button");
});

// A 20th level paladin of Devotion: its auras toggle, Lay on Hands asks its points, Purifying Touch the spell to end.
const paladinCard = { characterBuild: [{ classId: "paladino", level: 20, subclassId: "paladino-giuramento-di-devozione" }], abilityModifiers: { cha: 4 },
  quickActions: [sword] };
const paladinState = (active = {}) => ({ enabledIds: [], activeFeatureIds: Object.keys(active), active,
  resources: { "paladino-imposizione-delle-mani": [{ poolId: "paladino-imposizione-mani-punti", name: "Riserva", current: 100, maximum: 100, unlimited: false }] } });
const featureRow = (f, pattern) => f.$("pc-attack-picker-list").querySelectorAll("button").find((row) => pattern.test(textOf(row)));
async function openFeatures(f) { await pickerTabs(f).find((button) => button.textContent === "Capacità").click(); await tick(); }

test("a paladin's aura is usable and toggles: Attiva with its radius, then Disattiva", async () => {
  const runtime = fakeFeatureRuntime();
  const off = fixture({ card: paladinCard, attacker: { initiativeCard: paladinCard }, featureState: paladinState(), featureRuntime: runtime.runtime });
  await off.controller.ready; await tick(); await openFeatures(off);
  await featureRow(off, /Aura di Protezione/).click(); await tick();
  assert.match(textOf(off.$("pc-attack-launch")), /Aura 9 m/);
  assert.equal(off.$("pc-attack-launch-button").textContent, "Attiva");
  await off.$("pc-attack-launch-button").click(); await tick();
  assert.deepEqual(runtime.calls.at(-1), ["activateClassFeature", { sourceId: "aria", featureId: "paladino-aura-di-protezione" }]);
  const on = fixture({ card: paladinCard, attacker: { initiativeCard: paladinCard }, featureRuntime: runtime.runtime,
    featureState: paladinState({ "paladino-aura-di-protezione": [{ instanceId: "aura-1", remainingRounds: null }] }) });
  await on.controller.ready; await tick(); await openFeatures(on);
  await featureRow(on, /Aura di Protezione/).click(); await tick();
  assert.equal(on.$("pc-attack-launch-button").textContent, "Disattiva");
  await on.$("pc-attack-launch-button").click(); await tick();
  assert.deepEqual(runtime.calls.at(-1), ["deactivateClassFeature", "aria", "aura-1"]);
  assert.match(on.$("pc-attack-status").textContent, /Capacità disattivata: Aura di Protezione\./);
});

test("Lay on Hands takes its points in the card and heals the creature selected; Purifying Touch ends the target's spell", async () => {
  const runtime = fakeFeatureRuntime();
  const f = fixture({ card: paladinCard, attacker: { initiativeCard: paladinCard }, featureState: paladinState(), featureRuntime: runtime.runtime });
  await f.controller.ready; await tick();
  f.items[1].metadata[META]["com.thebigpicture.initiative/spells"] = [{ instanceId: "hold-1", name: "Blocca persone" }];
  await f.select(["ghoul"]);
  await openFeatures(f);
  await featureRow(f, /Imposizione delle Mani/).click(); await tick();
  const inputs = f.$("pc-attack-launch").querySelectorAll("input");
  assert.equal(inputs.length, 1, "the points");
  assert.equal(inputs[0].max, "100");
  inputs[0].value = "7"; await inputs[0].emit("input");
  assert.equal(f.$("pc-attack-launch-button").textContent, "Usa");
  await f.$("pc-attack-launch-button").click(); await tick();
  assert.deepEqual(runtime.calls.at(-1), ["applyLayOnHands",
    { sourceId: "aria", featureId: "paladino-imposizione-delle-mani", targetIds: ["ghoul"], mode: "heal", value: "7" }]);
  await featureRow(f, /Tocco Purificatore/).click(); await tick();
  assert.match(textOf(f.$("pc-attack-launch")), /Bersaglio: Ghoul/);
  assert.match(textOf(f.$("pc-attack-launch")), /Blocca persone/);
  await f.$("pc-attack-launch-button").click(); await tick();
  assert.deepEqual(runtime.calls.at(-1), ["purifyClassFeatureSpell",
    { sourceId: "aria", featureId: "paladino-tocco-purificatore", targetIds: ["ghoul"], spellInstanceId: "hold-1", spellName: "Blocca persone" }]);
});

test("the extras' title stands only over rows to title; the amount's box takes only the formula it can hold", async () => {
  const f = fixture(); await f.controller.ready; await tick();
  await f.select(["ghoul"]);
  await f.outcome("hit").click(); await tick();
  assert.equal(f.$("pc-attack-extras-caption").hidden, true, "no row to title: only its button, on the damage row");
  assert.equal(f.$("pc-attack-add-extra").hidden, false);
  await f.$("pc-attack-add-extra").click(); await tick();
  assert.equal(f.$("pc-attack-extras-caption").hidden, false, "a component added: its title");
  assert.equal(f.$("pc-attack-extras").querySelector('[data-extra-field="label"]').placeholder, "Etichetta", "nothing to cut in a narrow field");
  const maul = sanitizeQuickAction({ id: "maul", label: "Maglio", kind: "attack", range: "melee", components: [{ id: "c1", type: "bludgeoning", formula: "2d6+1d8+4" }, { id: "c2", type: "fire", formula: "1d12+4" }] });
  const g = fixture({ action: maul }); await g.controller.ready; await tick();
  await g.select(["ghoul"]);
  await g.outcome("hit").click(); await tick();
  assert.deepEqual(g.inputs().map((input) => input.placeholder), ["Tot.", "Tot."], "formula shown once beside type, neutral prompt in box");
  assert.match(textOf(g.$("pc-attack-damage")), /2d6\+1d8\+4/);
});

test("the keyboard: the focus goes to the damage to type, Enter registers when ready, Esc asks before dropping the attack", async () => {
  const asked = [];
  const f = fixture({ confirm: (message) => { asked.push(message); return false; } }); await f.controller.ready; await tick();
  await f.select(["ghoul"]);
  await f.outcome("hit").click(); await tick();
  const [first, second] = f.inputs();
  assert.equal(f.documentRef.activeElement, first, "Colpito: the first damage field");
  assert.deepEqual([first.placeholder, second.placeholder], ["Tot.", "Tot."], "neutral placeholder in damage boxes");
  first.value = "9"; await first.emit("input");
  await f.keydown("Enter");
  assert.equal(f.calls.length, 0, "not ready: Enter does nothing");
  second.focus(); second.value = "4"; await second.emit("input");
  await f.keydown("Escape");
  assert.equal(asked.at(-1).title, "Scartare le modifiche?");
  await f.$("pc-attack-close").click();
  assert.deepEqual(asked[1], asked[0]);
  assert.deepEqual(f.closed, [], "the GM kept the attack");
  await f.keydown("Enter");
  assert.equal(f.calls.length, 1, "ready: Enter registers");
  assert.deepEqual(f.calls[0].componentAmounts, { c1: 9, c2: 4 });
  await f.keydown("Escape");
  assert.equal(asked.length, 2, "a fresh attack closes without asking");
  assert.equal(f.closed.length, 1);
});

test("the lists: the favourites first, a search in long lists, the features to read folded", async () => {
  const f = fixture({ card: clericCard, attacker: clericMeta }); await f.controller.ready; await tick();
  assert.deepEqual(f.$("pc-attack-picker-select").children.map((option) => option.textContent), ["Spada sacra", "Fiamma sacra · Azione"],
    "weapons and attack cantrips share the Attacco selector");
  const book = Array.from({ length: 14 }, (_, index) => ["bless", "shield-of-faith", "cure-wounds", "command", "sanctuary", "guiding-bolt", "healing-word",
    "inflict-wounds", "detection-of-evil-and-good", "create-or-destroy-water", "purify-food-and-drink", "aid", "lesser-restoration", "spiritual-weapon"][index]);
  const longCard = { ...clericCard, spellbook: { spellIds: book, pinnedIds: ["aid"] } };
  const g = fixture({ card: longCard, attacker: { ...clericMeta, initiativeCard: longCard } }); await g.controller.ready; await tick();
  await pickerTabs(g).find((button) => button.textContent === "Magia").click(); await tick();
  const list = g.$("pc-attack-picker-list");
  assert.equal(list.querySelectorAll(".picker-level")[0].textContent, "★ Preferiti", "the favourites first");
  assert.match(textOf(list.querySelectorAll("button")[0]), /^ ?Aiuto .*2°/, "a favourite names its level");
  const search = g.$("pc-attack-picker-search");
  assert.equal(search.hidden, false, "more than twelve: a search");
  assert.equal(list.dataset.short, "false", "a long list keeps room for itself");
  search.value = "cura"; await search.emit("input");
  assert.deepEqual(list.querySelectorAll("button").filter((row) => !row.hidden).map((row) => row.dataset.name), ["Cura ferite"]);
  assert.equal(list.dataset.short, "false", "and keeps it during a search, not to jump");
  search.value = ""; await search.emit("input");
  assert.ok(list.querySelectorAll("button").every((row) => !row.hidden), "cleared: every spell again");
  await openFeatures(f);
  const other = f.$("pc-attack-picker-list").querySelectorAll(".picker-level").find((header) => header.dataset.group === "other");
  const others = () => f.$("pc-attack-picker-list").querySelectorAll("button").filter((row) => row.dataset.group === "other");
  assert.ok(others().length > 0 && others().every((row) => row.hidden), "the features to read are folded");
  assert.equal(other.dataset.count, String(others().length));
  const lines = () => [...f.$("pc-attack-picker-list").querySelectorAll("button"), ...f.$("pc-attack-picker-list").querySelectorAll(".picker-level")].filter((row) => !row.hidden).length;
  assert.equal(f.$("pc-attack-picker-list").dataset.short, String(lines() <= 5), "a short list is as tall as its rows");
  await other.click(); await tick();
  assert.ok(others().every((row) => !row.hidden), "open on a click");
  assert.equal(f.$("pc-attack-picker-list").dataset.short, String(lines() <= 5));
});

test("the attacks' dropdown: each entry with its cost on the right; Esc closes the menu, not the console", async () => {
  const f = fixture({ card: clericCard, attacker: clericMeta }); await f.controller.ready; await tick();
  const button = f.$("pc-attack-picker-dropdown-button"), menu = f.$("pc-attack-picker-menu");
  assert.equal(f.$("pc-attack-picker-dropdown").hidden, false);
  assert.equal(f.$("pc-attack-picker-select").hidden, true, "the select stays behind it");
  assert.match(textOf(button), /Spada sacra .*Azione/);
  assert.equal(f.$("pc-attack-picker-caption").textContent, "Attacco");
  await button.click(); await tick();
  assert.equal(menu.hidden, false);
  const rows = menu.querySelectorAll("button");
  assert.deepEqual(rows.map((row) => textOf(row).trim()), ["Spada sacra Azione", "Fiamma sacra Azione"], "the cost on the right, coloured");
  assert.equal(rows[0].querySelector("[data-cost]").dataset.cost, "action");
  await f.keydown("Escape", rows[0]);
  assert.equal(menu.hidden, true, "Esc closes the menu");
  assert.deepEqual(f.closed, [], "and not the console");
  await button.click(); await tick();
  await menu.querySelectorAll("button")[1].click(); await tick();
  assert.equal(menu.hidden, true);
  assert.equal(f.controller.getDraft().spellId, "sacred-flame");
});

test("the target's menu: the name on the left, its hit points on the right; the select behind it holds the choice", async () => {
  const f = fixture(); await f.controller.ready; await tick();
  const button = f.$("pc-attack-target-button"), menu = f.$("pc-attack-target-menu"), name = () => button.querySelector(".picker-row-name").textContent;
  assert.equal(f.$("pc-attack-target-dropdown").hidden, false);
  assert.equal(f.$("pc-attack-target").hidden, true, "the select stays behind it");
  assert.equal(name(), "—");
  assert.equal(button.querySelector(".picker-row-hp"), null, "no hit points before a creature is chosen");
  await button.click(); await tick();
  assert.deepEqual([menu.hidden, button.getAttribute("aria-expanded")], [false, "true"]);
  const rows = menu.querySelectorAll("button");
  assert.deepEqual(rows.map((row) => row.dataset.targetId), ["", "ghoul", "imp"]);
  assert.deepEqual([rows[1].querySelector(".picker-row-name").textContent, rows[1].querySelector(".picker-row-hp").textContent, rows[1].title], ["Ghoul", "30/30 PF", "Ghoul · 30/30 PF"]);
  assert.equal(f.documentRef.activeElement, rows[0], "the focus on the row in use");
  await rows[1].click(); await tick();
  assert.equal(menu.hidden, true);
  assert.equal(f.documentRef.activeElement, button, "the focus back on its button");
  assert.deepEqual([f.$("pc-attack-target").value, f.controller.getDraft().targetId], ["ghoul", "ghoul"]);
  assert.deepEqual([name(), button.querySelector(".picker-row-hp").textContent, button.title], ["Ghoul", "30/30 PF", "Ghoul · 30/30 PF"]);
  assert.equal(menu.querySelector('[aria-pressed="true"]').dataset.targetId, "ghoul");
  // The map still chooses it.
  await f.select(["imp"]);
  assert.equal(name(), "Imp");
  // And none: back to the empty row.
  await button.click(); await tick();
  await menu.querySelector('[data-target-id=""]').click(); await tick();
  assert.equal(f.controller.getDraft().targetId, null);
  assert.equal(name(), "—");
});

test("the target's menu with the keyboard, a click elsewhere and a live update", async () => {
  const f = fixture(); await f.controller.ready; await tick();
  const button = f.$("pc-attack-target-button"), menu = f.$("pc-attack-target-menu"), rows = () => menu.querySelectorAll("button");
  const clickOn = async (target) => { for (const callback of f.documentRef.listeners.click) await callback({ target }); await tick(); };
  f.$("pc-attack-target-dropdown").append(button, menu);
  await button.emit("keydown", { key: "ArrowDown" }); await tick();
  assert.equal(menu.hidden, false, "the arrow opens it");
  await menu.emit("keydown", { key: "ArrowDown" });
  assert.equal(f.documentRef.activeElement, rows()[1], "and moves through its rows");
  await menu.emit("keydown", { key: "ArrowUp" });
  assert.equal(f.documentRef.activeElement, rows()[0]);
  await menu.emit("keydown", { key: "ArrowDown" });
  // Hit points change while it is open: it stays open, the row is up to date, the focus does not move.
  f.items[1].metadata[META].hp = 12;
  await f.itemsChanged();
  assert.equal(menu.hidden, false, "a live update leaves it open");
  assert.equal(rows()[1].querySelector(".picker-row-hp").textContent, "12/30 PF");
  assert.equal(f.documentRef.activeElement, rows()[1]);
  const same = rows()[1];
  await f.select([]);
  assert.equal(rows()[1], same, "with nothing new to show its rows are not built again");
  await clickOn(rows()[1]);
  assert.equal(menu.hidden, false, "a click inside is its own");
  await clickOn(f.$("pc-attack-title"));
  assert.equal(menu.hidden, true, "a click elsewhere closes it");
  await button.click(); await tick();
  await f.keydown("Escape", rows()[0]);
  assert.equal(menu.hidden, true, "Esc closes the menu");
  assert.equal(f.documentRef.activeElement, button);
  assert.deepEqual(f.closed, [], "and not the console");
  await f.keydown("Escape");
  assert.equal(f.closed.length, 1, "the next Esc closes it");
});

test("a maneuver's target menu: the same rows, the choice in the maneuver's own draft", async () => {
  const f = fixture({ actions: [sword] }); await f.controller.ready; await tick();
  await pickAction(f, "maneuver::grapple");
  const button = f.$("pc-attack-maneuver-button"), menu = f.$("pc-attack-maneuver-menu");
  await button.click(); await tick();
  assert.equal(menu.hidden, false);
  await menu.querySelector('[data-target-id="imp"]').click(); await tick();
  assert.equal(menu.hidden, true);
  assert.equal(f.$("pc-attack-maneuver-target").value, "imp");
  assert.deepEqual([button.querySelector(".picker-row-name").textContent, button.querySelector(".picker-row-hp").textContent], ["Imp", "10/10 PF"]);
  await maneuverButton(f, "pc-attack-maneuver-outcomes", "outcome", "success").click();
  assert.equal(f.$("pc-attack-total").textContent, "Imp sarà Afferrato.");
  await f.$("pc-attack-launch-button").click(); await tick();
  assert.equal(f.calls[0].maneuver.targetId, "imp");
});

test("the defense's chip on one line: the materials it does not cover in its tooltip", async () => {
  const f = fixture({ metas: { ghoul: { initiativeCard: { damageDefenses: { resistances: ["slashing"], immunities: [], vulnerabilities: [] }, monster: { source: "manual", nonmagicalDefenses: { types: ["slashing"], except: ["silvered"] } } } } } });
  await f.controller.ready; await f.select(["ghoul"]);
  await f.outcome("hit").click();
  await typeAmounts(f, ["10", "0"]);
  const chip = f.$("pc-attack-defenses").querySelector("button");
  assert.equal(chip.textContent, "Res. taglienti non magici: 10 → 5");
  assert.match(chip.title, /non magici né d'argento/);
});

test("Riduci folds the console to its header and back; a creature selected offers its off-turn action by name", async () => {
  const metas = { imp: { initiativeCard: { quickActions: [sword] } } };
  const f = fixture({ metas }); await f.controller.ready; await tick();
  const minimize = f.$("pc-attack-minimize");
  assert.deepEqual([minimize.dataset.iconContent, minimize.getAttribute("aria-expanded")], ["minus.svg", "true"]);
  await minimize.click(); await tick();
  assert.equal(f.documentRef.body.getAttribute("data-minimized"), "true");
  assert.deepEqual([minimize.dataset.iconContent, minimize.getAttribute("aria-expanded")], ["plus.svg", "false"]);
  await minimize.click(); await tick();
  assert.equal(f.documentRef.body.getAttribute("data-minimized"), "false");
  await f.select(["imp"]);
  assert.equal(f.$("pc-attack-use-selected-row").hidden, false);
  assert.equal(f.$("pc-attack-use-selected").textContent, "⇄");
  assert.equal(f.$("pc-attack-use-selected").getAttribute("aria-label"), "Agisci con Imp");
  await f.select([]);
  assert.equal(f.$("pc-attack-use-selected-row").hidden, true);
});

test("the title names who acts; the badge only says when it is another's turn", async () => {
  const own = fixture({ turnState: { round: 1, order: ["aria", "ghoul"], current: 0 } }); await own.controller.ready; await tick();
  assert.equal(own.$("pc-attack-title").textContent, "Aria");
  assert.equal(own.$("pc-attack-turn").hidden, true, "its own turn needs no word");
  const off = fixture({ turnState: { round: 1, order: ["aria", "ghoul"], current: 1 } }); await off.controller.ready; await tick();
  assert.deepEqual([off.$("pc-attack-turn").hidden, off.$("pc-attack-turn").textContent], [false, "Fuori turno"]);
  const out = fixture({}); await out.controller.ready; await tick();
  assert.equal(out.$("pc-attack-turn").hidden, true, "no badge out of combat");
});

test("a feature on the map selection says who it reaches; a spent one fades and says why beside its button", async () => {
  const runtime = fakeFeatureRuntime();
  const f = fixture({ card: paladinCard, attacker: { initiativeCard: paladinCard }, featureState: paladinState(), featureRuntime: runtime.runtime });
  await f.controller.ready; await tick(); await openFeatures(f);
  await featureRow(f, /Imposizione delle Mani/).click(); await tick();
  const target = () => textOf(f.$("pc-attack-launch").querySelector("[data-feature-target]")).trim();
  assert.equal(target(), "Su Nessuna selezione: su Aria", "the runtime falls back on the actor");
  await f.select(["ghoul"]);
  assert.equal(target(), "Su Ghoul · 30/30 PF", "the selection, followed in place");
  assert.match(f.$("pc-attack-total").title, /Riserva 100\/100/, "the uses left on the row: what they count in the tooltip beside the button");
  assert.doesNotMatch(textOf(f.$("pc-attack-total")), /Riserva/);
  assert.doesNotMatch(textOf(f.$("pc-attack-launch")), /Riserva/);
  const spentState = { ...paladinState(), resources: { "paladino-imposizione-delle-mani": [{ poolId: "paladino-imposizione-mani-punti", name: "Riserva", current: 0, maximum: 100, unlimited: false }] } };
  const spent = fixture({ card: paladinCard, attacker: { initiativeCard: paladinCard }, featureState: spentState, featureRuntime: runtime.runtime });
  await spent.controller.ready; await tick(); await openFeatures(spent);
  const row = featureRow(spent, /Imposizione delle Mani/);
  assert.equal(row.dataset.exhausted, "true", "the row fades");
  assert.equal(row.querySelector(".uses-badge").dataset.zero, "true", "its uses in yellow: red is for damage");
  await row.click(); await tick();
  assert.equal(spent.$("pc-attack-launch-button").disabled, true);
  assert.match(textOf(spent.$("pc-attack-total")), /Nessun punto rimasto/);
  assert.equal(spent.$("pc-attack-total").dataset.kind, "warning");
  assert.ok(spent.$("pc-attack-launch").querySelectorAll("input").every((input) => input.disabled), "and its fields are off");
});

test("Wild Magic Surge opens its d100 engine beside the console", async () => {
  const sorcerer = { characterBuild: [{ classId: "stregone", level: 1, subclassId: "stregone-magia-selvaggia" }], quickActions: [sword] };
  const runtime = fakeFeatureRuntime();
  const f = fixture({ card: sorcerer, attacker: { initiativeCard: sorcerer }, featureState: { enabledIds: [], active: {}, activeFeatureIds: [], resources: {} }, featureRuntime: runtime.runtime });
  await f.controller.ready; await tick(); await openFeatures(f);
  await featureRow(f, /Impulso di Magia Selvaggia/).click(); await tick();
  assert.equal(f.$("pc-attack-launch-button").textContent, "Tira l'Impulso");
  const before = sheetOpened.length;
  await f.$("pc-attack-launch-button").click(); await tick();
  assert.equal(sheetOpened.length, before + 1);
  assert.match(sheetOpened.at(-1).url, /^\/wild-magic-surge\.html\?source=aria$/);
  assert.deepEqual(runtime.calls, [], "the popup runs it");
});

test("the details accordion: its open state follows the GM from spell to spell; an attack cantrip has it in the form", async () => {
  const f = fixture({ card: clericCard, attacker: clericMeta }); await f.controller.ready; await tick();
  await pickerTabs(f)[1].click(); await tick();
  const first = f.$("pc-attack-launch").querySelector("details");
  assert.equal(first.open, false, "closed at first");
  first.open = true; await first.emit("toggle");
  await f.$("pc-attack-picker-list").querySelectorAll("button")[1].click(); await tick();
  assert.equal(f.$("pc-attack-launch").querySelector("details").open, true, "open stays open on another spell");
  await pickerTabs(f)[0].click(); await tick();
  await pick(f, "cantrip::sacred-flame");
  const cantrip = f.controller.getDraft().spellId;
  assert.equal(cantrip, "sacred-flame");
  assert.equal(f.$("pc-attack-spell-details").hidden, false, "the attack form shows the cantrip's details");
  assert.equal(f.$("pc-attack-spell-details").open, true);
  assert.ok(f.$("pc-attack-spell-details-body").querySelectorAll(".spell-text").length > 0);
  assert.equal(f.$("pc-attack-launch-button").hidden, true, "the form keeps Registra");
  await pick(f, "holy-sword");
  assert.equal(f.$("pc-attack-spell-details").hidden, true, "a weapon attack has no spell details");
});

// A spell action of the card's own (a species trait with 1 use, spent), and a condition action.
const gazeAction = { id: "gaze", label: "Sguardo penetrante", kind: "spell", spellId: "detect-magic", cost: "uses", uses: 1 };
const blessedAction = { id: "blessed", label: "Benedetto", kind: "condition", conditionName: "Benedetto", targetMode: "self", expiryMode: "rounds", duration: 10 };
const ownCard = { quickActions: [gazeAction, blessedAction] };

test("the ⚡ quick actions stay out of the console: a card of quick actions only shows no Capacità tab", async () => {
  const f = fixture({ card: ownCard, attacker: { initiativeCard: { quickActions: ownCard.quickActions } }, actionId: "" }); await f.controller.ready; await tick();
  // Only what every creature can do: the Azioni tab (Scatto, Disimpegno, Schivata, Aiuto, Nascondersi, Preparare, Lotta,
  // Spinta), no Capacità tab, no quick action. It opens on Scatto.
  assert.deepEqual(pickerOptions(f), ["turn-action::dash", "turn-action::disengage", "turn-action::dodge", "turn-action::help", "turn-action::hide",
    "turn-action::ready", "turn-action::stabilize", "maneuver::grapple", "maneuver::shove"]);
  assert.equal(f.$("pc-attack-picker-tabs").hidden, true);
  assert.equal(f.$("pc-attack-launch-button").textContent, "Registra");
});

// Off-turn actions: the console on another actor than the turn's (a reaction, an opportunity attack).
const armed = { initiativeCard: { quickActions: [sword] } };

test("off turn, the bar offers the way back to the turn's actor; on its actor, no bar", async () => {
  const f = fixture({ turnState: { order: ["ghoul", "aria", "imp"], current: 0, round: 2 }, metas: { ghoul: armed } });
  await f.controller.ready; await tick();
  const bar = f.$("pc-attack-follow");
  assert.equal(bar.hidden, false);
  const back = bar.querySelector("button");
  assert.equal(back.textContent, "⇄ Torna a Ghoul");
  assert.equal(back.title, "Fuori turno: è il turno di Ghoul", "the sentence in its tooltip: the pill in the header says the rest");
  await back.click(); await tick(); await tick();
  assert.equal(f.sources.at(-1), "ghoul");
  assert.equal(f.$("pc-attack-status").textContent, "Turno di Ghoul.");
  assert.equal(bar.hidden, true, "back on the turn's actor");
  const unarmed = fixture({ turnState: { order: ["ghoul", "aria"], current: 0, round: 2 } });
  await unarmed.controller.ready; await tick();
  assert.equal(unarmed.$("pc-attack-follow").hidden, true, "a turn's actor with nothing to show offers no way back");
  const own = fixture({ turnState: { order: ["aria", "ghoul"], current: 0, round: 2 }, metas: { ghoul: armed } });
  await own.controller.ready; await tick();
  assert.equal(own.$("pc-attack-follow").hidden, true, "on its own turn");
});

test("⇄ moves the console to the creature selected on the map, after a confirmation when an attack holds decisions", async () => {
  let answer = false;
  const f = fixture({ metas: { imp: armed }, confirm: () => answer });
  await f.controller.ready; await tick();
  const swap = f.$("pc-attack-use-selected");
  assert.equal(swap.hidden, true, "nothing selected");
  await f.select(["ghoul"]);
  assert.equal(swap.hidden, true, "a creature with nothing to show");
  await f.select(["imp"]);
  assert.equal(swap.hidden, false);
  assert.match(swap.title, /Passa a Imp/);
  await f.outcome("hit").click();
  f.inputs()[0].value = "9"; await f.inputs()[0].emit("input");
  await swap.click(); await tick();
  assert.equal(f.sources.includes("imp"), false, "the GM declined: the attack stays");
  answer = true;
  await swap.click(); await tick(); await tick();
  assert.equal(f.sources.at(-1), "imp");
  assert.equal(f.$("pc-attack-status").textContent, "Fuori turno: Imp.");
});

test("one button for one destination: the creature selected is the turn's, or the one the bar already offers", async () => {
  const bus = followBroadcast();
  const f = fixture({ turnState: { order: ["imp", "aria", "ghoul"], current: 0, round: 2 }, metas: { imp: armed, ghoul: armed }, broadcast: bus.broadcast });
  await f.controller.ready; await tick();
  const swap = f.$("pc-attack-use-selected"), row = f.$("pc-attack-use-selected-row"), bar = f.$("pc-attack-follow");
  assert.equal(bar.querySelector("button").textContent, "⇄ Torna a Imp");
  await f.select(["imp"]);
  assert.deepEqual([swap.hidden, row.hidden], [true, true], "the turn's creature selected: ⇄ Torna a Imp already leads there");
  await f.select(["ghoul"]);
  assert.deepEqual([swap.hidden, swap.textContent, swap.getAttribute("aria-label")], [false, "⇄", "Agisci con Ghoul"]);
  await f.outcome("hit").click();
  f.inputs()[0].value = "9"; await f.inputs()[0].emit("input");
  await bus.follow("ghoul", "Ghoul");
  assert.equal(bar.querySelector("button").textContent, "Passa a Ghoul");
  assert.equal(swap.hidden, true, "the turn moved to the creature selected: Passa a Ghoul already leads there");
  await bus.follow("aria", "Aria");
  assert.equal(bar.querySelector("button").textContent, "⇄ Torna a Imp");
  assert.equal(swap.hidden, false, "the bar leads elsewhere again");
});

test("an attack registered while a turn change waits: the bar offers the move in evidence", async () => {
  const bus = followBroadcast();
  const f = fixture({ broadcast: bus.broadcast }); await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  f.inputs()[0].value = "9"; await f.inputs()[0].emit("input");
  await bus.follow("imp", "Imp");
  const bar = f.$("pc-attack-follow");
  assert.equal(bar.querySelector("button").className, "small");
  await typeAmounts(f, ["8", "9"]);
  await f.$("pc-attack-apply").click(); await tick();
  assert.match(textOf(bar), /Registrato\. È il turno di Imp\./);
  assert.equal(bar.querySelector("button").className, "apply primary follow-ready");
  assert.equal(bar.dataset.kind, "ready");
  assert.equal(f.sources.includes("imp"), false, "another attack can still be made: the move waits for the GM");
});

test("Spendi: a bard's Psychic Blades spends one Bardic Inspiration by hand", async () => {
  const bard = { characterBuild: [{ classId: "bardo", level: 3, subclassId: "bardo-collegio-dei-sussurri" }], abilityModifiers: { cha: 3 }, quickActions: [sword] };
  const runtime = fakeFeatureRuntime();
  const state = { enabledIds: [], active: {}, activeFeatureIds: [],
    resources: { "bardo-collegio-dei-sussurri-lame-psichiche": [{ poolId: "bardo-ispirazione-bardica-usi", name: "Ispirazione Bardica", current: 3, maximum: 3, unlimited: false }] } };
  const f = fixture({ card: bard, attacker: { initiativeCard: bard }, featureState: state, featureRuntime: runtime.runtime });
  await f.controller.ready; await tick(); await openFeatures(f);
  const groups = f.$("pc-attack-picker-list").querySelectorAll(".picker-level").map((header) => header.textContent);
  assert.equal(groups[0], "Utilizzabili");
  await featureRow(f, /Lame Psichiche/).click(); await tick();
  assert.equal(f.$("pc-attack-launch-button").textContent, "Spendi 1");
  assert.match(textOf(f.$("pc-attack-launch")), /Solo per un colpo con arma già risolto al tavolo/);
  await f.$("pc-attack-launch-button").click(); await tick();
  assert.deepEqual(runtime.calls, [["adjustClassFeatureResource", "aria", "bardo-ispirazione-bardica-usi", { delta: -1 }, { featureId: "bardo-collegio-dei-sussurri-lame-psichiche" }]]);
  assert.match(f.$("pc-attack-status").textContent, /Risorsa spesa: Ispirazione Bardica −1 \(Lame Psichiche\)\./);
});

test("Font of Magic creates a slot from the console; Universal Speech starts with a free use and no manual slot confirmation", async () => {
  const sorcerer = { characterBuild: [{ classId: "stregone", level: 5 }], quickActions: [sword] };
  const runtime = fakeFeatureRuntime();
  const f = fixture({ card: sorcerer, attacker: { initiativeCard: sorcerer }, featureState: { enabledIds: [], active: {}, activeFeatureIds: [], resources: {} }, featureRuntime: runtime.runtime });
  await f.controller.ready; await tick(); await openFeatures(f);
  await featureRow(f, /Fonte di Magia/).click(); await tick();
  const operation = f.$("pc-attack-launch").querySelector("select");
  operation.value = "create:2"; await operation.emit("change");
  await f.$("pc-attack-launch-button").click(); await tick();
  assert.deepEqual(runtime.calls.at(-1), ["createClassFeatureSpellSlot", { sourceId: "aria", featureId: "stregone-fonte-di-magia", slotLevel: 2 }]);
  assert.equal(f.$("pc-attack-status").textContent, "Slot di 2° creato.");
  const bard = { characterBuild: [{ classId: "bardo", level: 6, subclassId: "bardo-collegio-dell-eloquenza" }], abilityModifiers: { cha: 3 }, quickActions: [sword] };
  const g = fixture({ card: bard, attacker: { initiativeCard: bard }, featureState: { enabledIds: [], active: {}, activeFeatureIds: [], resources: {} }, featureRuntime: runtime.runtime });
  await g.controller.ready; await tick(); await openFeatures(g);
  await featureRow(g, /Linguaggio Universale/).click(); await tick();
  assert.equal(g.$("pc-attack-launch").querySelectorAll(".feature-check").length,0);
  assert.equal(g.$("pc-attack-launch").querySelectorAll("select").length,0);
});

test("a feature used with a reaction: the console warns when it is already used, asks before Usa, and says when it marks it", async () => {
  const sorcerer = { characterBuild: [{ classId: "stregone", level: 6, subclassId: "stregone-magia-selvaggia" }], abilityModifiers: { cha: 4 }, quickActions: [sword] };
  const points = { enabledIds: [], active: {}, activeFeatureIds: [],
    resources: { "stregone-magia-selvaggia-piegare-la-fortuna": [{ poolId: "stregone-punti-stregoneria", name: "Punti Stregoneria", current: 6, maximum: 6, unlimited: false }] } };
  const asked = [];
  const answers = [false, true];
  const calls = [];
  const featureRuntime = { activateClassFeature: async (params) => { calls.push(params); return { reaction: { spent: false, alreadyUsed: true } }; } };
  const f = fixture({ card: sorcerer, featureState: points, featureRuntime, turnState: { order: ["aria", "ghoul"], current: 1, round: 2 },
    attacker: { initiativeCard: sorcerer, conditions: { version: 2, instances: [{ id: "r1", condition: "Reazione usata" }] } },
    confirm: (message) => { asked.push(message); return answers.shift(); } });
  await f.controller.ready; await tick(); await openFeatures(f);
  await featureRow(f, /Piegare la Fortuna/).click(); await tick();
  assert.match(textOf(f.$("pc-attack-launch")), /Reazione già usata in questo round\./);
  await f.$("pc-attack-launch-button").click(); await tick();
  assert.deepEqual(asked[0], { title: "Reazione già usata", subject: "Piegare la Fortuna", action: "Usa comunque" });
  assert.deepEqual(calls, [], "declined: nothing spent");
  assert.match(f.$("pc-attack-status").textContent, /annullata, reazione già usata/);
  await f.$("pc-attack-launch-button").click(); await tick();
  assert.equal(calls.length, 1, "confirmed: the feature runs, the reaction stays marked once");
  assert.equal(calls[0].mode,"confirmed-reaction");
  assert.doesNotMatch(f.$("pc-attack-status").textContent, /Reazione segnata/);
});

test("a feature used with a reaction, the reaction free: Usa runs at once and the status says it is marked", async () => {
  const sorcerer = { characterBuild: [{ classId: "stregone", level: 6, subclassId: "stregone-magia-selvaggia" }], abilityModifiers: { cha: 4 }, quickActions: [sword] };
  const points = { enabledIds: [], active: {}, activeFeatureIds: [],
    resources: { "stregone-magia-selvaggia-piegare-la-fortuna": [{ poolId: "stregone-punti-stregoneria", name: "Punti Stregoneria", current: 6, maximum: 6, unlimited: false }] } };
  const asked = [];
  const featureRuntime = { activateClassFeature: async () => ({ reaction: { spent: true, alreadyUsed: false } }) };
  const f = fixture({ card: sorcerer, featureState: points, featureRuntime, turnState: { order: ["aria", "ghoul"], current: 1, round: 2 },
    attacker: { initiativeCard: sorcerer }, confirm: (message) => { asked.push(message); return true; } });
  await f.controller.ready; await tick(); await openFeatures(f);
  await featureRow(f, /Piegare la Fortuna/).click(); await tick();
  assert.doesNotMatch(textOf(f.$("pc-attack-launch")), /già usata/);
  await f.$("pc-attack-launch-button").click(); await tick();
  assert.deepEqual(asked, []);
  assert.match(f.$("pc-attack-status").textContent, /Capacità usata: Piegare la Fortuna\. Reazione segnata\./);
});

test("off turn the attack offers the reaction, on by default: Registra sends it; unticked, it does not; on its own turn, nothing", async () => {
  const f = fixture({ turnState: { order: ["aria", "ghoul"], current: 1, round: 2 } });
  await f.controller.ready; await tick();
  const row = f.$("pc-attack-reaction");
  assert.equal(row.hidden, false);
  assert.match(textOf(row), /Usa la reazione \(attacco di opportunità\)/);
  assert.equal(row.querySelector("input").checked, true);
  await f.select(["ghoul"]); await f.outcome("miss").click();
  await f.$("pc-attack-apply").click(); await tick();
  assert.equal(f.calls.at(-1).useReaction, true);
  const box = f.$("pc-attack-reaction").querySelector("input");
  box.checked = false; await box.emit("change"); await tick();
  await f.outcome("miss").click();
  await f.$("pc-attack-apply").click(); await tick();
  assert.equal(f.calls.at(-1).useReaction, undefined);
  const own = fixture({ turnState: { order: ["aria", "ghoul"], current: 0, round: 2 } });
  await own.controller.ready; await tick();
  assert.equal(own.$("pc-attack-reaction").hidden, true);
});

// Lot L11 of the bugfix pass (AT-02): an attack chosen on its own turn and registered after the turn moved on spent
// the reaction, since the box appeared ticked.
test("L11: un attacco scelto nel proprio turno e registrato dopo il cambio turno non segna la reazione", async () => {
  const f = fixture({ turnState: { order: ["aria", "ghoul"], current: 0, round: 2 } });
  await f.controller.ready; await tick();
  await f.select(["ghoul"]); await f.outcome("hit").click();
  assert.equal(f.$("pc-attack-reaction").hidden, true);
  await f.turn({ order: ["aria", "ghoul"], current: 1, round: 2 });
  const row = f.$("pc-attack-reaction");
  assert.equal(row.hidden, false, "off turn now: the box is there");
  assert.equal(row.querySelector("input").checked, false, "but unticked");
  await typeAmounts(f, ["8", "9"]);
  await f.$("pc-attack-apply").click(); await tick();
  assert.equal(f.calls.at(-1).useReaction, undefined);
  const box = f.$("pc-attack-reaction").querySelector("input");
  box.checked = true; await box.emit("change"); await tick();
  await f.outcome("miss").click();
  await f.$("pc-attack-apply").click(); await tick();
  assert.equal(f.calls.at(-1).useReaction, true, "the GM can still tick it");
});

test("off turn with the reaction already used: a warning instead of the checkbox, and the attack asks for nothing", async () => {
  const f = fixture({ turnState: { order: ["aria", "ghoul"], current: 1, round: 2 },
    attacker: { conditions: { version: 2, instances: [{ id: "r1", condition: "Reazione usata" }] } } });
  await f.controller.ready; await tick();
  assert.match(textOf(f.$("pc-attack-reaction")), /Reazione già usata in questo round: l'attacco non la segna\./);
  assert.equal(f.$("pc-attack-reaction").querySelector("input"), null);
  await f.select(["ghoul"]); await f.outcome("miss").click();
  await f.$("pc-attack-apply").click(); await tick();
  assert.equal(f.calls.at(-1).useReaction, undefined);
});

test("off turn, the attack that spends the reaction: no warning right after it, the next attack's outcome brings it back", async () => {
  const f = fixture({ actions: [sword], turnState: { order: ["ghoul", "aria"], current: 0, round: 1 } }); await f.controller.ready; await tick();
  const register = f.runtime.executePcAttack;
  f.runtime.executePcAttack = async (request) => {
    const result = await register(request);
    f.items[0].metadata[META].conditions = { version: 2, instances: [{ id: "r1", condition: "Reazione usata" }] };
    return { ...result, reaction: { spent: true } };
  };
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  await typeAmounts(f, ["8", "9"]);
  assert.equal(f.$("pc-attack-reaction").hidden, false, "the checkbox, before the attack");
  await f.$("pc-attack-apply").click(); await tick();
  assert.equal(f.calls[0].useReaction, true);
  assert.match(f.$("pc-attack-status").textContent, /Reazione segnata\./);
  assert.equal(f.$("pc-attack-reaction").hidden, true, "the status line has just said so");
  await f.outcome("hit").click();
  assert.equal(f.$("pc-attack-reaction").hidden, false);
  assert.match(textOf(f.$("pc-attack-reaction")), /Reazione già usata in questo round/);
});

test("a cantrip action naming no spell opens on one the actor knows: the selector, the header and the damage agree", async () => {
  const f = fixture({ card: clericCard, attacker: clericMeta, actionId: "cantrip" }); await f.controller.ready; await tick();
  assert.equal(f.controller.getDraft().spellId, "sacred-flame", "not the first of all the cantrips");
  assert.equal(facts(f), "TS Destrezza");
  assert.equal(f.$("pc-attack-picker-select").value, "cantrip::sacred-flame");
  assert.match(textOf(f.$("pc-attack-damage")), /Radiosi/);
  const offered = sanitizeQuickAction({ id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip", spellIds: ["fire-bolt", "ray-of-frost"] } });
  const entries = [{ actionId: "cantrip", spellId: "ray-of-frost" }];
  assert.equal(defaultCantripId(offered, null, entries), "ray-of-frost");
  assert.equal(defaultCantripId(offered, null, []), "fire-bolt", "without a picker, as before");
  const used = { metadata: { [META]: { pcAttackState: { lastAttack: { spellId: "fire-bolt" } } } } };
  assert.equal(defaultCantripId(offered, used, []), "fire-bolt", "the last one used, when offered");
  assert.equal(defaultCantripId(offered, used, entries), "ray-of-frost", "not when the actor no longer knows it");
});

test("a spell's details say «Ai livelli superiori» once", async () => {
  const f = fixture({ card: clericCard, attacker: clericMeta }); await f.controller.ready; await tick();
  await pickerTabs(f)[1].click(); await tick();
  await f.$("pc-attack-picker-list").querySelectorAll("button")[1].click(); await tick();
  await tick(); await tick();
  const text = textOf(f.$("pc-attack-launch"));
  assert.match(text, /Ai livelli superiori\./, "the blessing has them");
  assert.doesNotMatch(text, /Ai livelli superiori\.\s*Ai livelli superiori/);
});

test("Chromatic Orb: before the type is picked its damage has no type, no defense and no count", async () => {
  const action = sanitizeQuickAction({ id: "orb", label: "Incantesimo d'attacco", kind: "attack", source: { kind: "spell", spellIds: ["phb2014-globo-cromatico"] } });
  const f = fixture({ action, attacker: { initiativeCard: { characterBuild: [{ classId: "mago", level: 5 }] }, classFeatureState: { resources: { "spell-slot-1": { current: 3 } } } },
    defenses: { resistances: ["acid"], immunities: [], vulnerabilities: [] }, turnState: ownTurn });
  await f.controller.ready; await tick();
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  await typeAmounts(f, ["12"]);
  assert.match(textOf(f.$("pc-attack-damage")), /Danno/);
  assert.doesNotMatch(textOf(f.$("pc-attack-damage")), /Acido/);
  assert.equal(f.$("pc-attack-defenses").children.length, 0, "no type, no defense yet");
  assert.match(textOf(f.$("pc-attack-total")), /Scegli il tipo di danno/);
  const type = f.$("pc-attack-spell-controls").querySelector('[aria-label="Tipo di danno"]');
  type.value = "acid"; await type.emit("change");
  assert.match(textOf(f.$("pc-attack-damage")), /Acido/);
  assert.equal(f.$("pc-attack-defenses").querySelector("button").textContent, "Res. acido: 12 → 6");
});

test("an area without damage: no extras to title, its button stays; a save per row, named once above", async () => {
  const action = sanitizeQuickAction({ id: "presence", label: "Presenza terrificante", kind: "attack", components: [], save: "wis", saveDC: 19, area: { shape: "sphere", sizeFeet: 120 }, onFail: { condition: "Spaventato" } });
  const f = fixture({ action, attacker: { initiativeCard: { monster: { source: "manual" } } }, turnState: ownTurn }); await f.controller.ready; await tick();
  assert.equal(f.$("pc-attack-extras-caption").hidden, true);
  assert.equal(f.$("pc-attack-add-extra").hidden, false, "damage the stat block's text did not give can still be added");
  assert.deepEqual(["failed", "passed", "immune"].map((outcome) => areaField(areaRow(f, "ghoul"), outcome).textContent), ["Fallito", "Superato", "Immune"]);
  await f.$("pc-attack-add-extra").click();
  assert.equal(f.$("pc-attack-extras-caption").hidden, false, "with an extra, there is damage to title");
});

test("Usa reazione on Uncanny Dodge marks the reaction; out of combat or with the reaction used the button waits", async () => {
  const rogue = { characterBuild: [{ classId: "ladro", level: 5 }], abilityModifiers: { dex: 4 }, quickActions: [sword] };
  const state = { enabledIds: [], active: {}, activeFeatureIds: [], resources: {} };
  const calls = [];
  const featureRuntime = { useClassFeatureReaction: async (params) => { calls.push(params); return { reaction: { spent: true, alreadyUsed: false } }; } };
  const f = fixture({ card: rogue, featureState: state, featureRuntime, attacker: { initiativeCard: rogue }, turnState: { order: ["aria", "ghoul"], current: 1, round: 2 } });
  await f.controller.ready; await tick(); await openFeatures(f);
  await featureRow(f, /Schivata Prodigiosa/).click(); await tick();
  assert.equal(f.$("pc-attack-launch-button").textContent, "Usa reazione");
  assert.match(textOf(f.$("pc-attack-launch")), /segna solo la reazione/);
  await f.$("pc-attack-launch-button").click(); await tick();
  assert.deepEqual(calls, [{ sourceId: "aria", featureId: "ladro-schivata-prodigiosa" }]);
  assert.equal(f.$("pc-attack-status").textContent, "Reazione segnata: Schivata Prodigiosa.");
  const out = fixture({ card: rogue, featureState: state, featureRuntime, attacker: { initiativeCard: rogue } });
  await out.controller.ready; await tick(); await openFeatures(out);
  await featureRow(out, /Schivata Prodigiosa/).click(); await tick();
  assert.match(textOf(out.$("pc-attack-total")), /Fuori dal combattimento/, "why the button is off, beside it");
  assert.equal(out.$("pc-attack-total").dataset.kind, "warning");
  assert.equal(out.$("pc-attack-launch-button").disabled, true);
});

// Grapple and Shove (pcAttackManeuverCore.js): the contest's card in the Attacchi tab, the grapples in progress above it.
const grabbed = (sourceId, id = "grab") => ({ conditions: { version: 2, instances: [{ id, condition: "Afferrato", sourceId, active: true, expiry: { mode: "manual" } }] } });
const maneuverButton = (f, box, key, value) => f.$(box).querySelector(`[data-${key}="${value}"]`);

test("Lotta: the target from the map, the contest's outcome, Registra; the next attempt starts afresh on the same target", async () => {
  const f = fixture({ actions: [sword] }); await f.controller.ready; await tick();
  await f.select(["ghoul"]);
  await pickAction(f, "maneuver::grapple");
  assert.equal(f.$("pc-attack-maneuver").hidden, false);
  assert.equal(f.$("pc-attack-attack-view").hidden, true);
  assert.equal(nameLine(f), "", "its kind on the menu's button, the note says the rest");
  assert.equal(f.$("pc-attack-picker-dropdown-button").querySelector(".picker-row-range").textContent, "Mischia");
  assert.equal(f.$("pc-attack-maneuver-target").value, "ghoul", "the attack's target carries over");
  assert.equal(f.$("pc-attack-maneuver-effects").hidden, true, "a Grapple has no effect to choose");
  assert.match(f.$("pc-attack-maneuver-contest").textContent, /Atletica contro Atletica o Acrobazia/);
  assert.match(f.$("pc-attack-maneuver-note").textContent, /mano libera.*una taglia più grande/);
  assert.equal(f.$("pc-attack-launch-button").textContent, "Registra");
  assert.equal(f.$("pc-attack-launch-button").disabled, true);
  assert.equal(f.$("pc-attack-total").textContent, "Scegli l'esito della prova contrapposta.");
  await maneuverButton(f, "pc-attack-maneuver-outcomes", "outcome", "success").click();
  assert.equal(f.$("pc-attack-total").textContent, "Ghoul sarà Afferrato.");
  await f.$("pc-attack-launch-button").click(); await tick();
  const [{ maneuver: request }] = f.calls;
  assert.deepEqual([request.sourceId, request.kind, request.targetId, request.outcome, request.effect], ["aria", "grapple", "ghoul", "success", undefined]);
  assert.match(request.attackInstanceId, /^pc-attack:/);
  assert.equal(f.$("pc-attack-status").textContent, "Registrato: Lotta riuscita, Ghoul Afferrato.");
  assert.equal(f.$("pc-attack-undo").hidden, false);
  assert.equal(maneuverButton(f, "pc-attack-maneuver-outcomes", "outcome", "success").getAttribute("aria-pressed"), "false", "a fresh attempt");
  assert.equal(f.$("pc-attack-maneuver-target").value, "ghoul");
  await maneuverButton(f, "pc-attack-maneuver-outcomes", "outcome", "failure").click();
  await f.$("pc-attack-launch-button").click(); await tick();
  assert.notEqual(f.calls[1].maneuver.attackInstanceId, request.attackInstanceId);
  assert.equal(f.$("pc-attack-status").textContent, "Registrato: Lotta su Ghoul fallita.");
  // Another creature selected on the map becomes the target of the next attempt (the attack's draft is still open).
  await f.select(["imp"]);
  assert.equal(f.$("pc-attack-maneuver-target").value, "imp");
  await maneuverButton(f, "pc-attack-maneuver-outcomes", "outcome", "success").click();
  await f.select(["ghoul"]);
  assert.equal(f.$("pc-attack-maneuver-target").value, "ghoul");
  assert.equal(f.$("pc-attack-total").textContent, "Ghoul sarà Afferrato.");
});

test("Spinta: the effect is required; a push says the token is moved by hand", async () => {
  const f = fixture({ actions: [sword] }); await f.controller.ready; await tick();
  await pickAction(f, "maneuver::shove");
  assert.equal(f.$("pc-attack-maneuver-hint").hidden, true, "no target yet: the fixed row asks");
  f.$("pc-attack-maneuver-target").value = "ghoul"; await f.$("pc-attack-maneuver-target").emit("change");
  await maneuverButton(f, "pc-attack-maneuver-outcomes", "outcome", "success").click();
  assert.equal(f.$("pc-attack-total").textContent, "Scegli se spingerlo via o buttarlo Prono.");
  assert.equal(f.$("pc-attack-maneuver-effects").hidden, false);
  await maneuverButton(f, "pc-attack-maneuver-effects", "effect", "push").click();
  assert.equal(f.$("pc-attack-total").textContent, "Sposta Ghoul di 1,5 m sulla mappa.");
  await f.$("pc-attack-launch-button").click(); await tick();
  assert.deepEqual([f.calls[0].maneuver.kind, f.calls[0].maneuver.effect], ["shove", "push"]);
  assert.match(f.$("pc-attack-status").textContent, /Spinta riuscita, Ghoul spinto via di 1,5 m\.\nSposta Ghoul di 1,5 m/);
});

test("off turn a maneuver never offers the reaction (not an opportunity attack)", async () => {
  const f = fixture({ actions: [sword], turnState: { order: ["ghoul", "aria"], current: 0, round: 1 } }); await f.controller.ready; await tick();
  await f.select(["ghoul"]);
  assert.equal(f.$("pc-attack-reaction").hidden, false, "the weapon attack offers it");
  await pickAction(f, "maneuver::grapple");
  assert.equal(f.$("pc-attack-reaction").hidden, true);
});

test("the Presa box: the creature the actor holds (let go, its escape) and the grapple on the actor (its escape)", async () => {
  const f = fixture({ actions: [sword], metas: { ghoul: grabbed("aria", "g1") }, attacker: { initiativeCard: { quickActions: [sword] }, ...grabbed("imp", "i1") } });
  await f.controller.ready; await tick();
  const box = f.$("pc-attack-grapple");
  assert.equal(box.hidden, false);
  assert.match(textOf(box), /Tiene Ghoul/);
  assert.match(textOf(box), /Afferrato da Imp/);
  assert.deepEqual(box.querySelectorAll(".grapple-row").map((line) => line.title), ["Ghoul: Afferrato da Aria", "Aria: Afferrato da Imp"]);
  const buttons = box.querySelectorAll("button");
  assert.deepEqual(buttons.map((button) => button.textContent), ["Lascia andare", "Sfugge", "Non sfugge", "Sfugge", "Non sfugge"]);
  await buttons[0].click(); await tick();
  assert.deepEqual((({ sourceId, grappledId, instanceId, outcome }) => ({ sourceId, grappledId, instanceId, outcome }))(f.calls[0].grappleEnd),
    { sourceId: "aria", grappledId: "ghoul", instanceId: "g1", outcome: "release" });
  assert.equal(f.$("pc-attack-status").textContent, "Registrato: Aria lascia andare Ghoul.");
  await box.querySelectorAll("button")[3].click(); await tick();
  assert.deepEqual([f.calls[1].grappleEnd.grappledId, f.calls[1].grappleEnd.instanceId, f.calls[1].grappleEnd.outcome], ["aria", "i1", "escaped"]);
  const none = fixture({ actions: [sword] }); await none.controller.ready; await tick();
  assert.equal(none.$("pc-attack-grapple").hidden, true, "no grapple, no box");
});

// Attacchi dei mostri, lotto 2: bonus e portata nel sottotitolo, il multiattacco sopra gli attacchi, la nota sotto i
// danni; un'azione a TS con la sua area, la sua CD e le creature spuntate a mano.
const dragonBite = sanitizeQuickAction({ id: "bite", label: "Morso", kind: "attack", range: "melee",
  components: [{ type: "piercing", formula: "2d10+8" }], attackBonus: 14, reachFeet: 10, note: "Più 2d6 fuoco." });
const dragonBreath = sanitizeQuickAction({ id: "breath", label: "Soffio di fuoco", kind: "attack", range: "ranged",
  components: [{ type: "fire", formula: "18d6" }], save: "dex", saveDC: 21, saveHalf: true, area: { shape: "cone", sizeFeet: 60 }, recharge: 5 });
const dragonCard = { spellSaveDC: 8, quickActions: [dragonBite, dragonBreath], monster: { source: "manual", multiattack: "Un morso e due artigli." } };

test("monster attack in the console: its bonus and reach under the picker, the Multiattack, the note under the damage", async () => {
  const f = fixture({ card: dragonCard, actionId: "bite", attacker: { initiativeCard: dragonCard } }); await f.controller.ready; await tick();
  assert.deepEqual([nameLine(f), facts(f)], ["", "portata 3 m"], "bonus is shown in the dropdown button; reach stays above damage");
  assert.equal(f.$("pc-attack-picker-dropdown-button").querySelector(".picker-row-bonus").textContent, "+14");
  assert.equal(f.$("pc-attack-picker-dropdown-button").querySelector(".picker-row-range").textContent, "Mischia");
  assert.equal(f.$("pc-attack-multiattack").hidden, false);
  assert.equal(f.$("pc-attack-multiattack").textContent, "Multiattacco: Un morso e due artigli.");
  assert.equal(f.$("pc-attack-monster-note").hidden, false);
  assert.equal(f.$("pc-attack-monster-note").textContent, "Da risolvere al tavolo: Più 2d6 fuoco.");
  assert.deepEqual(f.$("pc-attack-outcomes").children.map((button) => button.dataset.outcome), ["hit", "critical", "miss"]);
});

// Trasformazioni (docs/PIANO_TRASFORMAZIONI.md, lotto W3): in una forma il multiattacco è quello della forma, o nessuno.
test("a creature in a form shows the form's Multiattack over the Attacchi tab, not its own", async () => {
  const inForm = (form) => ({ initiativeCard: dragonCard, conditions: { version: 2, instances: [{ id: "spell:poly:aria", condition: "Metamorfosi",
    active: true, mechanics: { transformation: { kind: "polymorph", keepsMind: false, keepsFeatures: false, canCast: false, form } } }] } });
  const bear = { name: "Brown Bear", type: "beast", cr: "1", size: "large", armorClass: 11, multiattack: "The bear makes two attacks: one with its bite and one with its claws." };
  const f = fixture({ card: dragonCard, actionId: "bite", attacker: inForm(bear) }); await f.controller.ready; await tick();
  assert.equal(f.$("pc-attack-multiattack").textContent, `Multiattacco: ${bear.multiattack}`);
  const { multiattack: _none, ...wolf } = { ...bear, name: "Wolf" };
  const g = fixture({ card: dragonCard, actionId: "bite", attacker: inForm(wolf) }); await g.controller.ready; await tick();
  assert.equal(g.$("pc-attack-multiattack").hidden, true, "a form without Multiattack: none, not the dragon's");
});

test("monster save action in the console: its area and DC above the damage, drawn on the map or ticked by hand", async () => {
  const f = fixture({ card: dragonCard, actionId: "breath", attacker: { initiativeCard: dragonCard } }); await f.controller.ready; await tick();
  assert.equal(facts(f), "Cono di 18 m · TS Destrezza (CD 21) · metà se superato · Ricarica 5–6", "once, above the damage");
  assert.match(f.$("pc-attack-facts").textContent, /TS\u00a0Destrezza\u00a0\(CD\u00a021\)\u00a0· metà\u00a0se\u00a0superato\u00a0· Ricarica\u00a05–6$/, "the line wraps between its parts, never inside one");
  assert.equal(f.$("pc-attack-area").hidden, false);
  assert.equal(f.$("pc-attack-area-propose").hidden, true);
  assert.equal(f.$("pc-attack-monster-note").hidden, true, "no note on this action");
  await areaField(areaRow(f, "ghoul"), "failed").click();
  await areaField(areaRow(f, "imp"), "passed").click();
  await typeAmounts(f, ["63"]);
  assert.equal(f.$("pc-attack-apply").disabled, false, f.$("pc-attack-total").textContent);
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual(f.calls[0].area.members, [{ targetId: "ghoul", outcome: "failed" }, { targetId: "imp", outcome: "passed" }]);
  assert.deepEqual(f.calls[0].area.componentAmounts, { c1: 63 });
  assert.match(f.$("pc-attack-status").textContent, /^Registrato: Soffio di fuoco su 2 creature\./);
});

test("a monster's traits: the row says only a legendary action's cost above 1, the card no pill of what its row says", async () => {
  const card = { ...dragonCard, monster: { ...dragonCard.monster, ref: "dragon" } };
  const statblockText = { view: async () => ({ sections: [
    { title: "Reactions", entries: [{ name: "Parry", text: "Adds 3 to its AC." }] },
    { title: "Legendary Actions", entries: [{ name: "Detect", text: "Makes a check." }, { name: "Wing Attack (Costs 2 Actions)", text: "Beats its wings." }] },
  ] }) };
  const f = fixture({ card, actionId: "bite", attacker: { attitude: "enemy", initiativeCard: card }, statblockText }); await f.controller.ready; await tick(); await tick();
  await pickerTabs(f).find((button) => button.textContent === "Capacità").click(); await tick();
  const row = (name) => featureRow(f, name);
  assert.equal(textOf(row(/Detect/)).trim(), "Detect", "its group's title says what it is");
  assert.equal(textOf(row(/Wing Attack/)).trim(), "Wing Attack (Costs 2 Actions) Costo 2");
  assert.equal(textOf(row(/Parry/)).trim(), "Parry Reazione");
  await row(/Wing Attack/).click(); await tick();
  assert.doesNotMatch(textOf(f.$("pc-attack-launch")), /Leggendaria/);
  assert.equal(f.$("pc-attack-launch").querySelector(".launch-title").textContent, "Wing Attack (Costs 2 Actions)");
  assert.equal(f.$("pc-attack-launch").querySelector(".launch-words"), null, "its row says the rest");
  await row(/Parry/).click(); await tick();
  assert.equal(f.$("pc-attack-launch").querySelector(".launch-words"), null);
});

// Attacchi dei mostri, lotto 7: la seconda pillola, «Mostri», con la sua opzione.
test("the header's Mostri switch shows and changes the monsters' auto-open option", async () => {
  const pc = [], monsters = [];
  let notifyMonsters = null;
  const option = (values, keep) => ({ subscribe: async (listener) => { if (keep) notifyMonsters = listener; listener(keep); return () => { if (keep) notifyMonsters = null; }; },
    set: async (value) => { values.push(value); }, stop() {} });
  const f = fixture({ autoOpenOption: option(pc, false), autoOpenMonstersOption: option(monsters, true) }); await f.controller.ready; await tick();
  const box = f.$("pc-attack-auto-open-monsters");
  assert.equal(box.checked, true, "inherited or set: the option says on");
  assert.equal(f.$("pc-attack-auto-open").checked, false);
  box.checked = false; await box.emit("change"); await tick();
  assert.deepEqual([pc, monsters], [[], [false]]);
  assert.match(f.$("pc-attack-status").textContent, /non si aprirà più da sola al turno di un mostro/);
  notifyMonsters(true);
  assert.equal(box.checked, true);
  await f.$("pc-attack-close").click();
  assert.equal(notifyMonsters, null);
});

// P4 of the spell polish: the attack console for the monsters' spells.
test("a spell's attack roll says the caster's bonus above the damage; a save says its DC", async () => {
  const tricks = sanitizeQuickAction({ id: "tricks", label: "Trucchetto", kind: "attack", source: { kind: "cantrip", spellIds: ["fire-bolt", "sacred-flame"] } });
  const f = fixture({ action: tricks, actionId: "tricks", attacker: { initiativeCard: { spellAttackBonus: 6, spellSaveDC: 14 } } });
  await f.controller.ready; await tick();
  assert.equal(facts(f), "Distanza · +6 al tiro");
  const picker = f.$("pc-attack-cantrip");
  picker.value = "sacred-flame"; await picker.emit("change");
  assert.equal(facts(f), "TS Destrezza (CD 14)", "no bonus on a save");
});

test("a caster without slots on its sheet gets no warning about them; one that has spent them does", async () => {
  const entryOf = async (card, meta = {}) => {
    const f = fixture({ card, attacker: { initiativeCard: card, ...meta } });
    await f.controller.ready; await tick();
    await pickerTabs(f).find((tab) => tab.textContent === "Magia").click(); await tick();
    return textOf(f.$("pc-attack-launch"));
  };
  const book = { spellIds: ["fireball"] };
  assert.doesNotMatch(await entryOf({ quickActions: [sword], spellbook: book }), /Nessuno slot libero/);
  const mage = { characterBuild: [{ classId: "mago", level: 5 }], quickActions: [sword], spellbook: book };
  assert.doesNotMatch(await entryOf(mage), /Nessuno slot libero/);
  assert.match(await entryOf(mage, { classFeatureState: { resources: { "spell-slot-3": { current: 0 } } } }), /Nessuno slot libero dal 3° livello in su/);
});

// The console with a book and no action for it (spellbookAttackAction): the runtime as pcAttackExecution.js builds it.
function bookFixture(card) {
  const f = fixture({ card, attacker: { initiativeCard: card } });
  f.runtime.getPcAttackPresentation = async (sourceId, asked) => {
    const item = f.items[0];
    const picker = pcAttackPickerEntries(card, { activeSpellIds: spellbookActiveSpellIds(item.metadata[META]) });
    const action = !asked ? null : asked === "holy-sword" ? sword : spellbookAttackAction(card, asked);
    return { item, action, actionId: action?.id || "", picker, featureState: null, targets: f.items.slice(1), turnState: null, sceneIdentity: "scene-A" };
  };
  return f;
}
const CONCENTRATION = "com.thebigpicture.initiative/concentration";

test("Vampiric Touch just cast: the console goes from Lancia to its touch", async () => {
  const f = bookFixture({ quickActions: [sword], spellbook: { spellIds: ["vampiric-touch"] } });
  await f.controller.ready; await tick();
  await pickerTabs(f).find((tab) => tab.textContent === "Magia").click(); await tick();
  assert.equal(f.$("pc-attack-launch-button").hidden, false);
  assert.equal(f.$("pc-attack-launch-button").textContent, "Lancia");
  f.items[0].metadata[META][CONCENTRATION] = { tocco: { spellId: "vampiric-touch", instanceId: "vt", castContext: { slotLevel: 3 } } };
  await f.itemsChanged(); await tick(); await tick();
  assert.equal(f.$("pc-attack-attack-view").hidden, false, "the attack form");
  assert.equal(f.controller.getDraft().spellId, "vampiric-touch");
  assert.equal(f.$("pc-attack-apply").hidden, false);
  assert.equal(f.$("pc-attack-launch-button").hidden, true);
});

test("Vampiric Touch just cast, with an attack in progress behind it: the console keeps that attack and never asks", async () => {
  const asked = [];
  const f = bookFixture({ quickActions: [sword], spellbook: { spellIds: ["vampiric-touch"] } });
  await f.controller.ready; await tick();
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  f.inputs()[0].value = "9"; await f.inputs()[0].emit("input");
  await pickerTabs(f).find((tab) => tab.textContent === "Magia").click(); await tick();
  assert.equal(f.$("pc-attack-launch-button").textContent, "Lancia");
  globalThis.confirm = (message) => { asked.push(message); return true; };
  f.items[0].metadata[META][CONCENTRATION] = { tocco: { spellId: "vampiric-touch", instanceId: "vt", castContext: { slotLevel: 3 } } };
  await f.itemsChanged(); await tick(); await tick();
  delete globalThis.confirm;
  assert.deepEqual(asked, []);
  assert.equal(f.$("pc-attack-attack-view").hidden, false);
  assert.equal(f.controller.getDraft().outcome, "hit", "the attack and its decisions are still there");
  assert.equal(f.controller.getDraft().spellId, "");
});

test("Vampiric Touch: the cast reaches the console before the tracker's answer, and the form it moved to stays", async () => {
  const listeners = new Set();
  let pending = null;
  const broadcast = {
    onMessage: (channel, listener) => { const entry = { channel, listener }; listeners.add(entry); return () => listeners.delete(entry); },
    sendMessage: async (channel, data) => {
      if (data.type !== "launch") return;
      const reply = (message) => { for (const entry of [...listeners]) if (entry.channel === channel) entry.listener({ data: { requestId: data.requestId, ...message } }); };
      reply({ type: "launch-accepted" });
      pending = () => reply({ type: "launch-result", ok: true, mode: "executed" });
    },
  };
  const card = { quickActions: [sword], spellbook: { spellIds: ["vampiric-touch"] } };
  const f = fixture({ card, attacker: { initiativeCard: card }, broadcast });
  f.runtime.getPcAttackPresentation = async (sourceId, asked) => {
    const item = f.items[0];
    const picker = pcAttackPickerEntries(card, { activeSpellIds: spellbookActiveSpellIds(item.metadata[META]) });
    const action = !asked ? null : asked === "holy-sword" ? sword : spellbookAttackAction(card, asked);
    return { item, action, actionId: action?.id || "", picker, featureState: null, targets: f.items.slice(1), turnState: null, sceneIdentity: "scene-A" };
  };
  await f.controller.ready; await tick();
  await pickerTabs(f).find((tab) => tab.textContent === "Magia").click(); await tick();
  await f.$("pc-attack-launch-button").click(); await tick();
  assert.equal(typeof pending, "function", "the tracker is working on the cast");
  f.items[0].metadata[META][CONCENTRATION] = { tocco: { spellId: "vampiric-touch", instanceId: "vt", castContext: { slotLevel: 3 } } };
  await f.itemsChanged(); await tick(); await tick();
  assert.equal(f.controller.getDraft().spellId, "vampiric-touch");
  pending(); await tick(); await tick();
  assert.equal(f.$("pc-attack-attack-view").hidden, false, "still the attack form");
  assert.equal(f.$("pc-attack-launch").hidden, true);
  assert.equal(f.$("pc-attack-apply").hidden, false, "Registra is there");
  assert.equal(f.$("pc-attack-launch-button").hidden, true);
  assert.match(f.$("pc-attack-status").textContent, /lancio registrato/);
});

test("a console with a book says nothing of the cantrips the actor does not have", async () => {
  const every = sanitizeQuickAction({ id: "tricks", label: "Trucchetto", kind: "attack", source: { kind: "cantrip" } });
  const f = fixture({ action: every, actionId: "tricks", attacker: { initiativeCard: { quickActions: [every], spellbook: { spellIds: ["fire-bolt"] } } } });
  await f.controller.ready; await tick();
  assert.doesNotMatch(f.$("pc-attack-cantrip-note").textContent, /Lama Roboante|Creare Falò/);
});

test("a pill's label ending with its own dot does not double it in the summary", () => {
  const hit = { outcome: "hit", target: { name: "Ghoul" }, damageComponents: [{ amount: 5 }], hpChange: { before: 30, after: 25 } };
  assert.equal(resultSummary({ ...hit, conditions: ["Prossimo attacco: vant."] }), "Registrato: Colpito, 5 danni a Ghoul. PF 30 → 25. Ghoul: Prossimo attacco: vant.");
  assert.equal(resultSummary({ ...hit, conditions: ["Velocità −3 m"] }), "Registrato: Colpito, 5 danni a Ghoul. PF 30 → 25. Ghoul: Velocità −3 m.");
});

// The Azioni tab (lot T1 of docs/STUDIO_AZIONI_DI_TURNO.md): Scatto, Disimpegno and Schivata, each a card with Registra.
test("the Azioni tab: an action's card, Registra on the creature's own turn, refused off it", async () => {
  const f = fixture({ actions: [sword], turnState: { round: 2, order: ["aria", "ghoul"], current: 0 } }); await f.controller.ready; await tick();
  await pickAction(f, "turn-action::dodge");
  assert.equal(f.$("pc-attack-attack-view").hidden, true, "no attack form");
  assert.match(textOf(f.$("pc-attack-launch")), /Effetto Azione/);
  assert.match(textOf(f.$("pc-attack-launch")), /svantaggio, se vede chi attacca/);
  assert.equal(f.$("pc-attack-launch-button").textContent, "Registra");
  assert.equal(f.$("pc-attack-launch-button").disabled, false);
  assert.equal(f.$("pc-attack-total").textContent, "Schivata fino all'inizio del suo prossimo turno.");
  await f.$("pc-attack-launch-button").click(); await tick(); await tick();
  const call = f.calls.find((entry) => entry.turnAction)?.turnAction;
  assert.deepEqual([call.sourceId, call.kind, call.sceneIdentity], ["aria", "dodge", "scene-A"]);
  assert.match(f.$("pc-attack-status").textContent, /Registrato: Schivata di Aria/);
  // Its Undo names it (an attack's says «Ultimo attacco annullato.»).
  assert.equal(f.$("pc-attack-undo").hidden, false);
  await f.$("pc-attack-undo").click(); await tick(); await tick();
  assert.equal(f.$("pc-attack-status").textContent, "Annullato: Schivata.");
  // Another creature's turn: the card says why, Registra waits.
  await f.turn({ round: 2, order: ["aria", "ghoul"], current: 1 });
  await pickAction(f, "turn-action::dash");
  assert.equal(f.$("pc-attack-launch-button").disabled, true);
  assert.equal(f.$("pc-attack-total").textContent, "Solo nel turno della creatura.");
});

test("a target in Dodge: the attack reminds the disadvantage under the target", async () => {
  const dodging = { conditions: { instances: [{ id: "dodge-1", condition: "Schivata", sourceId: "ghoul", active: true }] } };
  const f = fixture({ metas: { ghoul: dodging } }); await f.controller.ready;
  await f.select(["ghoul"]);
  assert.equal(f.$("pc-attack-target-note").hidden, false);
  assert.equal(f.$("pc-attack-target-note").textContent, "Schivata: svantaggio all'attacco, se il bersaglio vede chi attacca.");
  await f.select(["imp"]);
  assert.equal(f.$("pc-attack-target-note").hidden, true, "a target not in Dodge");
});

// Help and Hide (lot T2 of docs/STUDIO_AZIONI_DI_TURNO.md): what Help is for and whom, Hide's Stealth total, above the card.
const sides = { attacker: { attitude: "pc" }, metas: { ghoul: { attitude: "enemy" }, imp: { attitude: "ally" } } };
const helpMode = (f, mode) => f.$("pc-attack-help-modes").querySelector(`[data-help-mode="${mode}"]`);
const helpRow = (f, id) => f.$("pc-attack-help-menu").querySelector(`[data-target-id="${id}"]`);

test("Aiuto: the creature selected on the map, the mode from its side; Registra sends both", async () => {
  const f = fixture({ actions: [sword], turnState: ownTurn, ...sides }); await f.controller.ready; await tick();
  await pickAction(f, "turn-action::help");
  assert.equal(f.$("pc-attack-turn-action").hidden, false);
  assert.deepEqual(["pc-attack-help-mode-row", "pc-attack-help-target-row", "pc-attack-hide-row"].map((id) => f.$(id).hidden), [false, false, true]);
  assert.match(textOf(f.$("pc-attack-launch")), /Effetto Azione/);
  assert.deepEqual([...f.$("pc-attack-help-modes").querySelectorAll("button")].map((button) => button.textContent), ["Una prova", "Un attacco"]);
  assert.equal(f.$("pc-attack-launch-button").disabled, true);
  assert.equal(f.$("pc-attack-total").textContent, "Scegli se aiuta una prova o un attacco.");
  assert.equal(f.$("pc-attack-help-caption").textContent, "Creatura");
  await f.select(["ghoul"]);
  assert.equal(helpMode(f, "attack").getAttribute("aria-pressed"), "true", "an enemy: an attack");
  assert.equal(f.$("pc-attack-help-caption").textContent, "Nemico");
  assert.equal(f.$("pc-attack-total").textContent, "Ghoul: il primo attacco di un alleato contro di lui ha vantaggio.");
  assert.equal(f.$("pc-attack-launch-button").disabled, false);
  await f.select(["imp"]);
  assert.equal(helpMode(f, "check").getAttribute("aria-pressed"), "true", "an ally: a check");
  assert.equal(f.$("pc-attack-help-caption").textContent, "Alleato");
  await f.$("pc-attack-launch-button").click(); await tick(); await tick();
  const call = f.calls.find((entry) => entry.turnAction)?.turnAction;
  assert.deepEqual([call.sourceId, call.kind, call.targetId, call.mode], ["aria", "help", "imp", "check"]);
  assert.equal(f.$("pc-attack-status").textContent, "Registrato: Aiuto di Aria a Imp, vantaggio alla prossima prova del compito.");
});

test("Aiuto: a creature picked in its menu and a mode pressed stay, whatever the map selection", async () => {
  const f = fixture({ actions: [sword], turnState: ownTurn, ...sides }); await f.controller.ready; await tick();
  await pickAction(f, "turn-action::help");
  await f.select(["imp"]);
  await f.$("pc-attack-help-button").click();
  await helpRow(f, "ghoul").click(); await tick();
  assert.equal(f.$("pc-attack-help-caption").textContent, "Nemico", "the mode follows the creature until pressed");
  await helpMode(f, "check").click(); await tick();
  await f.select(["imp"]);
  assert.equal(helpRow(f, "ghoul").getAttribute("aria-pressed"), "true", "the creature picked stays");
  assert.equal(helpMode(f, "check").getAttribute("aria-pressed"), "true", "the mode pressed stays");
  await f.$("pc-attack-launch-button").click(); await tick(); await tick();
  const call = f.calls.find((entry) => entry.turnAction)?.turnAction;
  assert.deepEqual([call.targetId, call.mode], ["ghoul", "check"]);
  assert.equal(f.$("pc-attack-status").textContent, "Registrato: Aiuto di Aria a Ghoul, vantaggio alla prossima prova del compito.");
  // Registered: the next Help starts from the map again.
  await f.select(["imp"]);
  assert.equal(helpRow(f, "imp").getAttribute("aria-pressed"), "true");
});

test("Nascondersi: the Stealth total, optional; one out of range keeps Registra off; the field is never rebuilt", async () => {
  const f = fixture({ actions: [sword], turnState: ownTurn, ...sides }); await f.controller.ready; await tick();
  await pickAction(f, "turn-action::hide");
  assert.deepEqual(["pc-attack-help-mode-row", "pc-attack-help-target-row", "pc-attack-hide-row"].map((id) => f.$(id).hidden), [true, true, false]);
  assert.equal(f.$("pc-attack-total").textContent, "Nascosto, senza il totale di Furtività.");
  assert.equal(f.$("pc-attack-launch-button").disabled, false, "the total is optional");
  const input = f.$("pc-attack-hide-stealth");
  input.value = "75"; await input.emit("input");
  assert.equal(f.$("pc-attack-launch-button").disabled, true);
  assert.equal(f.$("pc-attack-total").textContent, "Furtività: un numero intero da 0 a 60, o niente.");
  input.value = "18"; await input.emit("input");
  assert.equal(f.$("pc-attack-total").textContent, "Nascosto, Furtività 18.");
  await f.itemsChanged();
  assert.equal(input.value, "18", "a live update keeps what is typed");
  await f.$("pc-attack-launch-button").click(); await tick(); await tick();
  const call = f.calls.find((entry) => entry.turnAction)?.turnAction;
  assert.deepEqual([call.kind, call.stealth], ["hide", 18]);
  assert.equal(f.$("pc-attack-status").textContent, "Registrato: Nascondersi di Aria, Furtività 18; attaccando si rivela.");
  assert.equal(input.value, "", "the next Hide starts empty");
  await pickAction(f, "turn-action::dodge");
  assert.equal(f.$("pc-attack-turn-action").hidden, true, "another action: no controls");
});

// Ready (lot T3 of docs/STUDIO_AZIONI_DI_TURNO.md): the card menu's pill from the Azioni tab; off turn, the attack
// registered with the reaction sets it off (the card's «Innesca con un attacco» opens the console there).
// Lot T6b (decision P1): Preparare → Un incantesimo, the book's spells cast with 1 action; held here in one click since
// lot T6e (the panel had nothing to ask but the slot): the slot below, the concentration confirmed, no tracker.
test("Preparare → Un incantesimo: the book's spells the Ready action holds; Prepara holds it here, its slot and concentration asked", async () => {
  const launch = launchBroadcast({ result: { ok: true, mode: "review" } });
  const asked = [];
  const f = fixture({ card: clericCard, attacker: clericMeta, turnState: ownTurn, broadcast: launch.broadcast,
    confirm: (message) => { asked.push(message); return true; } }); await f.controller.ready; await tick();
  await pickAction(f, "turn-action::ready");
  const modes = f.$("pc-attack-ready-modes").querySelectorAll("button");
  assert.deepEqual(modes.map((button) => [button.textContent, button.getAttribute("aria-pressed")]), [["Un'azione", "true"], ["Un incantesimo", "false"]]);
  assert.deepEqual([f.$("pc-attack-turn-action").hidden, f.$("pc-attack-ready-mode-row").hidden, f.$("pc-attack-ready-spell-row").hidden], [false, false, true]);
  assert.equal(f.$("pc-attack-launch-button").textContent, "Registra", "an action: the pill, as before");
  assert.match(textOf(f.$("pc-attack-launch")), /«Innesca senza attacco» segna solo la reazione/);
  await modes[1].click(); await tick();
  assert.equal(f.$("pc-attack-ready-spell-row").hidden, false);
  // A held spell is released, not triggered: the note says how (lots T6c, T6d).
  assert.match(textOf(f.$("pc-attack-launch")), /Si lancia ora e si tiene con la concentrazione .* «Rilascia» nel menu della card o nel ⚡/u);
  assert.doesNotMatch(textOf(f.$("pc-attack-launch")), /Innesca/);
  const offered = f.$("pc-attack-ready-spell").children.map((option) => option.value);
  assert.equal(offered[0], "", "nothing chosen first");
  assert.ok(["sacred-flame", "light", "bless"].every((id) => offered.includes(id)), "cantrips and spells cast with 1 action");
  assert.ok(!offered.includes("shield-of-faith") && !offered.includes("spiritual-weapon"), "not a bonus action");
  assert.ok(offered.indexOf("sacred-flame") < offered.indexOf("bless"), "cantrips first");
  assert.deepEqual([f.$("pc-attack-launch-button").textContent, f.$("pc-attack-launch-button").disabled], ["Prepara", true]);
  assert.equal(f.$("pc-attack-total").textContent, "Scegli l'incantesimo da preparare.");
  assert.equal(f.$("pc-attack-ready-slot-row").hidden, true, "no spell, no slot");
  const select = f.$("pc-attack-ready-spell"); select.value = "bless"; await select.emit("change"); await tick();
  assert.equal(f.$("pc-attack-total").textContent,
    "Benedizione (slot di 1°): si tiene con la concentrazione fino all'inizio del suo prossimo turno e si rilascia con la reazione.");
  assert.equal(f.$("pc-attack-ready-slot-row").hidden, false);
  assert.equal(f.$("pc-attack-ready-slot").value, "1", "the first level with a slot left");
  await f.$("pc-attack-launch-button").click(); await tick(); await tick();
  assert.deepEqual(asked, [{ title: "Sostituire la concentrazione?", subject: "Benedizione → Benedizione", action: "Prepara" }]);
  const request = f.calls.find((entry) => entry.readiedSpell)?.readiedSpell;
  assert.deepEqual([request.sourceId, request.spellId, request.slotLevel, request.pact, request.castWithoutSlot], ["aria", "bless", 1, false, false]);
  assert.equal(f.$("pc-attack-status").textContent, "Incantesimo preparato: Benedizione (1°). Si rilascia con la reazione · speso: slot di 1° livello.");
  assert.equal(launch.sent.some((entry) => entry.data.type === "launch"), false, "no tracker, no spell panel");
  assert.equal(f.calls.some((entry) => entry.turnAction), false, "no pill of its own: the hold is the readied action");
  // A cantrip: no slot to choose.
  await pickAction(f, "turn-action::ready"); await tick();
  const modesAgain = f.$("pc-attack-ready-modes").querySelectorAll("button");
  if (modesAgain[1].getAttribute("aria-pressed") !== "true") { await modesAgain[1].click(); await tick(); }
  const again = f.$("pc-attack-ready-spell"); again.value = "sacred-flame"; await again.emit("change"); await tick();
  assert.equal(f.$("pc-attack-ready-slot-row").hidden, true);
  assert.match(f.$("pc-attack-total").textContent, /^Fiamma sacra \(nessuno slot\)/);
});

test("Preparare in the Azioni tab: Registra on the creature's own turn sends it, the card says how it goes off", async () => {
  const f = fixture({ actions: [sword], turnState: ownTurn }); await f.controller.ready; await tick();
  await pickAction(f, "turn-action::ready");
  assert.match(textOf(f.$("pc-attack-launch")), /Innesca con un attacco/);
  assert.deepEqual([f.$("pc-attack-turn-action").hidden, f.$("pc-attack-ready-spell-row").hidden], [false, true],
    "an action by default (lot T6b): only its mode to choose");
  assert.equal(f.$("pc-attack-total").textContent, "Azione preparata fino all'inizio del suo prossimo turno.");
  await f.$("pc-attack-launch-button").click(); await tick(); await tick();
  assert.equal(f.calls.find((entry) => entry.turnAction)?.turnAction.kind, "ready");
  assert.equal(f.$("pc-attack-status").textContent, "Registrato: Preparare di Aria, fino all'inizio del suo prossimo turno; si innesca dal menu della card.");
});

test("off turn with a readied action: the reaction box names it, and the status says it went off", async () => {
  const readiedAction = { conditions: { version: 2, instances: [{ id: "p1", condition: "Azione preparata", active: true }] } };
  const f = fixture({ actions: [sword], turnState: { order: ["ghoul", "aria"], current: 0, round: 1 }, attacker: readiedAction });
  await f.controller.ready; await tick();
  const register = f.runtime.executePcAttack;
  f.runtime.executePcAttack = async (request) => ({ ...(await register(request)), reaction: { spent: true, alreadyUsed: false, readied: true } });
  assert.match(textOf(f.$("pc-attack-reaction")), /Usa la reazione \(azione preparata\)/);
  assert.equal(f.$("pc-attack-reaction").querySelector("input").checked, true);
  await f.select(["ghoul"]); await f.outcome("miss").click();
  await f.$("pc-attack-apply").click(); await tick();
  assert.equal(f.calls.at(-1).useReaction, true);
  assert.match(f.$("pc-attack-status").textContent, /Reazione segnata: azione preparata innescata\./);
});

test("a hidden attacker, a target with an ally's Help: the attack reminds the advantage and what it spends", async () => {
  const hidden = { attitude: "pc", conditions: { instances: [{ id: "hide-1", condition: "Nascosto", sourceId: "aria", active: true }] } };
  const helped = { attitude: "enemy", conditions: { instances: [{ id: "help-1", condition: "Bersaglio dell'aiuto", sourceId: "imp", active: true }] } };
  const f = fixture({ attacker: hidden, metas: { ghoul: helped, imp: { attitude: "ally" } } }); await f.controller.ready;
  await f.select(["ghoul"]);
  assert.equal(f.$("pc-attack-target-note").textContent,
    "Nascosto: vantaggio all'attacco; attaccando si rivela. Aiuto: vantaggio all'attacco; registrato, la pill si toglie.");
  assert.equal(f.$("pc-attack-turn-action").hidden, true, "the attack form: no turn action controls");
});

// The release of a readied spell (lot T6d of docs/STUDIO_AZIONI_DI_TURNO.md): off its turn, the caster holds Scorching Ray.
test("MG5l · nessun comando per lo Stregone, né prima del 14° né su un'altra tradizione",async()=>{
  for (const [classId,subclassId,level] of [["stregone","stregone-anima-divina",14],["mago","mago-scuola-di-invocazione",13],["mago","mago-scuola-di-evocazione",14]]){
    const card={characterBuild:[{classId,subclassId,level}],spellbook:{spellIds:["scorching-ray"]},quickActions:[attackSpells]};
    const f=fixture({card,attacker:{initiativeCard:card},turnState:ownTurn});
    await f.controller.ready;await tick();
    await pickAction(f,"turn-action::ready");
    await f.$("pc-attack-ready-modes").querySelectorAll("button")[1].click();await tick();
    const spell=f.$("pc-attack-ready-spell");spell.value="scorching-ray";await spell.emit("change");await tick();
    assert.equal(f.$("pc-attack-ready-slot-row").hidden,false);
    assert.ok(!f.$("pc-attack-ready-slot-row").querySelector('[data-overchannel="true"]'));
  }
});
test("MG5l · il totale dei danni da contraccolpo si conferma prima della preparazione",async()=>{
  const card={characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-invocazione",level:14}],
    spellbook:{spellIds:["scorching-ray"]},quickActions:[attackSpells]};
  const attacker={initiativeCard:card,classFeatureState:{resources:{"mago-saturazione-magica-usi":{current:1}}}};
  const answers=[null,13],questions=[];
  const f=fixture({card,attacker,turnState:ownTurn,confirm:q=>{questions.push(q);return answers.shift();}});
  await f.controller.ready;await tick();
  await pickAction(f,"turn-action::ready");
  await f.$("pc-attack-ready-modes").querySelectorAll("button")[1].click();await tick();
  const spell=f.$("pc-attack-ready-spell");spell.value="scorching-ray";await spell.emit("change");await tick();
  const box=f.$("pc-attack-ready-slot-row").querySelector('[data-overchannel="true"]');
  box.checked=true;await box.emit("change");
  await f.$("pc-attack-launch-button").click();await tick();
  assert.ok(!f.calls.some(c=>c.readiedSpell));
  assert.equal(questions[0].field.min,4);
  assert.equal(questions[0].field.max,48);
  await f.$("pc-attack-launch-button").click();await tick();
  assert.equal(f.calls.find(c=>c.readiedSpell).readiedSpell.overchannel.roll,13);
});

test("MG5l · Preparare mostra Massimizza al Mago, cambia lo slot e annulla la scelta",async()=>{
  const card={characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-invocazione",level:14}],
    spellbook:{spellIds:["scorching-ray","fire-bolt"]},quickActions:[attackSpells]};
  const f=fixture({card,attacker:{initiativeCard:card},turnState:ownTurn,confirm:()=>true});
  await f.controller.ready;await tick();
  await pickAction(f,"turn-action::ready");
  await f.$("pc-attack-ready-modes").querySelectorAll("button")[1].click();await tick();
  const row=f.$("pc-attack-ready-slot-row");
  const box=()=>row.querySelector('[data-overchannel="true"]');
  const select=async(id,value)=>{const s=f.$("pc-attack-ready-"+id);s.value=value;await s.emit("change");await tick();};
  await select("spell","scorching-ray");
  assert.ok(box());
  box().checked=true;await box().emit("change");
  await select("slot","3");
  assert.ok(!box().checked);
  await select("slot","6");
  assert.ok(!box() || box().hidden);
  await select("spell","fire-bolt");
  assert.equal(row.hidden,true);
  await select("spell","scorching-ray");
  assert.ok(!box().checked);
  box().checked=true;await box().emit("change");
  await f.$("pc-attack-launch-button").click();await tick();await tick();
  const request=f.calls.find(c=>c.readiedSpell)?.readiedSpell;
  assert.equal(request.overchannel.id,"scorching-ray");
  assert.equal(request.overchannel.level,2);
  assert.equal(request.overchannel.uses,0);
});

test("MG5f · Massimizza segue critico e slot, la revoca conserva il tiro manuale",async()=>{
  const rays=sanitizeQuickAction({id:"rays",label:"Incantesimi",kind:"attack",source:{kind:"spell",spellIds:["scorching-ray"]}});
  const f=fixture({actions:[rays],actionId:"rays",attacker:{initiativeCard:{characterBuild:[{classId:"mago",level:14,subclassId:"mago-scuola-di-invocazione"}]}}});
  await f.controller.ready;await tick();await f.select(["ghoul"]);await f.outcome("hit").click();
  const controls=f.$("pc-attack-spell-controls");
  const toggle=()=>controls.querySelector('[data-overchannel="true"]');
  const boost=async on=>{const box=toggle();assert.ok(box);box.checked=on;await box.emit("change");};
  await typeAmounts(f,["7"]);
  await boost(true);
  assert.equal(f.inputs()[0].value,"12");
  assert.equal(f.inputs()[0].readOnly,true);
  await f.outcome("critical").click();
  assert.equal(f.inputs()[0].value,"24");
  await boost(false);
  assert.equal(f.inputs()[0].value,"7");
  await boost(true);
  const slot=controls.querySelector('[aria-label="Slot"]');
  slot.value="6";await slot.emit("change");
  assert.ok(!toggle());
  assert.equal(f.inputs()[0].value,"7");
  assert.equal(f.inputs()[0].readOnly,false);
});

test("MG5f · la domanda del contraccolpo si può annullare senza inviare il lancio",async()=>{
  const rays=sanitizeQuickAction({id:"rays",label:"Incantesimi",kind:"attack",source:{kind:"spell",spellIds:["scorching-ray"]}});
  const questions=[];
  const attacker={initiativeCard:{characterBuild:[{classId:"mago",level:14,subclassId:"mago-scuola-di-invocazione"}]},
    classFeatureState:{resources:{"mago-saturazione-magica-usi":{current:1}}}};
  const f=fixture({actions:[rays],actionId:"rays",attacker,confirm:q=>{questions.push(q);return questions.length===1?null:13;}});
  await f.controller.ready;await tick();await f.select(["ghoul"]);await f.outcome("hit").click();
  const box=f.$("pc-attack-spell-controls").querySelector('[data-overchannel="true"]');
  box.checked=true;await box.emit("change");
  await f.$("pc-attack-apply").click();await tick();
  assert.equal(f.calls.length,0);
  assert.match(questions[0].field.label,/4d12/);
  await f.$("pc-attack-apply").click();await tick();
  assert.equal(f.calls[0].spellCast.overchannel.roll,13);
});

test("a readied Scorching Ray off its turn: the hold's slot, locked; the note says the attack releases it; the reaction ticked", async () => {
  const rays = sanitizeQuickAction({ id: "rays", label: "Incantesimi", kind: "attack", source: { kind: "spell", spellIds: ["scorching-ray"] } });
  const hold = { conditions: { version: 2, instances: [{ id: "pill-1", condition: "Azione preparata", parentEffectId: "hold-1", sourceId: "aria", active: true }] },
    "com.thebigpicture.initiative/spells": [{ instanceId: "hold-1", spellId: "scorching-ray", name: "Raggio rovente", casterId: "aria",
      castContext: { readied: true, phase: "prepare", slotLevel: 3 } }],
    "com.thebigpicture.initiative/concentration": { "raggio rovente": { name: "Raggio rovente", instanceId: "hold-1", spellId: "scorching-ray",
      targets: ["aria"], castContext: { readied: true, phase: "prepare", slotLevel: 3 } } } };
  const asked = [];
  const confirm = (message) => { asked.push(message); return true; };
  const f = fixture({ actions: [rays], actionId: "rays", attacker: { ...noRollCaster, ...hold }, confirm,
    turnState: { round: 2, order: ["aria", "ghoul"], current: 1 } });
  await f.controller.ready; await tick();
  const slot = f.$("pc-attack-spell-controls").querySelector('[aria-label="Slot"]');
  assert.deepEqual([slot.value, slot.disabled], ["3", true]);
  assert.equal(f.$("pc-attack-cantrip-note").textContent.split(". ")[0],
    "Rilascio dell'incantesimo preparato: slot di 3° già speso alla preparazione; questo attacco chiude la presa");
  assert.match(f.$("pc-attack-cantrip-note").textContent, /Raggi: 4\./);
  assert.match(textOf(f.$("pc-attack-reaction")), /Usa la reazione \(azione preparata\)/);
  // Lot T6e: the concentration in progress is the hold's, and says so.
  assert.equal(textOf(f.$("pc-attack-caster")).trim(), "Concentrazione: Raggio rovente (azione preparata)");
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  await typeAmounts(f, ["7"]);
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual([f.calls[0].spellCast.slotLevel, f.calls[0].useReaction], [3, true]);
  assert.deepEqual(asked, [], "no slot to ask about");
  // On its own turn, the same console casts as before: the slot to choose, the first ray spends it.
  const own = fixture({ actions: [rays], actionId: "rays", attacker: { ...noRollCaster, ...hold }, turnState: { round: 2, order: ["aria", "ghoul"], current: 0 } });
  await own.controller.ready; await tick();
  assert.equal(own.$("pc-attack-spell-controls").querySelector('[aria-label="Slot"]').disabled, false);
  assert.match(own.$("pc-attack-cantrip-note").textContent, /il primo spende lo slot/);
});

// The Capacità tab's row with that label, clicked (lots T4a, T4b).
async function pickFeatureRow(f, label) {
  const row = f.$("pc-attack-picker-list").querySelectorAll("button").find((button) => textOf(button).includes(label));
  assert.ok(row, `the row of ${label}`);
  await row.click(); await tick();
}

// Lot T4a of docs/STUDIO_AZIONI_DI_TURNO.md (decision A1): a feature that grants an action of the Azioni tab does it from
// its card in Capacità, with the Azioni tab's command; never through the sheet's feature runtime.
test("Capacità → Azione Scaltra: the action chosen and Usa send the Azioni tab's command with the feature; off turn, Usa is off", async () => {
  const rogueCard = { characterBuild: [{ classId: "ladro", level: 2 }], quickActions: [sword] };
  const featureState = { enabledIds: ["ladro-azione-scaltra"], activeFeatureIds: [], active: {}, resources: {} };
  const features = fakeFeatureRuntime();
  const open = async (turnState) => {
    const f = fixture({ card: rogueCard, attacker: { initiativeCard: rogueCard }, featureState, featureRuntime: features.runtime, turnState });
    await f.controller.ready; await tick();
    await [...pickerTabs(f)].find((button) => button.textContent === "Capacità").click(); await tick();
    await pickFeatureRow(f, "Azione Scaltra");
    return f;
  };
  const f = await open(ownTurn);
  assert.match(textOf(f.$("pc-attack-launch")), /Scatto, Disimpegno o Nascondersi della scheda Azioni, come azione bonus\./u);
  const select = f.$("pc-attack-launch").querySelectorAll("select")[0];
  assert.deepEqual(select.children.map((option) => option.value), ["dash", "disengage", "hide"]);
  assert.deepEqual([f.$("pc-attack-launch-button").textContent, f.$("pc-attack-launch-button").disabled], ["Usa", false]);
  select.value = "disengage"; await select.emit("change"); await tick();
  await f.$("pc-attack-launch-button").click(); await tick(); await tick();
  const request = f.calls.find((entry) => entry.turnAction)?.turnAction;
  assert.deepEqual([request.sourceId, request.kind, request.via], ["aria", "disengage", "ladro-azione-scaltra"]);
  assert.deepEqual(features.calls, [], "the Azioni tab's command, not the sheet's feature runtime");
  assert.match(f.$("pc-attack-status").textContent, /^Registrato: Disimpegno di Aria/u);
  const off = await open({ ...ownTurn, current: 1 });
  assert.deepEqual([off.$("pc-attack-launch-button").disabled, off.$("pc-attack-total").textContent], [true, "Solo nel turno della creatura."]);
});

// Lot T4b (decision A2): a feature that lets the creature move without opportunity attacks, from its card in Capacità.
test("Capacità → Schermagliatore: Usa in the enemy's turn sends the move with the feature; Balm of Peace is off outside its turn", async () => {
  const scoutCard = { characterBuild: [{ classId: "ladro", level: 3, subclassId: "ladro-esploratore" }], quickActions: [sword] };
  const features = fakeFeatureRuntime();
  const open = async (card, featureId, label, turnState) => {
    const f = fixture({ card, attacker: { initiativeCard: card }, featureState: { enabledIds: [featureId], activeFeatureIds: [], active: {}, resources: {} },
      featureRuntime: features.runtime, turnState });
    await f.controller.ready; await tick();
    await [...pickerTabs(f)].find((button) => button.textContent === "Capacità").click(); await tick();
    await pickFeatureRow(f, label);
    return f;
  };
  const enemyTurn = { ...ownTurn, current: 1 };
  const f = await open(scoutCard, "ladro-esploratore-schermagliatore", "Schermagliatore", enemyTurn);
  assert.match(textOf(f.$("pc-attack-launch")), /Si muove senza provocare attacchi di opportunità fino alla fine del turno, con la reazione\./u);
  assert.deepEqual([f.$("pc-attack-launch-button").textContent, f.$("pc-attack-launch-button").disabled], ["Usa", false], "a reaction: off turn");
  await f.$("pc-attack-launch-button").click(); await tick(); await tick();
  const request = f.calls.find((entry) => entry.noOpportunity)?.noOpportunity;
  assert.deepEqual([request.sourceId, request.via, request.targetIds], ["aria", "ladro-esploratore-schermagliatore", []]);
  assert.deepEqual(features.calls, [], "the console's command, not the sheet's feature runtime");
  assert.equal(f.$("pc-attack-status").textContent,
    "Registrato: Schermagliatore di Aria: Aria si muove senza attacchi di opportunità fino alla fine del turno. Reazione segnata.");
  const clericCardPeace = { characterBuild: [{ classId: "chierico", level: 2, subclassId: "chierico-dominio-della-pace" }], quickActions: [sword] };
  const balm = await open(clericCardPeace, "chierico-dominio-della-pace-incanalare-divinita-balsamo-della-pace", "Balsamo della Pace", enemyTurn);
  assert.deepEqual([balm.$("pc-attack-launch-button").disabled, balm.$("pc-attack-total").textContent], [true, "Solo nel turno della creatura."]);
});

test("BA2c · bonus fisso dell’Ira in mischia con Forza, disattivabile se il totale lo include già",async()=>{
  for (const weaponAbility of ["str","","dex"]) {
    const action={...sword,weaponAbility};
    const f=fixture({action,turnState:ownTurn,attacker:{initiativeCard:{characterBuild:[{classId:"barbaro",level:9}],quickActions:[action]},
      classFeatureState:{version:1,instances:[{instanceId:"ira",featureId:"barbaro-ira"}]}}});
    await f.controller.ready;
    await f.select(["ghoul"]);
    await f.outcome("critical").click();
    const row=riderRow(f,"barbaro-ira");
    const toggle=riderField(row,"on");
    assert.equal(toggle.checked,weaponAbility==="str");
    assert.equal(toggle.disabled,weaponAbility==="dex");
    if (weaponAbility==="dex") continue;
    const amount=riderField(row,"amount");
    assert.equal(amount.value,"3");
    assert.equal(amount.readOnly,true);
    toggle.checked=false;
    await toggle.emit("change");
    assert.equal(toggle.checked,false);
  }
});

test("P2a · nella console il Patto è una scelta separata con il proprio livello e disponibilità",async()=>{
  const f=fixture({attacker:{initiativeCard:{characterBuild:[{classId:"paladino",level:5},{classId:"warlock",level:5}]}},turnState:ownTurn});
  await f.controller.ready;
  await f.select(["ghoul"]);
  await f.outcome("hit").click();
  const row=riderRow(f,"paladino-punizione-divina");
  const toggle=riderField(row,"on");toggle.checked=true;await toggle.emit("change");
  const slot=riderField(row,"slot");
  assert.match(textOf(slot),/Patto.*3°.*2\/2/);
  slot.value="pact";await slot.emit("change");
  assert.equal(riderField(row,"dice").textContent,"4d8");
  await typeAmounts(f,["10","0"]);
  const amount=riderField(row,"amount");amount.value="16";await amount.emit("input");
  await f.$("pc-attack-apply").click();await tick();
  assert.deepEqual(f.calls[0].riders,[{id:"paladino-punizione-divina",type:"radiant",amount:16,slotLevel:3,pact:true}]);
});

test("P2b · il bonus sul bersaglio registrato è automatico e si azzera cambiando bersaglio",async()=>{
  const f=fixture({attacker:{initiativeCard:{characterBuild:[{classId:"paladino",level:5}]}},
    metas:{ghoul:{creatureType:"undead"},imp:{creatureType:"beast"}},turnState:ownTurn});
  await f.controller.ready;
  await f.select(["ghoul"]);
  const row=()=>riderRow(f,"paladino-punizione-divina");
  assert.ok(riderField(row(),"bonus").checked && riderField(row(),"bonus").disabled);
  assert.equal(riderField(row(),"dice").textContent,"3d8");
  await f.select(["imp"]);
  assert.ok(!riderField(row(),"bonus").checked && riderField(row(),"bonus").disabled);
  assert.equal(riderField(row(),"dice").textContent,"2d8");
});

test("A7 · Arti dell’Ombra senza ki permette di scegliere Illusione minore", async () => {
  const featureId="monaco-via-dell-ombra-arti-dell-ombra";
  const card={characterBuild:[{classId:"monaco",subclassId:"monaco-via-dell-ombra",level:8}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[featureId,"monaco-ki"],abilityModifiers:{wis:3}};
  const bus=launchBroadcast();
  const resources={"monaco-punti-ki":{current:0}};
  const f=fixture({card,attacker:{initiativeCard:card,classFeatureState:{resources}},broadcast:bus.broadcast});
  await f.controller.ready; await tick();
  await pickerTabs(f).find(b=>b.textContent==="Magia").click(); await tick();
  await pickFeatureRow(f,"Arti dell");
  const button=f.$("pc-attack-launch-button");
  const [select]=f.$("pc-attack-launch").querySelectorAll("select");
  assert.equal(button.disabled,true);
  assert.equal(!!select.disabled,false);
  select.value="minor-illusion"; await select.emit("change"); await tick();
  assert.equal(bus.sent.some(s=>s.data.type==="launch"),false);
  assert.equal(button.disabled,false);
  await button.click(); await tick(); await tick();
  assert.deepEqual(bus.sent.find(s=>s.data.type==="launch").data.featureSpell,{featureId,spellId:"minor-illusion"});
  f.controller.destroy();
});

test("A8 · un Arcano ambiguo apre la configurazione della capacità sul PG",async()=>{
  const featureId="warlock-arcanum-mistico";
  const card={characterBuild:[{classId:"warlock",level:11}],classFeaturesConfigured:true,
    enabledClassFeatureIds:[featureId],spellbook:{spellIds:["disintegrate","circle-of-death"]}};
  const bus=launchBroadcast();
  const f=fixture({card,attacker:{initiativeCard:card},broadcast:bus.broadcast});
  await f.controller.ready; await tick();
  await pickerTabs(f).find(b=>b.textContent==="Magia").click(); await tick();
  await pickFeatureRow(f,"Arcanum");
  const button=f.$("pc-attack-launch-button");
  assert.match(button.textContent,/Configura/);
  await button.click(); await tick();
  assert.equal(sheetOpened.at(-1).url,"/initiative-card-modal.html?source=aria&feature="+featureId);
  assert.equal(bus.sent.some(s=>s.data.type==="launch"),false);
  f.controller.destroy();
});

test("A · ogni Monaco conserva la sua scelta quando la console segue il turno",async()=>{
  const featureId="monaco-via-dell-ombra-arti-dell-ombra";
  const card={characterBuild:[{classId:"monaco",subclassId:"monaco-via-dell-ombra",level:8}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[featureId,"monaco-ki"],abilityModifiers:{wis:3}};
  const bus=followBroadcast();
  const f=fixture({card,attacker:{initiativeCard:card},broadcast:bus.broadcast});
  await f.controller.ready; await tick();
  const pick=async()=>{
    await pickerTabs(f).find(b=>b.textContent==="Magia").click(); await tick();
    await pickFeatureRow(f,"Arti dell");
    return f.$("pc-attack-launch").querySelectorAll("select")[0];
  };
  const select=await pick();
  select.value="minor-illusion"; await select.emit("change"); await tick();
  await bus.follow("imp","Imp");
  assert.equal((await pick()).value,"darkness");
  await bus.follow("aria","Aria");
  assert.equal((await pick()).value,"minor-illusion");
  f.controller.destroy();
});

test("B1 · Affila richiede arma e ki e non cambia arma dopo un aggiornamento",async()=>{
  const {KENSEI,WEAPONS,PARRY,SHARPEN}=await import("../src/monkOptions.js");
  const blade={...sword,kenseiWeapon:"Spada lunga"};
  const card={characterBuild:[{classId:"monaco",subclassId:"monaco-via-del-kensei",level:11}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[KENSEI,WEAPONS,PARRY,SHARPEN,"monaco-ki"],
    monkKensei:{weapons:["Spada lunga"]},quickActions:[blade,{...blade,id:"fixed",kenseiFixed:true}]};
  const runtime=fakeFeatureRuntime();
  const featureState={resources:{[SHARPEN]:[{poolId:"monaco-punti-ki",name:"Ki",current:2,maximum:11}]}};
  const f=fixture({card,attacker:{initiativeCard:card},featureState,featureRuntime:runtime.runtime});
  await f.controller.ready; await tick();
  await pickerTabs(f).find(b=>b.textContent==="Capacità").click(); await tick();
  await pickFeatureRow(f,"Affilare la Lama");
  const button=f.$("pc-attack-launch-button");
  const fields=()=>f.$("pc-attack-launch").querySelectorAll("select");
  const choose=async(index,value)=>{const select=fields()[index];select.value=value;await select.emit("change");await tick();};
  assert.equal(button.textContent,"Affila");
  assert.equal(button.disabled,true);
  await choose(0,blade.id);
  assert.equal(button.disabled,true);
  await choose(1,"2");
  assert.equal(button.disabled,false);
  await f.turn({order:["ghoul","aria"],current:0,round:1});
  assert.equal(button.disabled,true,"fuori dal proprio turno");
  await f.turn({order:["ghoul","aria"],current:1,round:1});
  assert.equal(button.disabled,false);
  card.quickActions[0]={...blade,id:"replacement",label:"Spada nuova"};
  await f.itemsChanged();
  assert.equal(fields()[0].value,"");
  assert.equal(button.disabled,true);
  assert.deepEqual(runtime.calls,[]);
  await choose(0,"replacement");
  await button.click(); await tick();
  assert.deepEqual(runtime.calls,[["activateClassFeature",{sourceId:"aria",featureId:SHARPEN,weaponId:"replacement",value:2,requireInactive:true}]]);
  assert.equal(button.disabled,true,"nessun secondo clic prima di itemsChanged");
  await pickFeatureRow(f,"Parata Agile");
  assert.equal(button.hidden,true);
  f.controller.destroy();
});

test("B1 · Arma Consacrata senza armi apre la capacità corretta e conserva la risorsa",async()=>{
  const {SACRED_WEAPON}=await import("../src/sacredWeapon.js");
  const card={characterBuild:[{classId:"paladino",subclassId:"paladino-giuramento-di-devozione",level:5}]};
  const runtime=fakeFeatureRuntime();
  const f=fixture({card,attacker:{initiativeCard:card},featureRuntime:runtime.runtime});
  await f.controller.ready; await tick();
  await pickerTabs(f).find(b=>b.textContent==="Capacità").click(); await tick();
  await pickFeatureRow(f,"Arma Consacrata");
  const button=f.$("pc-attack-launch-button");
  assert.equal(button.textContent,"Configura in scheda");
  await button.click(); await tick();
  assert.equal(sheetOpened.at(-1).url,"/initiative-card-modal.html?source=aria&feature="+SACRED_WEAPON);
  assert.deepEqual(runtime.calls,[]);
  f.controller.destroy();
});

test("B2 · la verifica di Abiurare è legata al bersaglio e non spende",async()=>{
  const id="paladino-giuramento-di-vendetta-incanalare-divinita-abiurare-nemico";
  const card={characterBuild:[{classId:"paladino",subclassId:"paladino-giuramento-di-vendetta",level:5}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[id],quickActions:[sword]};
  const uses=[];
  const featureRuntime={inspectAbjuration:async(item,profile,[id])=>({id,immune:true,label:"Immune"}),
    activateClassFeature:async p=>{uses.push(p);}};
  const f=fixture({card,attacker:{initiativeCard:card},featureRuntime});
  await f.controller.ready; await tick(); await openFeatures(f); await pickFeatureRow(f,"Abiurare Nemico");
  const button=f.$("pc-attack-launch-button");
  await f.select(["ghoul"]);
  await button.click(); await tick();
  assert.equal(uses.length,0);
  assert.equal(button.textContent,"Conferma e spendi");
  await f.select(["imp"]);
  assert.equal(button.textContent,"Verifica bersaglio");
  await button.click(); await tick();
  const field=f.$("pc-attack-launch").querySelectorAll("select")[0];
  field.value="immune"; await field.emit("change"); await tick();
  await button.click(); await tick();
  assert.deepEqual(uses,[{sourceId:"aria",featureId:id,choiceId:"immune",targetIds:["imp"]}]);
});

test("B7 · la conferma di morte non si trasferisce a una seconda creatura",async()=>{
  const {ULTIMATE}=await import("../src/monkOptions.js");
  const card={characterBuild:[{classId:"monaco",subclassId:"monaco-via-della-misericordia",level:17}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[ULTIMATE,"monaco-ki"],abilityModifiers:{wis:3},quickActions:[sword]};
  const f=fixture({card,attacker:{initiativeCard:card}});
  await f.controller.ready; await tick(); await openFeatures(f); await pickFeatureRow(f,"Misericordia Suprema");
  await f.select(["ghoul"]);
  const fields=()=>f.$("pc-attack-launch").querySelectorAll("input");
  const [roll,check]=fields();
  roll.value="22"; await roll.emit("input");
  check.checked=true; await check.emit("change"); await tick();
  const button=f.$("pc-attack-launch-button");
  assert.equal(button.disabled,false);
  await f.select(["imp"]);
  assert.equal(button.disabled,true);
  assert.equal(fields()[1].checked,false);
  assert.equal(fields()[0].value,"22");
});

test("B8 · il responso del Ranger rimane nella console e la conferma segue il bersaglio",async()=>{
  const {HUNTER_SENSE}=await import("../src/rangerHunterSense.js");
  const card={characterBuild:[{classId:"ranger",subclassId:"ranger-uccisore-di-mostri",level:7}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[HUNTER_SENSE],abilityModifiers:{wis:3},quickActions:[sword]};
  const uses=[];
  const featureRuntime={activateClassFeature:async p=>{uses.push(p);return {rangerReport:"Resistenze · Fuoco"};}};
  const f=fixture({card,attacker:{initiativeCard:card},featureRuntime});
  await f.controller.ready; await tick(); await openFeatures(f); await pickFeatureRow(f,"Percezione del Cacciatore");
  const button=f.$("pc-attack-launch-button");
  const visible=async()=>{const check=f.$("pc-attack-launch").querySelectorAll("input")[0];
    check.checked=true; await check.emit("change"); await tick();};
  await f.select(["ghoul"]);
  await visible();
  assert.equal(button.disabled,false);
  await f.select(["imp"]);
  assert.equal(button.disabled,true);
  await visible();
  await button.click(); await tick();
  assert.deepEqual(uses[0].targetIds,["imp"]);
  assert.match(textOf(f.$("pc-attack-launch")),/Resistenze · Fuoco/);
});

async function chooseInCombat(id,extra=[],featureRuntime) {
  const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
  const feature=getClassFeatureDefinition(id);
  const card={characterBuild:[{classId:feature.classId,subclassId:feature.subclassId,level:20}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[id,feature.grantedByFeatureId,feature.parentFeatureId,...extra].filter(Boolean),
    abilityModifiers:{wis:3,cha:3,con:3},quickActions:[sword]};
  const f=fixture({card,featureRuntime,attacker:{initiativeCard:card},turnState:{order:["ghoul","imp","aria"],current:0,round:1}});
  await f.controller.ready; await tick(); await openFeatures(f); await pickFeatureRow(f,feature.name.split(": ").at(-1));
  const fields=()=>f.$("pc-attack-launch").querySelectorAll("select");
  const choose=async(index,value)=>{const control=fields()[index];control.value=value;await control.emit("change");await tick();};
  return {f,fields,choose,button:f.$("pc-attack-launch-button")};
}

test("B2 · la Runa della Pietra non trasferisce il TS al turno successivo",async()=>{
  const {STONE}=await import("../src/runeKnight.js");
  const {f,fields,choose,button}=await chooseInCombat(STONE);
  await choose(0,"failed");
  assert.equal(button.disabled,false);
  await f.turn({order:["ghoul","imp","aria"],current:1,round:1});
  assert.equal(fields()[0].value,"");
  assert.equal(button.disabled,true);
});

test("B2 · cambiando una delle due creature di Scambio serve un nuovo TS",async()=>{
  const {TWIST}=await import("../src/rangerHunterDefense.js");
  const {f,fields,choose,button}=await chooseInCombat(TWIST);
  await f.select(["ghoul"]);
  await choose(0,"aria");await choose(1,"affascinato");await choose(2,"passed");
  assert.equal(button.disabled,false);
  await choose(0,"imp");
  assert.equal(fields()[2].value,"");
  assert.equal(button.disabled,true);
  await choose(2,"failed");
  await f.select(["imp"]);
  assert.equal(fields()[2].value,"");
  assert.equal(button.disabled,true);
});

test("B5 · un altro bersaglio conserva i ki scelti ma richiede un nuovo TS",async()=>{
  const {WHIP}=await import("../src/monkOptions.js");
  const {f,fields,choose}=await chooseInCombat(WHIP,["monaco-ki"]);
  await f.select(["ghoul"]);
  await choose(0,"2");await choose(1,"failed");await choose(2,"3");
  await f.select(["imp"]);
  assert.equal(fields()[0].value,"2");
  assert.equal(fields()[1].value,"");
  assert.equal(fields().length,2);
});

test("B8 · il responso tardivo della prima creatura non compare sotto la seconda",async()=>{
  const {HUNTER_SENSE}=await import("../src/rangerHunterSense.js");
  let reply;
  const {button,f}=await chooseInCombat(HUNTER_SENSE,[],{activateClassFeature:()=>new Promise(resolve=>{reply=resolve;})});
  await f.select(["ghoul"]);
  const field=f.$("pc-attack-launch").querySelectorAll("input")[0];
  field.checked=true;await field.emit("change");await tick();
  const click=button.click();await tick();
  await f.select(["imp"]);
  reply({rangerReport:"Vulnerabilità · Freddo"});
  await click; await tick();
  assert.doesNotMatch(textOf(f.$("pc-attack-launch")),/Vulnerabilità · Freddo/);
  assert.doesNotMatch(f.$("pc-attack-status").textContent,/Vulnerabilità · Freddo/);
});

test("B5 · se cambia il numero di dadi occorre reinserire il totale",async()=>{
  const {AIR_FIST}=await import("../src/monkOptions.js");
  const {f,choose,button}=await chooseInCombat(AIR_FIST,["monaco-ki"]);
  await f.select(["ghoul"]);
  await choose(0,"2");await choose(1,"passed");
  const roll=()=>f.$("pc-attack-launch").querySelectorAll("input")[0];
  roll().value="14";await roll().emit("input");await tick();
  assert.equal(button.disabled,false);
  await choose(0,"3");
  assert.equal(roll().value,"");
  assert.equal(button.disabled,true);
});

test("C2 · Mani guaritrici mostra il destinatario e non cura una selezione cambiata",async()=>{
  const card={characterBuild:[{classId:"guerriero",level:5}],species:{id:"aasimar",ancestryId:"protettore"},quickActions:[sword]};
  const calls=[];
  const f=fixture({card,attacker:{initiativeCard:card},featureRuntime:{applySpeciesHpTrait:async p=>{calls.push(p);return {};}}});
  await f.controller.ready; await tick(); await openFeatures(f); await pickFeatureRow(f,"Mani guaritrici");
  const button=f.$("pc-attack-launch-button");
  const text=()=>textOf(f.$("pc-attack-launch"));
  assert.match(text(),/su Aria/);
  await f.select(["ghoul","imp"]);
  await button.click(); await tick();
  assert.equal(calls.length,0);
  const ids=["ghoul"];
  await f.select(ids);
  assert.match(text(),/Ghoul/i);
  ids[0]="imp";
  await button.click(); await tick();
  assert.equal(calls.length,0);
  await f.select(["imp"]);
  await button.click(); await tick();
  assert.deepEqual(calls.map(p=>p.targetIds),[["imp"]]);
});

test("C3 · il Morso mantiene la dichiarazione anche su Mancato",async()=>{
  const action={...sword,id:"species-weapon-specie-lucertoloide-morso",label:"Morso"};
  const card={characterBuild:[{classId:"guerriero",level:5}],species:{id:"lucertoloide"},abilityModifiers:{con:2},quickActions:[action]};
  const f=fixture({card,attacker:{initiativeCard:card},action,actionId:action.id,turnState:ownTurn});
  await f.controller.ready; await f.select(["ghoul"]);
  assert.equal(f.$("pc-attack-extras-section").hidden,false);
  const id="specie-lucertoloide-fauci-fameliche";
  const row=f.$("pc-attack-activations").querySelector('[data-activation-id="'+id+'"]');
  const box=activationField(row,"on"); box.checked=true; await box.emit("change");
  await f.outcome("miss").click();
  await f.$("pc-attack-apply").click(); await tick();
  assert.deepEqual(f.calls[0].activations,[{id}]);
});

test("C4 · a zero entrambe le alternative sono proposte senza spesa e spariscono al recupero",async()=>{
  const card={characterBuild:[{classId:"barbaro",level:11}],species:{id:"mezzorco"},quickActions:[sword]};
  const attacker={attitude:"pc",hp:0,initiativeCard:card,conditions:{version:2,instances:[{id:"r",condition:"Ira",type:"class-feature",effectId:"barbaro-ira"}]}};
  const calls=[];
  const f=fixture({card,attacker,featureRuntime:{applySpeciesHpTrait:async p=>{calls.push(p);}}});
  await f.controller.ready; await tick();
  const offer=f.$("pc-attack-hp-options");
  assert.match(textOf(offer),/Ira Implacabile/);
  assert.match(textOf(offer),/Tenacia implacabile/);
  assert.equal(calls.length,0);
  await offer.querySelectorAll("button").find(b=>/Tenacia/.test(b.textContent)).click();await tick();
  assert.equal(calls.length,0);
  await f.$("pc-attack-launch-button").click();await tick();
  assert.equal(calls[0].featureId,"specie-mezzorco-tenacia-implacabile");
  f.items[0].metadata[META].hp=1;
  await f.itemsChanged();
  assert.equal(offer.hidden,true);
});

test("C5 · il secondo danno invalida la bozza, si conferma solo la nuova anteprima",async()=>{
  const card={characterBuild:[{classId:"guerriero",level:5}],species:{id:"hadozee"},quickActions:[sword]};
  let amount=8;
  const calls=[];
  const featureRuntime={
    previewSpeciesHpTrait:async()=>({revision:"d"+amount,lastDamage:{amount,entryId:"e"+amount,label:"Segreto GM"}}),
    applySpeciesHpTrait:async params=>{calls.push(params);return {};},
  };
  const f=fixture({card,attacker:{initiativeCard:card,hp:32},featureRuntime,turnState:ownTurn});
  await f.controller.ready; await tick(); await openFeatures(f); await pickFeatureRow(f,"Schivata hadozee");await tick();
  const button=f.$("pc-attack-launch-button");
  const area=f.$("pc-attack-launch");
  const fill=async value=>{const input=area.querySelectorAll("input")[0];input.value=value;await input.emit("input");await tick();};
  assert.match(textOf(area),/Cronologia.*8 danni/);
  assert.doesNotMatch(textOf(area),/Segreto/);
  await fill("6");assert.equal(button.disabled,false);
  amount=4;
  f.items[0].metadata[META].hp=28;
  await f.itemsChanged();await tick();
  assert.match(textOf(area),/Cronologia.*4 danni/);
  assert.equal(button.disabled,true);
  assert.equal(calls.length,0);
  await fill("7");
  await button.click();await tick();
  assert.deepEqual(calls,[{sourceId:"aria",featureId:"specie-hadozee-schivata-hadozee",damage:4,value:7,expectedDamage:"d4"}]);
});

test("D1 · Esc conserva il privilegio, un cambio di turno scarta la casella, doppio clic esegue una volta",async()=>{
  const card={characterBuild:[{classId:"guerriero",level:5}],species:{id:"shadar-kai"},quickActions:[sword]};
  const calls=[],picks=[];
  const f=fixture({card,attacker:{initiativeCard:card},turnState:{round:1,current:0,order:["aria","imp"]},
    placeArea:p=>new Promise(resolve=>picks.push({p,resolve})),featureRuntime:{applySpeciesTeleport:async p=>calls.push(p)}});
  await f.controller.ready; await tick(); await openFeatures(f); await pickFeatureRow(f,"Benedizione della Regina");
  const button=f.$("pc-attack-launch-button");
  const confirm={status:"confirmed",preview:{position:{x:100,y:50}}};
  await button.click(); await tick();
  assert.equal(picks.length,1);
  assert.equal(picks[0].p.casterId,"aria");
  picks[0].resolve({status:"cancelled"});await tick();
  assert.equal(calls.length,0);
  await button.click();await tick();
  await f.turn({round:1,current:1,order:["aria","imp"]});
  picks[1].resolve(confirm);await tick();
  assert.equal(calls.length,0);
  await button.click();await button.click();await tick();
  picks[2].resolve(confirm);await tick();
  assert.equal(calls.length,1);
  assert.deepEqual(calls[0].position,confirm.preview.position);
  assert.ok(Number.isInteger(calls[0].sceneEpoch));
});

test("D5 · l’avviso di iniziativa porta alla conferma e si ritira quando cambia il tiro",async()=>{
  const id="guerriero-samurai-spirito-instancabile";
  const card={characterBuild:[{classId:"guerriero",level:15,subclassId:"guerriero-samurai"}],quickActions:[sword]};
  const f=fixture({card,attacker:{initiativeCard:card,initiative:12,
    classFeatureState:{resources:{"guerriero-samurai-spirito-combattivo-usi":{current:0}}},
    pcAttackState:{initiativeRecovery:{revision:"one",eligible:[id],value:12}}}});
  await f.controller.ready;await tick();
  const box=f.$("pc-attack-hp-options");
  assert.match(textOf(box),/Spirito Instancabile/i);
  await box.querySelectorAll("button")[0].click();await tick();
  const apply=f.$("pc-attack-launch-button");
  assert.equal(apply.disabled,true);
  const check=f.$("pc-attack-launch").querySelectorAll("input")[0];
  check.checked=true;await check.emit("change");await tick();
  assert.equal(apply.disabled,false);
  f.items[0].metadata[META].pcAttackState={initiativeRecovery:{revision:"two",eligible:[]}};
  await f.itemsChanged();
  assert.equal(box.hidden,true);
  assert.equal(apply.disabled,true);
});

test("D6 · il solo cambio di possesso del pegno aggiorna la scelta",async()=>{
  const id="ladro-fantasma-cammino-fantasma";
  const card={characterBuild:[{classId:"ladro",level:13,subclassId:"ladro-fantasma"}],quickActions:[sword]};
  const f=fixture({card,attacker:{initiativeCard:card,phantomTrinkets:[{id:"one",spirit:"Eco",carried:true}],
    classFeatureState:{resources:{[id+"-usi"]:{current:0}}}}});
  await f.controller.ready;await tick();await openFeatures(f);await pickFeatureRow(f,"Cammino Fantasma");
  await f.itemsChanged();
  const text=()=>textOf(f.$("pc-attack-launch"));
  assert.match(text(),/Eco/);
  assert.doesNotMatch(text(),/Eco · distante/);
  f.items[0].metadata[META].phantomTrinkets[0].carried=false;
  await f.itemsChanged();
  assert.match(text(),/Eco · distante/);
});

test("D4 · avviso dopo Registra, poi Annulla impedisce di intervenire sul colpo annullato",async()=>{
  const {PROTECT}=await import("../src/warlockLinks.js");
  const {INVOCATIONS,PACT}=await import("../src/warlockOptions.js");
  const card={characterBuild:[{classId:"warlock",level:12}],classFeaturesConfigured:true,
    enabledClassFeatureIds:[INVOCATIONS,PROTECT,PACT,PACT+"-patto-del-tomo"],
    spellbook:{pact:{protected:["Ghoul"],links:[{field:"protected",name:"Ghoul",id:"ghoul"}]}}};
  const f=fixture({withPrompt:true,metas:{imp:{attitude:"pc",initiativeCard:card}},turnState:{round:2,order:["aria","ghoul","imp"],current:0}});
  const register=f.runtime.executePcAttack;
  f.runtime.executePcAttack=async request=>{
    const result=await register(request);
    f.items[0].metadata[META].pcAttackState={lastAttack:{attackInstanceId:request.attackInstanceId,targetId:"ghoul"}};
    f.items[1].metadata[META].hp=0;
    return {...result,attackInstanceId:request.attackInstanceId,hpChange:{before:30,after:0,hpMax:30}};
  };
  await f.controller.ready;await f.select(["ghoul"]);
  await f.outcome("hit").click();await typeAmounts(f,["15","15"]);
  await f.$("pc-attack-apply").click();await tick();
  const box=f.$("pc-attack-reaction-prompt");
  assert.equal(f.calls.length,1);
  assert.match(textOf(box),/Dono del Protettore/);
  assert.equal(box.hidden,false);
  await f.$("pc-attack-undo").click();await tick();
  assert.equal(box.hidden,true);
});

test("D1 · una scheda sostituita durante la scelta non riceve il teletrasporto",async()=>{
  const card={characterBuild:[{classId:"guerriero",level:5}],species:{id:"shadar-kai"},quickActions:[sword]};
  let finish;
  const calls=[];
  const f=fixture({card,attacker:{initiativeCard:card},placeArea:()=>new Promise(resolve=>{finish=resolve;}),
    featureRuntime:{applySpeciesTeleport:async p=>calls.push(p)}});
  await f.controller.ready;await tick();await openFeatures(f);await pickFeatureRow(f,"Benedizione della Regina");
  await f.$("pc-attack-launch-button").click();await tick();
  f.items[0].metadata[META].initiativeCard={...card,actorProfileId:"another"};
  finish({status:"confirmed",preview:{position:{x:25,y:100}}});await tick();
  assert.equal(calls.length,0);
  assert.match(textOf(f.$("pc-attack-status")),/Personaggio cambiato/);
});

test("E3 · l’elenco non dipende dalla selezione sulla mappa, ma richiede lo stesso Impeto",async()=>{
  const {WILD_SURGE:id}=await import("../src/barbarianWild.js");
  const card={characterBuild:[{classId:"barbaro",level:10,subclassId:"barbaro-cammino-della-magia-selvaggia"}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[id,"barbaro-ira"],quickActions:[sword]};
  const surge={featureId:id,instanceId:"live",choiceId:"8",sourceId:"aria",startedRound:1,startedTurnKey:"1:0:aria"};
  const calls=[];
  const f=fixture({card,attacker:{initiativeCard:card,classFeatureState:{instances:[{...surge}]}},turnState:ownTurn,
    featureState:{active:{[id]:[surge]}},featureRuntime:{
      wildSavePreview:async()=>({turnKey:"1:0:aria",choice:"8",initial:true,targets:[{id:"ghoul",name:"Ghoul"}]}),
      resolveWildSave:async p=>calls.push(p)}});
  await f.controller.ready;await tick();await openFeatures(f);await pickFeatureRow(f,"Impeto Selvaggio");
  const button=f.$("pc-attack-launch-button");
  const choose=async(i,v)=>{const s=f.$("pc-attack-launch").querySelectorAll("select")[i];s.value=v;await s.emit("change");await tick();};
  await choose(0,"save:live");await button.click();await tick();
  assert.equal(button.textContent,"Risolvi TS");
  await choose(1,"passed");await f.select(["imp"]);
  assert.equal(button.textContent,"Risolvi TS");
  f.items[0].metadata[META].classFeatureState.instances[0].instanceId="other";
  await button.click();await tick();
  assert.equal(calls.length,0);
  assert.match(textOf(f.$("pc-attack-status")),/sostituito/);
});

test("E4 · ripetere una scansione aggiorna solo il rapporto del GM",async()=>{
  const id="paladino-percezione-del-divino";
  const card={characterBuild:[{classId:"paladino",level:3}],abilityModifiers:{cha:2},quickActions:[sword]};
  const active={featureId:id,instanceId:"live",sourceId:"aria",startedRound:1};
  const calls=[];
  const f=fixture({card,attacker:{initiativeCard:card,classFeatureState:{instances:[active]}},turnState:ownTurn,
    featureState:{active:{[id]:[active]}},featureRuntime:{
      divineSenseReport:async(...args)=>{calls.push(args);return calls.length===1?["immondo · 3 a destra"]:[];}}});
  await f.controller.ready;await tick();await openFeatures(f);await pickFeatureRow(f,"Percezione del Divino");
  const button=f.$("pc-attack-launch-button");
  const row=()=>textOf(f.$("pc-attack-launch"));
  const field=f.$("pc-attack-launch").querySelectorAll("select")[0];
  field.value="scan:live";await field.emit("change");await tick();
  await button.click();await tick();
  assert.match(row(),/immondo/);
  await button.click();await tick();
  assert.match(row(),/Nessuna presenza/);
  assert.doesNotMatch(row(),/immondo/);
  assert.deepEqual(calls,[["aria","live"],["aria","live"]]);
  assert.equal(f.calls.length,0);
});

test("E · perdere il ruolo GM ritira l’anteprima anche se arriva in ritardo",async()=>{
  const {STORM_AURA:id}=await import("../src/stormHerald.js");
  const card={characterBuild:[{classId:"barbaro",level:10,subclassId:"barbaro-cammino-dell-araldo-della-tempesta"}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[id,id+"-mare","barbaro-ira"],quickActions:[sword]};
  const active={featureId:id,instanceId:"live",choiceId:"mare",sourceId:"aria",startedRound:1};
  for(const late of [false,true]) {
    let finish;
    const f=fixture({card,attacker:{initiativeCard:card,classFeatureState:{instances:[active]}},turnState:ownTurn,
      featureState:{active:{[id]:[active]}},featureRuntime:{
        stormPulsePreview:()=>new Promise(resolve=>{finish=resolve;})}});
    await f.controller.ready;await tick();await openFeatures(f);await pickFeatureRow(f,"Aura Tempestosa");
    const box=f.$("pc-attack-launch"),field=box.querySelectorAll("select")[0];
    field.value="pulse:live";await field.emit("change");await tick();
    await f.$("pc-attack-launch-button").click();await tick();
    if(late) await f.demote();
    finish({turnKey:"1:0:aria",choice:"mare",initial:true,dice:1,targets:[{id:"ghoul",name:"Segreto"}]});
    await tick();
    if(!late) {
      assert.match(textOf(box),/Segreto/);
      await f.demote();
    }
    assert.doesNotMatch(textOf(box),/Segreto/);
  }
});

test("E2 · la riga della Tundra non richiede una reazione",async()=>{
  const {STORM_AURA:aura,STORM_FURY:id}=await import("../src/stormHerald.js");
  const card={characterBuild:[{classId:"barbaro",level:15,subclassId:"barbaro-cammino-dell-araldo-della-tempesta"}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[id,aura,aura+"-tundra","barbaro-ira"],quickActions:[sword]};
  const f=fixture({card,attacker:{initiativeCard:card},turnState:ownTurn,
    featureState:{active:{[aura]:[{instanceId:"live",choiceId:"tundra"}]}}});
  await f.controller.ready;await tick();await openFeatures(f);await pickFeatureRow(f,"Tempesta Furibonda");
  const row=f.$("pc-attack-picker-list").querySelector('[aria-pressed="true"]');
  assert.doesNotMatch(textOf(row),/Reazione/i);
  assert.match(textOf(row),/attivazione/i);
});

test("F1 · se la capacità è sparita non apre una scheda e non cambia la selezione",async()=>{
  const id="barbaro-campione-primordiale";
  const card={characterBuild:[{classId:"barbaro",level:20}],quickActions:[sword]};
  const f=fixture({card,attacker:{initiativeCard:card}});
  await f.controller.ready;await tick();await openFeatures(f);await pickFeatureRow(f,"Campione Primordiale");
  await f.select(["ghoul"]);
  const before=sheetOpened.length;
  f.items[0].metadata[META].initiativeCard={...card,characterBuild:[]};
  await f.$("pc-attack-launch-button").click();await tick();
  assert.equal(sheetOpened.length,before);
  assert.match(textOf(f.$("pc-attack-status")),/non più disponibile/);
  assert.equal(f.calls.length,0);
  f.controller.destroy();
});

test("F1 · cambio voce mentre la scheda è in apertura, la nuova capacità resta utilizzabile",async()=>{
  const card={characterBuild:[{classId:"barbaro",level:20}],quickActions:[sword]};
  const f=fixture({card,attacker:{initiativeCard:card}});
  await f.controller.ready;await tick();await openFeatures(f);await pickFeatureRow(f,"Campione Primordiale");
  let release;
  const read=f.api.scene.items.getItems;
  f.api.scene.items.getItems=ids=>new Promise(resolve=>{release=()=>resolve(read(ids));});
  const before=sheetOpened.length;
  const click=f.$("pc-attack-launch-button").click();
  await tick();await pickFeatureRow(f,"Ira");
  release();await click;await tick();
  assert.equal(sheetOpened.length,before);
  assert.equal(f.$("pc-attack-launch-button").disabled,false);
  f.controller.destroy();
});

test("F1 · cambiare l’unica arma vincolata aggiorna Richiama",async()=>{
  const card={characterBuild:[{classId:"guerriero",level:3,subclassId:"guerriero-cavaliere-mistico"}],
    quickActions:[{...sword,bondedWeapon:true}]};
  const f=fixture({card,attacker:{initiativeCard:card}});
  await f.controller.ready;await tick();await openFeatures(f);await pickFeatureRow(f,"Arma Vincolata");
  const selected=()=>f.$("pc-attack-launch").querySelector("select").value;
  assert.equal(selected(),sword.id);
  f.items[0].metadata[META].initiativeCard.quickActions=[{...sword,id:"altra",label:"Pugnale",bondedWeapon:true}];
  await f.itemsChanged();await tick();
  assert.equal(selected(),"altra");
  f.controller.destroy();
});

test("Magia · dropdown Slot visibile, castoni cliccabili 1-clic e Focus automatico su Dettagli", async () => {
  const adjusted = [];
  const runtime = {
    async adjustClassFeatureResource(actorId, poolId, patch) {
      adjusted.push({ actorId, poolId, current: patch.current });
      const meta = f.items[0].metadata[META];
      meta.classFeatureState = meta.classFeatureState || { resources: {} };
      meta.classFeatureState.resources = {
        ...(meta.classFeatureState.resources || {}),
        [poolId]: { ...(meta.classFeatureState.resources?.[poolId] || {}), current: patch.current },
      };
    },
  };
  const f = fixture({ card: clericCard, attacker: clericMeta, featureRuntime: runtime });
  await f.controller.ready; await tick();
  await pickerTabs(f)[1].click(); await tick();
  await f.$("pc-attack-picker-list").querySelectorAll(".picker-row")[1].click(); await tick();
  // 1. Slot dropdown is visible (no pills, no visually-hidden-select)
  const slotSelect = f.$("pc-attack-launch").querySelector("select");
  assert.ok(slotSelect, "Slot dropdown is rendered");
  assert.equal(slotSelect.className, "target-select");
  assert.equal(f.$("pc-attack-launch").querySelectorAll(".slot-pill-btn").length, 0);
  // 2. Clickable slot gems on 1° livello (1/4 -> click 3rd empty socket -> 3/4, then click 1st filled gem -> 0/4)
  const gems1 = f.$("pc-attack-picker-list").querySelectorAll(".slot-gem-btn").filter((el) => el.dataset.slotPool === "spell-slot-1");
  assert.equal(gems1.length, 4);
  assert.equal(gems1[0].dataset.available, "1");
  assert.equal(gems1[2].dataset.available, "0");
  await gems1[2].click(); await tick(); await tick();
  assert.deepEqual(adjusted[0], { actorId: "aria", poolId: "spell-slot-1", current: 3 });
  const gemsAfterRestore = f.$("pc-attack-picker-list").querySelectorAll(".slot-gem-btn").filter((el) => el.dataset.slotPool === "spell-slot-1");
  assert.equal(gemsAfterRestore.filter((el) => el.dataset.available === "1").length, 3);
  await gemsAfterRestore[0].click(); await tick(); await tick();
  assert.deepEqual(adjusted[1], { actorId: "aria", poolId: "spell-slot-1", current: 0 });
  // 3. Opening Dettagli auto-expands full-height focus with ← Elenco; clicking ← Elenco collapses back cleanly
  const accordion = f.$("pc-attack-launch").querySelector("details");
  accordion.open = true; await accordion.emit("toggle"); await tick();
  assert.equal(f.$("pc-attack-form").dataset.detailExpanded, "true");
  const backBtn = f.$("pc-attack-launch").querySelector(".launch-expand-btn");
  assert.ok(backBtn && backBtn.textContent === "← Elenco");
  await backBtn.click(); await tick();
  assert.equal(f.$("pc-attack-form").dataset.detailExpanded, "false");
  assert.equal(f.$("pc-attack-launch").querySelector("details").open, false);
  f.controller.destroy();
});
