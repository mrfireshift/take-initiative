import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { createVersionedIndexedDB, versionedKeyRange } from "../test-support/fakeVersionedIndexedDb.js";

globalThis.indexedDB = createVersionedIndexedDB();
globalThis.IDBKeyRange = versionedKeyRange;
globalThis.location = { pathname: "/background.html" };

const META_KEY = "com.thebigpicture.initiative/meta";
const HISTORY_KEY = "com.thebigpicture.initiative/history";
const clone = (value) => structuredClone(value);

let sceneItems = [];
let sceneMetadata = {};
let roomMetadata = {};
let role = "GM";
let testSequence = 0;
const broadcastListeners = new Map();

const sdk = {
  onReady() {},
  player: { getRole: async () => role },
  room: {
    id: "pc-attack-room",
    getMetadata: async () => clone(roomMetadata),
    setMetadata: async (update) => { roomMetadata = { ...roomMetadata, ...clone(update) }; },
    onMetadataChange: () => () => {},
  },
  scene: {
    isReady: async () => true,
    onReadyChange: () => () => {},
    grid: { getDpi: async () => 100, getScale: async () => ({ parsed: { multiplier: 5, unit: "ft" } }) },
    // The Embers renderer: the end of a cantrip's pill (Undo, expiry) removes its loop from the local items.
    local: { getItems: async () => [], addItems: async () => {}, updateItems: async () => {}, deleteItems: async () => {}, onChange: () => () => {} },
    getMetadata: async () => clone(sceneMetadata),
    setMetadata: async (update) => { sceneMetadata = { ...sceneMetadata, ...clone(update) }; },
    items: {
      getItems: async (ids) => clone(sceneItems.filter((item) => (
        !ids || (typeof ids === "function" ? ids(item) : ids.includes(item.id))
      ))),
      updateItems: async (ids, updater) => {
        const drafts = clone(sceneItems.filter((item) => (typeof ids === "function" ? ids(item) : ids.includes(item.id))));
        updater(drafts);
        const byId = new Map(drafts.map((item) => [item.id, item]));
        sceneItems = sceneItems.map((item) => byId.get(item.id) || item);
      },
      // A token is one 100 px cell from its position (the grid below: 100 dpi, 5 ft per cell).
      getItemBounds: async (ids) => {
        const item = sceneItems.find((candidate) => candidate.id === ids[0]);
        if (!item) throw new Error("missing item");
        const { x, y } = item.position || { x: 0, y: 0 };
        return { min: { x, y }, max: { x: x + 100, y: y + 100 }, width: 100, height: 100, center: { x: x + 50, y: y + 50 } };
      },
      addItems: async (items) => { sceneItems.push(...clone(items)); },
      deleteItems: async (ids) => { sceneItems = sceneItems.filter((item) => !ids.includes(item.id)); },
      onChange: () => () => {},
    },
  },
  broadcast: {
    onMessage(channel, listener) {
      const listeners = broadcastListeners.get(channel) || new Set();
      listeners.add(listener);
      broadcastListeners.set(channel, listeners);
      return () => listeners.delete(listener);
    },
    async sendMessage(channel, data) {
      for (const listener of [...(broadcastListeners.get(channel) || [])]) await listener({ data: clone(data) });
    },
  },
};

mock.module("@owlbear-rodeo/sdk", {
  exports: { default: sdk, buildLabel() {}, buildImage() {}, buildText() {}, buildPath() {}, buildShape() {}, Command: class {} },
});

const effects = await import("../src/effectsMutations.js");
const history = await import("../src/history.js");
const historyOwner = await import("../src/historyOwner.js");
const { currentSceneEpoch, markSceneEpochReady } = await import("../src/sceneEpoch.js");
const { createPcAttackRuntime } = await import("../src/pcAttackExecution.js");
const { combatEventFromHistoryEntryV3 } = await import("../src/combatLogV3Core.js");

const sword = { id: "holy-sword", label: "Spada sacra", kind: "attack", range: "melee",
  components: [{ type: "slashing", formula: "1d8+3" }, { type: "radiant", formula: "2d8" }] };
const meta = (id) => sceneItems.find((item) => item.id === id).metadata[META_KEY];
let runtime;
let posted;
let visuals;
let baselineCount;

test.beforeEach(async () => {
  effects.unmountEffectsMutationCoordinatorService(); historyOwner.unmountHistoryOwner();
  sdk.room.id = `pc-attack-history-${++testSequence}`;
  role = "GM";
  sceneItems = [
    { id: "aria", name: "Aria", type: "IMAGE", layer: "CHARACTER", position: { x: 0, y: 0 }, metadata: { [META_KEY]: {
      hp: 40, hpMax: 40, inInitiative: true, initiativeCard: { quickActions: [sword] }, untouched: "actor" } } },
    { id: "ghoul", name: "Ghoul", type: "IMAGE", layer: "CHARACTER", position: { x: 40, y: 20 }, metadata: { [META_KEY]: {
      hp: 30, hpMax: 30, inInitiative: true, untouched: "target" } } },
  ];
  sceneMetadata = { ["com.thebigpicture.initiative/state"]: { round: 2, order: ["aria", "ghoul"], current: 0 },
    [HISTORY_KEY]: { version: 1, roomId: sdk.room.id, entries: [] } };
  roomMetadata = {};
  markSceneEpochReady("pc-attack-test");
  await historyOwner.mountHistoryOwner(); await effects.mountEffectsMutationCoordinatorService();
  posted = [];
  visuals = [];
  runtime = createPcAttackRuntime({ api: sdk, postDamage: async (row) => { posted.push(row.change.requested); return []; },
    emitVisual: async (request) => { visuals.push(request); return { sent: true }; } });
  baselineCount = (await history.getHistoryEntries()).length;
});
test.after(() => { effects.unmountEffectsMutationCoordinatorService(); historyOwner.unmountHistoryOwner(); });

async function attack(decisions = {}) {
  const presentation = await runtime.getPcAttackPresentation("aria", "holy-sword");
  return runtime.executePcAttack({ sourceId: "aria", actionId: "holy-sword", targetId: "ghoul", sceneIdentity: presentation.sceneIdentity,
    expectedAction: presentation.action, expectedDefenses: {}, outcome: "hit", componentAmounts: { c1: 8, c2: 9 }, ...decisions });
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const attackEntry = async () => (await history.getHistoryEntries()).find((entry) => entry.kind === "pc-attack");

test("presentation lists the attack and the tracked creatures, never the attacker", async () => {
  const presentation = await runtime.getPcAttackPresentation("aria", "holy-sword");
  assert.equal(presentation.action.label, "Spada sacra");
  assert.deepEqual(presentation.action.components.map((c) => c.id), ["c1", "c2"]);
  assert.deepEqual(presentation.targets.map((item) => item.id), ["ghoul"]);
  assert.equal(presentation.actionId, "holy-sword");
  assert.deepEqual(presentation.picker.map((entry) => entry.key), ["holy-sword"]);
});

test("B2 · Scambio include anche le creature fuori iniziativa, escludendo allegati e oggetti",async()=>{
  const {TWIST}=await import("../src/rangerHunterDefense.js");
  meta("aria").initiativeCard={characterBuild:[{classId:"ranger",subclassId:"ranger-viandante-fatato",level:8}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[TWIST],quickActions:[sword]};
  sceneItems.push({id:"ally",name:"Alleato",layer:"CHARACTER",type:"IMAGE",metadata:{}},
    {id:"bar",attachedTo:"ally",layer:"CHARACTER",type:"IMAGE",metadata:{}});
  const presentation=await runtime.getPcAttackPresentation("aria","holy-sword");
  assert.deepEqual(presentation.targets.map(t=>t.id),["ghoul"]);
  assert.deepEqual(presentation.twistSubjects.map(t=>t.id),["ghoul","ally"]);
});

test("presentation carries the Capacità tab's features: uses left and active state, as the tracker card reads them", async () => {
  meta("aria").initiativeCard = { characterBuild: [{ classId: "barbaro", level: 3 }], quickActions: [sword] };
  const presentation = await runtime.getPcAttackPresentation("aria", "holy-sword");
  const features = presentation.picker.filter((entry) => entry.tab === "features");
  assert.deepEqual([features[0].featureId, features[0].mode], ["barbaro-ira", "activate"], "the build's features, no quick action needed");
  assert.deepEqual(presentation.featureState.active, {}, "nothing active");
  assert.deepEqual(presentation.featureState.resources["barbaro-ira"].map((row) => [row.poolId, row.current, row.maximum]), [["barbaro-ira-usi", 3, 3]]);
  assert.ok(presentation.featureState.enabledIds.includes("barbaro-ira"));
});

test("presentation without an action opens on the last attack, else the first weapon", async () => {
  const cantrip = { id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip", spellIds: ["fire-bolt", "ray-of-frost"] } };
  meta("aria").initiativeCard = { quickActions: [sword, cantrip] };
  const first = await runtime.getPcAttackPresentation("aria", "");
  assert.equal(first.actionId, "holy-sword");
  assert.equal(first.spellId, undefined);
  meta("aria").pcAttackState = { lastAttack: { quickActionId: "cantrip", spellId: "ray-of-frost" } };
  const last = await runtime.getPcAttackPresentation("aria", "");
  assert.deepEqual([last.actionId, last.spellId, last.action.label], ["cantrip", "ray-of-frost", "Trucchetto"]);
  const asked = await runtime.getPcAttackPresentation("aria", "holy-sword");
  assert.equal(asked.actionId, "holy-sword", "an action asked for wins over the last attack");
});

test("Hex shows its sting once for the attack with the confirmed rider, not for a miss", async () => {
  const spellId = "phb2014-sortilegio", instanceId = "curse";
  Object.assign(meta("ghoul"), {
    "com.thebigpicture.initiative/spells": [{ spellId, casterId: "aria", instanceId }],
    conditions: [{ id: "hex-pill", condition: "Sortilegio", sourceId: "aria", parentEffectId: instanceId,
      active: true, mechanics: { damageBonus: {dice:"1d6", type:"necrotici", sourceOnly:true} } }],
  });
  await attack({attackInstanceId:"hex-miss",outcome:"miss",componentAmounts:{}});
  await tick();
  assert.deepEqual(visuals, []);
  await attack({attackInstanceId:"hex-hit",riders:[{id:"incantesimo-sortilegio",type:"necrotic",amount:4}]});
  await tick();
  assert.equal(visuals.length, 1);
  assert.equal(visuals[0].spellId, spellId);
  assert.deepEqual(visuals[0].facts, {cue:"hit",outcomes:{ghoul:"hit"}});
  assert.equal(visuals[0].persistent, false);
});

test("a hit is one History entry with attack provenance in the Combat Log, and Undo restores everything", async () => {
  const result = await attack();
  assert.equal(meta("ghoul").hp, 13);
  assert.equal(meta("aria").untouched, "actor");
  assert.equal(meta("ghoul").untouched, "target");
  assert.equal(meta("aria").pcAttackState.lastAttack.outcome, "hit");
  assert.deepEqual(result.hpChange, { before: 30, after: 13, hpMax: 30 });
  assert.equal(result.undoAvailable, true);
  assert.deepEqual(posted, [17], "post-damage projections run once");
  await tick();
  assert.deepEqual(visuals, [], "a weapon attack has no spell animation");
  assert.equal((await history.getHistoryEntries()).length, baselineCount + 1);
  const entry = await attackEntry();
  assert.equal(entry.payload.damageComponents.length, 2);
  const event = combatEventFromHistoryEntryV3(entry);
  assert.equal(event.provenance.actor.id, "aria");
  assert.equal(event.provenance.cause.kind, "pc-attack");
  assert.equal(event.provenance.cause.attackInstanceId, event.correlationId);
  const undone = await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(undone.status, "applied", JSON.stringify(undone));
  assert.equal(meta("ghoul").hp, 30);
  assert.equal(Object.hasOwn(meta("aria"), "pcAttackState"), false);
});

test("a miss is still one undoable History entry, without damage or projections", async () => {
  await attack({ outcome: "miss", componentAmounts: {} });
  assert.equal(meta("ghoul").hp, 30);
  assert.deepEqual(posted, []);
  assert.equal((await history.getHistoryEntries()).length, baselineCount + 1);
  const entry = await attackEntry();
  assert.equal(entry.payload.causality.action.attackOutcome, "miss");
  await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(Object.hasOwn(meta("aria"), "pcAttackState"), false);
});

test("two attacks in a row (Extra Attack) are two entries; undoing the second keeps the first", async () => {
  await attack({ attackInstanceId: "first" });
  await attack({ attackInstanceId: "second", componentAmounts: { c1: 5, c2: 0 } });
  assert.equal(meta("ghoul").hp, 8);
  const entries = (await history.getHistoryEntries()).filter((entry) => entry.kind === "pc-attack");
  assert.equal(entries.length, 2);
  await history.undoHistoryThrough(entries[entries.length - 1].id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(meta("ghoul").hp, 13);
  assert.equal(meta("aria").pcAttackState.lastAttack.attackInstanceId, "first");
});

test("a retry with the same identity returns the stored result; different decisions are rejected", async () => {
  const first = await attack({ attackInstanceId: "retry" });
  const again = await attack({ attackInstanceId: "retry" });
  assert.equal(again.duplicate, true);
  assert.equal(again.historyEntryId, first.historyEntryId);
  assert.equal(meta("ghoul").hp, 13);
  assert.deepEqual(posted, [17]);
  await assert.rejects(() => attack({ attackInstanceId: "retry", componentAmounts: { c1: 1, c2: 1 } }), /decisioni/);
  // Lot L11 (AT-05): a monster's save on a hit is a decision too: a retry with another outcome does not run the old plan.
  await assert.rejects(() => attack({ attackInstanceId: "retry", hitEffect: { saveOutcome: "passed", amounts: {} } }), /decisioni/);
});

test("only the GM records; a changed action or a missing target is rejected before any mutation", async () => {
  role = "PLAYER";
  await assert.rejects(() => runtime.executePcAttack({ sourceId: "aria", actionId: "holy-sword", targetId: "ghoul", outcome: "hit",
    componentAmounts: { c1: 1, c2: 1 } }), /GM/);
  role = "GM";
  const presentation = await runtime.getPcAttackPresentation("aria", "holy-sword");
  meta("aria").initiativeCard.quickActions = [{ ...sword, components: [{ type: "fire" }] }];
  await assert.rejects(() => runtime.executePcAttack({ sourceId: "aria", actionId: "holy-sword", targetId: "ghoul",
    expectedAction: presentation.action, outcome: "hit", componentAmounts: { c1: 1, c2: 1 } }), /cambiata/);
  await assert.rejects(() => attack({ targetId: "gone" }), /bersaglio/);
  assert.equal(meta("ghoul").hp, 30);
  assert.equal((await history.getHistoryEntries()).length, baselineCount);
});

const sneak = { id: "ladro-attacco-furtivo", type: "slashing", amount: 10 };
function makeRogue() { meta("aria").initiativeCard.characterBuild = [{ classId: "ladro", level: 5 }]; }

test("Sneak Attack once per turn across Extra Attack; Undo of the first makes it available again", async () => {
  makeRogue();
  const first = await attack({ attackInstanceId: "first", riders: [sneak] });
  assert.equal(meta("ghoul").hp, 3);
  assert.deepEqual(first.riders.map((rider) => rider.name), ["Attacco Furtivo"]);
  assert.equal(meta("aria").pcAttackState.riderUses.length, 1);
  await assert.rejects(() => attack({ attackInstanceId: "second", riders: [sneak], componentAmounts: { c1: 1, c2: 0 } }), /Già usato in questo turno/);
  assert.equal(meta("ghoul").hp, 3);
  const entry = (await history.getHistoryEntries()).find((candidate) => candidate.kind === "pc-attack");
  assert.equal(entry.payload.causality.riders[0].featureId, "ladro-attacco-furtivo");
  await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(meta("ghoul").hp, 30);
  assert.equal(Object.hasOwn(meta("aria"), "pcAttackState"), false);
  await attack({ attackInstanceId: "third", riders: [sneak] });
  assert.equal(meta("ghoul").hp, 3);
});

test("a turn change before the commit refuses a rider counted per turn, and writes nothing", async () => {
  makeRogue();
  const realRuntime = runtime;
  runtime = createPcAttackRuntime({ api: sdk, emitVisual: async () => ({ sent: false }), postDamage: async () => [],
    runMutation: async (operations, options) => {
      // The next turn starts while the command travels to the coordinator.
      sceneMetadata["com.thebigpicture.initiative/state"] = { ...sceneMetadata["com.thebigpicture.initiative/state"], current: 1 };
      return effects.runEffectsMutation(operations, options);
    } });
  await assert.rejects(() => attack({ attackInstanceId: "late", riders: [sneak] }), /turno/);
  runtime = realRuntime;
  assert.equal(meta("ghoul").hp, 30);
  assert.equal(Object.hasOwn(meta("aria"), "pcAttackState"), false);
  assert.equal((await history.getHistoryEntries()).length, baselineCount);
});

test("Eldritch Smite with Prono: one command for damage and pill; Undo removes both", async () => {
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "warlock", level: 5 }], classFeaturesConfigured: true,
    enabledClassFeatureIds: ["warlock-suppliche-occulte-punizione-occulta"] });
  const result = await attack({ attackInstanceId: "eldritch", componentAmounts: { c1: 5, c2: 0 },
    riders: [{ id: "warlock-suppliche-occulte-punizione-occulta", type: "force", amount: 18, slotLevel: 3, onHit: true }] });
  assert.equal(meta("ghoul").hp, 7);
  assert.deepEqual(result.conditions, ["Prono"]);
  assert.match(result.followUps.join(" "), /slot di 3° livello/);
  const conditions = (value) => (Array.isArray(value) ? value : value?.instances || []).map((instance) => instance.condition);
  assert.ok(conditions(meta("ghoul").conditions).includes("Prono"));
  assert.equal((await history.getHistoryEntries()).filter((entry) => entry.kind === "pc-attack").length, 1);
  const entry = (await history.getHistoryEntries()).find((candidate) => candidate.kind === "pc-attack");
  await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(meta("ghoul").hp, 30);
  assert.equal(conditions(meta("ghoul").conditions).includes("Prono"), false);
});

