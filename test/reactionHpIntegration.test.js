// CAP-REACTION, lotto 2, of docs/PIANO_AUTOMAZIONE_INCANTESIMI.md (PHB 2014): Death Ward and Warding Bond in the command of
// the damage, through the real coordinator, the area executor and History.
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
  room: { id: "reaction-hp-room", getMetadata: async () => ({}) },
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

const clientEffects = await import("../src/effectsMutations.js?reaction-hp-real-client");
globalThis.location = { pathname: "/background.html" };
const backgroundEffects = await import("../src/effectsMutations.js?reaction-hp-real-background");
globalThis.location = { pathname: "/plugin.html" };
const baseEffects = await import("../src/effectsMutations.js?reaction-hp-real-base");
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

const history = await import("../src/history.js?reaction-hp-real-history");
const historyOwner = await import("../src/historyOwner.js?reaction-hp-real-owner");
mock.module("../src/history.js", { exports: { ...history } });
const { currentSceneEpoch, markSceneEpochReady } = await import("../src/sceneEpoch.js");
const { buildSpellUnifiedPanelContract } = await import("../src/spellUnifiedPanelCore.js?reaction-hp-real-panel");
const { buildSpellAreaResolutionCommand } = await import("../src/spellAreaResolutionCommandCore.js?reaction-hp-real-command");
const { executeSpellAreaResolution } = await import("../src/spellAreaResolutionExecutor.js?reaction-hp-real-executor");
const { planEffectSaveReminderNotices } = await import("../src/effectSaveReminderCore.js?reaction-hp-real-reminder-core");
const { resolveReminder, clearReminderResolutionQueue } = await import("../src/reminderResolution.js?reaction-hp-real-reminder");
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
      roomId: "reaction-hp-room",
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


const CASTER = "caster";
const token = (id, hp, hpMax, extra = {}) => ({ id, name: id, type: "IMAGE", layer: "CHARACTER", position: { x: 0, y: 0 },
  metadata: { [META_KEY]: { hp, hpMax, conditions: { version: 2, instances: [] }, [CONCENTRATION_KEY]: {}, [SPELLS_KEY]: [], ...extra } } });
const meta = (id) => sceneState.items.find((item) => item.id === id).metadata[META_KEY];
const pills = (id) => (meta(id).conditions?.instances || []).filter((entry) => entry.active !== false).map((entry) => entry.condition).sort();

async function undoLast() {
  const entries = await history.getHistoryEntries();
  const result = await history.undoHistoryThrough(entries.at(-1).id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(normalizeHistoryUndoResult(result).outcome, HISTORY_UNDO_OUTCOME.COMMITTED, JSON.stringify(result));
}

const pill = (id, condition, mechanics, extra = {}) => ({ id, condition, active: true, mechanics, expiry: { mode: "manual" },
  endsParentOnRemoval: true, ...extra });
const conditions = (instances) => ({ conditions: { version: 2, instances } });
const ward = (id) => conditions([pill(`${id}-ward`, "Interdizione alla morte", { deathWard: true }, { targetId: id })]);
const bond = (id) => conditions([pill(`${id}-bond`, "Vincolo di interdizione", { wardingBond: true }, { targetId: id, sourceId: CASTER })]);

async function damage(itemId, amount) {
  const item = sceneState.items.find((entry) => entry.id === itemId);
  const before = item.metadata[META_KEY];
  const result = await clientEffects.runEffectsMutation([{ type: "hp:set", updates: [{
    itemId, hp: Math.max(0, before.hp - amount), hpMax: before.hpMax,
    hpIntent: { mode: "damage", amount, eventId: `hit-${itemId}-${amount}` },
  }] }], { kind: "hp", label: `Danno a ${itemId}`, targetIds: [itemId], history: { kind: "hp", label: `Danno a ${itemId}` } });
  clientEffects.requireAppliedEffectsMutation(result);
  await convergeDeferredEffectsHistory();
  return result;
}

async function castOn(spellId, slotLevel, targetId, { amount, outcome } = {}) {
  const contract = buildSpellUnifiedPanelContract({ spellId, phase: "cast", castContext: { slotLevel } });
  const command = buildSpellAreaResolutionCommand({
    contract, spellId, phase: "cast", casterId: "wizard", slotLevel, targetIds: [targetId],
    ...(outcome ? { outcomes: { [targetId]: outcome } } : {}),
    ...(amount !== undefined ? { hpAmount: amount } : {}),
    validateSpatial: false,
  });
  assert.equal(command.valid, true, JSON.stringify(command.errors));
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
    withItemMetaHistory: history.withItemMetaHistory,
  });
  assert.equal(result.status, "applied", JSON.stringify(result.errors || result));
  await convergeDeferredEffectsHistory();
  return result;
}

