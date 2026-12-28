// Avvisi di reazione, lot R3b-5 (docs/STUDIO_AVVISI_REAZIONE.md §6.10): the reactions to a spell's damage cast from the
// panel, through the area command, the real coordinator, History and Undo (the harness of hpBranchSpellsIntegration.test.js).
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
  room: { id: "spell-damage-reaction-room", getMetadata: async () => ({}) },
  scene: {
    isReady: async () => sceneState.ready,
    onReadyChange(listener) {
      readyListeners.add(listener);
      return () => readyListeners.delete(listener);
    },
    getMetadata: async () => clone(sceneState.metadata),
    setMetadata: async (update) => {
      sceneState.metadata = { ...sceneState.metadata, ...clone(update) };
    },
    items: {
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

const clientEffects = await import("../src/effectsMutations.js?spell-damage-reaction-client");
globalThis.location = { pathname: "/background.html" };
const backgroundEffects = await import("../src/effectsMutations.js?spell-damage-reaction-background");
globalThis.location = { pathname: "/plugin.html" };
const baseEffects = await import("../src/effectsMutations.js?spell-damage-reaction-base");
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

const history = await import("../src/history.js?spell-damage-reaction-history");
const historyOwner = await import("../src/historyOwner.js?spell-damage-reaction-owner");
mock.module("../src/history.js", { exports: { ...history } });
const { currentSceneEpoch, markSceneEpochReady } = await import("../src/sceneEpoch.js");
const { buildSpellUnifiedPanelContract } = await import("../src/spellUnifiedPanelCore.js?spell-damage-reaction-panel");
const { buildSpellAreaResolutionCommand } = await import("../src/spellAreaResolutionCommandCore.js?spell-damage-reaction-command");
const { executeSpellAreaResolution } = await import("../src/spellAreaResolutionExecutor.js?spell-damage-reaction-executor");
const { planEffectSaveReminderNotices } = await import("../src/effectSaveReminderCore.js?spell-damage-reaction-reminder-core");
const { resolveReminder, clearReminderResolutionQueue } = await import("../src/reminderResolution.js?spell-damage-reaction-reminder");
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
      roomId: "spell-damage-reaction-room",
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


const { planReactionFeatureSpend } = await import("../src/reactionFeatureRuntime.js");

const CASTER = "caster";
const token = (id, hp, hpMax, extra = {}) => ({ id, name: id, type: "IMAGE", layer: "CHARACTER", position: { x: 0, y: 0 },
  metadata: { [META_KEY]: { hp, hpMax, conditions: { version: 2, instances: [] }, [CONCENTRATION_KEY]: {}, [SPELLS_KEY]: [], ...extra } } });
const meta = (id) => sceneState.items.find((item) => item.id === id).metadata[META_KEY];
const pills = (id) => (meta(id).conditions?.instances || []).filter((entry) => entry.active !== false).map((entry) => entry.condition).sort();
const psion = { characterBuild: [{ classId: "guerriero", level: 3, subclassId: "guerriero-guerriero-psionico" }], classFeaturesConfigured: true,
  enabledClassFeatureIds: ["guerriero-guerriero-psionico-potere-psionico-campo-protettivo"] };
const field = (targetId, amount) => ({ reactionId: "protective-field", reactorId: "dars", reactorName: "Dars",
  featureId: "guerriero-guerriero-psionico-potere-psionico-campo-protettivo", targetId, amount });

// As the panel's commit does it: the reactors' spend read from the scene, in the cast's extra operations.
// An area's placement, confirmed, as the panel sends it (test/spellAreaResolutionExecutor.test.js).
function placementFor(contract, spellId, targetIds) {
  const descriptor = contract.presentation?.placement;
  if (!descriptor?.ruleId || descriptor.policy === "automatic") return null;
  return { status: "confirmed", confirmed: true, ruleId: descriptor.ruleId, spellId, casterId: CASTER, targetLocked: true, targetIds,
    preview: { type: "circle", start: { x: 0, y: 0 }, end: { x: 150, y: 0 }, gridOrigin: { x: 0, y: 0 }, dpi: 150, targetIds, targetLocked: true } };
}

async function cast(spellId, slotLevel, outcomes, { amount, attackOutcome, sculptedIds, costs=[], damageReactions = [], status = "applied", emitMatchedClassFeatureVisual = async () => {} } = {}) {
  const contract = buildSpellUnifiedPanelContract({ spellId, phase: "cast", castContext: { slotLevel } });
  const targetIds = Object.keys(outcomes);
  const placement = placementFor(contract, spellId, targetIds);
  const command = buildSpellAreaResolutionCommand({
    contract, spellId, phase: "cast", casterId: CASTER, slotLevel, targetIds, ...(attackOutcome ? {attackOutcome} : {outcomes}),
    ...(placement ? { placement, targetLocked: true, candidateTargetIds: targetIds } : {}),
    ...(amount !== undefined ? { hpAmount: amount } : {}),
    damageReactions, sculptedIds,
    validateSpatial: false,
  });
  assert.equal(command.valid, true, JSON.stringify(command.errors));
  const extraOperations = [...costs];
  for (const reaction of damageReactions) {
    const spend = planReactionFeatureSpend({ reactorItem: sceneState.items.find((item) => item.id === reaction.reactorId),
      reaction,reactions:damageReactions,spiritContext:{items:sceneState.items,distance:()=>3},
      initiativeState: sceneState.metadata[STATE_KEY], operationId: `cast:${reaction.reactorId}:${reaction.reactionId}` });
    assert.equal(spend.ok, true, spend.message);
    extraOperations.push(...spend.operations);
  }
  const result = await executeSpellAreaResolution(command, {
    getItems: sdkStub.scene.items.getItems,
    updateItems: sdkStub.scene.items.updateItems,
    deleteItems: sdkStub.scene.items.deleteItems,
    getSceneMetadata: sdkStub.scene.getMetadata,
    setSceneMetadata: sdkStub.scene.setMetadata,
    currentSceneEpoch,
    isCurrent: () => true,
    syncHPVisuals: async () => {},
    emitFireballVisual: async () => {},
    emitMatchedClassFeatureVisual,
    withItemMetaHistory: history.withItemMetaHistory,
    extraOperations,
  });
  assert.equal(result.status, status, JSON.stringify(result.errors || result.message || result));
  await convergeDeferredEffectsHistory();
  return { result, command };
}

async function undoLast() {
  const entries = await history.getHistoryEntries();
  const result = await history.undoHistoryThrough(entries.at(-1).id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(normalizeHistoryUndoResult(result).outcome, HISTORY_UNDO_OUTCOME.COMMITTED, JSON.stringify(result));
}

test("the command keeps the reactions on the cast's own targets only", async () => {
  await resetScene([token(CASTER, 30, 30), token("vex", 30, 30, { attitude: "pc" }), token("dars", 40, 40, { attitude: "pc", initiativeCard: psion })]);
  const contract = buildSpellUnifiedPanelContract({ spellId: "blight", phase: "cast", castContext: { slotLevel: 4 } });
  const command = buildSpellAreaResolutionCommand({ contract, spellId: "blight", phase: "cast", casterId: CASTER, slotLevel: 4,
    targetIds: ["vex"], outcomes: { vex: "failed" }, hpAmount: 20, validateSpatial: false,
    damageReactions: [field("vex", 4), field("somebody-else", 4), { reactionId: "protective-field", targetId: "vex" }] });
  assert.deepEqual(command.hp.damageReactions, [{ reactionId: "protective-field", reactorId: "dars", reactorName: "Dars",
    featureId: "guerriero-guerriero-psionico-potere-psionico-campo-protettivo", targetId: "vex", amount: 4 }]);
});

test("Blight with Protective Field on the target: the reduction off the damage, the reactor's reaction and die in the same command; one Undo", async () => {
  await resetScene([token(CASTER, 30, 30), token("vex", 30, 30, { attitude: "pc" }), token("dars", 40, 40, { attitude: "pc", initiativeCard: psion })]);
  await cast("blight", 4, { vex: "failed" }, { amount: 20, damageReactions: [field("vex", 6)] });
  assert.equal(meta("vex").hp, 30 - 14, "20 less the field's 6");
  assert.deepEqual(pills("dars"), ["Reazione usata"]);
  assert.deepEqual(pills("vex"), []);
  const entries = await history.getHistoryEntries();
  assert.equal(entries.length, 1, "one command, one entry");
  assert.ok(JSON.stringify(entries.at(-1).payload).includes("Campo Protettivo di Dars: −6"), JSON.stringify(entries.at(-1).payload));
  await undoLast();
  assert.equal(meta("vex").hp, 30);
  assert.deepEqual(pills("dars"), [], "the reaction is free again");
});

test("a passed save: the reduction after the halving (decision E1)", async () => {
  await resetScene([token(CASTER, 30, 30), token("vex", 30, 30, { attitude: "pc" }), token("dars", 40, 40, { attitude: "pc", initiativeCard: psion })]);
  await cast("blight", 4, { vex: "passed" }, { amount: 20, damageReactions: [field("vex", 4)] });
  assert.equal(meta("vex").hp, 30 - 6, "20 halved is 10, less 4");
});

test("no reactions: the cast is written as before", async () => {
  await resetScene([token(CASTER, 30, 30), token("vex", 30, 30, { attitude: "pc" })]);
  await cast("blight", 4, { vex: "failed" }, { amount: 20 });
  assert.equal(meta("vex").hp, 10);
  assert.equal(JSON.stringify((await history.getHistoryEntries()).at(-1).payload).includes("Campo Protettivo"), false);
});

test("the combat log says why: the reaction's line on the target's HP", async () => {
  const { combatEventFromHistoryEntry } = await import("../src/combatLogCore.js");
  const { buildCombatLogPresentation } = await import("../src/combatLogPresentationCore.js");
  await resetScene([token(CASTER, 30, 30), token("vex", 30, 30, { attitude: "pc" }), token("dars", 40, 40, { attitude: "pc", initiativeCard: psion })]);
  await cast("blight", 4, { vex: "failed" }, { amount: 20, damageReactions: [field("vex", 6)] });
  const entry = (await history.getHistoryEntries()).at(-1);
  const lines = buildCombatLogPresentation({}, [combatEventFromHistoryEntry(entry, { round: 1 })])
    .events[0].details.flatMap((section) => section.lines);
  assert.ok(lines.some((line) => line.includes("Campo Protettivo di Dars: −6")), lines.join("\n"));
});

// Cutting Words: one line on the roll, every creature of the cast pays it, before the save; the bard's reaction and
// one Bardic Inspiration once.
test("Cutting Words on a two-creature cast: the roll reduced for both, before the halving; one reaction and one die", async () => {
  const bard = { characterBuild: [{ classId: "bardo", level: 5, subclassId: "bardo-collegio-della-sapienza" }], classFeaturesConfigured: true,
    enabledClassFeatureIds: ["bardo-collegio-della-sapienza-parole-taglienti"], abilityModifiers: { cha: 3 } };
  await resetScene([token(CASTER, 30, 30, { attitude: "enemy" }), token("vex", 30, 30, { attitude: "pc" }), token("mira", 30, 30, { attitude: "pc" }),
    token("bard", 30, 30, { attitude: "pc", initiativeCard: bard })]);
  const words = { reactionId: "cutting-words", reactorId: "bard", reactorName: "Piumazzo", featureId: "bardo-collegio-della-sapienza-parole-taglienti",
    targetId: "vex", amount: 4 };
  const cuts = [];
  await cast("fireball", 3, { vex: "failed", mira: "passed" }, { amount: 20, damageReactions: [words],
    emitMatchedClassFeatureVisual: async (event) => { cuts.push([event.featureId, event.casterId, event.targetIds]); } });
  assert.deepEqual(cuts, [[words.featureId, "bard", [CASTER]]], "its clips once, on the creature that rolled");
  assert.equal(meta("vex").hp, 30 - 16, "20 − 4");
  assert.equal(meta("mira").hp, 30 - 8, "(20 − 4) / 2");
  assert.deepEqual(pills("bard"), ["Reazione usata"]);
  const inspiration = Object.values(meta("bard").classFeatureState?.resources || {});
  assert.equal(inspiration.length, 1, "one pool spent");
  assert.equal(inspiration[0].current, inspiration[0].maximum - 1, "one Bardic Inspiration");
  await undoLast();
  assert.equal(meta("vex").hp, 30);
  assert.equal(meta("mira").hp, 30);
  assert.deepEqual(pills("bard"), []);
  assert.ok(Object.values(meta("bard").classFeatureState?.resources || {}).every((pool) => pool.current === undefined || pool.current === pool.maximum),
    "the die is back");
});

test("MG4b13 · Dardo Tracciante, la riserva dell’attaccante precede la resistenza al danno riflesso",async()=>{
  const pool="mago-interdizione-arcana-pf";
  const mage=current=>({
    initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level:9}],abilityModifiers:{int:4},
      damageDefenses:{resistances:["radiant"]}},
    classFeatureState:{resources:{[pool]:{current,maximum:22}}}});
  const paladin={characterBuild:[{classId:"paladino",level:20,subclassId:"paladino-giuramento-di-redenzione"}]};
  for (const [current,hp,left] of [[2,39,0],[7,40,2]]) {
    await resetScene([token(CASTER,40,40,mage(current)),token("p",40,40,{attitude:"pc",initiativeCard:paladin})]);
    await cast("guiding-bolt",1,{p:""},{amount:21,attackOutcome:"hit"});
    const state=()=>[meta("p").hp,meta(CASTER).hp,meta(CASTER).classFeatureState.resources[pool].current];
    assert.deepEqual(state(),[30,hp,left]);
    await undoLast();
    assert.deepEqual(state(),[40,40,current]);
  }
});