test("a book's attack spells without an action on the sheet: the console builds it, registers, logs and undoes as with a saved one", async () => {
  const { buildCombatLogPresentation } = await import("../src/combatLogPresentationCore.js");
  meta("aria").initiativeCard = { characterBuild: [{ classId: "mago", level: 5 }], spellbook: { spellIds: ["fire-bolt", "guiding-bolt", "bless"] } };
  const opened = await runtime.getPcAttackPresentation("aria", "");
  assert.deepEqual([opened.actionId, opened.spellId, opened.action.source], ["book-attack:cantrip", "fire-bolt", { kind: "cantrip", spellIds: ["fire-bolt"] }],
    "an actor without weapons opens on its first attack of the book");
  assert.deepEqual(opened.picker.filter((entry) => entry.spellId).map((entry) => [entry.spellId, entry.mode]),
    [["fire-bolt", "attack"], ["bless", "launch"], ["guiding-bolt", "attack"]]);

  const presentation = await runtime.getPcAttackPresentation("aria", "book-attack:spell");
  const hit = await runtime.executePcAttack({ sourceId: "aria", actionId: "book-attack:spell", spellId: "guiding-bolt", targetId: "ghoul",
    sceneIdentity: presentation.sceneIdentity, expectedAction: presentation.action, expectedDefenses: {}, outcome: "hit", componentAmounts: { c1: 12 },
    spellCast: { castId: "bolt-1", slotLevel: 2 }, attackInstanceId: "bolt" });
  assert.equal(meta("ghoul").hp, 18);
  assert.equal(hit.spell.slotSpent, "slot di 2° livello");
  assert.equal(meta("aria").classFeatureState.resources["spell-slot-2"].current, 2, "the slot is spent as with a saved action");
  assert.deepEqual(meta("aria").initiativeCard.quickActions, undefined, "nothing is written on the card");
  assert.equal(meta("aria").pcAttackState.lastAttack.quickActionId, "book-attack:spell");
  const reopened = await runtime.getPcAttackPresentation("aria", "");
  assert.deepEqual([reopened.actionId, reopened.spellId], ["book-attack:spell", "guiding-bolt"], "it opens on the last attack");

  const entry = await attackEntry();
  const details = buildCombatLogPresentation(null, [combatEventFromHistoryEntryV3(entry)]).events[0].details.flatMap((section) => section.lines).join(" | ");
  assert.match(details, /Dardo tracciante/);
  await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(meta("ghoul").hp, 30);
  assert.equal(meta("aria").classFeatureState?.resources?.["spell-slot-2"]?.current ?? 3, 3, "Undo gives the slot back");
});

test("a book that changes under an open attack: the console asks to reopen it, and writes nothing", async () => {
  meta("aria").initiativeCard = { characterBuild: [{ classId: "mago", level: 5 }], spellbook: { spellIds: ["fire-bolt", "ray-of-frost"] } };
  const presentation = await runtime.getPcAttackPresentation("aria", "book-attack:cantrip");
  meta("aria").initiativeCard.spellbook.spellIds = ["fire-bolt"];
  const request = { sourceId: "aria", actionId: "book-attack:cantrip", spellId: "fire-bolt", targetId: "ghoul", sceneIdentity: presentation.sceneIdentity,
    expectedAction: presentation.action, expectedDefenses: {}, outcome: "hit", componentAmounts: { c1: 5 }, attackInstanceId: "changed" };
  await assert.rejects(() => runtime.executePcAttack(request), /L'azione è cambiata/);
  meta("aria").initiativeCard.spellbook.spellIds = ["mage-hand"];
  await assert.rejects(() => runtime.getPcAttackPresentation("aria", "book-attack:cantrip"), /Azione di attacco non trovata/);
  assert.equal(meta("ghoul").hp, 30);
});

test("Vampiric Touch: the runtime offers its cast until the caster concentrates on it, then its touches", async () => {
  meta("aria").initiativeCard = { characterBuild: [{ classId: "mago", level: 5 }], spellbook: { spellIds: ["vampiric-touch"] } };
  const entry = (presentation) => presentation.picker.find((row) => row.spellId === "vampiric-touch");
  const waiting = await runtime.getPcAttackPresentation("aria", "");
  assert.equal(entry(waiting).mode, "launch");
  assert.equal(waiting.action, null, "no attack to open on yet");
  meta("aria")["com.thebigpicture.initiative/concentration"] = { tocco: { spellId: "vampiric-touch", instanceId: "vt", castContext: { slotLevel: 3 } } };
  const active = await runtime.getPcAttackPresentation("aria", "");
  assert.deepEqual([entry(active).mode, active.actionId, active.spellId], ["attack", "book-attack:spell", "vampiric-touch"]);
});

test("a cantrip attack: one History entry, an Attack event in the Combat Log naming the cantrip", async () => {
  const { buildCombatLogPresentation } = await import("../src/combatLogPresentationCore.js");
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "mago", level: 11 }],
    quickActions: [sword, { id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip" } }] });
  const presentation = await runtime.getPcAttackPresentation("aria", "cantrip");
  const result = await runtime.executePcAttack({ sourceId: "aria", actionId: "cantrip", spellId: "ray-of-frost", targetId: "ghoul",
    sceneIdentity: presentation.sceneIdentity, expectedAction: presentation.action, expectedDefenses: {}, outcome: "hit", componentAmounts: { c1: 14 },
    attackInstanceId: "frost" });
  assert.equal(meta("ghoul").hp, 16);
  assert.equal(result.cantrip.name, "Raggio di gelo");
  await tick();
  assert.deepEqual(visuals.map(({ spellId, casterId, targetIds, eventId, lifecycleId, persistent }) => ({ spellId, casterId, targetIds, eventId, lifecycleId, persistent })),
    [{ spellId: "ray-of-frost", casterId: "aria", targetIds: ["ghoul"], eventId: "frost", lifecycleId: "frost:spell", persistent: true }],
    "the Embers animation of the cantrip, once; its loops last with the pill's spell instance");
  assert.equal(result.manualRemainder, "");
  assert.deepEqual(result.conditions, ["Velocità −3 m"]);
  const pills = (value) => (Array.isArray(value) ? value : value?.instances || []).map((instance) => instance.condition);
  assert.ok(pills(meta("ghoul").conditions).includes("Velocità −3 m"), "the pill is on the target");
  // The spell is the large pill on the target; its effect is a mini pill linked to it.
  assert.match(JSON.stringify(meta("ghoul")["com.thebigpicture.initiative/spells"] ?? null), /Raggio di gelo/);
  const frost = (meta("ghoul").conditions?.instances || meta("ghoul").conditions || []).find((instance) => instance.condition === "Velocità −3 m");
  assert.equal(frost.parentEffectId, "frost:spell");
  assert.equal(meta("aria").pcAttackState.lastAttack.spellId, "ray-of-frost");
  const entry = (await history.getHistoryEntries()).find((candidate) => candidate.kind === "pc-attack");
  const event = combatEventFromHistoryEntryV3(entry);
  assert.equal(event.category, "attack");
  const details = buildCombatLogPresentation(null, [event]).events[0].details.flatMap((section) => section.lines).join(" | ");
  assert.match(details, /Trucchetto: Raggio di gelo \(3d8\)/);
  await assert.rejects(() => runtime.executePcAttack({ sourceId: "aria", actionId: "cantrip", spellId: "magic-stone", targetId: "ghoul",
    outcome: "hit", componentAmounts: { c1: 1 } }), /Trucchetto non disponibile/);
});

test("Scheggia della Mente lega il residuo solo alla penalità applicata dalla console", async () => {
  const spellId = "tasha-scheggia-della-mente";
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "mago", level: 11 }], spellSaveDC: 15,
    quickActions: [sword, { id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip" } }] });
  for (const outcome of ["passed", "failed"]) {
    const presentation = await runtime.getPcAttackPresentation("aria", "cantrip");
    await runtime.executePcAttack({ sourceId: "aria", actionId: "cantrip", spellId, targetId: "ghoul",
      sceneIdentity: presentation.sceneIdentity, expectedAction: presentation.action, expectedDefenses: {}, outcome,
      componentAmounts: { c1: 9 }, attackInstanceId: "sliver-" + outcome });
    await tick();
    assert.equal(visuals.length, outcome === "failed" ? 1 : 0);
  }
  assert.equal(visuals[0].lifecycleId, "sliver-failed:spell");
  assert.deepEqual(visuals[0].facts?.applied, ["ghoul"]);
  assert.deepEqual(visuals[0].facts?.outcomes, { ghoul: "failed" });
});

// The approved R2 miss cuts before contact and has no persistent clasp.
test("a missed attack records a miss for both Ray of Frost and Chill Touch", async () => {
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "mago", level: 11 }],
    quickActions: [sword, { id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip" } }] });
  const presentation = await runtime.getPcAttackPresentation("aria", "cantrip");
  await runtime.executePcAttack({ sourceId: "aria", actionId: "cantrip", spellId: "ray-of-frost", targetId: "ghoul",
    sceneIdentity: presentation.sceneIdentity, expectedAction: presentation.action, expectedDefenses: {}, outcome: "miss", componentAmounts: {},
    attackInstanceId: "frost-miss" });
  await tick();
  assert.deepEqual(visuals.map(({ spellId, persistent, facts }) => [spellId, persistent, facts.outcomes]), [["ray-of-frost", false, { ghoul: "miss" }]]);
  visuals.length = 0;
  await runtime.executePcAttack({ sourceId: "aria", actionId: "cantrip", spellId: "chill-touch", targetId: "ghoul",
    sceneIdentity: presentation.sceneIdentity, expectedAction: presentation.action, expectedDefenses: {}, outcome: "miss", componentAmounts: {},
    attackInstanceId: "touch-miss" });
  await tick();
  assert.deepEqual(visuals.map(({spellId,persistent,facts})=>[spellId,persistent,facts.outcomes,facts.applied]),
    [["chill-touch",false,{ghoul:"miss"},[]]]);
});

// Found at the table (29/11): a save-or-suck cantrip played its animation on a creature that saved.
test("Beffa crudele keeps the mouth on a save and reserves discord for a failed save", async () => {
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "bardo", level: 5 }], spellSaveDC: 13,
    quickActions: [sword, { id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip" } }] });
  const presentation = await runtime.getPcAttackPresentation("aria", "cantrip");
  await runtime.executePcAttack({ sourceId: "aria", actionId: "cantrip", spellId: "vicious-mockery", targetId: "ghoul",
    sceneIdentity: presentation.sceneIdentity, expectedAction: presentation.action, expectedDefenses: {}, outcome: "passed", componentAmounts: { c1: 5 },
    attackInstanceId: "mockery-saved" });
  await tick();
  assert.equal(meta("ghoul").hp, 30);
  assert.equal(visuals.length, 1);
  assert.equal(visuals[0].facts.outcomes.ghoul, "passed");
  await runtime.executePcAttack({ sourceId: "aria", actionId: "cantrip", spellId: "vicious-mockery", targetId: "ghoul",
    sceneIdentity: presentation.sceneIdentity, expectedAction: presentation.action, expectedDefenses: {}, outcome: "failed", componentAmounts: { c1: 5 },
    attackInstanceId: "mockery-failed" });
  await tick();
  assert.deepEqual(visuals.map(({ spellId, targetIds, facts }) => [spellId, targetIds, facts.outcomes.ghoul]),
    [["vicious-mockery", ["ghoul"], "passed"], ["vicious-mockery", ["ghoul"], "failed"]]);
  assert.equal(meta("ghoul").hp, 25);
});

test("a failed save against Frostbite: damage, spell instance and pill in one command; one Undo removes them all", async () => {
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "druido", level: 5 }], spellSaveDC: 13,
    quickActions: [sword, { id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip" } }] });
  const presentation = await runtime.getPcAttackPresentation("aria", "cantrip");
  const result = await runtime.executePcAttack({ sourceId: "aria", actionId: "cantrip", spellId: "xanathar-morsa-del-gelo", targetId: "ghoul",
    sceneIdentity: presentation.sceneIdentity, expectedAction: presentation.action, expectedDefenses: {}, outcome: "failed", componentAmounts: { c1: 8 },
    attackInstanceId: "frostbite" });
  const pills = (value) => (Array.isArray(value) ? value : value?.instances || []).map((instance) => instance.condition);
  const spells = () => JSON.stringify(meta("ghoul")["com.thebigpicture.initiative/spells"] ?? null);
  assert.equal(meta("ghoul").hp, 22);
  assert.deepEqual(result.conditions, ["Prossimo attacco con arma: svant."]);
  assert.ok(pills(meta("ghoul").conditions).includes("Prossimo attacco con arma: svant."));
  assert.match(spells(), /Morsa del Gelo/);
  assert.equal((await history.getHistoryEntries()).filter((entry) => entry.kind === "pc-attack").length, 1);
  const entry = (await history.getHistoryEntries()).find((candidate) => candidate.kind === "pc-attack");
  await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(meta("ghoul").hp, 30);
  assert.equal(pills(meta("ghoul").conditions).includes("Prossimo attacco con arma: svant."), false);
  assert.doesNotMatch(spells(), /Morsa del Gelo/);
});

test("Green-Flame Blade: target and second creature in one History entry; one Undo restores both; Booming Blade leaves its pill", async () => {
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "ladro", level: 5 }],
    quickActions: [sword, { id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip", spellIds: ["tasha-lama-verdefiamma", "tasha-lama-roboante"] } }] });
  sceneItems.push({ id: "imp", name: "Imp", type: "IMAGE", layer: "CHARACTER", position: { x: 60, y: 20 }, metadata: { [META_KEY]: { hp: 10, hpMax: 10, inInitiative: true } } });
  const presentation = await runtime.getPcAttackPresentation("aria", "holy-sword");
  const result = await runtime.executePcAttack({ sourceId: "aria", actionId: "holy-sword", targetId: "ghoul", sceneIdentity: presentation.sceneIdentity,
    expectedAction: presentation.action, expectedDefenses: {}, outcome: "hit", componentAmounts: { c1: 8, c2: 0 }, attackInstanceId: "green",
    weaponCantrip: { spellId: "tasha-lama-verdefiamma", amount: 4, secondary: { targetId: "imp", amount: 7 } }, expectedSecondaryDefenses: {} });
  assert.deepEqual([meta("ghoul").hp, meta("imp").hp], [18, 3]);
  assert.deepEqual(result.secondary, { id: "imp", name: "Imp", before: 10, after: 3 });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(visuals.map(({ spellId, targetIds, persistent }) => [spellId, targetIds, persistent]),
    [["tasha-lama-verdefiamma", ["ghoul", "imp"], false]], "the woven cantrip's animation leaps to the second creature; no pill, no loop");
  assert.deepEqual(posted, [12, 7], "post-damage projections for both creatures");
  const entries = (await history.getHistoryEntries()).filter((entry) => entry.kind === "pc-attack");
  assert.equal(entries.length, 1);
  await history.undoHistoryThrough(entries[0].id, { sceneEpoch: currentSceneEpoch() });
  assert.deepEqual([meta("ghoul").hp, meta("imp").hp], [30, 10]);

  await runtime.executePcAttack({ sourceId: "aria", actionId: "holy-sword", targetId: "ghoul", sceneIdentity: presentation.sceneIdentity,
    expectedAction: presentation.action, expectedDefenses: {}, outcome: "hit", componentAmounts: { c1: 8, c2: 0 }, attackInstanceId: "boom",
    weaponCantrip: { spellId: "tasha-lama-roboante", amount: 3 } });
  const pills = (value) => (Array.isArray(value) ? value : value?.instances || []).map((instance) => instance.condition);
  assert.equal(meta("ghoul").hp, 19);
  assert.ok(pills(meta("ghoul").conditions).includes("Movimento: danni tuono"));
  assert.match(JSON.stringify(meta("ghoul")["com.thebigpicture.initiative/spells"] ?? null), /Lama Roboante/);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(visuals.slice(1).map(({ spellId, lifecycleId, persistent }) => [spellId, lifecycleId, persistent]),
    [["tasha-lama-roboante", "boom:spell", true]], "Booming Blade's loop lasts with its pill");
});

test("an activation on a hit: damage, die spent and pill in one History entry; one Undo restores the HP, the pill and the die", async () => {
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "guerriero", level: 10, subclassId: "guerriero-maestro-di-battaglia" }],
    abilityModifiers: { str: 4, dex: 2, con: 3, int: 0, wis: 1, cha: 0 }, classFeaturesConfigured: true,
    enabledClassFeatureIds: ["guerriero-maestro-di-battaglia-manovre", "guerriero-maestro-di-battaglia-manovre-attacco-minaccioso"] });
  const result = await attack({ attackInstanceId: "menace", activations: [{ id: "guerriero-maestro-di-battaglia-manovre-attacco-minaccioso",
    type: "slashing", amount: 6, saveOutcome: "failed" }] });
  const pills = () => (meta("ghoul").conditions?.instances || meta("ghoul").conditions || []).map((instance) => instance.condition);
  assert.equal(meta("ghoul").hp, 7);
  assert.ok(pills().includes("Spaventato"));
  assert.equal(meta("aria").classFeatureState.resources["guerriero-dadi-superiorita"].current, 4);
  assert.deepEqual(result.activations.map((activation) => [activation.name, activation.save.outcome, activation.effect.applied]),
    [["Attacco Minaccioso", "failed", true]]);
  assert.deepEqual(result.conditions, ["Spaventato"]);
  const entries = (await history.getHistoryEntries()).filter((entry) => entry.kind === "pc-attack");
  assert.equal(entries.length, 1);
  await history.undoHistoryThrough(entries[0].id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(meta("ghoul").hp, 30);
  assert.equal(pills().includes("Spaventato"), false);
  assert.equal(meta("aria").classFeatureState?.resources?.["guerriero-dadi-superiorita"]?.current ?? 5, 5);
});