test("Death Ward in the coordinator: damage that would drop to 0 leaves 1 HP and ends the ward; one Undo brings it back", async () => {
  await resetScene([token(CASTER, 30, 30), token("hero", 10, 40, { attitude: "pc", ...ward("hero") })]);
  await damage("hero", 25);
  assert.equal(meta("hero").hp, 1);
  assert.deepEqual(pills("hero"), [], "no ward, no Privo di sensi");
  await damage("hero", 5);
  assert.equal(meta("hero").hp, 0, "only the first time");
  await undoLast();
  await undoLast();
  assert.equal(meta("hero").hp, 10);
  assert.deepEqual(pills("hero"), ["Interdizione alla morte"]);
});

test("ST3i11 · due danni simultanei raggiungono il caster una volta ciascuno", async () => {
  const {previewReactionHp}=await import("../src/reactionHpCore.js");
  const {calculateQuickHPChange}=await import("../src/quickHpCore.js");
  for (const saved of [false,true]) {
    await resetScene([token(CASTER,10,30,saved?ward(CASTER):{}),token("hero",40,40,bond("hero")),token("ally",40,40,bond("ally"))]);
    const entries=["hero","ally"].map((id,i)=>({item:sceneState.items.find(item=>item.id===id),
      change:calculateQuickHPChange({mode:"damage",value:5+i,hp:40,hpMax:40})}));
    const preview=previewReactionHp({entries,items:sceneState.items});
    assert.equal(preview.byId.get(CASTER).bondDamage,11);
    assert.equal(preview.byId.get(CASTER).hp,saved?1:0);
    assert.equal(preview.notes.some(note=>note.includes("il vincolo termina")),!saved);
    const updates=entries.map(({item,change})=>({itemId:item.id,hp:change.afterHP,hpMax:40,
      hpIntent:{mode:"damage",amount:change.requested,eventId:"hit-"+item.id}}));
    const result=await clientEffects.runEffectsMutation([{type:"hp:set",updates}],
      {kind:"hp",label:"Danno",targetIds:["hero","ally"],history:{kind:"hp",label:"Danno"}});
    clientEffects.requireAppliedEffectsMutation(result);
    await convergeDeferredEffectsHistory();
    assert.equal(meta(CASTER).hp,saved?1:0);
    for (const target of ["hero","ally"]) assert.deepEqual(pills(target),saved?["Vincolo di interdizione"]:[]);
    await undoLast();
    assert.deepEqual([meta("hero").hp,meta("ally").hp,meta(CASTER).hp],[40,40,10]);
  }
});

test("ST3i11 · Vincolo Raddoppiato termina per entrambi i protetti quando il caster arriva a zero", async () => {
  for (const id of ["hero", CASTER, "area"]) {
    const other=conditions([pill("third-bond","Vincolo di interdizione",{wardingBond:true},{targetId:"third",sourceId:"other"})]);
    await resetScene([token(CASTER,6,30),token("hero",40,40,bond("hero")),token("ally",32,40,bond("ally")),
      token("wizard",30,30),token("other",30,30),token("third",30,30,other)]);
    if (id==="area") await castOn("disintegrate",6,"hero",{amount:7,outcome:"failed"});
    else await damage(id,7);
    assert.equal(meta(CASTER).hp,0);
    assert.deepEqual(pills("hero"),[],id);
    assert.deepEqual(pills("ally"),[],id);
    assert.deepEqual(pills("third"),["Vincolo di interdizione"]);
    await undoLast();
    assert.deepEqual([meta("hero").hp,meta(CASTER).hp],[40,6]);
    for (const target of ["hero","ally"]) assert.deepEqual(pills(target),["Vincolo di interdizione"]);
  }
});

