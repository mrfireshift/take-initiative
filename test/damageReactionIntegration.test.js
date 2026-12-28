// Avvisi di reazione, lot R3b-2 (docs/STUDIO_AVVISI_REAZIONE.md §6.7): a reaction to the damage of an attack from the
// attack console, through the real coordinator, History and Undo (the harness of reactionHpIntegration.test.js). One
// command writes the damage changed, the reactor's "Reazione usata" and its resource; one Undo gives all of them back.
import assert from "node:assert/strict";
import test, { mock } from "node:test";
import {
  createVersionedIndexedDB,
  versionedKeyRange,
} from "../test-support/fakeVersionedIndexedDb.js";

const previousIndexedDB = globalThis.indexedDB;
const previousKeyRange = globalThis.IDBKeyRange;
const previousLocation = globalThis.location;
globalThis.indexedDB = createVersionedIndexedDB();
globalThis.IDBKeyRange = versionedKeyRange;
globalThis.location = { pathname: "/plugin.html" };

const META_KEY = "com.thebigpicture.initiative/meta";
const STATE_KEY = "com.thebigpicture.initiative/state";
const SPELLS_KEY = "com.thebigpicture.initiative/spells";
const CONCENTRATION_KEY = "com.thebigpicture.initiative/concentration";

const clone = (value) => value === undefined ? undefined : structuredClone(value);
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

const sceneState = {
  ready: true,
  metadata: {},
  items: [],
};
const readyListeners = new Set();
const broadcastListeners = new Map();

function currentItems(ids) {
  const wanted = Array.isArray(ids) ? new Set(ids) : null;
  return sceneState.items
    .filter((item) => !wanted || wanted.has(item?.id))
    .map(clone);
}

const itemChangeListeners = new Set();

function emitItemsChange() {
  const items = sceneState.items.map(clone);
  for (const listener of [...itemChangeListeners]) {
    try { listener(items); } catch {}
  }
}

const sdkStub = {
  onReady: () => {},
  player: { getRole: async () => "GM" },
  room: { id: "damage-reaction-room", getMetadata: async () => ({}) },
  scene: {
    isReady: async () => sceneState.ready,
    grid:{getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})},
    onReadyChange(listener) {
      readyListeners.add(listener);
      return () => readyListeners.delete(listener);
    },
    getMetadata: async () => clone(sceneState.metadata),
    setMetadata: async (update) => {
      sceneState.metadata = { ...sceneState.metadata, ...clone(update) };
    },
    items: {
      getItemBounds:async()=>null,
      getItems: async (predicateOrIds) => {
        if (!predicateOrIds) return currentItems();
        if (Array.isArray(predicateOrIds)) return currentItems(predicateOrIds);
        if (typeof predicateOrIds === "function") {
          return sceneState.items.filter(predicateOrIds).map(clone);
        }
        return currentItems();
      },
      updateItems: async (predicateOrIds, updater) => {
        let targets = [];
        if (typeof predicateOrIds === "function") {
          targets = sceneState.items.filter(predicateOrIds).map(clone);
        } else if (Array.isArray(predicateOrIds)) {
          const set = new Set(predicateOrIds);
          targets = sceneState.items.filter((it) => set.has(it.id)).map(clone);
        } else {
          targets = sceneState.items.map(clone);
        }
        await updater(targets);
        const byId = new Map(targets.map((item) => [item.id, item]));
        sceneState.items = sceneState.items.map((item) => byId.get(item.id) || item);
        emitItemsChange();
      },
      deleteItems: async (ids) => {
        const wanted = new Set(ids || []);
        sceneState.items = sceneState.items.filter((item) => !wanted.has(item.id));
        emitItemsChange();
      },
      addItems: async (items) => {
        sceneState.items.push(...clone(items || []));
        emitItemsChange();
      },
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
      for (const listener of [...(broadcastListeners.get(channel) || [])]) {
        await listener({ data: clone(data) });
      }
    },
  },
};

mock.module("@owlbear-rodeo/sdk", {
  exports: {
    default: sdkStub,
    buildLabel: (...args) => ({ type: "LABEL", args }),
    buildImage: (...args) => ({ type: "IMAGE", args }),
    buildPath: () => ({
      commands: () => ({
        fillRule: () => ({
          fillColor: () => ({
            fillOpacity: () => ({
              strokeColor: () => ({
                strokeOpacity: () => ({
                  strokeWidth: () => ({
                    position: () => ({
                      locked: () => ({
                        disableHit: () => ({
                          layer: () => ({
                            metadata: () => ({
                              name: () => ({
                                build: () => ({ id: "mock-path" }),
                              }),
                            }),
                          }),
                        }),
                      }),
                    }),
                  }),
                }),
              }),
            }),
          }),
        }),
      }),
    }),
    buildText: (...args) => ({ type: "TEXT", args }),
    buildShape: (...args) => ({ type: "SHAPE", args }),
    Command: class Command {},
  },
});

const clientEffects = await import("../src/effectsMutations.js?damage-reaction-real-client");
globalThis.location = { pathname: "/background.html" };
const backgroundEffects = await import("../src/effectsMutations.js?damage-reaction-real-background");
globalThis.location = { pathname: "/plugin.html" };
const baseEffects = await import("../src/effectsMutations.js?damage-reaction-real-base");
mock.module("../src/effectsMutations.js", {
  exports: {
    ...baseEffects,
    EFFECTS_MUTATION_STATUS: clientEffects.EFFECTS_MUTATION_STATUS,
    runEffectsMutation: clientEffects.runEffectsMutation,
    undoEffectsMutation: clientEffects.undoEffectsMutation,
    hasPendingEffectsHistory: clientEffects.hasPendingEffectsHistory,
    flushPendingEffectsHistory: clientEffects.flushPendingEffectsHistory,
  },
});