test("a self pill from an activation: the attacker's pill is applied and its labels refreshed", async () => {
  const refreshed = [];
  runtime = createPcAttackRuntime({ api: sdk, emitVisual: async () => ({ sent: false }), postDamage: async () => [], refreshLabels: async (ids) => { refreshed.push(...ids); } });
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "bardo", level: 6, subclassId: "bardo-collegio-delle-spade" }],
    abilityModifiers: { str: 0, dex: 3, con: 1, int: 0, wis: 0, cha: 4 }, classFeaturesConfigured: true,
    enabledClassFeatureIds: ["bardo-collegio-delle-spade-virtuosismo-della-lama", "bardo-collegio-delle-spade-virtuosismo-della-lama-virtuosismo-difensivo"] });
  await attack({ attackInstanceId: "flourish", monkMode:"attack", activations: [{ id: "bardo-collegio-delle-spade-virtuosismo-della-lama-virtuosismo-difensivo",
    type: "slashing", amount: 5 }] });
  const pills = (id) => (meta(id).conditions?.instances || meta(id).conditions || []).map((instance) => instance.condition);
  assert.ok(pills("aria").includes("Virtuosismo Difensivo"));
  assert.equal(pills("ghoul").includes("Virtuosismo Difensivo"), false);
  assert.equal(meta("aria").classFeatureState.resources["bardo-ispirazione-bardica-usi"].current, 3);
  assert.deepEqual(refreshed, ["aria"]);
});

test("BD6c · Mobile controlla la spinta in piedi e registra la reazione nello stesso Annulla",async()=>{
  const {SWORDS,MOBILE_BLADE}=await import("../src/bardSwords.js");
  const {hasReactionUsed}=await import("../src/reactionTrackerCore.js");
  meta("aria").initiativeCard.characterBuild=[{classId:"bardo",level:14,subclassId:SWORDS}];
  meta("aria").initiativeCard.abilityModifiers={cha:3};
  sceneItems[1].position={x:100,y:0};
  const move=(pushMeters,follow=true)=>attack({monkMode:"attack",activations:[{id:MOBILE_BLADE,type:"slashing",
    masterDie:true,amount:4,follow,pushMeters}]});
  await assert.rejects(move(3),/Spinta/);
  assert.equal(meta("ghoul").hp,30);
  // In partita il gestore delle zone statiche conferma la sospensione prima del ripristino.
  const channel="com.thebigpicture.initiative/history-control";
  const stop=sdk.broadcast.onMessage(channel,async({data})=>{
    if(data.type==="suppress-history-undo" && data.requestId)
      await sdk.broadcast.sendMessage(channel+"-ack",{type:"suppress-history-undo-ack",requestId:data.requestId});
  });
  await move(2.7);
  const position=()=>sceneItems.find(i=>i.id==="ghoul").position;
  assert.equal(position().x,280);
  assert.equal(meta("ghoul").hp,9);
  assert.ok(hasReactionUsed(meta("aria").conditions));
  await history.undoHistoryThrough((await attackEntry()).id,{sceneEpoch:currentSceneEpoch()});
  stop();
  assert.equal(position().x,100);
  assert.equal(meta("ghoul").hp,30);
  assert.equal(hasReactionUsed(meta("aria").conditions),false);
  await move(1.5,false);
  assert.equal(position().x,200);
  assert.equal(hasReactionUsed(meta("aria").conditions),false);
});

test("BD6c · Tagliente misura dalla posizione del Bardo e ricontrolla alla conferma",async()=>{
  const {SWORDS,SLASH}=await import("../src/bardSwords.js");
  meta("aria").initiativeCard.characterBuild=[{classId:"bardo",level:14,subclassId:SWORDS}];
  meta("aria").initiativeCard.abilityModifiers={cha:3};
  sceneItems[1].position={x:100,y:0};
  sceneItems.push({...clone(sceneItems[1]),id:"other",position:{x:200,y:0}});
  const slash=()=>attack({monkMode:"attack",expectedSecondaryDefenses:{},activations:[{id:SLASH,type:"slashing",
    masterDie:true,amount:4,secondaryTargetId:"other"}]});
  await assert.rejects(slash(),/1,5 m dal Bardo/);
  assert.equal(meta("ghoul").hp,30);
  sceneItems[2].position.x=-100;
  await slash();
  assert.equal(meta("ghoul").hp,9);
  assert.equal(meta("other").hp,26);
  await history.undoHistoryThrough((await attackEntry()).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("ghoul").hp,30);
  assert.equal(meta("other").hp,30);
});

test("Sweeping Attack: the target, the second creature and the die in one History entry; one Undo restores all three", async () => {
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "guerriero", level: 10, subclassId: "guerriero-maestro-di-battaglia" }],
    abilityModifiers: { str: 4, dex: 2, con: 3, int: 0, wis: 1, cha: 0 }, classFeaturesConfigured: true,
    enabledClassFeatureIds: ["guerriero-maestro-di-battaglia-manovre", "guerriero-maestro-di-battaglia-manovre-attacco-con-spazzata"] });
  sceneItems.push({ id: "imp", name: "Imp", type: "IMAGE", layer: "CHARACTER", position: { x: 60, y: 20 }, metadata: { [META_KEY]: { hp: 10, hpMax: 10, inInitiative: true } } });
  const result = await attack({ attackInstanceId: "sweep", expectedSecondaryDefenses: {},
    activations: [{ id: "guerriero-maestro-di-battaglia-manovre-attacco-con-spazzata", type: "slashing", amount: 6, secondaryTargetId: "imp" }] });
  assert.deepEqual([meta("ghoul").hp, meta("imp").hp], [13, 4]);
  assert.deepEqual(result.secondary, { id: "imp", name: "Imp", before: 10, after: 4 });
  assert.equal(meta("aria").classFeatureState.resources["guerriero-dadi-superiorita"].current, 4);
  const entries = (await history.getHistoryEntries()).filter((entry) => entry.kind === "pc-attack");
  assert.equal(entries.length, 1);
  await history.undoHistoryThrough(entries[0].id, { sceneEpoch: currentSceneEpoch() });
  assert.deepEqual([meta("ghoul").hp, meta("imp").hp], [30, 10]);
  assert.equal(meta("aria").classFeatureState?.resources?.["guerriero-dadi-superiorita"]?.current ?? 5, 5);
});

// Lot F8-3 of docs/STUDIO_TALENTI.md: Dwarven Fortitude's cure in the Dodge's own entry; one Undo takes both back.
test("Dwarven Fortitude: the Dodge with the Hit Die cures in its own entry; one Undo takes the pill and the cure back", async () => {
  Object.assign(meta("aria"), { hp: 20, hpMax: 45 });
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "guerriero", level: 5 }], abilityModifiers: { con: 3 },
    species: { id: "nano" }, feats: [{ id: "tempra-nanica", ability: "con" }] });
  const pills = () => (meta("aria").conditions?.instances || meta("aria").conditions || []).filter((instance) => instance.active !== false)
    .map((instance) => instance.condition);
  const presentation = await runtime.getPcAttackPresentation("aria", "holy-sword");
  const result = await runtime.executePcTurnAction({ sourceId: "aria", kind: "dodge", fortitude: "7", attackInstanceId: "dodge-1",
    sceneIdentity: presentation.sceneIdentity });
  assert.deepEqual([meta("aria").hp, pills()], [30, ["Schivata"]]);
  assert.equal(result.turnAction.fortitude.amount, 10);
  const entries = (await history.getHistoryEntries()).filter((entry) => entry.kind === "pc-attack");
  assert.equal(entries.length, 1);
  await history.undoHistoryThrough(entries[0].id, { sceneEpoch: currentSceneEpoch() });
  assert.deepEqual([meta("aria").hp, pills()], [20, []]);
});

// Lot F8-2 of docs/STUDIO_TALENTI.md: Grappler's pin through the runtime: Restrained on both in one entry, its Undo, and
// the grapple's end that takes both away.
test("Grappler: Immobilizza puts Restrained on both, one Undo takes them away; letting go ends both", async () => {
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "guerriero", level: 4 }], feats: [{ id: "lottatore" }] });
  Object.assign(meta("ghoul"), { conditions: { instances: [{ id: "grab-1", condition: "Afferrato", active: true, sourceId: "aria", sourceName: "Aria" }] } });
  const pills = (id) => (meta(id).conditions?.instances || meta(id).conditions || []).filter((instance) => instance.active !== false)
    .map((instance) => instance.condition);
  const presentation = await runtime.getPcAttackPresentation("aria", "holy-sword");
  await runtime.pinPcGrapple({ sourceId: "aria", grappledId: "ghoul", instanceId: "grab-1", attackInstanceId: "pin-1", sceneIdentity: presentation.sceneIdentity });
  assert.deepEqual([pills("aria"), pills("ghoul")], [["Trattenuto"], ["Afferrato", "Trattenuto"]]);
  const entries = (await history.getHistoryEntries()).filter((entry) => entry.kind === "pc-attack");
  assert.equal(entries.length, 1);
  await history.undoHistoryThrough(entries[0].id, { sceneEpoch: currentSceneEpoch() });
  assert.deepEqual([pills("aria"), pills("ghoul")], [[], ["Afferrato"]]);
  const again = await runtime.getPcAttackPresentation("aria", "holy-sword");
  await runtime.pinPcGrapple({ sourceId: "aria", grappledId: "ghoul", instanceId: "grab-1", attackInstanceId: "pin-2", sceneIdentity: again.sceneIdentity });
  const third = await runtime.getPcAttackPresentation("aria", "holy-sword");
  await runtime.endPcGrapple({ sourceId: "aria", grappledId: "ghoul", instanceId: "grab-1", outcome: "release", attackInstanceId: "end-1",
    sceneIdentity: third.sceneIdentity });
  assert.deepEqual([pills("aria"), pills("ghoul")], [[], []]);
});

// Lot F2-3 of docs/STUDIO_TALENTI.md: Maneuvering Attack's ally is read from the scene like the target, its pill «No AdO»
// and its reaction in the attack's entry; one Undo takes them away.
test("Maneuvering Attack: the ally chosen gets «No AdO: <target>» and its reaction spent in the attack's entry; one Undo takes them away", async () => {
  const MANEUVER = "guerriero-maestro-di-battaglia-manovre-attacco-con-manovra";
  Object.assign(meta("aria"), { attitude: "pc" });
  Object.assign(meta("ghoul"), { attitude: "enemy" });
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "guerriero", level: 3, subclassId: "guerriero-maestro-di-battaglia" }],
    abilityModifiers: { str: 4, dex: 2, con: 3, int: 0, wis: 1, cha: 0 }, classFeaturesConfigured: true,
    enabledClassFeatureIds: ["guerriero-maestro-di-battaglia-superiorita-in-combattimento", MANEUVER] });
  sceneItems.push({ id: "mira", name: "Mira", type: "IMAGE", layer: "CHARACTER", position: { x: 20, y: 20 },
    metadata: { [META_KEY]: { hp: 20, hpMax: 20, attitude: "pc", inInitiative: true } } });
  await attack({ attackInstanceId: "maneuvering", activations: [{ id: MANEUVER, type: "slashing", amount: 5, allyId: "mira" }] });
  const pills = (id) => (meta(id).conditions?.instances || meta(id).conditions || []).map((instance) => instance.condition);
  assert.deepEqual(pills("mira"), ["No AdO: Ghoul", "Reazione usata"]);
  assert.equal(meta("ghoul").hp, 30 - 8 - 9 - 5);
  const entries = (await history.getHistoryEntries()).filter((entry) => entry.kind === "pc-attack");
  assert.equal(entries.length, 1);
  await history.undoHistoryThrough(entries[0].id, { sceneEpoch: currentSceneEpoch() });
  assert.deepEqual(pills("mira"), []);
  assert.equal(meta("ghoul").hp, 30);
});

test("P9g · Baluardo concede vista pura e vantaggio contro cinque tipi, ma può esiliare chiunque subisca il colpo",async()=>{
  const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
  const {MORTAL_BULWARK:id}=await import("../src/paladinGlory.js");
  const {pcAttackActivationOptions,totemAttackNotes,pcAttackPreview}=await import("../src/pcAttackCore.js");
  const {effectSenses}=await import("../src/tokenSensesCore.js");
  Object.assign(meta("aria").initiativeCard,{characterBuild:[{classId:"paladino",level:20,subclassId:"paladino-giuramento-delle-sentinelle"}],
    abilityModifiers:{cha:4}});
  const args=()=>({action:sword,sourceItem:sceneItems[0],targetItem:sceneItems[1],turnState:sceneMetadata["com.thebigpicture.initiative/state"]});
  const option=outcome=>pcAttackActivationOptions({...args(),outcome}).find(o=>o.id===id);
  assert.ok(!option("hit"));
  await activateClassFeature({sourceId:"aria",featureId:id});
  assert.equal(effectSenses(sceneItems[0]).truesight,36);
  for (const type of ["aberration","celestial","elemental","fey","fiend","undead","humanoid"]) {
    meta("ghoul").creatureType=type;
    assert.equal(totemAttackNotes(sceneItems[0],sceneItems[1],"ranged").includes("Vantaggio · Baluardo dei Mortali"),
      !["undead","humanoid"].includes(type),type);
  }
  assert.ok(!option("miss"));
  assert.equal(option("critical").save.dc,18);
  const activations=[{id,saveOutcome:"passed"}];
  assert.match(pcAttackPreview({...args(),outcome:"hit",amounts:{c1:0,c2:0},activations}).blocker,/danni/i);
  await assert.rejects(attack({attackInstanceId:"zero",componentAmounts:{c1:0,c2:0},activations}),/danni/i);
  await attack({attackInstanceId:"ward",activations});
  assert.equal(meta("ghoul").hp,13);
  assert.ok(meta("ghoul").conditions.instances.some(c=>c.effectId===id+"-immune"));
  assert.ok(!option("hit"));
  await assert.rejects(attack({attackInstanceId:"repeat",activations}),/disponibile/);
  await history.undoHistoryThrough((await attackEntry()).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("ghoul").hp,30);
  assert.ok(option("hit"));
  await attack({attackInstanceId:"native",activations:[{id,saveOutcome:"failed",nativePlane:true}]});
  assert.ok(!meta("ghoul").conditions?.instances?.some(c=>c.effectId?.startsWith(id)));
  await history.undoHistoryThrough((await attackEntry()).id,{sceneEpoch:currentSceneEpoch()});
  await attack({attackInstanceId:"away",activations:[{id,saveOutcome:"failed"}]});
  assert.ok(meta("ghoul").conditions.instances.some(c=>c.effectId===id+"-banished"));
  assert.equal(meta("ghoul").hp,13);
});