test("ST3i11 · Interdizione alla Morte salva il caster e conserva entrambi i vincoli", async () => {
  for (const area of [false,true]) {
    await resetScene([token(CASTER,6,30,ward(CASTER)),token("hero",40,40,bond("hero")),
      token("ally",32,40,bond("ally")),token("wizard",30,30)]);
    if (area) await castOn("disintegrate",6,"hero",{amount:7,outcome:"failed"});
    else await damage("hero",7);
    assert.equal(meta(CASTER).hp,1);
    for (const target of ["hero","ally"]) assert.deepEqual(pills(target),["Vincolo di interdizione"]);
    await damage("ally",2);
    assert.equal(meta(CASTER).hp,0);
    for (const target of ["hero","ally"]) assert.deepEqual(pills(target),[]);
  }
});

test("Warding Bond in the coordinator: the caster takes the same damage in the same command; at 0 HP the bond ends", async () => {
  await resetScene([token(CASTER, 12, 30), token("hero", 40, 40, bond("hero"))]);
  await damage("hero", 7);
  assert.deepEqual([meta("hero").hp, meta(CASTER).hp], [33, 5]);
  assert.deepEqual(pills("hero"), ["Vincolo di interdizione"]);
  await damage("hero", 6);
  assert.deepEqual([meta("hero").hp, meta(CASTER).hp], [27, 0]);
  assert.deepEqual(pills("hero"), [], "the caster at 0 HP ends the bond");
  await undoLast();
  assert.deepEqual([meta("hero").hp, meta(CASTER).hp], [33, 5], "one Undo for both creatures");
  assert.deepEqual(pills("hero"), ["Vincolo di interdizione"]);
});

// Lot U3a: the Effetti console's preview of the reactions says what the coordinator then writes.
test("the console's reaction preview matches the coordinator: Warding Bond, then the caster's Death Ward", async () => {
  const { previewReactionHp } = await import("../src/reactionHpCore.js");
  const { calculateQuickHPChange } = await import("../src/quickHpCore.js");
  await resetScene([token(CASTER, 6, 30, ward(CASTER)), token("hero", 40, 40, bond("hero"))]);
  const hero = sceneState.items.find((item) => item.id === "hero");
  const change = calculateQuickHPChange({ mode: "damage", value: 9, hp: 40, hpMax: 40 });
  const preview = previewReactionHp({ entries: [{ item: hero, change }], items: sceneState.items.map(clone) });
  await damage("hero", 9);
  assert.deepEqual([meta("hero").hp, meta(CASTER).hp], [preview.byId.get("hero").hp, preview.byId.get(CASTER).hp]);
  assert.deepEqual([meta("hero").hp, meta(CASTER).hp], [31, 1]);
});

const arcanePool="mago-interdizione-arcana-pf";
const abjurer=current=>({
  initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level:9},{classId:"chierico",level:4}],
    abilityModifiers:{int:4}},
  classFeatureState:{resources:{[arcanePool]:{current,maximum:22}}}});
const linkedState=()=>[meta(CASTER).hp,meta(CASTER).tempHp||0,meta(CASTER).classFeatureState.resources[arcanePool].current,meta("hero").hp];