const history = await import("../src/history.js?damage-reaction-real-history");
const historyOwner = await import("../src/historyOwner.js?damage-reaction-real-owner");
mock.module("../src/history.js", { exports: { ...history } });
const { currentSceneEpoch, markSceneEpochReady } = await import("../src/sceneEpoch.js");
const { resolveReminder, clearReminderResolutionQueue } = await import("../src/reminderResolution.js?damage-reaction-real-reminder");
const { normalizeHistoryUndoResult, HISTORY_UNDO_OUTCOME } = await import("../src/historyUndoResultCore.js");
const { refreshConditionLabels } = await import("../src/conditions.js");


async function resetScene(tokens = []) {
  historyOwner.unmountHistoryOwner();
  backgroundEffects.unmountEffectsMutationCoordinatorService();
  clearReminderResolutionQueue();
  sceneState.metadata = {
    [STATE_KEY]: {
      round: 1,
      current: 0,
      order: tokens.map((t) => t.id),
    },
    ["com.thebigpicture.initiative/history"]: {
      version: 1,
      roomId: "damage-reaction-room",
      entries: [],
    },
  };
  sceneState.items = tokens.map(clone);
  markSceneEpochReady("test-reset");
  await historyOwner.mountHistoryOwner();
  await backgroundEffects.mountEffectsMutationCoordinatorService();
}

async function convergeDeferredEffectsHistory() {
  const sceneEpoch = currentSceneEpoch();
  for (let attempt = 0; attempt < 20; attempt += 1) {
    clientEffects.flushPendingEffectsHistory(sceneEpoch);
    backgroundEffects.flushPendingEffectsHistory(sceneEpoch);
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (
      !clientEffects.hasPendingEffectsHistory(sceneEpoch)
      && !backgroundEffects.hasPendingEffectsHistory(sceneEpoch)
    ) return;
  }
  assert.fail("Deferred Effects History did not converge");
}

test.before(async () => {
  await historyOwner.mountHistoryOwner();
  await backgroundEffects.mountEffectsMutationCoordinatorService();
});

test.after(() => {
  clearReminderResolutionQueue();
  backgroundEffects.unmountEffectsMutationCoordinatorService();
  historyOwner.unmountHistoryOwner();
  globalThis.indexedDB = previousIndexedDB;
  globalThis.IDBKeyRange = previousKeyRange;
  if (previousLocation === undefined) delete globalThis.location;
  else globalThis.location = previousLocation;
});


const { createPcAttackRuntime } = await import("../src/pcAttackExecution.js");

const token = (id, hp, hpMax, extra = {}) => ({ id, name: id, type: "IMAGE", layer: "CHARACTER", position: { x: 0, y: 0 },
  metadata: { [META_KEY]: { hp, hpMax, conditions: { version: 2, instances: [] }, [CONCENTRATION_KEY]: {}, [SPELLS_KEY]: [], ...extra } } });
const meta = (id) => sceneState.items.find((item) => item.id === id).metadata[META_KEY];
const pills = (id) => (meta(id).conditions?.instances || []).filter((entry) => entry.active !== false).map((entry) => entry.condition).sort();
const goblinCard = { quickActions: [{ id: "sword", label: "Spada lunga", kind: "attack", range: "melee",
  components: [{ type: "slashing", formula: "1d8+3" }] }] };
const rogueCard = { characterBuild: [{ classId: "ladro", level: 5 }], classFeaturesConfigured: true,
  enabledClassFeatureIds: ["ladro-schivata-prodigiosa"] };
const fighterCard = { characterBuild: [{ classId: "guerriero", level: 5, subclassId: "guerriero-maestro-di-battaglia" }],
  classFeaturesConfigured: true, enabledClassFeatureIds: ["guerriero-maestro-di-battaglia-manovre-parata"] };
const superiority = (id) => meta(id).classFeatureState?.resources?.["guerriero-dadi-superiorita"]?.current;

const runtime = createPcAttackRuntime({
  api: sdkStub,
  getSceneContext: clientEffects.getEffectsMutationSceneContext,
  runMutation: clientEffects.runEffectsMutation,
  requireApplied: clientEffects.requireAppliedEffectsMutation,
  postDamage: async () => [],
  postTempHp: async () => {},
  refreshLabels: async () => {},
  emitVisual: async () => {},
});

let attackSequence = 0;
async function attack(targetId, amount, damageReactions = [], extra = {}) {
  attackSequence += 1;
  const result = await runtime.executePcAttack({ sourceId: "goblin", actionId: "sword", targetId, outcome: "hit",
    componentAmounts: { c1: amount }, attackInstanceId: `attack-${attackSequence}`, damageReactions, ...extra });
  await convergeDeferredEffectsHistory();
  return result;
}