test("P9c · Leggenda Vivente trasforma un mancato con arma solo una volta per turno",async()=>{
  const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
  const {LEGEND}=await import("../src/paladinGlory.js");
  const {legendHit}=await import("../src/paladinCapstone.js");
  const turn=sceneMetadata["com.thebigpicture.initiative/state"];
  Object.assign(meta("aria").initiativeCard,{characterBuild:[{classId:"paladino",level:20,subclassId:"paladino-giuramento-di-gloria"}]});
  await activateClassFeature({sourceId:"aria",featureId:LEGEND});
  const stroke={legend:legendHit(sceneItems[0],turn,sword),actionId:"holy-sword",targetId:"ghoul",spellId:""};
  assert.ok(stroke.legend);
  await assert.rejects(attack({attackInstanceId:"critical",stroke,outcome:"critical"}),/Leggenda/);
  await assert.rejects(attack({attackInstanceId:"other",stroke:{...stroke,targetId:"other"}}),/Leggenda/);
  await attack({attackInstanceId:"legend",stroke});
  assert.equal(meta("ghoul").hp,13);
  assert.equal(meta("aria").pcAttackState.riderUses[0].riderId,LEGEND);
  assert.equal(legendHit(sceneItems[0],turn,sword),"");
  await assert.rejects(attack({attackInstanceId:"second",stroke}),/Leggenda/);
  assert.ok(legendHit(sceneItems[0],{...turn,round:3},sword));
  await history.undoHistoryThrough((await attackEntry()).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("ghoul").hp,30);
  assert.equal(legendHit(sceneItems[0],turn,sword),stroke.legend);
});

test("P9b · Difesa Gloriosa protegge anche una creatura neutrale, lega l’attacco alla reazione e supporta Annulla",async()=>{
  const {gloriousDefense}=await import("../src/classFeatureRuntime.js");
  const {GLORIOUS}=await import("../src/paladinGlory.js");
  const state=sceneMetadata["com.thebigpicture.initiative/state"];
  state.current=1;
  Object.assign(meta("aria").initiativeCard,{characterBuild:[{classId:"paladino",level:15,subclassId:"paladino-giuramento-di-gloria"}],
    abilityModifiers:{cha:-1},armorClass:18});
  sceneItems.push({id:"third",type:"IMAGE",layer:"CHARACTER",name:"N",position:{x:300,y:0},
    metadata:{[META_KEY]:{attitude:"neutral",hp:20,hpMax:20,initiativeCard:{armorClass:16}}}});
  const defend=(total=16)=>gloriousDefense("aria",{protectedId:"third",attackerId:"ghoul",total});
  await assert.rejects(defend(),/entro 3 m/);
  sceneItems[2].position.x=200;
  const {missed,counter,message}=await defend();
  assert.equal(missed,true);
  assert.match(message,/CA 16 → 17/);
  assert.equal(meta("third").initiativeCard.armorClass,16);
  assert.equal(meta("aria").classFeatureState.resources[GLORIOUS+"-usi"].current,0);
  assert.equal(counter.targetId,"ghoul");
  assert.equal(counter.actionId,sword.id);
  assert.equal(meta("aria").conditions.instances.find(c=>c.condition==="Reazione usata")?.id,counter.requestId);
  await assert.rejects(defend(),/Reazione/);
  const strike=()=>attack({gloryCounter:counter,attackInstanceId:counter.requestId});
  const old=sceneItems[1].position;
  sceneItems[1].position={x:300,y:0};
  await assert.rejects(strike(),/in portata/);
  sceneItems[1].position=old;
  await assert.rejects(attack({gloryCounter:counter,attackInstanceId:counter.requestId,targetId:"third"}),/più disponibile/);
  const key="com.thebigpicture.initiative/state";
  sceneMetadata[key]={...state,current:0};
  await assert.rejects(strike(),/più disponibile/);
  sceneMetadata[key]=state;
  await strike();
  assert.equal((await strike()).duplicate,true);
  assert.equal(meta("ghoul").hp,13);
  assert.equal(meta("aria").conditions.instances.filter(c=>c.condition==="Reazione usata").length,1);
  assert.equal(meta("aria").classFeatureState.resources[GLORIOUS+"-usi"].current,0);
  const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  await undo();
  assert.equal(meta("ghoul").hp,30);
  assert.equal(meta("aria").conditions.instances.length,1);
  await undo();
  assert.ok(!meta("aria").conditions?.instances?.length);
  assert.ok(!meta("aria").classFeatureState?.resources?.[GLORIOUS+"-usi"]);
  await assert.rejects(strike(),/più disponibile/);
  const hit=await defend(17);
  assert.ok(!hit.missed && !hit.counter);
});

test("P9a · danno prima dei PF temporanei, raggio e azione bonus di Punizione Ispiratrice",async()=>{
  runtime=createPcAttackRuntime({api:sdk,emitVisual:async()=>({sent:false}),postDamage:async()=>[],postTempHp:async()=>{}});
  const oath="paladino-giuramento-di-gloria";
  const id=oath+"-incanalare-divinita-punizione-ispiratrice";
  Object.assign(meta("aria").initiativeCard,{characterBuild:[{classId:"paladino",level:7,subclassId:oath}],
    classFeaturesConfigured:true,enabledClassFeatureIds:["paladino-punizione-divina",id]});
  meta("ghoul").tempHp=15;
  const inspire=(attackInstanceId,targetId)=>attack({attackInstanceId,
    expectedDefenses:meta("ghoul").initiativeCard?.damageDefenses ?? {},
    riders:[{id:"paladino-punizione-divina",type:"radiant",amount:9,slotLevel:1}],
    activations:[{id,amount:12,tempHp:[{targetId,amount:12}]}]});
  sceneItems.push({id:"far",name:"Far",type:"IMAGE",layer:"CHARACTER",position:{x:800,y:0},metadata:{[META_KEY]:{hp:20,hpMax:20}}});
  await assert.rejects(inspire("far","far"),/entro 9 m/);
  meta("ghoul").initiativeCard={damageDefenses:{immunities:["radiant"]}};
  await assert.rejects(inspire("immune","ghoul"),/danni inflitti/);
  delete meta("ghoul").initiativeCard;
  await inspire("same-target","ghoul");
  assert.equal(meta("ghoul").hp,19);
  assert.equal(meta("ghoul").tempHp,12);
  assert.equal(meta("aria").pcAttackState.monkTurn.bonus,"inspiring");
  await history.undoHistoryThrough((await attackEntry()).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("ghoul").hp,30);
  assert.equal(meta("ghoul").tempHp,15);
  assert.ok(!meta("aria").pcAttackState?.monkTurn?.bonus);
});

test("Inspiring Smite: damage and temporary hit points to the paladin and an ally in one entry, their own projections; one Undo restores them", async () => {
  const projected = [];
  runtime = createPcAttackRuntime({ api: sdk, emitVisual: async () => ({ sent: false }), postDamage: async () => [], postTempHp: async ({ rows }) => { projected.push(...rows.map((row) => row.item.id)); } });
  const ISPIRATRICE = "paladino-giuramento-di-gloria-incanalare-divinita-punizione-ispiratrice";
  Object.assign(meta("aria"), { hp: 30 });
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "paladino", level: 7, subclassId: "paladino-giuramento-di-gloria" }],
    abilityModifiers: { str: 4, dex: 0, con: 2, int: 0, wis: 1, cha: 3 }, classFeaturesConfigured: true,
    enabledClassFeatureIds: ["paladino-punizione-divina", ISPIRATRICE] });
  sceneItems.push({ id: "imp", name: "Imp", type: "IMAGE", layer: "CHARACTER", position: { x: 60, y: 20 }, metadata: { [META_KEY]: { hp: 4, hpMax: 10, inInitiative: true } } });
  const result = await attack({ attackInstanceId: "inspire", riders: [{ id: "paladino-punizione-divina", type: "radiant", amount: 9, slotLevel: 1 }],
    activations: [{ id: ISPIRATRICE, amount: 12, tempHp: [{ targetId: "aria", amount: 5 }, { targetId: "imp", amount: 7 }] }] });
  assert.deepEqual([meta("ghoul").hp, meta("aria").hp, meta("imp").hp], [4, 30, 4]);
  assert.deepEqual([meta("aria").tempHp, meta("imp").tempHp], [5, 7], "in their own field: the wounded imp keeps its 4 HP");
  assert.deepEqual(result.tempHp, [{ id: "aria", name: "Aria", before: 0, after: 5 }, { id: "imp", name: "Imp", before: 0, after: 7 }]);
  assert.deepEqual(projected, ["aria", "imp"]);
  const entries = (await history.getHistoryEntries()).filter((entry) => entry.kind === "pc-attack");
  assert.equal(entries.length, 1);
  await history.undoHistoryThrough(entries[0].id, { sceneEpoch: currentSceneEpoch() });
  assert.deepEqual([meta("ghoul").hp, meta("aria").hp, meta("imp").hp], [30, 30, 4]);
  assert.deepEqual([Object.hasOwn(meta("aria"), "tempHp"), Object.hasOwn(meta("imp"), "tempHp")], [false, false],
    "the Undo takes the temporary hit points away");
});

test("Quivering Palm: the vibrations on a hit, then ending them (0 HP) as a command of its own; Undo brings the vibrations back", async () => {
  const fist = { id: "fist", label: "Colpo senz'armi", kind: "attack", range: "melee", components: [{ type: "bludgeoning" }] };
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "monaco", level: 17, subclassId: "monaco-via-della-mano-aperta" }],
    abilityModifiers: { str: 1, dex: 4, con: 2, int: 0, wis: 3, cha: 0 }, classFeaturesConfigured: true,
    enabledClassFeatureIds: ["monaco-via-della-mano-aperta-palmo-tremante"], quickActions: [fist] });
  const presentation = await runtime.getPcAttackPresentation("aria", "fist");
  await runtime.executePcAttack({ sourceId: "aria", actionId: "fist", targetId: "ghoul", sceneIdentity: presentation.sceneIdentity,
    expectedAction: presentation.action, expectedDefenses: {}, outcome: "hit", componentAmounts: { c1: 6 }, attackInstanceId: "palm-hit",
    activations: [{ id: "monaco-via-della-mano-aperta-palmo-tremante" }] });
  const pills = () => (meta("ghoul").conditions?.instances || meta("ghoul").conditions || []).map((instance) => instance.condition);
  assert.ok(pills().includes("Palmo Tremante"));
  assert.equal(meta("aria").classFeatureState.resources["monaco-punti-ki"].current, 14);
  const ended = await runtime.endQuiveringPalm({ sourceId: "aria", targetId: "ghoul", outcome: "failed", attackInstanceId: "palm-end",
    sceneIdentity: presentation.sceneIdentity });
  assert.deepEqual(ended.hpChange, { before: 24, after: 0, hpMax: 30 });
  assert.equal(pills().includes("Palmo Tremante"), false);
  assert.equal(meta("aria").classFeatureState.instances.some((instance) => instance.featureId === "monaco-via-della-mano-aperta-palmo-tremante"), false);
  const entries = (await history.getHistoryEntries()).filter((entry) => entry.kind === "pc-attack");
  assert.equal(entries.length, 2);
  await history.undoHistoryThrough(entries[1].id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(meta("ghoul").hp, 24);
  assert.ok(pills().includes("Palmo Tremante"));
  assert.equal(meta("aria").classFeatureState.instances.some((instance) => instance.featureId === "monaco-via-della-mano-aperta-palmo-tremante"), true);
});

test("CH7g · Fulgore ricontrolla la posizione prima della spesa e non duplica il danno",async()=>{
  meta("aria").initiativeCard.characterBuild=[{classId:"chierico",level:6,subclassId:"chierico-dominio-della-luce"}];
  const actionId="breath:chierico-dominio-della-luce-incanalare-divinita-fulgore-dell-alba";
  const presentation=await runtime.getPcAttackPresentation("aria",actionId);
  const request={sourceId:"aria",actionId,expectedAction:presentation.action,sceneIdentity:presentation.sceneIdentity,
    members:[{targetId:"ghoul",outcome:"failed"}],componentAmounts:{c1:12},attackInstanceId:"fulgore"};
  sceneItems[1].position.x=1200;
  await assert.rejects(()=>runtime.executePcAttackArea(request),/9 m/);
  assert.equal(meta("ghoul").hp,30);
  assert.equal(meta("aria").classFeatureState,undefined);
  sceneItems[1].position.x=500;
  await runtime.executePcAttackArea(request);
  sceneItems[1].position.x=1200;
  assert.ok((await runtime.executePcAttackArea(request)).duplicate);
  assert.equal(meta("ghoul").hp,18);
  assert.equal(meta("aria").classFeatureState.resources["chierico-incanalare-divinita-usi"].current,1);
});

test("MG5d · conferma di Rombo di Tuono, controllo sul Mago corrente e annullamento",async()=>{
  const card=meta("aria").initiativeCard;
  Object.assign(card,{characterBuild:[{classId:"mago",level:6,subclassId:"mago-scuola-di-invocazione"}],
    quickActions:[{id:"cantrip",label:"Trucchetto",kind:"attack",source:{kind:"cantrip"}}]});
  sceneItems.push({id:"imp",name:"Imp",type:"IMAGE",layer:"CHARACTER",position:{x:60,y:120},
    metadata:{[META_KEY]:{hp:10,hpMax:10,inInitiative:true}}});
  const pool="mago-interdizione-arcana-pf";
  Object.assign(meta("imp"),{initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level:8}],abilityModifiers:{int:4}},
    classFeatureState:{resources:{[pool]:{current:3,maximum:20}}}});
  const p=await runtime.getPcAttackPresentation("aria","cantrip");
  const req={sourceId:"aria",actionId:"cantrip",spellId:"xanathar-rombo-di-tuono",expectedAction:p.action,
    sceneIdentity:p.sceneIdentity,members:[{targetId:"ghoul",outcome:"passed"},{targetId:"imp",outcome:"passed",sculpted:true}],
    componentAmounts:{c1:11},expectedDefenses:{ghoul:[],imp:[]},attackInstanceId:"thunder"};
  card.characterBuild[0].subclassId="mago-scuola-di-divinazione";
  await assert.rejects(runtime.executePcAttackArea(req),/Plasmare/);
  card.characterBuild[0].subclassId="mago-scuola-di-invocazione";
  await runtime.executePcAttackArea(req);
  assert.deepEqual([meta("ghoul").hp,meta("imp").hp],[25,10]);
  assert.equal(meta("imp").classFeatureState.resources[pool].current,3);
  await history.undoHistoryThrough((await attackEntry()).id,{sceneEpoch:currentSceneEpoch()});
  assert.deepEqual([meta("ghoul").hp,meta("imp").hp],[30,10]);
});

test("an area cantrip: the creatures near the caster proposed from the map; one History entry for all of them; one Undo", async () => {
  const { buildCombatLogPresentation } = await import("../src/combatLogPresentationCore.js");
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "mago", level: 5 }], spellSaveDC: 14,
    quickActions: [sword, { id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip" } }] });
  sceneItems.push(
    { id: "imp", name: "Imp", type: "IMAGE", layer: "CHARACTER", position: { x: 60, y: 120 }, metadata: { [META_KEY]: { hp: 10, hpMax: 10, inInitiative: true } } },
    { id: "far", name: "Lontano", type: "IMAGE", layer: "CHARACTER", position: { x: 1000, y: 1000 }, metadata: { [META_KEY]: { hp: 10, hpMax: 10, inInitiative: true } } });
  assert.deepEqual(await runtime.getPcAttackNearby({ sourceId: "aria", centerId: "aria", radiusFeet: 5 }), ["ghoul", "imp"]);
  assert.deepEqual(await runtime.getPcAttackNearby({ sourceId: "aria", centerId: "imp", radiusFeet: 10 }), ["aria", "ghoul"]);
  const presentation = await runtime.getPcAttackPresentation("aria", "cantrip");
  const request = { sourceId: "aria", actionId: "cantrip", spellId: "tasha-turbine-di-spade", expectedAction: presentation.action,
    sceneIdentity: presentation.sceneIdentity, members: [{ targetId: "ghoul", outcome: "failed" }, { targetId: "imp", outcome: "passed" }],
    componentAmounts: { c1: 7 }, expectedDefenses: { ghoul: [], imp: [] }, attackInstanceId: "whirl" };
  const result = await runtime.executePcAttackArea(request);
  assert.deepEqual([meta("ghoul").hp, meta("imp").hp, meta("far").hp], [23, 10, 10]);
  assert.deepEqual(result.rows.map((row) => [row.id, row.outcome, row.damage, row.before, row.after]),
    [["ghoul", "failed", 7, 30, 23], ["imp", "passed", 0, 10, 10]]);
  assert.equal(result.undoAvailable, true);
  assert.deepEqual(posted, [7, 0].filter((amount) => amount > 0), "projections only for the creatures whose HP changed");
  const again = await runtime.executePcAttackArea(request);
  assert.equal(again.duplicate, true);
  await tick();
  assert.deepEqual(visuals.map(({ spellId, targetIds, persistent }) => [spellId, targetIds, persistent]), [["tasha-turbine-di-spade", ["ghoul"], false]],
    "the area cantrip is offered to the renderer once, with the creatures it reached (not the Imp, who saved and took nothing); a retry sends nothing");
  assert.equal(meta("ghoul").hp, 23);
  const entries = (await history.getHistoryEntries()).filter((entry) => entry.kind === "pc-attack");
  assert.equal(entries.length, 1);
  const event = combatEventFromHistoryEntryV3(entries[0]);
  assert.equal(event.category, "attack");
  const details = buildCombatLogPresentation(null, [event]).events[0].details.flatMap((section) => section.lines).join(" | ");
  assert.match(details, /Area: 2 creature entro 1,5 m/);
  assert.match(details, /Imp: Superato/);
  await history.undoHistoryThrough(entries[0].id, { sceneEpoch: currentSceneEpoch() });
  assert.deepEqual([meta("ghoul").hp, meta("imp").hp], [30, 10]);
  assert.equal(Object.hasOwn(meta("aria"), "pcAttackState"), false);
  await assert.rejects(() => runtime.executePcAttackArea({ ...request, attackInstanceId: "whirl-2", members: [{ targetId: "gone", outcome: "failed" }] }),
    /non è più presente/);
});