for (const [amount,remaining] of [[5,[18,3,3,35]],[13,[16,0,0,27]]]) {
  test("MG4b11 · il Vincolo usa la riserva prima dei PF temporanei, anteprima e Annulla "+amount,async()=>{
    const {previewReactionHp}=await import("../src/reactionHpCore.js");
    const {calculateQuickHPChange}=await import("../src/quickHpCore.js");
    await resetScene([token(CASTER,18,30,{tempHp:3,...abjurer(8)}),token("hero",40,40,bond("hero"))]);
    const change=calculateQuickHPChange({value:amount,hp:40,hpMax:40});
    const preview=previewReactionHp({entries:[{item:sceneState.items.find(t=>t.id==="hero"),change}],items:sceneState.items});
    const caster=preview.byId.get(CASTER);
    assert.deepEqual([caster.hp,caster.tempHp,caster.bondDamage],[remaining[0],remaining[1],Math.max(0,amount-8)]);
    assert.ok(preview.notes.some(note=>note.includes("Interdizione Arcana")));
    await damage("hero",amount);
    assert.deepEqual(linkedState(),remaining);
    assert.ok((await history.getHistoryEntries()).at(-1).payload.reactions.some(rec=>rec.text.includes("Interdizione Arcana")));
    await undoLast();
    assert.deepEqual(linkedState(),[18,3,8,40]);
  });
}

test("MG4b11 · danno diretto e due protetti dividono una sola Interdizione",async()=>{
  const {quickWardChange}=await import("../src/wizardWardDamage.js");
  const {previewReactionHp}=await import("../src/reactionHpCore.js");
  await resetScene([token(CASTER,18,30,abjurer(8)),token("hero",40,40,bond("hero")),token("ally",40,40,bond("ally"))]);
  const entries=sceneState.items.map(item=>({item,change:quickWardChange(item,{value:4,mode:"damage",factor:"full",hp:meta(item.id).hp,hpMax:meta(item.id).hpMax})}));
  const preview=previewReactionHp({entries,items:sceneState.items});
  assert.equal(preview.byId.get(CASTER).hp,14);
  const updates=entries.filter(e=>e.item.id!==CASTER).map(({item,change})=>({itemId:item.id,hp:change.afterHP,hpMax:40,
    hpIntent:{mode:"damage",amount:4,eventId:item.id}}));
  const result=await clientEffects.runEffectsMutation([entries.find(e=>e.item.id===CASTER).change.ward.operation,{type:"hp:set",updates}],
    {kind:"hp",label:"Danno",targetIds:[CASTER,"hero","ally"],history:{kind:"hp",label:"Vincolo"}});
  clientEffects.requireAppliedEffectsMutation(result);
  await convergeDeferredEffectsHistory();
  assert.deepEqual(linkedState(),[14,0,0,36]);
  assert.equal(meta("ally").hp,36);
  await undoLast();
  assert.deepEqual(linkedState(),[18,0,8,40]);
  assert.equal(meta("ally").hp,40);
});

for (const own of [0,4]) test("MG4b11 · Disintegrazione e Vincolo, il danno si trasferisce una volta sola, protezione del bersaglio "+own,async()=>{
  await resetScene([token("wizard",30,30),token(CASTER,18,30,abjurer(5)),
    token("hero",40,40,{...bond("hero"),...(own?abjurer(own):{})})]);
  await castOn("disintegrate",6,"hero",{amount:13,outcome:"failed"});
  assert.deepEqual(linkedState(),[10+own,0,0,27+own]);
  if (own) assert.equal(meta("hero").classFeatureState.resources[arcanePool].current,0);
  await undoLast();
  assert.deepEqual(linkedState(),[18,0,5,40]);
  if (own) assert.equal(meta("hero").classFeatureState.resources[arcanePool].current,own);
});

test("MG4b11 · un protetto che assorbe tutto non consuma la riserva del lanciatore",async()=>{
  await resetScene([token("wizard",30,30),token(CASTER,18,30,abjurer(8)),
    token("hero",40,40,{...bond("hero"),...abjurer(12)})]);
  await castOn("disintegrate",6,"hero",{amount:10,outcome:"failed"});
  assert.deepEqual(linkedState(),[18,0,8,40]);
  assert.equal(meta("hero").classFeatureState.resources[arcanePool].current,2);
  await undoLast();
  assert.equal(meta("hero").classFeatureState.resources[arcanePool].current,12);
});