async function undoLast() {
  const entries = await history.getHistoryEntries();
  const result = await history.undoHistoryThrough(entries.at(-1).id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(normalizeHistoryUndoResult(result).outcome, HISTORY_UNDO_OUTCOME.COMMITTED, JSON.stringify(result));
}

const song="mago-canto-della-lama-melodia-della-lama";
const defense={reactionId:"song-of-defense",featureId:"mago-canto-della-lama-canzone-di-difesa",reactorId:"vex",
  targetId:"vex",reactorName:"Vex",slotLevel:2};
const setupSong=()=>resetScene([token("goblin",7,7,{attitude:"enemy",initiativeCard:goblinCard}),
  token("vex",30,30,{attitude:"pc",initiativeCard:{characterBuild:[
    {classId:"mago",subclassId:"mago-canto-della-lama",level:10},{classId:"warlock",level:3}]},
    conditions:{version:2,instances:[{id:"bladesong",type:"class-feature",effectId:song,sourceId:"vex",targetId:"vex",
      condition:"Melodia della Lama",active:true}]},
    classFeatureState:{resources:{"spell-slot-2":{current:3,maximum:3},"spell-slot-pact":{current:2,maximum:2}}}})]);
for (const pact of [false,true]) test("MG8l · Canzone di Difesa, riduzione, reazione e Annulla con slot "+(pact?"del Patto":"ordinario"),async()=>{
  await setupSong();
  const values=()=>[meta("vex").hp,...["spell-slot-2","spell-slot-pact"].map(id=>meta("vex").classFeatureState.resources[id].current)];
  await attack("vex",14,[{...defense,pact}]);
  assert.deepEqual(values(),pact?[26,3,1]:[26,2,2]);
  assert.ok(pills("vex").includes("Reazione usata"));
  await assert.rejects(attack("vex",12,[defense]),/reazione/);
  await undoLast();
  assert.deepEqual(values(),[30,3,2]);
  assert.deepEqual(pills("vex"),["Melodia della Lama"]);
});

test("MG8l · Canzone ricontrolla Melodia, bersaglio, livello effettivo e disponibilità del Patto",async()=>{
  await setupSong();
  await assert.rejects(attack("vex",11,[{...defense,pact:true,slotLevel:1}]),/slot/);
  await assert.rejects(attack("vex",11,[{...defense,targetId:"goblin"}]),/Cantore/);
  meta("vex").classFeatureState.resources["spell-slot-pact"].current=0;
  await assert.rejects(attack("vex",11,[{...defense,pact:true}]),/slot/);
  meta("vex").conditions.instances=[];
  await assert.rejects(attack("vex",11,[defense]),/Melodia/);
  assert.equal(meta("vex").hp,30);
  assert.deepEqual(pills("vex"),[]);
});

const bastionId="stregone-anima-meccanica-bastione-della-legge";
const bastionRow={reactionId:"bastion-law",featureId:bastionId,reactorId:"vex",targetId:"vex",reactorName:"vex",
  wardId:"ward-1",available:3,dice:2,amount:9};
const protectedRogue=()=>resetScene([token("goblin",7,7,{attitude:"enemy",initiativeCard:goblinCard}),
  token("vex",30,30,{attitude:"pc",initiativeCard:rogueCard,conditions:{version:2,instances:[
    {type:"class-feature",condition:"Bastione della Legge",active:true,id:"ward-1",parentEffectId:"law",
      sourceId:"mage",targetId:"vex",effectId:bastionId,effectDetail:"3d8",mechanics:{bastionDice:3}},
  ]}})]);
const wardDice=()=>meta("vex").conditions?.instances?.find(i=>i.id==="ward-1")?.mechanics?.bastionDice;
test("ST9h2 · Bastione, un solo comando regola danni e riserva, senza reazione",async()=>{
  await protectedRogue();
  await attack("vex",12,[bastionRow]);
  assert.equal(meta("vex").hp,27);
  assert.equal(wardDice(),1);
  assert.deepEqual(pills("vex"),["Bastione della Legge"]);
  assert.equal((await history.getHistoryEntries()).length,1);
  await assert.rejects(attack("vex",10,[bastionRow]));
  assert.equal(meta("vex").hp,27);
  await undoLast();
  assert.equal(wardDice(),3);
  assert.equal(meta("vex").hp,30);
});
test("ST9h2 · la creatura può anche schivare, esaurire i dadi e annullare",async()=>{
  await protectedRogue();
  const dodge={reactionId:"uncanny-dodge",featureId:"ladro-schivata-prodigiosa",reactorId:"vex",reactorName:"vex",targetId:"vex"};
  await attack("vex",20,[dodge,{...bastionRow,dice:3}]);
  assert.equal(meta("vex").hp,29);
  assert.equal(wardDice(),undefined);
  assert.deepEqual(pills("vex"),["Reazione usata"]);
  await undoLast();
  assert.equal(wardDice(),3);
  assert.equal(meta("vex").hp,30);
});
test("ST9h2 · niente spesa su altri bersagli o se i dadi cambiano fra controllo e scrittura",async()=>{
  await protectedRogue();
  const {buildEffectsMutationPlan}=await import("../src/effectsMutationCore.js");
  const items=await sdkStub.scene.items.getItems();
  const op={type:"condition:spend-bastion",targetIds:["vex"],wardId:"ward-1",available:3,dice:1};
  const plan=buildEffectsMutationPlan(items,[op,op]);
  assert.equal(plan.status,"conflict");
  assert.deepEqual(plan.changes,[]);
  assert.equal(wardDice(),3);
  assert.equal(meta("vex").hp,30);
});
test("ST9h2 · un tiro impossibile, un doppione o una protezione cambiata non consumano dadi",async()=>{
  await protectedRogue();
  for (const patch of [{amount:17},{amount:1},{amount:2.5},{dice:4},{dice:0},{available:4},{wardId:"old"},{targetId:"goblin"}])
    await assert.rejects(attack("vex",11,[{...bastionRow,...patch}]));
  await assert.rejects(attack("vex",11,[bastionRow,bastionRow]));
  assert.equal(wardDice(),3);
  assert.equal(meta("vex").hp,30);
});

test("Uncanny Dodge: the damage halved, the rogue's reaction in the same command; one Undo gives both back", async () => {
  await resetScene([token("goblin", 7, 7, { attitude: "enemy", initiativeCard: goblinCard }),
    token("vex", 30, 30, { attitude: "pc", initiativeCard: rogueCard })]);
  const result = await attack("vex", 11, [{ reactionId: "uncanny-dodge", reactorId: "vex", reactorName: "vex", featureId: "ladro-schivata-prodigiosa" }]);
  assert.equal(meta("vex").hp, 30 - 5, "11 halved, rounded down");
  assert.deepEqual(pills("vex"), ["Reazione usata"]);
  assert.equal(result.hpChange.after, 25);
  const entries = await history.getHistoryEntries();
  assert.equal(entries.length, 1, "one command, one entry");
  assert.deepEqual(entries.at(-1).payload.damageReactions,
    [{ id: "vex", reactionId: "uncanny-dodge", reactorId: "vex", text: "Schivata Prodigiosa di vex: danno dimezzato" }]);
  await undoLast();
  assert.equal(meta("vex").hp, 30);
  assert.deepEqual(pills("vex"), [], "the reaction is free again");
});

test("R01 · Parata di Tecnica Superiore conserva l’identità della reazione e il suo d6",async t=>{
  const featureId="tecnica-superiore-parata";
  const card={characterBuild:[{classId:"guerriero",level:5}],abilityModifiers:{dex:3},classFeaturesConfigured:true,
    enabledClassFeatureIds:["guerriero-stile-di-combattimento-superior-technique",featureId]};
  await resetScene([token("goblin",7,7,{attitude:"enemy",initiativeCard:goblinCard}),
    token("dars",40,40,{attitude:"pc",initiativeCard:card})]);
  const events=[];
  t.after(sdkStub.broadcast.onMessage("com.thebigpicture.initiative/embers-matched-visual",({data})=>{
    if(data.spellId===featureId) events.push(data);
  }));
  await attack("dars",12,[{reactionId:"parry-maneuver",reactorId:"dars",reactorName:"Dars",featureId,die:5,amount:8}]);
  assert.equal(meta("dars").hp,36);
  assert.equal(meta("dars").classFeatureState.resources["tecnica-superiore-dado-usi"].current,0);
  await undoLast();
  assert.equal(meta("dars").hp,40);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(events.map(event=>event.targetIds),[["dars","goblin"]]);
  assert.equal(events[0].layers[0].effect.asset,"/vfx/f-parry-A.webm");
});

test("Parry: the amount off the damage, the superiority die spent with the reaction; Undo gives back the die", async () => {
  await resetScene([token("goblin", 7, 7, { attitude: "enemy", initiativeCard: goblinCard }),
    token("dars", 40, 40, { attitude: "pc", initiativeCard: fighterCard })]);
  const parry = { reactionId: "parry-maneuver", reactorId: "dars", reactorName: "Dars", featureId: "guerriero-maestro-di-battaglia-manovre-parata", amount: 8 };
  await attack("dars", 12, [parry]);
  assert.equal(meta("dars").hp, 40 - 4);
  assert.deepEqual(pills("dars"), ["Reazione usata"]);
  assert.equal(superiority("dars"), 3, "4 dice at the 5th level, one spent");
  await undoLast();
  assert.equal(meta("dars").hp, 40);
  assert.deepEqual(pills("dars"), []);
  assert.notEqual(superiority("dars"), 3, "the die is back");
});

test("a reaction used meanwhile stops the commit: nothing written", async () => {
  const used = { conditions: { version: 2, instances: [{ id: "used", condition: "Reazione usata", active: true, expiry: { mode: "manual" } }] } };
  await resetScene([token("goblin", 7, 7, { attitude: "enemy", initiativeCard: goblinCard }),
    token("vex", 30, 30, { attitude: "pc", initiativeCard: rogueCard, ...used })]);
  await assert.rejects(attack("vex", 11, [{ reactionId: "uncanny-dodge", reactorId: "vex", reactorName: "vex", featureId: "ladro-schivata-prodigiosa" }]),
    /ha già usato la reazione/u);
  assert.equal(meta("vex").hp, 30);
  assert.deepEqual(await history.getHistoryEntries(), []);
});

test("no damage reactions: the attack is written as before", async () => {
  await resetScene([token("goblin", 7, 7, { attitude: "enemy", initiativeCard: goblinCard }),
    token("vex", 30, 30, { attitude: "pc", initiativeCard: rogueCard })]);
  await attack("vex", 11);
  assert.equal(meta("vex").hp, 19);
  assert.deepEqual(pills("vex"), []);
  assert.equal((await history.getHistoryEntries()).at(-1).payload.damageReactions, undefined);
});

test("the combat log says why: the reaction's line on the target's HP", async () => {
  const { combatEventFromHistoryEntry } = await import("../src/combatLogCore.js");
  const { buildCombatLogPresentation } = await import("../src/combatLogPresentationCore.js");
  await resetScene([token("goblin", 7, 7, { attitude: "enemy", initiativeCard: goblinCard }),
    token("vex", 30, 30, { attitude: "pc", initiativeCard: rogueCard })]);
  await attack("vex", 11, [{ reactionId: "uncanny-dodge", reactorId: "vex", reactorName: "Vex", featureId: "ladro-schivata-prodigiosa" }]);
  const entry = (await history.getHistoryEntries()).at(-1);
  const lines = buildCombatLogPresentation({}, [combatEventFromHistoryEntry(entry, { round: 1 })])
    .events[0].details.flatMap((section) => section.lines);
  assert.ok(lines.some((line) => line.includes("Schivata Prodigiosa di Vex: danno dimezzato")), lines.join("\n"));
});

// Lot R3b-4: an area from the attack console, each creature with its own reactions.
test("an area: Protective Field on one creature of the area, the other as before; one Undo for all", async () => {
  const cantrips = { id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip" } };
  const lyra = { characterBuild: [{ classId: "mago", level: 5, subclassId: "mago-scuola-di-invocazione" }], classFeaturesConfigured: true,
    enabledClassFeatureIds: [], spellSaveDC: 14, quickActions: [cantrips] };
  const psion = { characterBuild: [{ classId: "guerriero", level: 3, subclassId: "guerriero-guerriero-psionico" }], classFeaturesConfigured: true,
    abilityModifiers:{int:2}, enabledClassFeatureIds: ["guerriero-guerriero-psionico-potere-psionico-campo-protettivo"] };
  await resetScene([token("lyra", 20, 20, { attitude: "enemy", initiativeCard: lyra }),
    token("vex", 30, 30, { attitude: "pc", initiativeCard: rogueCard }), token("dars", 40, 40, { attitude: "pc", initiativeCard: psion })]);
  const field = { reactionId: "protective-field", reactorId: "dars", reactorName: "Dars",
    featureId: "guerriero-guerriero-psionico-potere-psionico-campo-protettivo", targetId: "vex", die:2, amount: 4 };
  await runtime.executePcAttackArea({ sourceId: "lyra", actionId: "cantrip", spellId: "tasha-turbine-di-spade",
    members: [{ targetId: "vex", outcome: "failed" }, { targetId: "dars", outcome: "failed" }], componentAmounts: { c1: 10 },
    attackInstanceId: "whirl-r3b4", damageReactions: [field] });
  await convergeDeferredEffectsHistory();
  assert.equal(meta("vex").hp, 30 - 6, "10 less the field's 4");
  assert.equal(meta("dars").hp, 40 - 10, "the reactor's own damage as before");
  assert.deepEqual(pills("dars"), ["Reazione usata"]);
  assert.deepEqual(pills("vex"), []);
  const entry = (await history.getHistoryEntries()).at(-1);
  assert.deepEqual(entry.payload.damageReactions.map((record) => [record.id, record.text]), [["vex", "Campo Protettivo di Dars: −4"]]);
  await undoLast();
  assert.equal(meta("vex").hp, 30);
  assert.equal(meta("dars").hp, 40);
  assert.deepEqual(pills("dars"), []);
});

// Lot R4: a monster's Uncanny Dodge read from its stat block: the damage halved, only its reaction spent; one Undo.
test("a monster's halving reaction: the damage halved, its reaction only, no resource; one Undo gives both back", async () => {
  await resetScene([token("goblin", 7, 7, { attitude: "enemy", initiativeCard: goblinCard }),
    token("knight", 52, 52, { attitude: "enemy" })]);
  await attack("knight", 11, [{ reactionId: "monster-halve", reactorId: "knight", reactorName: "Cavaliere", featureId: "" }]);
  assert.equal(meta("knight").hp, 52 - 5);
  assert.deepEqual(pills("knight"), ["Reazione usata"]);
  assert.deepEqual((await history.getHistoryEntries()).at(-1).payload.damageReactions,
    [{ id: "knight", reactionId: "monster-halve", reactorId: "knight", text: "Schivata Prodigiosa di Cavaliere: danno dimezzato" }]);
  await undoLast();
  assert.equal(meta("knight").hp, 52);
  assert.deepEqual(pills("knight"), []);
});

const guardianPath="barbaro-cammino-del-guardiano-ancestrale";
const spirits=guardianPath+"-spiriti-protettori";
const shield=(amount,targetId="vex")=>({reactionId:"spirit-shield",featureId:spirits,reactorId:"brok",reactorName:"Brok",targetId,amount});
const guardian=level=>token("brok",35,35,{attitude:"pc",initiativeCard:{
  characterBuild:[{classId:"barbaro",level,subclassId:guardianPath}]},
  conditions:{version:2,instances:[{id:"rage",effectId:"barbaro-ira",condition:"Ira",active:true,sourceId:"brok",targetId:"brok"}]}});
const spiritScene=(level,attacker={})=>resetScene([token("goblin",30,30,{attitude:"enemy",initiativeCard:{...goblinCard,...attacker}}),
  token("vex",30,30,{attitude:"pc",initiativeCard:rogueCard}),guardian(level)]);

test("BA7a3 · Spiriti Protettori richiede un’altra creatura entro 9 m, Ira e dadi del livello attuale",async()=>{
  for (const [level,count] of [[6,2],[9,2],[10,3],[13,3],[14,4]]) {
    await spiritScene(level);
    await assert.rejects(attack("vex",24,[shield(count-1)]),new RegExp(count+"d6"));
    await assert.rejects(attack("vex",24,[shield(count*6+1)]),new RegExp(count+"d6"));
    assert.deepEqual(pills("brok"),["Ira"]);
    await attack("vex",24,[shield(count*6)]);
    assert.equal(meta("vex").hp,6+count*6);
    assert.ok(pills("brok").includes("Reazione usata"));
    await undoLast();
    assert.deepEqual(pills("brok"),["Ira"]);
    assert.equal(meta("vex").hp,30);
  }
  await spiritScene(6);
  await assert.rejects(attack("brok",12,[shield(6,"brok")]),/altra creatura/);
  await assert.rejects(attack("vex",12,[shield(6,"goblin")]),/bersaglio/);
  await assert.rejects(attack("vex",12,[shield(6),shield(6)]),/reazione/);
  const brok=sceneState.items.find(i=>i.id==="brok");
  brok.position.x=4000;
  await assert.rejects(attack("vex",12,[shield(6)]),/9 m/);
  brok.position.x=0;
  meta("brok").conditions.instances.push({id:"blind",condition:"Accecato",active:true});
  await assert.rejects(attack("vex",12,[shield(6)]),/visibile/);
  meta("brok").conditions.instances=[];
  await assert.rejects(attack("vex",12,[shield(6)]),/Ira/);
  assert.equal(meta("vex").hp,30);
});

test("MG4b13 · Antenati Vendicativi, prima la riserva e poi la resistenza alla forza",async()=>{
  const pool="mago-interdizione-arcana-pf";
  const mage=current=>({
    initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level:9}],abilityModifiers:{int:4},
      damageDefenses:{resistances:["force"]}},
    classFeatureState:{resources:{[pool]:{current,maximum:22}}}});
  const actor=mage(4);
  await spiritScene(14,actor.initiativeCard);
  meta("goblin").classFeatureState=actor.classFeatureState;
  await attack("vex",10,[shield(7)]);
  const state=()=>[meta("vex").hp,meta("goblin").hp,meta("goblin").classFeatureState.resources[pool].current];
  assert.deepEqual(state(),[27,29,0]);
  assert.ok(pills("brok").includes("Reazione usata"));
  await undoLast();
  assert.deepEqual(state(),[30,30,4]);
  assert.deepEqual(pills("brok"),["Ira"]);
});