test("P7i · Dardo Tracciante restituisce danno solo sul colpo, Annulla ripristina anche il lanciatore",async()=>{
  const paladin={characterBuild:[{classId:"paladino",level:20,subclassId:"paladino-giuramento-di-redenzione"}]};
  await resetScene([token(CASTER,40,40),token("p",40,40,{attitude:"pc",initiativeCard:paladin})]);
  await cast("guiding-bolt",1,{p:""},{amount:21,attackOutcome:"hit"});
  assert.equal(meta("p").hp,30);
  assert.equal(meta(CASTER).hp,35);
  await undoLast();
  assert.equal(meta(CASTER).hp,40);
});

test("P7i · Palla di Fuoco dimezzata solo per il Paladino protetto, senza ritorsione",async()=>{
  const paladin={characterBuild:[{classId:"paladino",level:20,subclassId:"paladino-giuramento-di-redenzione"}]};
  await resetScene([token(CASTER,40,40),token("p",40,40,{attitude:"pc",initiativeCard:paladin}),
    token("q",40,40,{attitude:"pc",initiativeCard:paladin,redemptionExcluded:["token:"+CASTER]})]);
  await cast("fireball",3,{p:"failed",q:"failed"},{amount:21});
  assert.equal(meta("p").hp,30);
  assert.equal(meta("q").hp,19);
  assert.equal(meta(CASTER).hp,40);
  await undoLast();
  assert.equal(meta("p").hp,40);
});