function paladinWithSlots(resources = null) {
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "paladino", level: 5 }], classFeaturesConfigured: true,
    enabledClassFeatureIds: ["paladino-punizione-divina"] });
  if (resources) meta("aria").classFeatureState = { version: 1, resources, instances: [] };
}
const slots = () => meta("aria").classFeatureState?.resources || {};

test("Divine Smite spends its slot in the attack's command; one Undo gives back the damage and the slot", async () => {
  paladinWithSlots();
  await attack({ attackInstanceId: "smite-slot", riders: [{ id: "paladino-punizione-divina", type: "radiant", amount: 9, slotLevel: 2 }] });
  assert.equal(slots()["spell-slot-2"].current, 1);
  const entry = await attackEntry();
  assert.equal(entry.payload.causality.riders[0].slotTracked, true);
  await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(meta("ghoul").hp, 30);
  assert.equal(slots()["spell-slot-2"]?.current ?? 2, 2);
});

test("Divine Smite without a slot left is refused, unless the GM confirms the attack without one", async () => {
  paladinWithSlots({ "spell-slot-1": { current: 0, maximum: 4 } });
  const riders = [{ id: "paladino-punizione-divina", type: "radiant", amount: 9, slotLevel: 1 }];
  await assert.rejects(attack({ attackInstanceId: "smite-empty", riders }), /Nessuno slot di 1° livello disponibile/);
  assert.equal(meta("ghoul").hp, 30, "nothing was written");
  await attack({ attackInstanceId: "smite-confirmed", riders, castWithoutSlot: true });
  assert.equal(meta("ghoul").hp, 4);
  assert.equal(slots()["spell-slot-1"].current, 0);
  assert.equal((await attackEntry()).payload.causality.riders[0].slotTracked, false);
});

test("Eldritch Smite spends a Pact Magic slot", async () => {
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "warlock", level: 5 }], classFeaturesConfigured: true,
    enabledClassFeatureIds: ["warlock-suppliche-occulte-punizione-occulta"] });
  await attack({ attackInstanceId: "eldritch-slot", componentAmounts: { c1: 5, c2: 0 },
    riders: [{ id: "warlock-suppliche-occulte-punizione-occulta", type: "force", amount: 18, slotLevel: 3 }] });
  assert.equal(slots()["spell-slot-pact"].current, 1);
});