test("BA7a4 · Antenati Vendicativi usa i danni tolti, applica resistenza e PF temporanei e si annulla con la reazione",async()=>{
  for (const [level,defenses,expected] of [[13,{},30],[14,{},27],[14,{resistances:["force"]},29],
    [14,{immunities:["force"]},30],[14,{vulnerabilities:["force"]},24]]) {
    await spiritScene(level,{damageDefenses:defenses});
    await attack("vex",3,[shield(11)]);
    assert.equal(meta("vex").hp,30);
    assert.equal(meta("goblin").hp,expected);
    assert.ok(pills("brok").includes("Reazione usata"));
    const [row]=(await history.getHistoryEntries()).at(-1).payload.damageReactions;
    assert.equal(row.amount,3);
    if (level>=14) assert.match(row.text,/Antenati Vendicativi/);
    await undoLast();
    assert.equal(meta("goblin").hp,30);
    assert.deepEqual(pills("brok"),["Ira"]);
  }
  await spiritScene(14);
  meta("goblin").tempHp=4;
  await attack("vex",10,[shield(7)]);
  assert.equal(meta("goblin").hp,27);
  assert.equal(meta("goblin").tempHp||0,0);
  assert.equal(meta("vex").hp,27);
  await undoLast();
  assert.equal(meta("vex").hp,30);
  assert.equal(meta("goblin").tempHp,4);
  assert.equal(meta("goblin").hp,30);
});