test("P7i · il lancio ad area esclude anche chi supera il TS, Annulla ripristina la protezione",async()=>{
  const paladin={characterBuild:[{classId:"paladino",level:20,subclassId:"paladino-giuramento-di-redenzione"}]};
  await resetScene([token(CASTER,40,40,{attitude:"pc",initiativeCard:paladin}),token("p",40,40),token("q",40,40)]);
  await cast("fireball",3,{p:"passed",q:"failed"},{amount:21});
  assert.deepEqual(meta(CASTER).redemptionExcluded,["token:p","token:q"]);
  await undoLast();
  assert.ok(!meta(CASTER).redemptionExcluded);
});

test("CH9f · Legame Espansivo dimezza solo il danno trasferito di Palla di Fuoco",async()=>{
  const domain="chierico-dominio-della-pace";
  const guard={reactionId:"protective-bond",reactorId:"dars",reactorName:"Dars",featureId:domain+"-legame-protettivo",targetId:"vex"};
  const member=id=>({attitude:"pc",conditions:{version:2,instances:[{id,sourceId:"vex",effectId:domain+"-legame-incoraggiante",
    parentEffectId:"pace",type:"class-feature",condition:"Legame Incoraggiante",active:true,mechanics:{bondMeters:18,protectiveBond:true}}]}});
  await resetScene([token(CASTER,30,30),token("vex",30,30,member("one")),token("dars",40,40,member("two"))]);
  const shown=[];
  await cast("fireball",3,{vex:"passed",dars:"failed"},{amount:20,damageReactions:[guard],
    emitMatchedClassFeatureVisual:async e=>shown.push([e.featureId,e.casterId,e.targetIds])});
  assert.equal(meta("vex").hp,30);
  assert.equal(meta("dars").hp,15);
  assert.ok(pills("dars").includes("Reazione usata"));
  assert.deepEqual(shown,[[guard.featureId,"dars",["vex"]]]);
  await undoLast();
  assert.equal(meta("dars").hp,40);
  assert.ok(!pills("dars").includes("Reazione usata"));
});