test("MG4b11 · il solo Vincolo consuma la riserva del lanciatore fuori area e Annulla la ripristina",async()=>{
  await resetScene([token("wizard",30,30),token(CASTER,1,30,{...abjurer(8),...ward(CASTER)}),
    token("hero",40,40,bond("hero"))]);
  await castOn("disintegrate",6,"hero",{amount:5,outcome:"failed"});
  assert.deepEqual(linkedState(),[1,0,3,35]);
  assert.deepEqual(pills(CASTER),["Interdizione alla morte"]);
  assert.deepEqual(pills("hero"),["Vincolo di interdizione"]);
  await undoLast();
  assert.deepEqual(linkedState(),[1,0,8,40]);
});

test("MG4b11 · il Vincolo conserva il controllo della riserva del colpo diretto",async()=>{
  const {quickWardChange}=await import("../src/wizardWardDamage.js");
  await resetScene([token(CASTER,18,30,abjurer(8)),token("hero",40,40,bond("hero"))]);
  const change=quickWardChange(sceneState.items.find(t=>t.id===CASTER),{mode:"damage",factor:"full",value:4,hp:18,hpMax:30});
  meta(CASTER).classFeatureState.resources[arcanePool].current=6;
  const result=await clientEffects.runEffectsMutation([change.ward.operation,{type:"hp:set",updates:[
    {itemId:"hero",hp:33,hpMax:40,hpIntent:{mode:"damage",amount:7,eventId:"attack"}}]}],
    {kind:"hp",label:"Danno",targetIds:[CASTER,"hero"],history:{kind:"hp",label:"Vincolo"}});
  assert.equal(result.status,"conflict");
  assert.deepEqual(linkedState(),[18,0,6,40]);
});

test("MG4b6 · Disintegrazione verifica i PF residui senza consumare due volte l’Interdizione",async()=>{
  const pool="mago-interdizione-arcana-pf";
  const mage=current=>token("mage",10,40,{attitude:"pc",...ward("mage"),
    initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level:9}],abilityModifiers:{int:4}},
    classFeatureState:{resources:{[pool]:{current,maximum:22}}}});
  for(const [balance,hp,after,protectedFromDeath] of [[15,10,3,true],[5,3,0,true],[2,1,0,false]]) {
    await resetScene([token("wizard",30,30),mage(balance)]);
    await castOn("disintegrate",6,"mage",{amount:12,outcome:"failed"});
    assert.deepEqual([meta("mage").hp,meta("mage").classFeatureState.resources[pool].current],[hp,after]);
    assert.deepEqual(pills("mage"),protectedFromDeath?["Interdizione alla morte"]:[]);
    await undoLast();
    assert.deepEqual([meta("mage").hp,meta("mage").classFeatureState.resources[pool].current],[10,balance]);
  }
});

test("Death Ward in the area command: Power Word Kill does nothing but end the ward; Disintegrate leaves 1 HP", async () => {
  await resetScene([token("wizard", 30, 30), token("orc", 50, 60, { attitude: "enemy", ...ward("orc") })]);
  const result = await castOn("power-word-kill", 9, "orc");
  assert.equal(meta("orc").hp, 50, "no death");
  assert.deepEqual(pills("orc"), []);
  assert.ok(result.notes?.some((note) => /non muore/u.test(note)), JSON.stringify(result.notes));
  await resetScene([token("wizard", 30, 30), token("orc", 20, 60, { attitude: "enemy", ...ward("orc") })]);
  await castOn("disintegrate", 6, "orc", { amount: 75, outcome: "failed" });
  assert.equal(meta("orc").hp, 1, "not reduced to dust");
  assert.deepEqual(pills("orc"), []);
});