test("BA7a4 · nessuna risposta senza il privilegio abilitato o contro danni da TS",async()=>{
  await spiritScene(14);
  Object.assign(meta("brok").initiativeCard,{classFeaturesConfigured:true,enabledClassFeatureIds:[spirits]});
  await attack("vex",12,[shield(7)]);
  assert.equal(meta("goblin").hp,30);
  await spiritScene(14,{characterBuild:[{classId:"mago",level:5}],spellSaveDC:14,
    quickActions:[{id:"cantrip",label:"Trucchetto",kind:"attack",source:{kind:"cantrip"}}]});
  await runtime.executePcAttackArea({sourceId:"goblin",actionId:"cantrip",spellId:"tasha-turbine-di-spade",
    members:[{targetId:"vex",outcome:"failed"}],componentAmounts:{c1:10},attackInstanceId:"guard-area",damageReactions:[shield(7)]});
  assert.equal(meta("vex").hp,27);
  assert.equal(meta("goblin").hp,30);
});

test("R5f · Schivata Prodigiosa del Cacciatore dimezza i danni e Annulla restituisce la reazione",async()=>{
  const featureId="ranger-cacciatore-difesa-del-cacciatore-superiore-schivata-prodigiosa";
  const hunter={characterBuild:[{classId:"ranger",level:15,subclassId:"ranger-cacciatore"}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[featureId]};
  await resetScene([token("goblin",7,7,{attitude:"enemy",initiativeCard:goblinCard}),
    token("r",30,30,{attitude:"pc",initiativeCard:hunter})]);
  await attack("r",11,[{reactionId:"uncanny-dodge",reactorId:"r",reactorName:"r",featureId}]);
  assert.equal(meta("r").hp,25);
  assert.deepEqual(pills("r"),["Reazione usata"]);
  await undoLast();
  assert.equal(meta("r").hp,30);
  assert.deepEqual(pills("r"),[]);
});

test("R8e · Difesa Spettrale dimezza i danni e Annulla ripristina PF e reazione",async()=>{
  const featureId="ranger-viandante-dell-orizzonte-difesa-spettrale";
  const walker={characterBuild:[{classId:"ranger",level:15,subclassId:"ranger-viandante-dell-orizzonte"}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[featureId]};
  await resetScene([token("goblin",7,7,{attitude:"enemy",initiativeCard:goblinCard}),
    token("r",30,30,{attitude:"pc",initiativeCard:walker})]);
  await attack("r",11,[{reactionId:"spectral-defense",reactorId:"r",reactorName:"r",featureId}]);
  assert.equal(meta("r").hp,25);
  assert.deepEqual(pills("r"),["Reazione usata"]);
  await undoLast();
  assert.equal(meta("r").hp,30);
  assert.deepEqual(pills("r"),[]);
});

test("R11h · Dispersione Brulicante dimezza, spende un uso e lascia un solo teletrasporto da scegliere",async()=>{
  const subclassId="ranger-custode-degli-sciami",featureId=subclassId+"-dispersione-brulicante",pool=featureId+"-usi";
  const keeper={characterBuild:[{classId:"ranger",level:15,subclassId}]};
  const hit=()=>attack("r",11,[{reactionId:"swarming-dispersal",reactorId:"r",reactorName:"r",featureId}]);
  const reset=(current)=>resetScene([token("goblin",7,7,{attitude:"enemy",initiativeCard:goblinCard}),
    token("r",30,30,{attitude:"pc",initiativeCard:keeper,classFeatureState:{version:1,resources:{[pool]:{current,maximum:5}},instances:[]}})]);
  await reset(0);
  await assert.rejects(hit(),/esaurit|disponibile/);
  assert.equal(meta("r").hp,30);
  await reset(2);
  await hit();
  assert.equal(meta("r").hp,25);
  assert.equal(meta("r").classFeatureState.resources[pool].current,1);
  assert.deepEqual(pills("r"),["Dispersione Brulicante","Reazione usata"]);
  await assert.rejects(hit());
  await undoLast();
  assert.equal(meta("r").hp,30);
  assert.equal(meta("r").classFeatureState.resources[pool].current,2);
  assert.deepEqual(pills("r"),[]);
});

for(const species of ["goliath","goliath-multiverso","hadozee"]) test("C5 · "+species+" riduce prima del danno",async()=>{
  const card={characterBuild:[{classId:"guerriero",level:5}],abilityModifiers:{con:2},species:{id:species}};
  await resetScene([token("goblin",7,7,{attitude:"enemy",initiativeCard:goblinCard}),token("vex",30,30,{attitude:"pc",initiativeCard:card})]);
  const featureId="specie-"+species+(species==="hadozee"?"-schivata-hadozee":"-resistenza-della-pietra");
  const reaction={reactionId:species==="hadozee"?"hadozee-dodge":"stone-endurance",reactorId:"vex",reactorName:"Vex",featureId,amount:7};
  await attack("vex",11,[reaction]);
  assert.equal(meta("vex").hp,26);
  assert.deepEqual(pills("vex"),["Reazione usata"]);
  const {speciesDamageReview}=await import("../src/speciesHpTraitCore.js");
  assert.ok(speciesDamageReview(await history.getHistoryEntries(),"vex",meta("vex")).corrected);
  await undoLast();
  assert.equal(meta("vex").hp,30);
  assert.deepEqual(pills("vex"),[]);
});

test("D2 · completamento della sola Dispersione sospesa senza secondo danno o spesa",async()=>{
  const {placeClassFeatureVisual}=await import("../src/classFeatureRuntime.js");
  const subclassId="ranger-custode-degli-sciami",featureId=subclassId+"-dispersione-brulicante",pool=featureId+"-usi";
  await resetScene([token("goblin",7,7,{attitude:"enemy",initiativeCard:goblinCard}),token("r",30,30,{attitude:"pc",
    initiativeCard:{characterBuild:[{classId:"ranger",level:15,subclassId}]}})]);
  await attack("r",11,[{reactionId:"swarming-dispersal",reactorId:"r",reactorName:"r",featureId}]);
  const move=expectedDispersal=>placeClassFeatureVisual({sourceId:"r",featureId,position:{x:200,y:0},expectedDispersal});
  const pending=meta("r").conditions.instances.find(c=>c.effectId===featureId);
  const uses=()=>meta("r").classFeatureState.resources[pool].current;
  const before=uses();
  await assert.rejects(move("old"),/cambiata/);
  await move(pending.id);
  await assert.rejects(move(pending.id));
  assert.deepEqual(pills("r"),["Reazione usata"]);
  assert.equal(uses(),before);
  assert.equal(meta("r").hp,25);
});

test("D4 · Investitura prima del danno, solo sul famiglio collegato e una volta",async()=>{
  const {INVEST}=await import("../src/warlockLinks.js");
  const {INVOCATIONS,PACT}=await import("../src/warlockOptions.js");
  const card={characterBuild:[{classId:"warlock",level:12}],classFeaturesConfigured:true,
    enabledClassFeatureIds:[INVOCATIONS,INVEST,PACT,PACT+"-patto-della-catena"],
    spellbook:{pact:{familiar:"Ada",links:[{field:"familiar",id:"a",name:"Ada"}]}}};
  await resetScene([token("goblin",7,7,{attitude:"enemy",initiativeCard:goblinCard}),
    token("w",20,20,{attitude:"pc",initiativeCard:card}),token("a",30,30),token("b",30,30)]);
  const hit=targetId=>attack(targetId,11,[{reactionId:"chain-investment",reactorId:"w",reactorName:"W",featureId:INVEST,targetId}]);
  await assert.rejects(hit("b"));
  await hit("a");
  assert.equal(meta("a").hp,25);
  assert.deepEqual(pills("w"),["Reazione usata"]);
  await assert.rejects(hit("a"));
  await undoLast();
  assert.equal(meta("a").hp,30);
  assert.deepEqual(pills("w"),[]);
});

test("D4 · il Warlock caduto tra scelta e Registra non può più proteggere il famiglio",async()=>{
  const {INVEST}=await import("../src/warlockLinks.js");
  const {INVOCATIONS,PACT}=await import("../src/warlockOptions.js");
  const {planReactionFeatureSpend}=await import("../src/reactionFeatureRuntime.js");
  const initiativeCard={characterBuild:[{classId:"warlock",level:12}],classFeaturesConfigured:true,
    enabledClassFeatureIds:[INVOCATIONS,INVEST,PACT,PACT+"-patto-della-catena"],
    spellbook:{pact:{familiar:"Ada",links:[{field:"familiar",id:"a",name:"Ada"}]}}};
  const reaction={reactionId:"chain-investment",featureId:INVEST,reactorId:"w",targetId:"a"};
  const spend=hp=>planReactionFeatureSpend({reactorItem:token("w",hp,20,{initiativeCard}),reaction,initiativeState:{order:["w","a"]}});
  assert.equal(spend(10).ok,true);
  assert.equal(spend(0).ok,false);
});

const wardKey="mago-interdizione-arcana-pf";
const projector=(current,level=9)=>token("dars",40,40,{attitude:"pc",initiativeCard:{
  characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level}],abilityModifiers:{int:4}},
  classFeatureState:{resources:{[wardKey]:{current,maximum:level*2+4}}}});