test("MG4b12 · Legame Protettivo usa il saldo dopo il colpo diretto, prima della resistenza",async()=>{
  const domain="chierico-dominio-della-pace",pool="mago-interdizione-arcana-pf";
  const guard={reactionId:"protective-bond",reactorId:"dars",reactorName:"Dars",featureId:domain+"-legame-protettivo",targetId:"vex"};
  const member=id=>({attitude:"pc",conditions:{version:2,instances:[{id,sourceId:"vex",effectId:domain+"-legame-incoraggiante",
    parentEffectId:"pace",type:"class-feature",condition:"Legame Incoraggiante",active:true,mechanics:{bondMeters:18,protectiveBond:true}}]}});
  for (const [direct,initial,hp,after] of [[false,6,38,0],[true,24,37,0],[true,32,40,2]]) {
    await resetScene([token(CASTER,30,30),token("vex",30,30,member("one")),
      token("dars",40,40,{...member("two"),initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level:15}],abilityModifiers:{int:4}},
        classFeatureState:{resources:{[pool]:{current:initial,maximum:34}}}})]);
    await cast("fireball",3,{vex:"passed",...(direct?{dars:"failed"}:{})},{amount:20,damageReactions:[guard]});
    const state=()=>[meta("vex").hp,meta("dars").hp,meta("dars").classFeatureState.resources[pool].current,pills("dars").includes("Reazione usata")];
    assert.deepEqual(state(),[30,hp,after,true]);
    await undoLast();
    assert.deepEqual(state(),[30,40,initial,false]);
  }
});