test("a smite with an activation that writes the class-feature state spends its slot in that same write", async () => {
  runtime = createPcAttackRuntime({ api: sdk, emitVisual: async () => ({ sent: false }), postDamage: async () => [], postTempHp: async () => {} });
  const ISPIRATRICE = "paladino-giuramento-di-gloria-incanalare-divinita-punizione-ispiratrice";
  Object.assign(meta("aria").initiativeCard, { characterBuild: [{ classId: "paladino", level: 7, subclassId: "paladino-giuramento-di-gloria" }],
    abilityModifiers: { str: 4, dex: 0, con: 2, int: 0, wis: 1, cha: 3 }, classFeaturesConfigured: true,
    enabledClassFeatureIds: ["paladino-punizione-divina", ISPIRATRICE] });
  await attack({ attackInstanceId: "inspire-slot", riders: [{ id: "paladino-punizione-divina", type: "radiant", amount: 9, slotLevel: 2 }],
    activations: [{ id: ISPIRATRICE, amount: 12, tempHp: [{ targetId: "aria", amount: 5 }] }] });
  const resources = slots();
  assert.equal(resources["spell-slot-2"].current, 2, "paladin 7 has three 2nd-level slots");
  assert.equal(resources["paladino-incanalare-divinita-usi"].current, 0, "and the Channel Divinity use");
  await history.undoHistoryThrough((await attackEntry()).id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(slots()["spell-slot-2"]?.current ?? 3, 3);
});

// Lotto L4: leveled attack spells. The first registration of a cast spends its slot in its command; the next rays and
// Vampiric Touch's touches spend nothing.
const attackSpells = { id: "wizard-spells", label: "Incantesimi d'attacco", kind: "attack", source: { kind: "spell" } };
function wizardWithSpells(extra = {}) {
  Object.assign(meta("aria").initiativeCard, { quickActions: [attackSpells], characterBuild: [{ classId: "mago", level: 5 }] });
  Object.assign(meta("aria"), extra);
}
async function castSpell(spellId, decisions = {}) {
  const presentation = await runtime.getPcAttackPresentation("aria", "wizard-spells");
  return runtime.executePcAttack({ sourceId: "aria", actionId: "wizard-spells", targetId: "ghoul", sceneIdentity: presentation.sceneIdentity,
    expectedAction: presentation.action, expectedDefenses: {}, outcome: "hit", spellId, componentAmounts: { c1: 6 }, ...decisions });
}

test("Scorching Ray: three rays, one slot spent with the first; one Undo of the first gives back the slot", async () => {
  wizardWithSpells();
  const spellCast = { castId: "rays", slotLevel: 2 };
  const first = await castSpell("scorching-ray", { attackInstanceId: "ray-1", spellCast });
  assert.equal(first.spell.slotSpent, "slot di 2° livello");
  assert.equal(slots()["spell-slot-2"].current, 2, "wizard 5 has three 2nd-level slots");
  const undoFirst = (await attackEntry()).id;
  await history.undoHistoryThrough(undoFirst, { sceneEpoch: currentSceneEpoch() });
  assert.equal(slots()["spell-slot-2"]?.current ?? 3, 3);
  assert.equal(meta("aria").pcAttackState?.spellCast, undefined, "the cast is closed with its first ray");
  await castSpell("scorching-ray", { attackInstanceId: "ray-1b", spellCast });
  await castSpell("scorching-ray", { attackInstanceId: "ray-2", spellCast });
  const third = await castSpell("scorching-ray", { attackInstanceId: "ray-3", spellCast, outcome: "miss", componentAmounts: {} });
  assert.deepEqual([third.spell.index, third.spell.total, third.spell.firstOfCast], [3, 3, false]);
  assert.equal(slots()["spell-slot-2"].current, 2, "only the first ray spent a slot");
  assert.equal(meta("ghoul").hp, 18);
  // Lot DM1 of docs/STUDIO_GIOCO_ONLINE.md: the cast stays, complete, until «Nuovo lancio»; a fourth ray is refused.
  assert.equal(meta("aria").pcAttackState.spellCast.complete, true);
  await assert.rejects(castSpell("scorching-ray", { attackInstanceId: "ray-4", spellCast }), /lancio completo \(3\/3\)/u);
  assert.equal(slots()["spell-slot-2"].current, 2, "no slot spent by the refused ray");
});

test("a spell without a slot left is refused, unless the GM confirms the cast without one", async () => {
  wizardWithSpells({ classFeatureState: { version: 1, resources: { "spell-slot-1": { current: 0, maximum: 4 } }, instances: [] } });
  await assert.rejects(castSpell("inflict-wounds", { attackInstanceId: "iw-empty", spellCast: { castId: "iw", slotLevel: 1 } }),
    /Nessuno slot di 1° livello disponibile/);
  assert.equal(meta("ghoul").hp, 30);
  const result = await castSpell("inflict-wounds", { attackInstanceId: "iw-free", spellCast: { castId: "iw", slotLevel: 1 }, castWithoutSlot: true });
  assert.equal(result.spell.slotTracked, false);
  assert.equal(meta("ghoul").hp, 24);
});

test("Vampiric Touch heals the caster in the touch's command; one Undo restores both creatures", async () => {
  const healed = [];
  runtime = createPcAttackRuntime({ api: sdk, emitVisual: async (event) => visuals.push(event), postDamage: async () => [],
    postTempHp: async ({ rows }) => { healed.push(...rows.map((row) => [row.item.id, row.change.afterHP])); } });
  wizardWithSpells({ hp: 20, "com.thebigpicture.initiative/concentration": {
    "tocco del vampiro": { spellId: "vampiric-touch", instanceId: "vt", targets: [], castContext: { slotLevel: 3 } } } });
  const result = await castSpell("vampiric-touch", { attackInstanceId: "vt-1", componentAmounts: { c1: 11 }, spellCast: {} });
  assert.deepEqual([meta("ghoul").hp, meta("aria").hp], [19, 25]);
  assert.deepEqual(result.spell.casterHeal, { amount: 5, before: 20, after: 25 });
  assert.deepEqual(healed, [["aria", 25]], "the caster's HP bar, text and memory follow");
  assert.equal(visuals.length, 1);
  assert.equal(visuals[0].facts?.cue, "touch");
  assert.deepEqual(visuals[0].facts?.damaged, ["ghoul"]);
  assert.deepEqual(visuals[0].facts?.healed, ["aria"]);
  assert.equal(visuals[0].persistent, false);
  assert.equal(slots()["spell-slot-3"], undefined, "no slot spent by the touch");
  await history.undoHistoryThrough((await attackEntry()).id, { sceneEpoch: currentSceneEpoch() });
  assert.deepEqual([meta("ghoul").hp, meta("aria").hp], [30, 20]);
});

// CAP-LINK: Invisibility ends when its bearer attacks, in the attack's command; one Undo makes the bearer invisible again.
test("an invisible attacker loses Invisibility with the attack; one Undo gives it back", async () => {
  Object.assign(meta("aria"), {
    conditions: { version: 2, instances: [{ id: "inv-pill", condition: "Invisibile", active: true, targetId: "aria", parentEffectId: "inv-1", sourceId: "aria", type: "spell" }] },
    "com.thebigpicture.initiative/spells": [{ instanceId: "inv-1", spellId: "invisibility", name: "Invisibilità", source: "aria", turns: 600 }],
  });
  await attack({ attackInstanceId: "invisible-strike", outcome: "miss", componentAmounts: {} });
  const pills = () => (Array.isArray(meta("aria").conditions) ? meta("aria").conditions : meta("aria").conditions?.instances || []).map((entry) => entry.id);
  assert.deepEqual(pills(), []);
  const entry = await attackEntry();
  assert.equal(entry.payload.causality.linkEnds[0].spellId, "invisibility");
  await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  assert.deepEqual(pills(), ["inv-pill"]);
});

test("a critical hit on a PC at 0 HP: no HP change, two death save failures, one Undo", async () => {
  Object.assign(meta("ghoul"), { attitude: "pc", hp: 0,
    conditions: { version: 2, instances: [{ id: "ko", condition: "Privo di sensi", active: true, targetId: "ghoul", type: "hp-zero" }] } });
  await attack({ attackInstanceId: "coup-de-grace", outcome: "critical" });
  assert.equal(meta("ghoul").hp, 0);
  assert.deepEqual(meta("ghoul").deathSaves, { successes: 0, failures: 2 });
  await history.undoHistoryThrough((await attackEntry()).id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(meta("ghoul").deathSaves, undefined);
});

const reactionsOf = (id) => (meta(id).conditions?.instances || []).filter((instance) => instance.condition === "Reazione usata");

test("an attack off turn with the reaction: the attack and \"Reazione usata\" in one History entry; one Undo restores both", async () => {
  sceneMetadata["com.thebigpicture.initiative/state"] = { round: 2, order: ["aria", "ghoul"], current: 1 };
  const result = await attack({ attackInstanceId: "opportunity", useReaction: true });
  assert.deepEqual(result.reaction, { spent: true, alreadyUsed: false });
  assert.equal(meta("ghoul").hp, 13);
  assert.equal(reactionsOf("aria").length, 1);
  assert.equal(reactionsOf("aria")[0].expiry?.mode, "turn-start");
  assert.equal((await history.getHistoryEntries()).length, baselineCount + 1);
  const second = await attack({ attackInstanceId: "second", useReaction: true });
  assert.deepEqual(second.reaction, { spent: false, alreadyUsed: true });
  assert.equal(reactionsOf("aria").length, 1, "never marked twice");
  const entry = await attackEntry();
  await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(meta("ghoul").hp, 30);
  assert.equal(reactionsOf("aria").length, 0);
});

test("an attack on the actor's own turn, or off turn without the reaction asked for, marks nothing", async () => {
  const own = await attack({ attackInstanceId: "own-turn", useReaction: true });
  assert.equal(own.reaction, undefined, "Aria's own turn");
  assert.equal(reactionsOf("aria").length, 0);
  sceneMetadata["com.thebigpicture.initiative/state"] = { round: 2, order: ["aria", "ghoul"], current: 1 };
  const plain = await attack({ attackInstanceId: "held" });
  assert.equal(plain.reaction, undefined);
  assert.equal(reactionsOf("aria").length, 0);
});

// The release of a readied spell in the console (lot T6d of docs/STUDIO_AZIONI_DI_TURNO.md): the hold as the spell panel's
// «Prepara» writes it (lot T6b), then the attack off the caster's turn with the reaction.
const SPELLS = "com.thebigpicture.initiative/spells";
const CONCENTRATION = "com.thebigpicture.initiative/concentration";
async function holdSpell(spellId, slotLevel) {
  const { getSpellDefinition } = await import("../src/spells-srd.js");
  const { buildSpellApplicationIntent, buildSpellApplicationPlan } = await import("../src/spellApplicationPlanCore.js");
  const intent = buildSpellApplicationIntent({ spell: getSpellDefinition(spellId), enteredName: spellId, turns: 1, casterId: "aria",
    targetIds: ["aria"], castContext: { readied: true, phase: "prepare", ...(slotLevel ? { slotLevel } : {}) } });
  const plan = buildSpellApplicationPlan({ intent, instanceId: `hold:${spellId}`, appliedAt: { round: 2, actorId: "aria", phase: "turn", turnKey: "2:0:aria" },
    casterName: "Aria" });
  const result = await effects.runEffectsMutation(plan.operations, { kind: "spell", label: plan.historyLabel, targetIds: ["aria"],
    history: { kind: "spell", label: plan.historyLabel } });
  assert.equal(result.status, "applied", JSON.stringify(result));
  sceneMetadata["com.thebigpicture.initiative/state"] = { round: 2, order: ["aria", "ghoul"], current: 1 };
  return `hold:${spellId}`;
}
const pillsOf = (id) => (meta(id).conditions?.instances || []).filter((instance) => instance.active !== false).map((instance) => instance.condition).sort();

const transpositionPool="mago-scuola-di-evocazione-trasposizione-benevola-usi";
function conjurerWithSpell(id) {
  wizardWithSpells({classFeatureState:{resources:{[transpositionPool]:{current:0}}}});
  Object.assign(meta("aria").initiativeCard,{characterBuild:[{classId:"mago",level:10,subclassId:"mago-scuola-di-evocazione"}],spellbook:{spellIds:[id]}});
}
test("MG5j · Colpo del Vento d’Acciaio ricarica al lancio anche se manca, Annulla restituisce la spesa",async()=>{
  const id="xanathar-colpo-del-vento-dacciaio";
  conjurerWithSpell(id);
  await castSpell(id,{attackInstanceId:"steel-1",outcome:"miss",componentAmounts:{},spellCast:{castId:"steel",slotLevel:5}});
  assert.equal(slots()[transpositionPool].current,1);
  assert.equal(slots()["spell-slot-5"].current,1);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(slots()[transpositionPool].current,0);
  assert.equal(slots()["spell-slot-5"]?.current ?? 2,2);
});
test("MG5j · un rilascio dopo aver speso la Trasposizione non la restituisce",async()=>{
  const id="xanathar-colpo-del-vento-dacciaio";
  conjurerWithSpell(id);
  await holdSpell(id,5);
  const result=await castSpell(id,{attackInstanceId:"release-steel",outcome:"miss",componentAmounts:{},
    useReaction:true,spellCast:{castId:"release",slotLevel:5}});
  assert.equal(result.readiedRelease.spellId,id);
  assert.equal(slots()[transpositionPool].current,0);
});
test("MG5j · la ricarica di Ragnatela precede il rilascio, Annulla rimuove anche la ricarica",async()=>{
  conjurerWithSpell("web");
  const presentation=await runtime.getPcAttackPresentation("aria","");
  await runtime.executePcReadiedSpell({sourceId:"aria",spellId:"web",slotLevel:2,
    attackInstanceId:"hold-web",sceneIdentity:presentation.sceneIdentity});
  assert.equal(slots()[transpositionPool].current,1);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(slots()[transpositionPool].current,0);
});

test("a readied Scorching Ray released off turn: no slot, the hold ends with the first ray and the reaction; the next rays go on; one Undo each", async () => {
  meta("aria").initiativeCard = { characterBuild: [{ classId: "mago", level: 5 }], spellbook: { spellIds: ["scorching-ray"] } };
  const holdId = await holdSpell("scorching-ray", 3);
  assert.deepEqual(pillsOf("aria"), ["Azione preparata"]);
  const before = (await history.getHistoryEntries()).length;
  const presentation = await runtime.getPcAttackPresentation("aria", "book-attack:spell");
  const ray = (attackInstanceId, amount) => runtime.executePcAttack({ sourceId: "aria", actionId: "book-attack:spell", spellId: "scorching-ray",
    targetId: "ghoul", sceneIdentity: presentation.sceneIdentity, expectedAction: presentation.action, expectedDefenses: {}, outcome: "hit",
    componentAmounts: { c1: amount }, spellCast: { castId: "rays-1", slotLevel: 2 }, useReaction: true, attackInstanceId });
  const first = await ray("ray-a", 7);
  assert.equal(meta("ghoul").hp, 23);
  assert.deepEqual([first.spell.slotLevel, first.spell.index, first.spell.total, first.spell.slotSpent], [3, 1, 4, undefined],
    "the hold's slot, not the one asked for: four rays at the 3rd level, none spent");
  assert.deepEqual([first.spell.readiedRelease, first.readiedRelease?.name], [{ instanceId: holdId }, "Raggio rovente"]);
  assert.equal(meta("aria").classFeatureState?.resources?.["spell-slot-3"]?.current ?? 2, 2, "no slot spent at the release");
  assert.deepEqual(first.reaction, { spent: true, alreadyUsed: false, readied: true });
  assert.deepEqual(pillsOf("aria"), ["Reazione usata"], "the hold's pill gone, the reaction spent");
  assert.deepEqual([(meta("aria")[SPELLS] || []).filter((entry) => entry.instanceId === holdId), meta("aria")[CONCENTRATION]], [[], {}]);
  const second = await ray("ray-b", 6);
  assert.equal(meta("ghoul").hp, 17);
  assert.deepEqual([second.spell.index, second.spell.total, second.spell.slotSpent, second.spell.readiedRelease, second.readiedRelease],
    [2, 4, undefined, undefined, undefined], "the next ray goes on as any cast's");
  const entries = await history.getHistoryEntries();
  assert.equal(entries.length, before + 2);
  await history.undoHistoryThrough(entries.at(-2).id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(meta("ghoul").hp, 30);
  assert.deepEqual(pillsOf("aria"), ["Azione preparata"], "Undo: the hold back, the reaction too");
  assert.deepEqual(Object.values(meta("aria")[CONCENTRATION] || {}).map((entry) => entry.instanceId), [holdId]);
});

test("a readied Fire Bolt released off turn ends its hold even on a miss; on the caster's own turn Fire Bolt is a plain cast", async () => {
  meta("aria").initiativeCard = { characterBuild: [{ classId: "mago", level: 5 }], spellbook: { spellIds: ["fire-bolt"] } };
  const holdId = await holdSpell("fire-bolt", null);
  const presentation = await runtime.getPcAttackPresentation("aria", "book-attack:cantrip");
  const bolt = (attackInstanceId, extra = {}) => runtime.executePcAttack({ sourceId: "aria", actionId: "book-attack:cantrip", spellId: "fire-bolt",
    targetId: "ghoul", sceneIdentity: presentation.sceneIdentity, expectedAction: presentation.action, expectedDefenses: {}, outcome: "miss",
    componentAmounts: {}, attackInstanceId, ...extra });
  sceneMetadata["com.thebigpicture.initiative/state"] = { round: 2, order: ["aria", "ghoul"], current: 0 };
  const own = await bolt("own-turn");
  assert.equal(own.readiedRelease, undefined, "Aria's own turn: no release");
  assert.deepEqual(pillsOf("aria"), ["Azione preparata"], "the hold stays");
  sceneMetadata["com.thebigpicture.initiative/state"] = { round: 2, order: ["aria", "ghoul"], current: 1 };
  const released = await bolt("released", { useReaction: true });
  assert.deepEqual(released.readiedRelease, { instanceId: holdId, spellId: "fire-bolt", name: "Dardo di fuoco" });
  assert.equal(meta("ghoul").hp, 30);
  assert.deepEqual(pillsOf("aria"), ["Reazione usata"]);
  assert.deepEqual(meta("aria")[CONCENTRATION], {});
});

// Preparare → Un incantesimo held straight from the console (after lot T6e): the hold, the slot and the other
// concentrations in one command; one Undo gives everything back.
test("Preparare → Un incantesimo from the console: Fireball held at the 3rd level, its slot spent, one Undo", async () => {
  meta("aria").initiativeCard = { characterBuild: [{ classId: "mago", level: 5 }], spellbook: { spellIds: ["fireball", "misty-step"] } };
  meta("aria").attitude = "pc";
  const presentation = await runtime.getPcAttackPresentation("aria", "");
  const prepare = (extra = {}) => runtime.executePcReadiedSpell({ sourceId: "aria", spellId: "fireball", slotLevel: 3,
    attackInstanceId: "ready-fireball", sceneIdentity: presentation.sceneIdentity, ...extra });
  const result = await prepare();
  assert.deepEqual([result.hold.name, result.hold.slotLevel, result.spent], ["Palla di fuoco", 3, "slot di 3° livello"]);
  assert.equal(meta("aria").classFeatureState.resources["spell-slot-3"].current, 1, "a 3rd-level slot spent");
  const pill = (meta("aria").conditions?.instances || []).find((instance) => instance.condition === "Azione preparata");
  assert.equal(pill.displayLabel, "Azione preparata · Palla di fuoco (3°)");
  assert.equal(pill.mechanics?.gmOnly, undefined, "a PC's hold is seen by all (P10)");
  const record = (meta("aria")[SPELLS] || []).find((entry) => entry.castContext?.readied === true);
  assert.deepEqual([record.spellId, record.castContext.phase, record.castContext.slotLevel], ["fireball", "prepare", 3]);
  assert.deepEqual(Object.values(meta("aria")[CONCENTRATION]).map((entry) => entry.instanceId), [record.instanceId]);
  const entry = (await history.getHistoryEntries()).at(-1);
  assert.equal(entry.label, "Preparazione: Palla di fuoco");
  assert.deepEqual((await prepare()).duplicate, true, "a retry with the same identity returns the stored result");
  await assert.rejects(runtime.executePcReadiedSpell({ sourceId: "aria", spellId: "fireball", slotLevel: 3, attackInstanceId: "again",
    sceneIdentity: presentation.sceneIdentity }), /Ha già un'azione preparata/u);
  await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(meta("aria").classFeatureState?.resources?.["spell-slot-3"]?.current ?? 2, 2, "Undo gives the slot back");
  assert.equal((meta("aria").conditions?.instances || []).some((instance) => instance.condition === "Azione preparata"), false);
  assert.deepEqual(meta("aria")[CONCENTRATION] || {}, {});
});

test("Preparare → Un incantesimo: only on the caster's turn, only a spell cast with 1 action; an enemy's hold stays the GM's", async () => {
  meta("aria").initiativeCard = { characterBuild: [{ classId: "mago", level: 5 }], spellbook: { spellIds: ["fireball", "misty-step", "fire-bolt"] } };
  const presentation = await runtime.getPcAttackPresentation("aria", "");
  const prepare = (spellId, extra = {}) => runtime.executePcReadiedSpell({ sourceId: "aria", spellId, attackInstanceId: `ready-${spellId}-${Math.random()}`,
    sceneIdentity: presentation.sceneIdentity, ...extra });
  await assert.rejects(prepare("misty-step"), /Si prepara solo un incantesimo da 1 azione/u, "a bonus action");
  sceneMetadata["com.thebigpicture.initiative/state"] = { round: 2, order: ["aria", "ghoul"], current: 1 };
  await assert.rejects(prepare("fire-bolt"), /Solo nel turno della creatura/u);
  sceneMetadata["com.thebigpicture.initiative/state"] = { round: 2, order: ["aria", "ghoul"], current: 0 };
  meta("aria").attitude = "enemy";
  const cantrip = await prepare("fire-bolt");
  assert.deepEqual([cantrip.hold.name, cantrip.hold.slotLevel, cantrip.spent], ["Dardo di fuoco", undefined, ""], "a cantrip: no slot (P11)");
  const pill = (meta("aria").conditions?.instances || []).find((instance) => instance.condition === "Azione preparata");
  assert.deepEqual([pill.displayLabel, pill.mechanics?.gmOnly], ["Azione preparata · Dardo di fuoco", true], "an enemy's hold: the GM's (P10)");
});

// Lot T4a of docs/STUDIO_AZIONI_DI_TURNO.md (decision A1): an action granted by a feature, from its card in Capacità:
// the Azioni tab's command with the feature's cost in it; one Undo gives everything back.
test("Passo del Vento: the Dash and its ki in one History entry; one Undo gives back both", async () => {
  meta("aria").initiativeCard = { characterBuild: [{ classId: "monaco", level: 2 }] };
  const presentation = await runtime.getPcAttackPresentation("aria", "");
  const result = await runtime.executePcTurnAction({ sourceId: "aria", kind: "dash", via: "monaco-ki-passo-del-vento",
    attackInstanceId: "wind-1", sceneIdentity: presentation.sceneIdentity });
  assert.deepEqual(result.turnAction.via, { featureId: "monaco-ki-passo-del-vento", name: "Passo del Vento", spent: "Punti Ki 1/2" });
  assert.equal(meta("aria").classFeatureState.resources["monaco-punti-ki"].current, 1);
  assert.equal(meta("aria").pcAttackState.turnActions.dashes, 1, "the movement panel's dash");
  const entry = (await history.getHistoryEntries()).at(-1);
  assert.equal(entry.label, "Aria: Scatto (Passo del Vento)");
  await assert.rejects(runtime.executePcTurnAction({ sourceId: "aria", kind: "hide", via: "monaco-ki-passo-del-vento",
    attackInstanceId: "wind-2", sceneIdentity: presentation.sceneIdentity }), /non dà questa azione/u);
  await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(meta("aria").classFeatureState?.resources?.["monaco-punti-ki"]?.current ?? 2, 2, "the ki back");
  assert.equal(meta("aria").pcAttackState?.turnActions?.dashes ?? 0, 0, "the dash gone");
});

test("Scarica di adrenalina: the Dash, its use and its temporary hit points in one entry; one Undo removes them", async () => {
  meta("aria").initiativeCard = { characterBuild: [{ classId: "guerriero", level: 4 }], species: { id: "orco-multiverso" } };
  const presentation = await runtime.getPcAttackPresentation("aria", "");
  const result = await runtime.executePcTurnAction({ sourceId: "aria", kind: "dash", via: "specie-orco-multiverso-scarica-di-adrenalina",
    attackInstanceId: "rush-1", sceneIdentity: presentation.sceneIdentity });
  assert.deepEqual(result.turnAction.via.tempHp, { amount: 2, after: 2 });
  assert.deepEqual([meta("aria").hp, meta("aria").hpMax, meta("aria").tempHp], [40, 40, 2], "PB 2, the HP untouched");
  const pool = Object.entries(meta("aria").classFeatureState.resources).find(([id]) => id.includes("adrenalina"));
  assert.equal(pool?.[1].current, 1, "one use of two spent");
  const entry = (await history.getHistoryEntries()).at(-1);
  assert.equal(entry.label, "Aria: Scatto (Scarica di adrenalina)");
  await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(meta("aria").tempHp ?? 0, 0, "the temporary hit points gone");
  assert.equal(meta("aria").classFeatureState?.resources?.[pool[0]]?.current ?? 2, 2, "the use back");
});

// Lot T4b (decision A2): a movement without opportunity attacks granted by a feature, in one command.
test("Schermagliatore in the ghoul's turn: «Movimento: no AdO» until that turn's end and the reaction, in one entry; one Undo", async () => {
  meta("aria").initiativeCard = { characterBuild: [{ classId: "ladro", level: 3, subclassId: "ladro-esploratore" }] };
  sceneMetadata["com.thebigpicture.initiative/state"] = { round: 2, order: ["aria", "ghoul"], current: 1 };
  const presentation = await runtime.getPcAttackPresentation("aria", "");
  const expectedScoutTurn={turn:"2:1",moverId:"ghoul",entryId:"ghoul"};
  await assert.rejects(runtime.executePcNoOpportunity({sourceId:"aria",via:"ladro-esploratore-schermagliatore",
    expectedScoutTurn:{...expectedScoutTurn,turn:"1:1"}}),/turno è cambiato/);
  const result = await runtime.executePcNoOpportunity({ sourceId: "aria", via: "ladro-esploratore-schermagliatore", targetIds: [], expectedScoutTurn,
    attackInstanceId: "skirmish-1", sceneIdentity: presentation.sceneIdentity });
  assert.deepEqual([result.turnAction.kind, result.turnAction.movers, result.turnAction.reaction], ["no-opportunity", ["Aria"], true]);
  const pills = (meta("aria").conditions?.instances || []).filter((instance) => instance.active !== false);
  const move = pills.find((instance) => instance.condition === "Movimento: no AdO");
  assert.deepEqual([move.expiry.mode, move.expiry.actorId], ["turn-end", "ghoul"], "until the end of the ghoul's turn");
  assert.ok(pills.some((instance) => instance.condition === "Reazione usata"));
  const entry = (await history.getHistoryEntries()).at(-1);
  assert.equal(entry.label, "Aria: Schermagliatore");
  await assert.rejects(runtime.executePcNoOpportunity({ sourceId: "aria", via: "ladro-esploratore-schermagliatore", targetIds: [],
    attackInstanceId: "skirmish-2", sceneIdentity: presentation.sceneIdentity }), /ha già usato la reazione/u);
  await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  assert.deepEqual((meta("aria").conditions?.instances || []).filter((instance) => instance.active !== false).map((instance) => instance.condition), []);
});

// Lot T4c (decision A3): a class pill «Invisibile» that ends on an attack goes in the attack's own command.
test("Cloak of Shadows ends with the attack, hit or miss, in its command; Psychic Veil stays on a miss", async () => {
  const pill = (featureId) => ({ version: 2, instances: [{ id: `invisible-${featureId}`, condition: "Invisibile", effectId: featureId,
    sourceId: "aria", targetId: "aria", active: true, expiry: { mode: "manual" }, createdAt: 1 }] });
  const pillsOf = () => (meta("aria").conditions?.instances || []).filter((instance) => instance.active !== false).map((instance) => instance.effectId);
  meta("aria").conditions = pill("chierico-dominio-dell-inganno-incanalare-divinita-manto-di-ombre");
  await attack({ outcome: "miss", componentAmounts: {} });
  assert.deepEqual(pillsOf(), [], "a miss ends it too");
  const entry = await attackEntry();
  await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  assert.deepEqual(pillsOf(), ["chierico-dominio-dell-inganno-incanalare-divinita-manto-di-ombre"], "Undo brings it back");
  meta("aria").conditions = pill("ladro-lama-spirituale-velo-psichico");
  await attack({ outcome: "miss", componentAmounts: {}, attackInstanceId: "veil-miss" });
  assert.deepEqual(pillsOf(), ["ladro-lama-spirituale-velo-psichico"], "no damage: the veil stays");
  await attack({ attackInstanceId: "veil-hit" });
  assert.deepEqual(pillsOf(), [], "damage dealt: the veil ends");
});

test("BA5c · Ritorsione entro 1,5 m anche nel proprio turno, una sola reazione e Annulla",async()=>{
  const card=meta("aria").initiativeCard;
  card.characterBuild=[{classId:"barbaro",level:14,subclassId:"barbaro-cammino-del-berserker"}];
  const counter=(attackInstanceId,params={})=>attack({attackInstanceId,monkMode:"retaliation",...params});
  sceneItems[1].position.x=500;
  await assert.rejects(counter("far"),/1,5 m/);
  assert.equal(meta("ghoul").hp,30);
  assert.equal(reactionsOf("aria").length,0);
  sceneItems[1].position.x=40;
  const first=await counter("own");
  assert.ok(first.reaction?.spent);
  assert.equal(meta("ghoul").hp,13);
  assert.equal(reactionsOf("aria").length,1);
  await assert.rejects(counter("second"),/reazione/i);
  await history.undoHistoryThrough((await attackEntry()).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(reactionsOf("aria").length,0);
  assert.equal(meta("ghoul").hp,30);
  sceneMetadata["com.thebigpicture.initiative/state"].current=1;
  meta("aria").initiativeCard.quickActions=[{...sword,range:"ranged"}];
  await assert.rejects(counter("bow"),/mischia/);
  meta("aria").initiativeCard.quickActions=[sword];
  const missed=await counter("enemy",{outcome:"miss",componentAmounts:{},useReaction:true});
  assert.ok(missed.reaction?.spent);
  assert.equal(reactionsOf("aria").length,1);
  assert.equal(meta("ghoul").hp,30);
});

test("L9d · Distanza tra creature riletta al colpo, Annulla ripristina i due bersagli e il pegno",async()=>{
  const rogue=meta("aria");
  rogue.initiativeCard.characterBuild=[{classId:"ladro",level:17,subclassId:"ladro-fantasma"}];
  rogue.initiativeCard.quickActions=[{...sword,label:"Stocco"}];
  rogue.phantomTrinkets=[{id:"soul",spirit:"Eco",carried:true}];
  sceneItems.push({...clone(sceneItems[1]),id:"imp",name:"Imp",position:{x:640,y:20}});
  const presentation=await runtime.getPcAttackPresentation("aria","holy-sword");
  const hit=attackInstanceId=>runtime.executePcAttack({sourceId:"aria",actionId:"holy-sword",targetId:"ghoul",
    sceneIdentity:presentation.sceneIdentity,expectedAction:presentation.action,expectedDefenses:{},expectedSecondaryDefenses:{},
    outcome:"hit",componentAmounts:{c1:3,c2:2},attackInstanceId,
    riders:[{id:"ladro-attacco-furtivo",type:"slashing",amount:10}],
    activations:[{id:"ladro-fantasma-lamenti-dalla-tomba",type:"necrotic",amount:7,secondaryTargetId:"imp",alsoFirst:true,trinketId:"soul"}]});
  const snapshot=()=>[meta("ghoul").hp,meta("imp").hp,meta("aria").phantomTrinkets.length];
  sceneItems[2].position.x+=100;
  await assert.rejects(hit("far"),/9 m/);
  assert.deepEqual(snapshot(),[30,30,1]);
  sceneItems[2].position.x-=100;
  await hit("near");
  assert.deepEqual(snapshot(),[8,23,0]);
  await history.undoHistoryThrough((await attackEntry()).id,{sceneEpoch:currentSceneEpoch()});
  assert.deepEqual(snapshot(),[30,30,1]);
});

test("L9i · Lame Psichiche in mischia e da lancio, seconda lama anche dopo un mancato",async()=>{
  const base="ladro-lama-spirituale-lame-psichiche";
  const card=meta("aria").initiativeCard;
  card.abilityModifiers={str:1,dex:4};
  card.characterBuild=[{classId:"ladro",level:9,subclassId:"ladro-lama-spirituale"}];
  const show=id=>runtime.getPcAttackPresentation("aria",base+"-"+id);
  const blade=await show("melee");
  assert.equal(blade.action.attackBonus,8);
  assert.equal(blade.action.magical,true);
  assert.equal(blade.action.sneakWeapon,"finesse");
  assert.deepEqual([blade.action.components[0].formula,blade.action.components[0].type],["1d6+4","psychic"]);
  const hit=(view,options)=>runtime.executePcAttack({sourceId:"aria",actionId:view.action.id,targetId:"ghoul",
    sceneIdentity:view.sceneIdentity,expectedAction:view.action,expectedDefenses:{},outcome:"miss",componentAmounts:{},...options});
  assert.ok(!(await show("bonus-melee")).picker.some(entry=>entry.actionId===base+"-bonus-melee"));
  await assert.rejects(hit(blade,{monkMode:"attack",useReaction:true}));
  sceneItems[1].position.x=1600;
  const thrown=await show("ranged");
  await assert.rejects(hit(thrown,{monkMode:"attack"}),/18 m/);
  sceneItems[1].position.x=700;
  await assert.rejects(hit(blade,{monkMode:"attack"}),/1,5 m/);
  await hit(thrown,{monkMode:"attack",attackInstanceId:"blade-one"});
  const bonus=await show("bonus-ranged");
  assert.equal(bonus.action.components[0].formula,"1d4+4");
  await hit(bonus,{monkMode:"blade",attackInstanceId:"blade-two",outcome:"hit",componentAmounts:{c1:6},
    riders:[{id:"ladro-attacco-furtivo",type:"psychic",amount:10}]});
  assert.equal(meta("ghoul").hp,14);
  assert.equal(meta("aria").pcAttackState.monkTurn.bonus,"blade");
  assert.ok(!(await show("bonus-ranged")).picker.some(entry=>entry.actionId===base+"-bonus-ranged"));
  await assert.rejects(hit(bonus,{monkMode:"blade",attackInstanceId:"stale-blade"}),/Lama Psichica/);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("ghoul").hp,30);
  assert.ok((await show("bonus-melee")).action);
  sceneMetadata["com.thebigpicture.initiative/state"].current=1;
  assert.ok(!(await show("bonus-melee")).picker.some(entry=>entry.actionId===base+"-bonus-melee"));
  await assert.rejects(hit(thrown,{monkMode:"attack"}),/turno/);
});

test("R5a · Devastatore dell’Orda dopo un mancato, due distanze e un solo uso annullabile",async()=>{
  const card=meta("aria").initiativeCard;
  card.characterBuild=[{classId:"ranger",level:3,subclassId:"ranger-cacciatore"}];
  card.classFeaturesConfigured=true;
  card.enabledClassFeatureIds=["ranger-cacciatore-preda-del-cacciatore-devastatore-dell-orda"];
  sceneItems.push({...clone(sceneItems[1]),id:"imp",name:"Imp",position:{x:800,y:20}});
  const extra=(id,options={})=>attack({attackInstanceId:id,monkMode:"horde",targetId:"imp",...options});
  await assert.rejects(extra("empty"),/stessa arma/);
  await attack({attackInstanceId:"first",monkMode:"attack",outcome:"miss",componentAmounts:{}});
  await assert.rejects(extra("same",{targetId:"ghoul"}),/diverso/);
  await assert.rejects(extra("far"),/1,5 m/);
  sceneItems[1].position.x=740;
  await assert.rejects(extra("reach"),/portata/);
  assert.equal(meta("imp").hp,30);
  sceneItems[1].position.x=40;
  sceneItems[2].position.x=70;
  await extra("second");
  assert.equal(meta("imp").hp,13);
  assert.equal(meta("aria").pcAttackState.monkTurn.attacks,1);
  assert.ok(meta("aria").pcAttackState.monkTurn.horde);
  await assert.rejects(extra("again",{targetId:"ghoul"}),/già/);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("imp").hp,30);
  assert.ok(!meta("aria").pcAttackState.monkTurn.horde);
  sceneMetadata["com.thebigpicture.initiative/state"].current=1;
  await assert.rejects(extra("other"),/turno/);
});

test("R5b · Uccisore di Giganti richiede taglia Grande o superiore, portata e reazione anche nel proprio turno",async()=>{
  Object.assign(meta("aria").initiativeCard,{characterBuild:[{classId:"ranger",level:3,subclassId:"ranger-cacciatore"}],
    classFeaturesConfigured:true,enabledClassFeatureIds:["ranger-cacciatore-preda-del-cacciatore-uccisore-di-giganti"]});
  const counter=(attackInstanceId,params={})=>attack({attackInstanceId,monkMode:"giant-killer",...params});
  meta("ghoul").initiativeCard={monster:{tokenSize:"medium"}};
  await assert.rejects(counter("small"),/Grande/);
  meta("ghoul").initiativeCard.monster.tokenSize="large";
  sceneItems[1].position.x=500;
  await assert.rejects(counter("far"),/1,5 m/);
  sceneItems[1].position.x=40;
  assert.ok((await counter("own")).reaction.spent);
  assert.equal(meta("ghoul").hp,13);
  assert.equal(reactionsOf("aria").length,1);
  await assert.rejects(counter("second"),/reazione/i);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(reactionsOf("aria").length,0);
  assert.equal(meta("ghoul").hp,30);
  sceneMetadata["com.thebigpicture.initiative/state"].current=1;
  delete meta("ghoul").initiativeCard;
  const missed=await counter("enemy",{outcome:"miss",componentAmounts:{},useReaction:true});
  assert.ok(missed.reaction.spent);
  assert.equal(reactionsOf("aria").length,1);
  assert.equal(meta("ghoul").hp,30);
});

test("R5c · Difesa dal Multiattacco solo dopo un colpo, contro la stessa creatura, senza cumulo e con Annulla",async()=>{
  const {naturalOutcome,pcAttackTargetFacts}=await import("../src/pcAttackTargetFactsCore.js");
  meta("ghoul").initiativeCard={armorClass:15,characterBuild:[{classId:"ranger",level:7,subclassId:"ranger-cacciatore"}],
    classFeaturesConfigured:true,enabledClassFeatureIds:["ranger-cacciatore-tattiche-difensive-difesa-dal-multiattacco"]};
  const check=(attackerId="aria")=>naturalOutcome(10,{targetItem:sceneItems[1],attackerId,attackBonus:5});
  const facts=()=>pcAttackTargetFacts({targetItem:sceneItems[1],attackerId:"aria",rollsToHit:true,attackBonus:5});
  assert.equal(check(),"hit");
  await attack({attackInstanceId:"missed",outcome:"miss",componentAmounts:{}});
  assert.equal(check(),"hit");
  await attack({attackInstanceId:"first",componentAmounts:{c1:0,c2:0}});
  assert.equal(check(),"miss");
  assert.equal(check("alt"),"hit");
  assert.equal(facts().main,"CA 19");
  await attack({attackInstanceId:"second",outcome:"critical"});
  assert.equal(facts().main,"CA 19");
  const defenses=()=>meta("ghoul").conditions?.instances?.filter(p=>p.mechanics?.hunterDefense) || [];
  assert.equal(defenses().length,1);
  assert.equal(defenses()[0].expiry.mode,"turn-end");
  const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  await undo();
  assert.equal(check(),"miss");
  await undo();
  assert.equal(check(),"hit");
  assert.equal(defenses().length,0);
});

function hunterMulti(variant,range) {
  const parent="ranger-cacciatore-multiattacco";
  const card=meta("aria").initiativeCard;
  Object.assign(card,{characterBuild:[{classId:"ranger",level:11,subclassId:"ranger-cacciatore"}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[parent,parent+"-"+variant],
    quickActions:[{...sword,range,...(range==="ranged"?{rangeFeet:{normal:30,long:90}}:{})}]});
  sceneItems.push({...clone(sceneItems[1]),id:"imp",name:"Imp",position:{x:120,y:20}});
}
test("R5e · Attacco Turbinante vincola distanza, azione e bersagli distinti, inclusi i mancati",async()=>{
  hunterMulti("attacco-turbinante","melee");
  const visuals=[];
  runtime=createPcAttackRuntime({api:sdk,emitVisual:async()=>({sent:false}),postDamage:async()=>[],emitFeature:async event=>visuals.push(event)});
  const spin=(id,extra={})=>attack({attackInstanceId:id,monkMode:"whirlwind",...extra});
  await spin("first",{outcome:"miss",componentAmounts:{}});
  await assert.rejects(spin("same"),/già/);
  await assert.rejects(attack({attackInstanceId:"ordinary",monkMode:"attack"}),/conclusa/);
  sceneItems[2].position.x=500;
  await assert.rejects(spin("far",{targetId:"imp"}),/1,5 m/);
  sceneItems[2].position.x=80;
  await spin("second",{targetId:"imp"});
  assert.deepEqual(visuals.map(v=>[v.featureId,v.targetIds]),[["ranger-cacciatore-multiattacco-attacco-turbinante",["imp"]]]);
  assert.equal(meta("imp").hp,13);
  assert.equal(meta("ghoul").hp,30);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("imp").hp,30);
  await spin("again",{targetId:"imp"});
});
test("R5e · Raffica conserva il centro in gittata, controlla il raggio e rifiuta i duplicati",async()=>{
  hunterMulti("raffica","ranged");
  const volley=(id,extra={})=>attack({attackInstanceId:id,monkMode:"volley",...extra});
  await assert.rejects(volley("no-position"),/centro/);
  await assert.rejects(volley("far",{volleyCenter:{x:2500,y:0}}),/gittata/);
  await volley("first",{volleyCenter:{x:100,y:50}});
  await assert.rejects(volley("same"),/già/);
  sceneItems[2].position.x=600;
  await assert.rejects(volley("outside",{targetId:"imp"}),/3 m/);
  await assert.rejects(volley("changed",{targetId:"imp",volleyCenter:{x:600,y:50}}),/centro/);
  sceneItems[2].position.x=180;
  await volley("next",{targetId:"imp"});
  assert.equal(meta("imp").hp,13);
  assert.equal(meta("ghoul").hp,13);
  sceneMetadata["com.thebigpicture.initiative/state"].round++;
  await assert.rejects(volley("new-round"),/centro/);
});

test("R8i · Contrattacco solo contro la preda, prima del TS, reazione anche su un mancato e Annulla",async()=>{
  const {SLAYER,PREY}=await import("../src/rangerHorizon.js");
  const card=meta("aria").initiativeCard;
  card.characterBuild=[{classId:"ranger",level:14,subclassId:SLAYER}];
  const mark={featureId:PREY,instanceId:"mark",targetIds:["ghoul"],active:true};
  meta("aria").classFeatureState={instances:[mark]};
  const counter=(attackInstanceId,params={})=>attack({attackInstanceId,monkMode:"slayer-counter",...params});
  await assert.rejects(counter("low"),/Preda|preda/);
  card.characterBuild[0].level=15;
  mark.targetIds=["other"];
  await assert.rejects(counter("other"),/preda/i);
  mark.targetIds=["ghoul"];
  await assert.rejects(counter("old-turn",{outcome:"miss",componentAmounts:{},counterTurnKey:"1:0:aria"}),/turno/);
  assert.equal(reactionsOf("aria").length,0);
  meta("ghoul").conditions={instances:[{id:"mark-target",sourceId:"aria",condition:"Preda dell'Uccisore",effectId:PREY,parentEffectId:"mark"}]};
  sceneItems[1].position.x=500;
  await assert.rejects(counter("far",{outcome:"miss",componentAmounts:{}}),/portata/);
  sceneItems[1].position.x=40;
  const hit=await counter("own",{riders:[{id:PREY,amount:3,type:"slashing"}]});
  assert.equal(hit.reaction.spent,true);
  assert.equal(hit.counterSave,"passed");
  assert.equal(meta("ghoul").hp,10);
  assert.equal(reactionsOf("aria").length,1);
  await assert.rejects(counter("again"),/reazione/i);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("ghoul").hp,30);
  assert.equal(reactionsOf("aria").length,0);
  sceneMetadata["com.thebigpicture.initiative/state"].current=1;
  const miss=await counter("miss",{outcome:"miss",componentAmounts:{}});
  assert.equal(miss.reaction.spent,true);
  assert.equal(miss.counterSave,"roll");
  assert.equal(meta("ghoul").hp,30);
});

test("P2a · Punizione Divina sceglie fra slot di uguale livello, Undo ripristina il Patto",async()=>{
  paladinWithSlots();
  meta("aria").initiativeCard.characterBuild.push({classId:"warlock",level:3});
  const rider={id:"paladino-punizione-divina",type:"radiant",slotLevel:2,amount:9};
  await attack({attackInstanceId:"pact-smite",riders:[{...rider,pact:true}]});
  assert.equal(slots()["spell-slot-pact"]?.current,1);
  assert.equal(slots()["spell-slot-2"]?.current ?? 2,2);
  const entry=await attackEntry();
  assert.equal(entry.payload.causality.riders[0].pact,true);
  await history.undoHistoryThrough(entry.id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(slots()["spell-slot-pact"]?.current ?? 2,2);
  assert.equal(meta("ghoul").hp,30);
  await attack({attackInstanceId:"regular-smite",riders:[rider]});
  assert.equal(slots()["spell-slot-2"].current,1);
  assert.equal(slots()["spell-slot-pact"]?.current ?? 2,2);
});

test("P2a · la riserva esaurita non passa all’altra e la deroga non annuncia una spesa",async()=>{
  paladinWithSlots({"spell-slot-1":{current:0,maximum:4}});
  meta("aria").initiativeCard.characterBuild.push({classId:"warlock",level:5});
  const riders=[{id:"paladino-punizione-divina",type:"radiant",slotLevel:1,amount:9}];
  await assert.rejects(attack({attackInstanceId:"no-swap",riders}),/Nessuno slot/);
  assert.equal(meta("ghoul").hp,30);
  const result=await attack({attackInstanceId:"no-swap-confirm",riders,castWithoutSlot:true});
  assert.doesNotMatch(result.followUps.join(" "),/livello speso/);
  assert.equal(slots()["spell-slot-pact"]?.current ?? 2,2);
});

test("P2a · due punizioni nello stesso colpo scalano due slot del Patto o rifiutano il comando",async()=>{
  paladinWithSlots({"spell-slot-pact":{current:1,maximum:2}});
  const card=meta("aria").initiativeCard;
  card.characterBuild.push({classId:"warlock",level:5});
  const eldritch="warlock-suppliche-occulte-punizione-occulta";
  card.enabledClassFeatureIds.push(eldritch);
  const riders=[{id:"paladino-punizione-divina",type:"radiant",slotLevel:3,pact:true,amount:7},
    {id:eldritch,type:"force",slotLevel:3,amount:5}];
  await assert.rejects(attack({attackInstanceId:"double-no",riders}),/Patto/);
  assert.equal(slots()["spell-slot-pact"].current,1);
  assert.equal(meta("ghoul").hp,30);
  slots()["spell-slot-pact"].current=2;
  await attack({attackInstanceId:"double-yes",riders});
  assert.equal(slots()["spell-slot-pact"].current,0);
  await history.undoHistoryThrough((await attackEntry()).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(slots()["spell-slot-pact"].current,2);
  assert.equal(meta("ghoul").hp,30);
});

for(const species of ["lucertoloide","lucertoloide-multiverso"]) for(const outcome of ["hit","miss"]){
  test("C3 · "+species+" · "+outcome+" · dichiarazione, ripetizione e Annulla",async()=>{
    const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
    const {speciesNaturalWeaponAction}=await import("../src/speciesNaturalWeaponCore.js");
    const {pcAttackActivationOptions}=await import("../src/pcAttackCore.js");
    const id="specie-"+species+"-fauci-fameliche";
    const card=meta("aria").initiativeCard;
    Object.assign(card,{species:{id:species},characterBuild:[{classId:"guerriero",level:5}],abilityModifiers:{con:2}});
    const action=speciesNaturalWeaponAction(getClassFeatureDefinition("specie-"+species+"-morso"),card);
    card.quickActions.push(action);
    const offered=action=>pcAttackActivationOptions({action,sourceItem:sceneItems[0],targetItem:sceneItems[1],outcome,turnState:sceneMetadata["com.thebigpicture.initiative/state"]}).find(o=>o.id===id);
    assert.ok(!offered(sword));
    const turn=sceneMetadata["com.thebigpicture.initiative/state"];
    turn.current=1;
    assert.equal(offered(action)?.available,false);
    turn.current=0;
    assert.ok(offered(action)?.available);
    const counted=pcAttackActivationOptions({action,sourceItem:sceneItems[0],targetItem:sceneItems[1],outcome,turnState:turn,monkMode:"attack"});
    assert.equal(counted.find(o=>o.id===id).available,false);
    const p=await runtime.getPcAttackPresentation("aria",action.id);
    const bite=(key,activations)=>runtime.executePcAttack({sourceId:"aria",actionId:action.id,targetId:"ghoul",sceneIdentity:p.sceneIdentity,
      expectedAction:p.action,expectedDefenses:{},outcome,componentAmounts:outcome==="hit"?{c1:6}:{},attackInstanceId:key,activations});
    const left=()=>meta("aria").classFeatureState?.resources?.[id+"-usi"]?.current;
    await bite("plain",[]);
    assert.equal(left(),undefined);
    assert.equal(meta("aria").tempHp,undefined);
    await assert.rejects(bite("twice",[{id},{id}]));
    const first=await bite("hungry",[{id}]);
    assert.equal(meta("aria").pcAttackState.monkTurn.bonus,"jaws");
    await assert.rejects(bite("again",[{id}]));
    assert.equal((await bite("hungry",[{id}])).duplicate,true);
    assert.equal(left(),species==="lucertoloide"?0:2);
    assert.equal(meta("aria").tempHp??0,outcome==="miss"?0:species==="lucertoloide"?2:3);
    assert.equal(meta("ghoul").hp,outcome==="miss"?30:18);
    await history.undoHistoryThrough(first.historyEntryId,{sceneEpoch:currentSceneEpoch()});
    assert.equal(left(),undefined);
    assert.equal(meta("aria").tempHp,undefined);
    assert.equal(meta("ghoul").hp,outcome==="miss"?30:24);
  });
}

for(const skip of [true,false]) test("D2 · due spinte, una sola spesa e scelta dopo il movimento · "+(skip?"rinuncia":"conferma"),async()=>{
  const {PSI,POWER,STRIKE,ADEPT,DICE}=await import("../src/psiWarrior.js");
  Object.assign(meta("aria").initiativeCard,{characterBuild:[{classId:"guerriero",level:8,subclassId:PSI}],
    abilityModifiers:{int:3,str:3,dex:2},classFeaturesConfigured:true,enabledClassFeatureIds:[POWER,STRIKE,ADEPT],
    feats:[{id:"adepto-marziale",choice:{optionIds:["attacco-con-spinta","attacco-preciso"]}}]});
  sceneItems[1].position={x:100,y:0};
  const attackInstanceId="combined-"+skip;
  const request={attackInstanceId,activations:[
    {id:STRIKE,type:"force",amount:4,choice:"push",saveOutcome:"failed"},
    {id:"talento-adepto-marziale-attacco-con-spinta",amount:3,type:"slashing",saveOutcome:"failed",pushMeters:3}]};
  const result=await attack(request);
  assert.equal(result.secondPush,true);
  const position=()=>sceneItems.find(i=>i.id==="ghoul").position;
  const complete=point=>runtime.completePcPush({sourceId:"aria",attackInstanceId,position:point});
  const destination={x:500,y:0};
  assert.equal(position().x,300);
  await assert.rejects(complete({x:600,y:0}),/3 m/);
  await complete(skip?null:destination);
  assert.equal(position().x,skip?300:500);
  await assert.rejects(complete(destination));
  assert.equal((await attack(request)).duplicate,true);
  assert.equal(meta("ghoul").hp,6);
  assert.equal(meta("aria").classFeatureState.resources[DICE].current,5);
  assert.equal(posted.length,1);
});

test("P6h · Anima di Vendetta ricontrolla marchio, portata e reazione, poi Annulla restituisce la reazione",async()=>{
  const oath="paladino-giuramento-di-vendetta";
  Object.assign(meta("aria").initiativeCard,{characterBuild:[{classId:"paladino",level:15,subclassId:oath}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[oath+"-anima-di-vendetta"]});
  const counter=attackInstanceId=>attack({attackInstanceId,monkMode:"soul-vengeance"});
  await assert.rejects(counter("no-mark"),/Giuramento/);
  meta("ghoul").conditions={instances:[{id:"mark",condition:"Giuramento di Inimicizia",
    effectId:oath+"-incanalare-divinita-giuramento-di-inimicizia",sourceId:"aria",active:true}]};
  sceneItems[1].position.x=500;
  await assert.rejects(counter("far"),/portata/);
  sceneItems[1].position.x=40;
  assert.ok((await counter("own")).reaction.spent);
  assert.equal(meta("ghoul").hp,13);
  await assert.rejects(counter("again"),/reazione/i);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(reactionsOf("aria").length,0);
  assert.equal(meta("ghoul").hp,30);
});

function evoker14() {
  wizardWithSpells();
  Object.assign(meta("aria").initiativeCard,{characterBuild:[{classId:"mago",level:14,subclassId:"mago-scuola-di-invocazione"}],abilityModifiers:{int:4}});
  meta("ghoul").hp=meta("ghoul").hpMax=90;
}
const saturatedRay=(n,outcome,uses=null,roll=null,castId="rays")=>castSpell("scorching-ray",{
  attackInstanceId:"saturate-"+n,outcome,componentAmounts:outcome==="miss"?{}:{c1:2},
  spellCast:{castId,slotLevel:2,...(uses===null?{}:{overchannel:{id:"scorching-ray",casterId:"aria",level:2,uses,uncertain:false,roll}})}});
const usedSaturation=()=>slots()["mago-saturazione-magica-usi"]?.current;

test("MG5l · Raggio Rovente preparato, spesa al lancio e massimi anche sui raggi dopo la reazione",async()=>{
  evoker14();
  const id="scorching-ray", sourceId="aria", slotLevel=2;
  const overchannel={id,level:slotLevel,casterId:sourceId,uses:0,uncertain:false};
  const prep={sourceId,spellId:id,slotLevel,attackInstanceId:"hold-max",overchannel};
  const hold=await runtime.executePcReadiedSpell(prep);
  assert.equal(usedSaturation(),1);
  assert.equal(slots()["spell-slot-2"].current,2);
  assert.equal(meta("ghoul").hp,90);
  assert.equal(meta("aria")[SPELLS].find(s=>s.instanceId===hold.hold.instanceId).castContext.overchannel,true);
  assert.equal((await runtime.executePcReadiedSpell(prep)).duplicate,true);
  await assert.rejects(runtime.executePcReadiedSpell({...prep,overchannel:null}),/decisioni/);
  sceneMetadata["com.thebigpicture.initiative/state"]={round:2,order:["aria","ghoul"],current:1};
  const ray=(n,outcome)=>castSpell(id,{attackInstanceId:"released-"+n,useReaction:true,outcome,
    spellCast:{castId:"release",slotLevel:2},componentAmounts:{c1:3}});
  const first=await ray(1,"hit");
  assert.ok(first.readiedRelease);
  assert.equal(meta("ghoul").hp,78);
  await ray(2,"critical");
  assert.equal(meta("ghoul").hp,54);
  assert.equal(slots()["spell-slot-2"].current,2);
  assert.equal(usedSaturation(),1);
  await history.undoHistoryThrough(hold.historyEntryId,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("ghoul").hp,90);
  assert.equal(usedSaturation() ?? 0,0);
  assert.equal(slots()["spell-slot-2"]?.current ?? 3,3);
});
test("MG5l · contraccolpo alla preparazione anche senza rilascio, rifiuto di costo o livello superato",async()=>{
  evoker14();
  meta("aria").hp=meta("aria").hpMax=40;
  meta("aria").classFeatureState={resources:{"mago-saturazione-magica-usi":{current:1}}};
  const prep={sourceId:"aria",spellId:"scorching-ray",slotLevel:2,attackInstanceId:"ready-cost"};
  const overchannel={id:"scorching-ray",level:2,casterId:"aria",uses:1,uncertain:false,roll:10};
  await assert.rejects(runtime.executePcReadiedSpell({...prep,overchannel,slotLevel:6}),/Saturazione/);
  await assert.rejects(runtime.executePcReadiedSpell({...prep,overchannel:{...overchannel,uses:0}}),/Saturazione/);
  await assert.rejects(runtime.executePcReadiedSpell({...prep,overchannel:{...overchannel,roll:3}}),/4d12/);
  const hold=await runtime.executePcReadiedSpell({...prep,overchannel});
  assert.equal(meta("aria").hp,30);
  assert.equal(posted.filter(n=>n===10).length,1);
  assert.equal(usedSaturation(),2);
  await history.undoHistoryThrough(hold.historyEntryId,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("aria").hp,40);
  assert.equal(usedSaturation(),1);
});

test("MG5f · il primo raggio manca, i successivi restano massimi e la scelta vale solo per quel lancio",async()=>{
  evoker14();
  await saturatedRay(1,"miss",0);
  assert.equal(usedSaturation(),1);
  assert.equal(meta("ghoul").hp,90);
  await assert.rejects(saturatedRay(2,"hit",1,9),/Saturazione/);
  await saturatedRay(3,"critical");
  assert.equal(meta("ghoul").hp,66);
  await saturatedRay(4,"hit");
  assert.equal(meta("ghoul").hp,54);
  assert.equal(slots()["spell-slot-2"].current,2);
  await saturatedRay(5,"hit",null,null,"later");
  assert.equal(meta("ghoul").hp,52);
  await assert.rejects(saturatedRay(6,"hit",1,9,"later"),/Saturazione/);
  assert.equal(usedSaturation(),1);
});

test("MG5f · contraccolpo sul primo raggio a vuoto, PF temporanei e annullamento di slot, PF e uso",async()=>{
  evoker14();
  meta("aria").hp=meta("aria").hpMax=40;
  meta("aria").tempHp=3;
  await saturatedRay(1,"hit",0);
  await assert.rejects(saturatedRay(2,"hit",0,null,"later"),/Saturazione/);
  for(const roll of [3,49]) await assert.rejects(saturatedRay(3,"hit",1,roll,"later"),/4d12/);
  assert.equal(meta("ghoul").hp,78);
  await saturatedRay(4,"miss",1,10,"later");
  const undoId=(await history.getHistoryEntries()).at(-1).id;
  assert.equal(usedSaturation(),2);
  assert.equal(slots()["spell-slot-2"].current,1);
  assert.equal(meta("aria").hp,33);
  assert.equal(meta("aria").tempHp || 0,0);
  assert.equal(posted.filter(n=>n===10).length,1);
  await saturatedRay(5,"hit",null,null,"later");
  assert.equal(meta("ghoul").hp,66);
  assert.equal(meta("aria").hp,33);
  await history.undoHistoryThrough(undoId,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("aria").hp,40);
  assert.equal(meta("aria").tempHp,3);
  assert.equal(meta("ghoul").hp,78);
  assert.equal(usedSaturation(),1);
  assert.equal(slots()["spell-slot-2"].current,2);
});

test("MG5c · il bonus si può riservare al secondo raggio, annullare e usare una sola volta",async()=>{
  wizardWithSpells();
  Object.assign(meta("aria").initiativeCard,{characterBuild:[{classId:"mago",level:10,subclassId:"mago-scuola-di-invocazione"}],abilityModifiers:{int:4}});
  const id="mago-scuola-di-invocazione-invocazione-potente";
  const ray=(n,boost=true,castId="rays")=>castSpell("scorching-ray",{attackInstanceId:"evoke-"+n,spellCast:{castId,slotLevel:2},
    componentAmounts:{c1:1},riders:boost?[{id,type:"fire",amount:4}]:[]});
  await ray(1,false);
  const hp=meta("ghoul").hp;
  await ray(2);
  assert.equal(meta("ghoul").hp,hp-5);
  const undoId=(await history.getHistoryEntries()).at(-1).id;
  await assert.rejects(ray(3),/già usata/);
  assert.equal(meta("ghoul").hp,hp-5);
  await history.undoHistoryThrough(undoId,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("ghoul").hp,hp);
  await ray(4);
  await ray(5,false);
  await ray(6,true,"second");
  assert.equal(slots()["spell-slot-2"].current,1);
});

test("MG8g · Raggio Rovente consuma insieme slot e impulso, Annulla ripristina anche il turno",async t=>{
  const impulses=[];
  const id="mago-magia-della-guerra-impulso-di-potere",pool=id+"-usi";
  t.after(sdk.broadcast.onMessage("com.thebigpicture.initiative/embers-matched-visual",({data})=>data.spellId===id && impulses.push(data)));
  wizardWithSpells();
  Object.assign(meta("aria").initiativeCard,{characterBuild:[{classId:"mago",level:10,subclassId:"mago-magia-della-guerra"}],abilityModifiers:{int:4}});
  meta("aria").classFeatureState={resources:{[pool]:{current:2,maximum:4}}};
  const ray=(n,boost=true)=>castSpell("scorching-ray",{attackInstanceId:"surge-"+n,spellCast:{castId:"rays",slotLevel:2},
    componentAmounts:{c1:1},riders:boost?[{id,type:"force",amount:5}]:[]});
  const read=()=>[meta("ghoul").hp,slots()[pool].current,slots()["spell-slot-2"]?.current??3];
  const hp=meta("ghoul").hp;
  await ray(1);
  assert.deepEqual(read(),[hp-6,1,2]);
  const undoId=(await history.getHistoryEntries()).at(-1).id;
  await assert.rejects(ray(2),/non disponibile/);
  assert.deepEqual(read(),[hp-6,1,2]);
  await history.undoHistoryThrough(undoId,{sceneEpoch:currentSceneEpoch()});
  assert.deepEqual(read(),[hp,2,3]);
  await ray(3,false);
  await ray(4);
  assert.deepEqual(read(),[hp-7,1,2]);
  await ray(5,false);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(impulses.map(event=>event.eventId),["surge-1:"+id,"surge-4:"+id]);
  for (const event of impulses) {
    assert.deepEqual(event.targetIds,["ghoul"]);
    assert.deepEqual(event.layers.map(layer=>layer.effect.asset),["/vfx/f-wizard-rilascio-A.webm","/vfx/f-wizard-eco-A.webm"]);
  }
});

test("MG8k · Turbine di Spade conta un solo attacco e Annulla ripristina la sostituzione",async()=>{
  Object.assign(meta("aria").initiativeCard,{characterBuild:[{classId:"mago",subclassId:"mago-canto-della-lama",level:6}],
    spellSaveDC:14,quickActions:[sword,{id:"cantrip",label:"Trucchetto",kind:"attack",source:{kind:"cantrip"}}]});
  const presentation=await runtime.getPcAttackPresentation("aria","cantrip");
  const cast=id=>runtime.executePcAttackArea({sourceId:"aria",actionId:"cantrip",spellId:"tasha-turbine-di-spade",
    expectedAction:presentation.action,sceneIdentity:presentation.sceneIdentity,monkMode:"attack",
    members:[{targetId:"ghoul",outcome:"failed"}],componentAmounts:{c1:7},expectedDefenses:{ghoul:[]},attackInstanceId:id});
  await cast("area-first");
  assert.equal(meta("ghoul").hp,23);
  assert.equal(meta("aria").pcAttackState.monkTurn.attacks,1);
  assert.equal(meta("aria").pcAttackState.monkTurn.bladeCantrip,true);
  await assert.rejects(cast("area-second"),/trucchetto/i);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("ghoul").hp,30);
  await cast("area-retry");
  assert.equal(meta("aria").pcAttackState.monkTurn.attacks,1);
});