const projection=(amount,targetId="vex")=>({reactionId:"projected-ward",reactorId:"dars",reactorName:"Dars",
  featureId:"mago-scuola-di-abiurazione-interdizione-proiettata",targetId,amount});
const leftWard=()=>meta("dars").classFeatureState.resources[wardKey].current;

test("MG4b19 · Interdizione Proiettata assorbe solo i danni effettivi e Annulla restituisce la reazione",async()=>{
  for (const [amount,loss,left] of [[4,0,3],[15,8,0]]) {
    await resetScene([token("goblin",30,30,{attitude:"enemy",initiativeCard:goblinCard}),token("vex",30,30,{attitude:"pc"}),projector(7)]);
    await attack("vex",amount,[projection(7)]);
    assert.equal(meta("vex").hp,30-loss);
    assert.equal(leftWard(),left);
    assert.deepEqual(pills("dars"),["Reazione usata"]);
    await undoLast();
    assert.equal(meta("vex").hp,30);
    assert.equal(leftWard(),7);
    assert.deepEqual(pills("dars"),[]);
  }
});

test("Interdizione · un solo segnale per danno confermato, incluse proiezione e rottura",async()=>{
  const seen=[];
  const stop=sdkStub.broadcast.onMessage("com.thebigpicture.initiative/embers-matched-visual",({data})=>seen.push(data));
  try {
    for (const projected of [false,true]) {
      for (const amount of [4,7,15]) {
        await resetScene([token("goblin",30,30,{attitude:"enemy",initiativeCard:goblinCard}),token("vex",30,30,{attitude:"pc"}),projector(7)]);
        seen.length=0;
        await attack(projected?"vex":"dars",amount,projected?[projection(7)]:[]);
        await new Promise(resolve=>setTimeout(resolve,30));
        const clips=()=>seen.flatMap(e=>e.layers?.map(l=>l.effect.asset.split("/").pop())||[]);
        const expected=projected?["volta","volta","sigillo-apre","sigillo-assorbe"]:amount<7?["sigillo-assorbe"]:[];
        if (amount>=7) expected.push("sigillo-cede");
        assert.deepEqual(clips().sort(),expected.map(s=>"f-wizard-"+s+"-A.webm").sort());
        if (projected) assert.deepEqual(seen.find(e=>e.spellId===projection(7).featureId).targetIds,["vex"]);
        await undoLast();
        assert.equal(leftWard(),7);
        assert.equal(clips().length,expected.length);
      }
    }
  } finally {stop();}
});