test("P7g · Palla di Fuoco sul Guardiano e sull’alleato, due danni distinti e un solo Annulla",async()=>{
  const subclassId="paladino-giuramento-di-redenzione";
  const guard={reactionId:"aura-of-guardian",reactorId:"dars",reactorName:"Dars",featureId:subclassId+"-aura-del-guardiano",targetId:"vex"};
  const paladin={characterBuild:[{classId:"paladino",level:7,subclassId}],damageDefenses:{resistances:["fire"]}};
  for (const both of [true,false]) {
    await resetScene([token(CASTER,30,30),token("vex",30,30,{attitude:"pc"}),
      token("dars",40,40,{attitude:"pc",initiativeCard:paladin})]);
    const shown=[];
    await cast("fireball",3,{vex:"passed",...(both?{dars:"failed"}:{})},{amount:20,damageReactions:[guard],
      emitMatchedClassFeatureVisual:async e=>shown.push([e.featureId,e.casterId,e.targetIds])});
    assert.equal(meta("vex").hp,30);
    assert.equal(meta("dars").hp,both?20:30);
    assert.deepEqual(pills("dars"),["Reazione usata"]);
    assert.deepEqual(shown,[[guard.featureId,"dars",["vex"]]]);
    await undoLast();
    assert.equal(meta("dars").hp,40);
    assert.deepEqual(pills("dars"),[]);
  }
});