// Lot U3b: the reasons reach the History entry, from the coordinator and from the area command's own HP write.
test("the History keeps why the HP differ: Warding Bond on the caster, Death Ward on the warded creature", async () => {
  await resetScene([token(CASTER, 30, 30), token("hero", 40, 40, bond("hero"))]);
  await damage("hero", 7);
  assert.deepEqual((await history.getHistoryEntries()).at(-1).payload?.reactions,
    [{ id: CASTER, protectedId: "hero", kind: "warding-bond", text: "Vincolo di interdizione: 7 danni con hero" }]);
  await resetScene([token("hero", 10, 40, { attitude: "pc", ...ward("hero") })]);
  await damage("hero", 25);
  assert.deepEqual((await history.getHistoryEntries()).at(-1).payload?.reactions,
    [{ id: "hero", kind: "death-ward", text: "Interdizione alla morte: resta a 1 PF, l'interdizione termina" }]);
  await resetScene([token("wizard", 30, 30), token("orc", 20, 60, { attitude: "enemy", ...ward("orc") })]);
  await castOn("disintegrate", 6, "orc", { amount: 75, outcome: "failed" });
  assert.deepEqual((await history.getHistoryEntries()).at(-1).payload?.reactions,
    [{ id: "orc", kind: "death-ward", text: "Interdizione alla morte: resta a 1 PF, l'interdizione termina" }]);
});

test("massive damage: Morto carries its reason on the pill and in the combat log line", async () => {
  const { combatEventFromHistoryEntry } = await import("../src/combatLogCore.js");
  const { buildCombatLogPresentation } = await import("../src/combatLogPresentationCore.js");
  const { MASSIVE_DAMAGE_DETAIL } = await import("../src/deathSaveCore.js");
  await resetScene([token("hero", 10, 20, { attitude: "pc" })]);
  await damage("hero", 31);
  const dead = (meta("hero").conditions?.instances || []).find((entry) => entry.condition === "Morto");
  assert.equal(dead?.effectDetail, MASSIVE_DAMAGE_DETAIL);
  const entry = (await history.getHistoryEntries()).at(-1);
  const lines = buildCombatLogPresentation({}, [combatEventFromHistoryEntry(entry, { round: 1 })])
    .events[0].details.flatMap((section) => section.lines);
  assert.ok(lines.some((line) => line.includes(`+ Morto (${MASSIVE_DAMAGE_DETAIL})`)), lines.join("\n"));
});

// Lot U6' of the system UX audit: a long rest takes the temporary hit points away with a "rest" intent; that is no
// damage, so neither Warding Bond nor a condition that ends on damage reacts to it.
test("a rest that takes the temporary hit points away is no damage: no Warding Bond, no condition ended", async () => {
  const charm = pill("hero-charm", "Affascinato", { endsOnDamage: true }, { targetId: "hero" });
  const bonded = bond("hero").conditions.instances;
  await resetScene([token(CASTER, 30, 30), token("hero", 40, 40, { tempHp: 6, conditions: { version: 2, instances: [...bonded, charm] } })]);
  const result = await clientEffects.runEffectsMutation([{ type: "hp:set", damageEnds: false, updates: [{
    itemId: "hero", hp: 40, hpMax: 40, tempHp: 0, hpIntent: { mode: "rest", amount: 0, eventId: "rest-1" },
    expectedHP: { present: true, value: 40 }, expectedHPMax: { present: true, value: 40 },
  }] }], { kind: "rest", label: "Riposo lungo del gruppo · 1 PG", targetIds: ["hero"], history: { kind: "rest", label: "Riposo" } });
  clientEffects.requireAppliedEffectsMutation(result);
  await convergeDeferredEffectsHistory();
  assert.equal(meta("hero").tempHp ?? 0, 0);
  assert.equal(meta(CASTER).hp, 30, "Warding Bond shares no rest");
  assert.deepEqual(pills("hero"), ["Affascinato", "Vincolo di interdizione"]);
  const entry = (await history.getHistoryEntries()).at(-1);
  assert.equal(entry.payload?.reactions, undefined);
  assert.deepEqual(entry.payload?.tempHp, [{ id: "hero", before: 6, after: 0, mode: "removed" }]);
});

test("Warding Bond in the area command: the caster's own entry, with its History", async () => {
  await resetScene([token(CASTER, 30, 30), token("wizard", 30, 30), token("hero", 40, 40, bond("hero"))]);
  await castOn("disintegrate", 6, "hero", { amount: 12, outcome: "failed" });
  assert.deepEqual([meta("hero").hp, meta(CASTER).hp], [28, 18]);
  await undoLast();
  assert.deepEqual([meta("hero").hp, meta(CASTER).hp], [40, 30]);
});