test("MG4b19 · rilegge vista, distanza, riserva e bersaglio prima di applicare il colpo",async()=>{
  await resetScene([token("goblin",30,30,{attitude:"enemy",initiativeCard:goblinCard}),token("vex",30,30,{attitude:"pc"}),projector(7)]);
  await assert.rejects(attack("vex",12,[projection(6)]),/Interdizione/);
  await assert.rejects(attack("vex",12,[projection(7),projection(7)]),/reazione/);
  await assert.rejects(attack("dars",12,[projection(7,"dars")]),/creatura/);
  await assert.rejects(attack("vex",12,[projection(7,"goblin")]),/bersaglio/);
  const mage=sceneState.items.find(i=>i.id==="dars");
  mage.position.x=4000;
  await assert.rejects(attack("vex",12,[projection(7)]),/9 m/);
  mage.position.x=0;
  meta("dars").conditions.instances.push({id:"blind",condition:"Accecato",active:true});
  await assert.rejects(attack("vex",12,[projection(7)]),/visibile/);
  assert.equal(meta("vex").hp,30);
  assert.equal(leftWard(),7);
});

test("MG4b19 · il Mago coinvolto nell’area usa una sola riserva",async()=>{
  for (const [current,left,hp] of [[14,2,40],[8,0,36],[6,0,34]]) {
    const lyra={characterBuild:[{classId:"mago",level:5,subclassId:"mago-scuola-di-invocazione"}],classFeaturesConfigured:true,
      enabledClassFeatureIds:[],spellSaveDC:14,quickActions:[{id:"cantrip",label:"Trucchetto",kind:"attack",source:{kind:"cantrip"}}]};
    await resetScene([token("lyra",30,30,{attitude:"enemy",initiativeCard:lyra}),token("vex",30,30,{attitude:"pc"}),projector(current)]);
    await runtime.executePcAttackArea({sourceId:"lyra",actionId:"cantrip",spellId:"tasha-turbine-di-spade",
      members:[{targetId:"vex",outcome:"failed"},{targetId:"dars",outcome:"failed"}],componentAmounts:{c1:6},
      attackInstanceId:"project-area-"+current,damageReactions:[projection(current)]});
    await convergeDeferredEffectsHistory();
    assert.equal(leftWard(),left);
    assert.equal(meta("vex").hp,30);
    assert.equal(meta("dars").hp,hp);
    await undoLast();
    assert.equal(leftWard(),current);
    assert.deepEqual(pills("dars"),[]);
  }
});