for(const amount of [6,12]) test("C5 · Schivata su incantesimo, "+amount+" danni, traccia anche se azzerati",async()=>{
  const card={characterBuild:[{classId:"guerriero",level:5}],species:{id:"hadozee"}};
  await resetScene([token(CASTER,30,30),token("vex",30,30,{attitude:"pc",initiativeCard:card})]);
  const reaction={reactionId:"hadozee-dodge",featureId:"specie-hadozee-schivata-hadozee",reactorId:"vex",
    targetId:"vex",reactorName:"Vex",amount:6};
  await cast("blight",4,{vex:"failed"},{amount,damageReactions:[reaction]});
  assert.equal(meta("vex").hp,36-amount);
  const {speciesDamageReview}=await import("../src/speciesHpTraitCore.js");
  assert.ok(speciesDamageReview(await history.getHistoryEntries(),"vex",meta("vex")).corrected);
});

test("MG5e · nessun danno se cambia il conteggio dopo la scelta",async()=>{
  const {overchannelOffer,planOverchannel}=await import("../src/wizardOverchannel.js");
  const pool="mago-saturazione-magica-usi",spell={id:"fireball",level:3},session={phase:"cast",slotLevel:3};
  const caster=token(CASTER,90,90,{attitude:"pc",initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-invocazione",level:14}]},
    classFeatureState:{resources:{[pool]:{current:1}}}});
  const costs=planOverchannel(caster,spell,session,overchannelOffer(caster,spell,session),15,"stale");
  caster.metadata[META_KEY].classFeatureState.resources[pool].current=2;
  await resetScene([caster,token("other",90,90)]);
  await cast("fireball",3,{other:"passed"},{amount:48,costs,status:"failed"});
  assert.equal(meta("other").hp,90);
  assert.equal(meta(CASTER).hp,90);
  assert.equal(meta(CASTER).classFeatureState.resources[pool].current,2);
});

for (const self of [false,true]) test("MG5e · danni ai bersagli e al Mago, un solo Annulla, lanciatore nell’area "+self,async()=>{
  const {overchannelOffer,planOverchannel}=await import("../src/wizardOverchannel.js");
  const pool="mago-saturazione-magica-usi";
  const caster=token(CASTER,90,90,{attitude:"pc",initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-invocazione",level:14}],
    damageDefenses:{immunities:["necrotic"],resistances:["fire"]}},classFeatureState:{resources:{[pool]:{current:1}}}});
  await resetScene([caster,token("other",90,90)]);
  const spell={id:"fireball",level:3},session={phase:"cast",slotLevel:3};
  const costs=planOverchannel(caster,spell,session,overchannelOffer(caster,spell,session),15,"again");
  await cast("fireball",3,{other:"passed",...(self?{[CASTER]:"failed"}:{})},{amount:48,costs});
  assert.equal(meta("other").hp,66);
  assert.equal(meta(CASTER).hp,self?51:75);
  assert.equal(meta(CASTER).classFeatureState.resources[pool].current,2);
  await undoLast();
  assert.equal(meta("other").hp,90);
  assert.equal(meta(CASTER).hp,90);
  assert.equal(meta(CASTER).classFeatureState.resources[pool].current,1);
});

