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

const notices=[];
const sdk = {
  notification:{show:async message=>{notices.push(message);}},
  onReady() {},
  player: { getRole: async () => role },
  room: {
    id: "wild-magic-room",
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
const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
const { planWildMagicSurgeAction, WILD_MAGIC_SURGE_FEATURE_ID, WILD_MAGIC_TIDES_POOL_ID } = await import("../src/wildMagicSurgeCore.js");
const { applyWildMagicSurgePlan } = await import("../src/wildMagicSurgeRuntime.js");
const { combatEventFromHistoryEntryV3 } = await import("../src/combatLogV3Core.js");
const { buildCombatLogPresentation } = await import("../src/combatLogPresentationCore.js");

const rows = CLASS_FEATURE_BY_ID.get(WILD_MAGIC_SURGE_FEATURE_ID).wildMagicTable;
const row = (range) => rows.find((entry) => entry.d100 === range);
const meta = (id) => sceneItems.find((item) => item.id === id).metadata[META_KEY];
const pills = (id) => (meta(id).conditions?.instances || []).map((entry) => entry.condition).sort();
const tides = () => meta("sor").classFeatureState?.resources?.[WILD_MAGIC_TIDES_POOL_ID]?.current;

test.beforeEach(async () => {
  notices.length=0;
  effects.unmountEffectsMutationCoordinatorService(); historyOwner.unmountHistoryOwner();
  sdk.room.id = `wild-magic-history-${++testSequence}`;
  sceneItems = [{ id: "sor", name: "Zefiro", type: "IMAGE", layer: "CHARACTER", position: { x: 0, y: 0 }, metadata: { [META_KEY]: {
    attitude: "pc", hp: 10, hpMax: 30, inInitiative: true,
    initiativeCard: { characterBuild: [{ classId: "stregone", level: 5, subclassId: "stregone-magia-selvaggia" }] },
    classFeatureState: { version: 1, instances: [], resources: { [WILD_MAGIC_TIDES_POOL_ID]: { current: 0, maximum: 1 } } },
  } } }];
  sceneMetadata = { ["com.thebigpicture.initiative/state"]: { round: 2, order: ["sor"], current: 0 },
    [HISTORY_KEY]: { version: 1, roomId: sdk.room.id, entries: [] } };
  roomMetadata = {};
  markSceneEpochReady("wild-magic-test");
  await historyOwner.mountHistoryOwner(); await effects.mountEffectsMutationCoordinatorService();
});
test.after(() => { effects.unmountEffectsMutationCoordinatorService(); historyOwner.unmountHistoryOwner(); });

test("ST5a · un Impulso ordinario non recupera Onde e una conferma superata non duplica l’esito", async () => {
  const ordinary=planWildMagicSurgeAction(row("11-12"),{sorcererId:"sor"});
  await applyWildMagicSurgePlan(ordinary,{sorcererId:"sor",row:row("11-12"),roll:"12"});
  assert.equal(tides(),0);
  const request={sorcererId:"sor",row:row("11-12"),roll:"11",recoverTides:true};
  await applyWildMagicSurgePlan(ordinary,request);
  assert.equal(tides(),1);
  const plant=planWildMagicSurgeAction(row("41-42"),{sorcererId:"sor"});
  await assert.rejects(applyWildMagicSurgePlan(plant,{...request,row:row("41-42"),roll:"41"}),/già disponibili/);
  assert.deepEqual(pills("sor"),[]);
  assert.equal((await history.getHistoryEntries()).length,1);
});

test("ST5e · 51–52 dà +2 CA e immunità a Dardo Incantato solo finché lo Scudo spettrale è attivo",async()=>{
  const {targetEffectiveArmorClass,targetArmorClassEffects}=await import("../src/pcAttackTargetFactsCore.js");
  const {magicMissileTargetGuard,magicMissileTargetDamage}=await import("../src/magicMissileCore.js");
  const shield=()=>meta("sor").conditions?.instances?.find(i=>i.effectId==="buff:wild-magic-51-52");
  const armor=()=>targetEffectiveArmorClass(16,targetArmorClassEffects(meta("sor"))).armorClass;
  const darts=()=>magicMissileTargetDamage({guard:magicMissileTargetGuard(sceneItems[0]),rolls:[3,4,5]}).dartDamages;
  const args={sorcererId:"sor",sorcererName:"Zefiro"};
  const result=row("51-52");
  const custom=planWildMagicSurgeAction(result,{...args,draft:{name:"Nota manuale",duration:1,unit:"minutes"}});
  assert.equal(custom.pill.options.mechanics,undefined);
  await applyWildMagicSurgePlan(planWildMagicSurgeAction(result,args),{...args,row:result,roll:"52"});
  assert.equal(shield().expiry.remaining,10);
  assert.equal(armor(),18);
  assert.deepEqual(darts(),[0,0,0]);
  shield().active=false;
  assert.equal(armor(),16);
  assert.deepEqual(darts(),[3,4,5]);
  shield().active=true;
  const [entry]=await history.getHistoryEntries();
  await history.undoHistoryThrough(entry.id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(armor(),16);
  assert.deepEqual(darts(),[3,4,5]);
});

const {planEffectSaveReminderNotices}=await import("../src/effectSaveReminderCore.js");
const {buildReminderResolutionPlan}=await import("../src/reminderResolutionCore.js");
const startOfTurn=round=>planEffectSaveReminderNotices({items:sceneItems,
  previousInitiativeState:{round:round-1,current:1,order:["sor","other"]},
  initiativeState:{round,current:0,order:["sor","other"]}});
async function surge(range) {
  const args={sorcererId:"sor",sorcererName:"Zefiro"};
  await applyWildMagicSurgePlan(planWildMagicSurgeAction(row(range),args),{...args,row:row(range),roll:range.slice(0,2)});
}
test("ST5f · 15–16 propone 5 PF una volta per turno, senza cure anticipate o oltre il massimo",async()=>{
  await surge("15-16");
  assert.equal(meta("sor").hp,10);
  assert.equal(startOfTurn(2).length,0);
  const notices=startOfTurn(3);
  assert.equal(notices.length,1);
  const [notice]=notices;
  assert.equal(notice.resolution.activation.resolutionData.suggestedAmount,5);
  assert.equal(meta("sor").conditions.instances.find(c=>c.effectId==="buff:wild-magic-15-16").sourceId,"sor");
  const heal=()=>buildReminderResolutionPlan({notice,items:sceneItems,outcome:"apply",damageRoll:5});
  const plan=heal();
  assert.equal(plan.status,"ready",plan.message);
  const ctx=await effects.getEffectsMutationSceneContext({});
  effects.requireAppliedEffectsMutation(await effects.runEffectsMutation(plan.operations,{
    kind:"reminder-resolution",label:"Rigenerazione",targetIds:plan.targetIds,metadataPatches:plan.metadataPatches,
    sideEffects:plan.sideEffects,sceneIdentity:ctx.sceneIdentity,commandId:ctx.commandId}));
  assert.equal(meta("sor").hp,15);
  assert.equal(startOfTurn(3).length,0);
  assert.equal(heal().status,"already-resolved");
  assert.equal(startOfTurn(4).length,1);
  meta("sor").hp=30;
  assert.equal(startOfTurn(4).length,0);
});
test("ST5f · 01–02 ricorda il d100 e segnala di ignorare una ripetizione",async()=>{
  await surge("01-02");
  const [notice]=startOfTurn(3);
  assert.equal(notice?.resolution?.mode,"consume");
  assert.match(JSON.stringify(notice),/d100.*01.02/);
  assert.equal(startOfTurn(4).length,1);
});

for (const range of ["69-70","89-90"]) test("ST5g · "+range+" termina solo per chi attacca o lancia e preserva altre invisibilità",async()=>{
  const {pcAttackLinkEnds}=await import("../src/pcAttackCore.js");
  const {monkCastEnds}=await import("../src/monkHandCore.js");
  meta("sor").conditions={version:2,instances:[{id:"greater",condition:"Invisibile",effectId:"greater-invisibility",active:true}]};
  await surge(range);
  const own=meta("sor").conditions.instances.find(c=>c.effectId==="wild-magic-"+range);
  assert.ok(own);
  assert.equal(own.expiry.remaining,10);
  assert.equal(own.sourceId,"sor");
  assert.deepEqual(pcAttackLinkEnds({sourceItem:sceneItems[0],targetItem:{id:"target"},attackRoll:true}).map(r=>r.instanceId),[own.id]);
  const ops=monkCastEnds(sceneItems[0],false);
  assert.deepEqual(ops.flatMap(op=>op.removals),[{itemId:"sor",instanceId:own.id}]);
  const ctx=await effects.getEffectsMutationSceneContext({});
  effects.requireAppliedEffectsMutation(await effects.runEffectsMutation(ops,{kind:"spell",label:"Lancio",
    targetIds:["sor"],sceneIdentity:ctx.sceneIdentity,commandId:ctx.commandId}));
  assert.deepEqual(pills("sor"),["Invisibile"]);
  assert.equal(meta("sor").conditions.instances[0].id,"greater");
  const [last]=(await history.getHistoryEntries()).slice(-1);
  await history.undoHistoryThrough(last.id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(pills("sor").length,2);
});

for (const [range,mode] of [["31-32","turn-end"],["41-42","turn-start"],["67-68","turn-end"]]) {
  test("ST5h · "+range+" scade al confine del turno successivo dello Stregone",async()=>{
    const {expiresAtBoundary}=await import("../src/effectsMutationCore.js");
    await surge(range);
    const list=meta("sor").conditions.instances;
    assert.equal(list.length,range==="41-42"?2:1);
    for(const entry of list) {
      const bound={mode,actorId:"sor",turnKey:"next"};
      assert.equal(expiresAtBoundary(entry,[{...bound,actorId:"other"}]),false);
      assert.equal(expiresAtBoundary(entry,[{...bound,mode:mode==="turn-end"?"turn-start":"turn-end"}]),false);
      assert.equal(expiresAtBoundary(entry,[{...bound,turnKey:entry.appliedAt.turnKey}]),false);
      assert.equal(expiresAtBoundary(entry,[bound]),true);
    }
  });
}

test("ST5h · a zero PF il vaso si rompe senza liberare da un’altra incapacità, Annulla lo ripristina",async()=>{
  meta("sor").conditions={version:2,instances:[{id:"other",condition:"Incapacitato",effectId:"independent",active:true}]};
  await surge("41-42");
  assert.equal(pills("sor").length,3);
  const ctx=await effects.getEffectsMutationSceneContext({});
  const change={type:"hp:set",updates:[{itemId:"sor",hp:0,hpMax:30,tempHp:0,
    expectedHP:{present:true,value:10},expectedHPMax:{present:true,value:30}}]};
  effects.requireAppliedEffectsMutation(await effects.runEffectsMutation([change],{kind:"hp",label:"Danno",
    targetIds:["sor"],sceneIdentity:ctx.sceneIdentity,commandId:ctx.commandId}));
  assert.equal(meta("sor").hp,0);
  assert.equal(pills("sor").includes("Pianta in vaso"),false);
  assert.deepEqual(meta("sor").conditions.instances.filter(c=>c.condition==="Incapacitato").map(c=>c.id),["other"]);
  const [last]=(await history.getHistoryEntries()).slice(-1);
  await history.undoHistoryThrough(last.id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("sor").hp,10);
  assert.deepEqual(pills("sor"),["Incapacitato","Incapacitato","Pianta in vaso"]);
});

for (const [range,limit] of [["69-70",9],["73-74",18],["95-96",9]]) {
  test("ST5n · "+range+" controlla le distanze prima di spendere l’Impulso",async()=>{
    addTarget("near",{},100);
    addTarget("far",{},2000);
    const single=range==="73-74";
    const apply=selectionIds=>{
      const args={sorcererId:"sor",selectionIds,row:row(range),roll:range.slice(0,2),recoverTides:true};
      return applyWildMagicSurgePlan(planWildMagicSurgeAction(args.row,args),args);
    };
    await assert.rejects(apply(single?["far"]:["near","far"]),new RegExp(limit+" m"));
    assert.deepEqual(pills("sor"),[]);
    assert.deepEqual(pills("near"),[]);
    assert.equal(tides(),0);
    await assert.rejects(apply(["removed"]),/bersagli/);
    await apply(["near"]);
    assert.equal(pills("near").length,1);
    assert.equal(pills("sor").length,single?0:1);
    assert.equal(tides(),1);
  });
}

test("ST5n · il 91–92 avvisa alla morte confermata, senza anticipare la scelta del tavolo",async()=>{
  await surge("91-92");
  meta("sor").hp=2;meta("sor").hpMax=6;
  await hit("83-84",["sor"],9);
  assert.ok(pills("sor").includes("Morto"));
  assert.equal(meta("sor").hp,0);
  assert.equal(notices.filter(x=>/Zefiro.*Reincarnazione/.test(x)).length,1);
});
test("ST5n · 0 PF senza morte non attiva Reincarnazione",async()=>{
  await surge("91-92");
  await hit("65-66",["sor"],11);
  assert.equal(meta("sor").hp,0);
  assert.equal(pills("sor").includes("Morto"),false);
  assert.equal(notices.some(x=>x.includes("Reincarnazione")),false);
});

function addTarget(id,defenses={},x=100) {
  sceneItems.push({id,name:id,position:{x,y:0},layer:"CHARACTER",type:"IMAGE",metadata:{[META_KEY]:{
    hp:20,hpMax:20,initiativeCard:{damageDefenses:defenses},
  }}});
}
async function hit(range,selectionIds,healTotal,recoverTides=false) {
  const request={sorcererId:"sor",sorcererName:"Zefiro",row:row(range),roll:range.slice(0,2),recoverTides};
  const plan=planWildMagicSurgeAction(request.row,{...request,selectionIds,healTotal});
  assert.equal(plan.kind,"damage");
  return applyWildMagicSurgePlan(plan,request);
}
test("MG4b16 · l’Impulso necrotico cura solo per il danno che supera le riserve e le difese",async()=>{
  addTarget("a",{resistances:["necrotic"]});
  addTarget("b");
  const ward="mago-interdizione-arcana-pf";
  const equip=(target,current)=>{
    target.initiativeCard={...target.initiativeCard,characterBuild:[{classId:"mago",level:9,subclassId:"mago-scuola-di-abiurazione"}],abilityModifiers:{int:4}};
    target.classFeatureState={resources:{[ward]:{current,maximum:22}}};
  };
  equip(meta("a"),3);
  equip(meta("b"),9);
  await hit("83-84",["a","b"],7);
  assert.deepEqual(["a","b","sor"].map(id=>meta(id).hp),[18,20,12]);
  assert.deepEqual(["a","b"].map(id=>meta(id).classFeatureState.resources[ward].current),[0,2]);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.deepEqual(["a","b"].map(id=>meta(id).classFeatureState.resources[ward].current),[3,9]);
  assert.equal(meta("sor").hp,10);
});

test("ST5i · fulmine unico su tre, resistenza, immunità, vulnerabilità, PF temporanei e Annulla",async()=>{
  addTarget("a",{resistances:["lightning"]});
  addTarget("b",{immunities:["lightning"]});
  addTarget("c",{vulnerabilities:["lightning"]});
  meta("a").tempHp=2;
  await hit("65-66",["a","b","a","c"],9,true);
  assert.deepEqual(["a","b","c","sor"].map(id=>meta(id).hp),[18,20,2,10]);
  assert.equal(meta("a").tempHp || 0,0);
  assert.equal(tides(),1);
  const entries=await history.getHistoryEntries();
  assert.equal(entries.length,1);
  await history.undoHistoryThrough(entries[0].id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("a").tempHp,2);
  assert.equal(meta("c").hp,20);
  assert.equal(tides(),0);
});
test("ST5i · danni necrotici effettivi dopo le difese e prima dei PF temporanei, cura limitata",async()=>{
  addTarget("a",{resistances:["necrotic"]});
  addTarget("b",{immunities:["necrotic"]});
  addTarget("c");
  meta("a").tempHp=6;
  await hit("83-84",["a","b","c"],7);
  assert.deepEqual(["a","b","c","sor"].map(id=>meta(id).hp),[20,20,13,20]);
  assert.equal(meta("a").tempHp,3);
  await hit("83-84",["a","c"],10);
  assert.equal(meta("sor").hp,30);
});
test("ST5i · lo Stregone selezionato subisce il danno prima della cura, in una sola registrazione",async()=>{
  addTarget("a");
  meta("sor").tempHp=2;
  await hit("83-84",["sor","sor","a"],7);
  assert.equal(meta("sor").hp,19);
  assert.equal(meta("sor").tempHp || 0,0);
  assert.equal(meta("a").hp,13);
  const entries=await history.getHistoryEntries();
  assert.equal(entries.length,1);
  await history.undoHistoryThrough(entries[0].id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("sor").hp,10);
  assert.equal(meta("sor").tempHp,2);
  assert.equal(meta("a").hp,20);
});
test("ST5i · senza immunità la scarica dello Stregone può portarlo a zero e poi curarlo",async()=>{
  meta("sor").hp=4;
  await hit("83-84",["sor"],7);
  assert.equal(meta("sor").hp,7);
  assert.equal(pills("sor").includes("Privo di sensi"),false);
});
test("ST5i · nessuna cura dopo morte per danni massicci",async()=>{
  meta("sor").hp=2;meta("sor").hpMax=6;
  await hit("83-84",["sor"],9);
  assert.equal(meta("sor").hp,0);
  assert.equal(pills("sor").includes("Morto"),true);
});
test("ST5i · Interdizione alla morte lascia un PF prima della cura",async()=>{
  meta("sor").hp=2;
  meta("sor").conditions={version:2,instances:[{id:"ward",condition:"Interdizione",active:true,mechanics:{deathWard:true}}]};
  await hit("83-84",["sor"],7);
  assert.equal(meta("sor").hp,8);
  assert.equal(pills("sor").includes("Interdizione"),false);
});

test("ST5i · bersaglio scomparso o lontano, nessun effetto parziale",async()=>{
  addTarget("a");addTarget("far",{},1100);
  await assert.rejects(hit("65-66",["a","missing"],10,true),/bersagl/i);
  await assert.rejects(hit("83-84",["a","far"],7,true),/9 m/);
  assert.equal(meta("a").hp,20);
  assert.equal(tides(),0);
  assert.equal(meta("sor").hp,10);
});

const surgeTick = async (actorId,phase,turnKey)=>{
  const targetIds=sceneItems.map(t=>t.id);
  const event={actorId,phase,turnKey};
  return effects.advanceTurnBoundaryEffects(targetIds,[event]);
};
test("ST5j · la luce controlla il raggio a fine turno, si rinnova senza duplicati e scade anche dopo l’uscita",async()=>{
  addTarget("near");
  addTarget("far",{},300);
  addTarget("immune");
  meta("immune").initiativeCard.monster={conditionImmunities:["Accecato"]};
  await surge("75-76");
  assert.deepEqual(pills("near"),[]);
  await surgeTick("near","start","b1");
  assert.deepEqual(pills("near"),[]);
  await surgeTick("near","end","b1");
  assert.deepEqual(pills("near"),["Accecato"]);
  await surgeTick("near","end","b1");
  assert.deepEqual(pills("near"),["Accecato"]);
  await surgeTick("near","end","b2");
  assert.deepEqual(pills("near"),["Accecato"]);
  await surgeTick("immune","end","i1");
  await surgeTick("far","end","f1");
  assert.deepEqual(pills("immune"),[]);
  assert.deepEqual(pills("far"),[]);
  await surgeTick("sor","end","s1");
  assert.ok(pills("sor").includes("Accecato"));
  sceneItems.find(t=>t.id==="near").position.x=500;
  await surgeTick("near","start","b3");
  assert.deepEqual(pills("near"),["Accecato"]);
  await surgeTick("near","end","b3");
  assert.deepEqual(pills("near"),[]);
});
test("ST5j · lo stesso controllo protegge una creatura immune al veleno",async()=>{
  addTarget("undead");
  meta("undead").initiativeCard.monster={conditionImmunities:["Avvelenato"]};
  const args={sorcererId:"sor",selectionIds:["undead"],row:row("73-74"),roll:"73",recoverTides:true};
  const result=await applyWildMagicSurgePlan(planWildMagicSurgeAction(args.row,args),args);
  assert.match(result.message,/Immunità/);
  assert.deepEqual(pills("undead"),[]);
  assert.equal(tides(),1);
});
test("ST5j · azione immediata, non resta disponibile al turno successivo",async()=>{
  addTarget("actor");
  sceneMetadata["com.thebigpicture.initiative/state"]={round:3,order:["actor","sor"],current:0};
  await surge("81-82");
  assert.deepEqual(pills("sor"),["Azione aggiuntiva"]);
  await surgeTick("actor","end","a1");
  assert.deepEqual(pills("sor"),[]);
});

test("ST5k · la taglia nota cresce una sola volta, la fine ripristina la scala e i requisiti",async()=>{
  const {planTransformationTokenSizes,TRANSFORMATION_TOKEN_BEFORE_FIELD}=await import("../src/transformationTokenSizeCore.js");
  const {giantSize}=await import("../src/rangerHunter.js");
  const {wolfSizeBlocker}=await import("../src/totemWarrior.js");
  Object.assign(sceneItems[0],{scale:{x:-1,y:1},grid:{dpi:100},image:{url:"caster",width:100,height:100}});
  const sizes=()=>planTransformationTokenSizes(sceneItems,META_KEY);
  await surge("93-94");
  const caster=sceneItems[0];
  const entry=meta("sor").conditions.instances[0];
  assert.equal(giantSize(caster),null);
  assert.deepEqual(sizes().resize,[]);
  meta("sor").initiativeCard.monster={tokenSize:"medium"};
  assert.equal(giantSize(caster),true);
  assert.equal(wolfSizeBlocker(caster),"");
  const [resize]=sizes().resize;
  assert.equal(resize.cells,2);
  assert.deepEqual(resize.before.scale,{x:-1,y:1});
  meta("sor")[TRANSFORMATION_TOKEN_BEFORE_FIELD]=resize.before;
  caster.scale={x:-2,y:2};
  meta("sor").conditions.instances.push({...entry,id:"again"});
  assert.deepEqual(sizes(),{resize:[],portrait:[],restore:[]});
  meta("sor").initiativeCard.monster.tokenSize="large";
  assert.equal(sizes().resize[0].cells,3);
  assert.match(wolfSizeBlocker(caster),/Grande/);
  meta("sor").initiativeCard.monster.tokenSize="medium";
  meta("sor").conditions.instances=[];
  assert.equal(giantSize(caster),false);
  assert.deepEqual(sizes().restore[0].scale,{x:-1,y:1});
});
test("ST5k · taglia Piccola diventa Media, non Grande, e il nome della pillola da solo non basta",async()=>{
  const {giantSize}=await import("../src/rangerHunter.js");
  meta("sor").initiativeCard.monster={tokenSize:"small"};
  await surge("93-94");
  assert.equal(giantSize(sceneItems[0]),false);
  meta("sor").initiativeCard.monster.tokenSize="medium";
  meta("sor").conditions.instances[0].effectId="buff:wild-magic-93-94";
  assert.equal(giantSize(sceneItems[0]),false);
});

test("one surge, one History entry named after it: the pill, Incapacitato and Onde di Caos; one Undo takes it all back", async () => {
  const plan = planWildMagicSurgeAction(row("41-42"), { sorcererId: "sor", sorcererName: "Zefiro" });
  const result = await applyWildMagicSurgePlan(plan, { sorcererId: "sor", sorcererName: "Zefiro", recoverTides: true, row: row("41-42"), roll: "42" });
  assert.equal(result.label, "Impulso di Magia Selvaggia (42): pillola «Pianta in vaso» e Incapacitato · Onde di Caos recuperate");
  assert.deepEqual(pills("sor"), ["Incapacitato", "Pianta in vaso"]);
  assert.equal(tides(), 1);
  const entries = await history.getHistoryEntries();
  assert.equal(entries.length, 1, "a single command");
  assert.equal(entries[0].label, result.label);
  assert.equal(entries[0].payload.wildMagicSurge.roll, 42);
  assert.equal(entries[0].payload.wildMagicSurge.range, "41-42");

  const model = buildCombatLogPresentation(null, [combatEventFromHistoryEntryV3(entries[0], { sequence: 1 })]);
  assert.equal(model.events[0].title, result.label);
  const section = model.events[0].details.find((entry) => entry.label === "Impulso di Magia Selvaggia");
  assert.ok(section, "the log names the surge");
  assert.equal(section.lines[0], "Zefiro · d100 42 (41-42)");

  const undone = await history.undoHistoryThrough(entries[0].id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(undone.status, "applied");
  assert.deepEqual(pills("sor"), []);
  assert.equal(tides(), 0);
});

test("the 2d10 healing is the surge's entry too", async () => {
  const plan = planWildMagicSurgeAction(row("39-40"), { sorcererId: "sor", healTotal: "12" });
  const result = await applyWildMagicSurgePlan(plan, { sorcererId: "sor", row: row("39-40"), roll: "39" });
  assert.equal(meta("sor").hp, 22);
  assert.equal(result.label, "Impulso di Magia Selvaggia (39): +12 PF (2d10)");
  assert.equal((await history.getHistoryEntries())[0].label, result.label);
});

test("a surge resolved at the table writes nothing to the token and no History entry", async () => {
  const plan = planWildMagicSurgeAction(row("05-06"), { sorcererId: "sor" });
  const result = await applyWildMagicSurgePlan(plan, { sorcererId: "sor", row: row("05-06"), roll: "6" });
  assert.equal(result.label, "Impulso di Magia Selvaggia (06): al tavolo");
  assert.deepEqual(await history.getHistoryEntries(), []);
  const model = buildCombatLogPresentation(null, [combatEventFromHistoryEntryV3({
    id: "", kind: "class-feature", label: result.label, at: 1, changes: [],
    payload: { wildMagicSurge: { roll: 6, range: "05-06", effect: row("05-06").effect, outcome: "al tavolo", sorcererName: "Zefiro" } },
  }, { sequence: 1 })]);
  assert.equal(model.events[0].summary, "al tavolo");
});

test("the surge's clip shows once its outcome is written, the same for every row, and not twice for one roll (INT-24)", async () => {
  const shown = [];
  const stop = sdk.broadcast.onMessage("com.thebigpicture.initiative/embers-matched-visual", ({ data }) => shown.push([data.featureId || data.spellId, data.casterId, data.layers.map((layer) => layer.effectId)]));
  const settle = () => new Promise((resolve) => setTimeout(resolve, 60));
  const surge = [WILD_MAGIC_SURGE_FEATURE_ID, "sor", ["f-wild-magic-A"]];
  for (const [range, roll] of [["05-06", "6"], ["41-42", "42"]]) {
    const options = { sorcererId: "sor", row: row(range), roll };
    await applyWildMagicSurgePlan(planWildMagicSurgeAction(row(range), { sorcererId: "sor" }), options);
    await settle();
    assert.deepEqual(shown.splice(0), [surge], range);
  }
  await applyWildMagicSurgePlan(planWildMagicSurgeAction(row("05-06"), { sorcererId: "sor" }), { sorcererId: "sor", row: row("05-06"), roll: "6", shown: true });
  await settle();
  assert.deepEqual(shown, [], "the pill put after Applica is the same surge");
  stop();
});