test("MG5b · Trucchetto Potente come in Attacchi, 11 danni e nessuno svantaggio sul successo",async()=>{
  const caster=token(CASTER,30,30,{initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-invocazione",level:6}]}});
  await resetScene([caster,token("other",30,30)]);
  await cast("xanathar-morsa-del-gelo",null,{other:"passed"},{amount:11});
  assert.equal(meta("other").hp,25);
  assert.deepEqual(pills("other"),[]);
  await undoLast();
  assert.equal(meta("other").hp,30);
});

test("MG5b · il successo protetto non consuma l’Interdizione, il successo ordinario prende metà prima delle difese",async()=>{
  const caster=token(CASTER,30,30,{initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-invocazione",level:6}]}});
  await resetScene([caster,projector(3),token("other",30,30,{initiativeCard:{damageDefenses:{resistances:["thunder"]}}}),token("third",30,30)]);
  await cast("xanathar-rombo-di-tuono",0,{dars:"passed",other:"passed",third:"failed"},{amount:11,sculptedIds:["dars"]});
  assert.equal(meta("dars").hp,40);
  assert.equal(leftWard(),3);
  assert.equal(meta("other").hp,28);
  assert.equal(meta("third").hp,19);
  await undoLast();
  assert.equal(meta("other").hp,30);
});

test("MG5a · Palla di Fuoco protegge solo la creatura scelta, lascia intatta l’Interdizione e si annulla",async()=>{
  const mage=token(CASTER,30,30,{initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-invocazione",level:5}]}});
  await resetScene([mage,projector(4),token("other",30,30),token("third",30,30)]);
  const {command}=await cast("fireball",3,{dars:"passed",other:"passed",third:"failed"},{amount:15,sculptedIds:["dars"]});
  assert.equal(command.outcomes.byTarget.dars,"passed");
  assert.equal(command.hp.outcomeFactors.dars,"zero");
  assert.equal(meta("dars").hp,40);
  assert.equal(leftWard(),4);
  assert.equal(meta("other").hp,23);
  assert.equal(meta("third").hp,15);
  await undoLast();
  assert.equal(meta("other").hp,30);
  assert.equal(meta("third").hp,30);
  assert.equal(leftWard(),4);
});

test("MG5a · al lancio la perdita del privilegio impedisce l’intera operazione",async()=>{
  await resetScene([token(CASTER,30,30),token("dars",30,30),token("third",30,30)]);
  const {result}=await cast("fireball",3,{dars:"passed",third:"failed"},{amount:15,sculptedIds:["dars"],status:"rejected"});
  assert.match(JSON.stringify(result),/Plasmare Incantesimi/);
  assert.equal(meta("third").hp,30);
  assert.equal((await history.getHistoryEntries()).length,0);
});

const wardKey="mago-interdizione-arcana-pf";
const projector=(current,level=9)=>token("dars",40,40,{attitude:"pc",initiativeCard:{
  characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level}],abilityModifiers:{int:4}},
  classFeatureState:{resources:{[wardKey]:{current,maximum:level*2+4}}}});
const projection=(amount,targetId="vex")=>({reactionId:"projected-ward",reactorId:"dars",reactorName:"Dars",
  featureId:"mago-scuola-di-abiurazione-interdizione-proiettata",targetId,amount});
const leftWard=()=>meta("dars").classFeatureState.resources[wardKey].current;

test("MG4b19 · Interdizione Proiettata dopo il TS conserva il residuo anche quando il bersaglio non perde PF",async()=>{
  for (const [amount,hp,rest] of [[10,30,2],[24,25,0]]) {
    await resetScene([token(CASTER,30,30),token("vex",30,30,{attitude:"pc"}),projector(7)]);
    await cast("blight",4,{vex:"passed"},{amount,damageReactions:[projection(7)]});
    assert.equal(meta("vex").hp,hp);
    assert.equal(leftWard(),rest);
    assert.deepEqual(pills("dars"),["Reazione usata"]);
    await undoLast();
    assert.equal(meta("vex").hp,30);
    assert.equal(leftWard(),7);
    assert.deepEqual(pills("dars"),[]);
  }
});

test("MG4b19 · la protezione scelta sull’area precede il danno simultaneo al Mago, in entrambi gli ordini",async()=>{
  for (const reverse of [false,true]) {
    const pair=[token("vex",30,30,{attitude:"pc"}),projector(7)];
    await resetScene([token(CASTER,30,30),...reverse?pair.reverse():pair]);
    await cast("fireball",3,reverse?{dars:"failed",vex:"passed"}:{vex:"passed",dars:"failed"},
      {amount:10,damageReactions:[projection(7)]});
    assert.equal(meta("vex").hp,30);
    assert.equal(meta("dars").hp,32);
    assert.equal(leftWard(),0);
    await undoLast();
    assert.equal(meta("dars").hp,40);
    assert.equal(leftWard(),7);
    assert.deepEqual(pills("dars"),[]);
  }
});
