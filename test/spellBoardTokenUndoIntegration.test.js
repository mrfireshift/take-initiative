import assert from "node:assert/strict";
import test, { mock } from "node:test";
import {
  createVersionedIndexedDB,
  versionedKeyRange,
} from "../test-support/fakeVersionedIndexedDb.js";

const previousIndexedDB = globalThis.indexedDB;
const previousKeyRange = globalThis.IDBKeyRange;
globalThis.indexedDB = createVersionedIndexedDB();
globalThis.IDBKeyRange = versionedKeyRange;

const META_KEY = "com.thebigpicture.initiative/meta";
const SPELLS_KEY = "com.thebigpicture.initiative/spells";
const CONCENTRATION_KEY = "com.thebigpicture.initiative/concentration";
const BOARD_TOKEN_KEY = "com.thebigpicture.initiative/spellBoardToken";
const HISTORY_KEY = "com.thebigpicture.initiative/history";
const clone = (value) => value === undefined ? undefined : structuredClone(value);

const sceneState = {
  ready: true,
  metadata: {},
  items: [],
  addCalls: [],
  addAttempts: 0,
  failAddAt: null,
};
const readyListeners = new Set();
const broadcastListeners = new Map();

function currentItems(selector) {
  if (typeof selector === "function") {
    return sceneState.items.filter(selector).map(clone);
  }
  const wanted = Array.isArray(selector) ? new Set(selector) : null;
  return sceneState.items
    .filter((item) => !wanted || wanted.has(item?.id))
    .map(clone);
}

function imageBuilder() {
  let item = { type: "IMAGE" };
  const builder = {};
  const setters = [
    "id",
    "position",
    "plainText",
    "textItemType",
    "textPadding",
    "fontFamily",
    "fontSize",
    "fontWeight",
    "textLineHeight",
    "textAlign",
    "textAlignVertical",
    "textFillColor",
    "textStrokeColor",
    "textStrokeWidth",
    "scale",
    "rotation",
    "locked",
    "disableHit",
    "layer",
    "visible",
    "disableAutoZIndex",
    "zIndex",
    "metadata",
    "name",
  ];
  for (const key of setters) {
    builder[key] = (value) => {
      item = { ...item, [key]: clone(value) };
      return builder;
    };
  }
  builder.build = () => clone(item);
  return builder;
}

const sdkStub = {
  onReady: () => {},
  player: { getRole: async () => "GM" },
  room: { id: "board-token-undo-room", getMetadata: async () => ({}) },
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
    grid: {
      getDpi: async () => 150,
      getScale: async () => ({ parsed: { multiplier: 1.5, unit: "m" } }),
    },
    items: {
      getItems: async (selector) => currentItems(selector),
      getItemBounds: async (ids) => {
        const [item] = currentItems(ids);
        const x = Number(item?.position?.x);
        const y = Number(item?.position?.y);
        return {
          center: { x, y },
          max: { x: x + 50, y: y + 50 },
        };
      },
      updateItems: async (selector, updater) => {
        const drafts = currentItems(selector);
        await updater(drafts);
        const byId = new Map(drafts.map((item) => [item.id, item]));
        sceneState.items = sceneState.items.map((item) => byId.get(item.id) || item);
      },
      deleteItems: async (ids) => {
        const wanted = new Set(ids || []);
        sceneState.items = sceneState.items.filter((item) => !wanted.has(item.id));
      },
      addItems: async (items) => {
        const rawItems = clone(items || []);
        sceneState.addAttempts += rawItems.length;
        if (sceneState.failAddAt !== null && sceneState.addAttempts >= sceneState.failAddAt) {
          throw new Error("injected-board-token-add-failure");
        }
        sceneState.addCalls.push(rawItems);
        // OBR adds SDK-owned defaults during persistence. This is the field
        // difference that exposed the duplicate lifecycle representation.
        sceneState.items.push(...rawItems.map((item) => ({
          ...item,
          zIndex: item.zIndex ?? 0,
        })));
      },
    },
    local: {
      getItems: async () => [],
      getItemBounds: async () => null,
      addItems: async () => {},
      updateItems: async () => {},
      deleteItems: async () => {},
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
    buildImage: () => imageBuilder(),
    buildLabel: (...args) => ({ type: "LABEL", args }),
    buildPath: (...args) => ({ type: "PATH", args }),
    buildText: (...args) => ({ type: "TEXT", args }),
    buildShape: (...args) => ({ type: "SHAPE", args }),
    Command: class Command {},
  },
});

const effects = await import("../src/effectsMutations.js");
const clientEffects = await import("../src/effectsMutations.js?board-token-client");
const backgroundEffects = await import("../src/effectsMutations.js?board-token-background");
const history = await import("../src/history.js");
const historyOwner = await import("../src/historyOwner.js");
const { currentSceneEpoch } = await import("../src/sceneEpoch.js");
const { buildSpellUnifiedPanelContract } = await import("../src/spellUnifiedPanelCore.js");
const { buildSpellAreaResolutionCommand } = await import("../src/spellAreaResolutionCommandCore.js");
const { executeSpellAreaResolution } = await import("../src/spellAreaResolutionExecutor.js");
const { normalizeHistoryUndoResult, HISTORY_UNDO_OUTCOME } = await import("../src/historyUndoResultCore.js");

function casterItem() {
  return {
    id: "caster-board-token",
    name: "Mago",
    type: "IMAGE",
    layer: "CHARACTER",
    position: { x: 0, y: 0 },
    metadata: {
      [META_KEY]: {
        hp: 50,
        hpMax: 50,
        attitude: "friendly",
        conditions: [],
        [SPELLS_KEY]: [],
        [CONCENTRATION_KEY]: {},
      },
    },
  };
}

function resetScene() {
  sceneState.metadata = {
    [HISTORY_KEY]: {
      version: 1,
      roomId: sdkStub.room.id,
      entries: [],
    },
  };
  sceneState.items = [casterItem()];
  sceneState.addCalls = [];
  sceneState.addAttempts = 0;
  sceneState.failAddAt = null;
}

function animateObjectsCommand(positions) {
  const castContext = {
    animatedObjects: { counts: { tiny: 1, large: positions.length > 1 ? 1 : 0 } },
  };
  const contract = buildSpellUnifiedPanelContract({
    spellId: "animate-objects",
    phase: "cast",
    castContext,
  });
  return buildSpellAreaResolutionCommand({
    contract,
    spellId: "animate-objects",
    phase: "cast",
    source: { kind: "cast", sceneEpoch: currentSceneEpoch() },
    casterId: "caster-board-token",
    slotLevel: 5,
    castContext,
    targetIds: [],
    candidateTargetIds: [],
    targetLocked: true,
    placement: {
      status: "confirmed",
      confirmed: true,
      ruleId: "animate-objects:board-token",
      spellId: "animate-objects",
      casterId: "caster-board-token",
      targetLocked: true,
      preview: {
        type: "square",
        start: { x: 0, y: 0 },
        end: { x: 300, y: 0 },
        gridOrigin: { x: 0, y: 0 },
        dpi: 150,
        position: positions[0],
        reviewKey: "a".repeat(32),
        positions: positions.map((position, ordinal) => ({
          objectSize: ordinal === 0 ? "tiny" : "large",
          ordinal,
          position,
        })),
      },
    },
    sceneEpoch: currentSceneEpoch(),
    currentSceneEpoch: currentSceneEpoch(),
    validateSpatial: false,
  });
}

function arcaneHandCommand(castContext={}) {
  const contract = buildSpellUnifiedPanelContract({ spellId: "arcane-hand", phase: "cast" });
  return buildSpellAreaResolutionCommand({
    contract,
    spellId: "arcane-hand",
    castContext,
    phase: "cast",
    source: { kind: "cast", sceneEpoch: currentSceneEpoch() },
    casterId: "caster-board-token",
    slotLevel: 5,
    targetIds: [],
    candidateTargetIds: [],
    targetLocked: true,
    placement: {
      status: "confirmed",
      confirmed: true,
      ruleId: "arcane-hand:board-token",
      spellId: "arcane-hand",
      casterId: "caster-board-token",
      targetLocked: true,
      preview: {
        type: "circle",
        position: { x: 75, y: 75 },
      },
    },
    sceneEpoch: currentSceneEpoch(),
    currentSceneEpoch: currentSceneEpoch(),
    validateSpatial: false,
  });
}

async function cast(command) {
  const result = await executeSpellAreaResolution(command, {
    getItems: sdkStub.scene.items.getItems,
    updateItems: sdkStub.scene.items.updateItems,
    deleteItems: sdkStub.scene.items.deleteItems,
    addItems: sdkStub.scene.items.addItems,
    getItemBounds: sdkStub.scene.items.getItemBounds,
    getSceneMetadata: sdkStub.scene.getMetadata,
    setSceneMetadata: sdkStub.scene.setMetadata,
    currentSceneEpoch,
    isCurrent: () => true,
    syncHPVisuals: async () => {},
    readAuthoritativeHPVisualUpdates: async () => [],
    syncHPBatchToMemory: async () => {},
    emitFireballVisual: async () => {},
    emitMatchedSpellVisual: async () => {},
    onConcentrationWarnings: async () => {},
    onEffectSaveWarnings: async () => {},
  });
  assert.equal(result.status, "applied", JSON.stringify(result));
  return result;
}

async function boardTokens() {
  return (await sdkStub.scene.items.getItems())
    .filter((item) => item.metadata?.[BOARD_TOKEN_KEY]?.kind === "spell-board-token");
}

function isSceneLifecycleChange(change) {
  return Object.prototype.hasOwnProperty.call(change || {}, "sceneBefore")
    && Object.prototype.hasOwnProperty.call(change || {}, "sceneAfter");
}

function sdkCanonicalItem(item) {
  const { zIndex, ...rest } = item || {};
  return rest;
}

async function undoEntry(entry) {
  const result = await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  return normalizeHistoryUndoResult(result);
}

function directBoardTokenPlaces({ instanceId, spellId = "animate-objects", count = 3 }) {
  return Array.from({ length: count }, (_, index) => ({
    type: "spell-board-token:place",
    entityId: `injected-board-token-${index + 1}`,
    spellId,
    instanceId,
    casterId: "caster-board-token",
    slotLevel: 5,
    position: { x: 75 + index * 150, y: 75 },
    ...(spellId === "animate-objects"
      ? { objectSize: index === 0 ? "tiny" : "large", batch: true }
      : {}),
  }));
}

test.before(async () => {
  await historyOwner.mountHistoryOwner();
  await effects.mountEffectsMutationCoordinatorService();
});

test.after(() => {
  effects.unmountEffectsMutationCoordinatorService();
  historyOwner.unmountHistoryOwner();
  globalThis.indexedDB = previousIndexedDB;
  globalThis.IDBKeyRange = previousKeyRange;
});

const {summonBook}=await import("../src/summonBestiary.js");
const wolf={source:"MM",name:"Wolf",type:"beast",size:["M"],cr:"1/4",hp:{average:11,formula:"2d8 + 2"},ac:[13]};
const packBook=summonBook([wolf,{...wolf,name:"Badger",cr:"0"},
  {...wolf,name:"Owl"},{...wolf,name:"Cat"},
  {...wolf,name:"Riding Horse",size:["L"]},{...wolf,name:"Pony",int:2},
  {...wolf,name:"Homunculus",type:"construct"},
  {...wolf,name:"Giant Centipede"},
  ...["Skeleton","Zombie","Ghoul","Wight","Mummy"].map(name=>({...wolf,name,type:"undead"})),
  {...wolf,name:"Dretch",type:{type:"fiend",tags:["demon"]}},
  {...wolf,name:"Imp",type:{type:"fiend",tags:["devil"]}},
  {...wolf,name:"Pixie",type:"fey"},{...wolf,name:"Mud Mephit",type:"elemental"},
  {...wolf,name:"Pegasus",type:"celestial",size:["L"],cr:"2"}]);
mock.module("../src/summonBestiary.js",{exports:{summonBook,loadSummonBook:async()=>packBook}});
async function castPack(spellId="conjure-animals",slotLevel=3,refs=Array.from({length:8},(_,i)=>i?"Wolf":"Badger"),option=3,choices={},extra={}) {
  const {executeSpellApplication}=await import("../src/spellApplicationExecutor.js");
  const {getSpellDefinition}=await import("../src/spells-srd.js");
  const casterId=sceneState.items[0].id;
  const ctx=await effects.getEffectsMutationSceneContext({commandId:"pack-"+spellId});
  const positions=refs.map((_,i)=>({position:{x:225+i*150,y:75},reviewKey:"a".repeat(32)+"."+i}));
  if(["Tiny Servant","Homunculus"].includes(refs[0]))positions[0].position={x:150,y:0};
  if(spellId==="animate-dead" && positions[1])positions[1].position={x:75,y:225};
  const members=refs.map((r,i)=>({ref:r+(r==="Tiny Servant"?"|XGE":"|MM"),id:(extra.memberPrefix || "member-")+i}));
  if(refs[0]==="sign"){
    members.forEach(m=>m.ref="sign:"+spellId);
    if(spellId==="mislead")positions[0].position={x:0,y:0};
  }
  if(spellId==="simulacrum"){
    members[0].ref="copy:"+casterId;
    positions[0].position={x:150,y:0};
  }
  return executeSpellApplication({spell:getSpellDefinition(spellId),casterId,targetIds:[casterId],turns:600,requestedConcentration:true,
    appliedAt:{round:2,actorId:casterId,phase:"turn",turnKey:"2:mage"},sceneEpoch:currentSceneEpoch(),
    commandId:ctx.commandId,sceneIdentity:ctx.sceneIdentity,
    castContext:{slotLevel,phase:"cast",pack:{members,option,choices},packPlacement:{control:"gm",initiative:12,positions}},...extra});
}
const actor=t=>t?.metadata?.[META_KEY];
const source=()=>sceneState.items[0];
const summon=()=>sceneState.items[1];
const command=async(label,operations,sideEffects=[])=>{
  const ctx=await effects.getEffectsMutationSceneContext({commandId:label});
  return effects.requireAppliedEffectsMutation(await effects.runEffectsMutation(operations,{kind:"spell",label,
    targetIds:sceneState.items.map(t=>t.id),commandId:ctx.commandId,sceneIdentity:ctx.sceneIdentity,sideEffects}));
};
const damagePack=(hp,label)=>command(label,[{type:"hp:set",updates:[{itemId:summon().id,hp,hpMax:actor(summon()).hpMax,
  hpIntent:{mode:"damage",amount:actor(summon()).hp-hp}}]}]);
const manage=(saved,action,id,x=675)=>command(id,[],[{type:"pack:manage",spellId:saved.spellId,casterId:source().id,
  instanceId:id,expected:saved.instanceId,action,record:{pack:{members:[{ref:saved.ref,id}],option:0,choices:{}},slotLevel:9},
  placement:{positions:[{position:{x,y:75},reviewKey:"a".repeat(32)+".0"}],initiative:"",control:"gm"}}]);
const undoLast=async()=>assert.equal((await undoEntry((await history.getHistoryEntries()).at(-1))).outcome,HISTORY_UNDO_OUTCOME.COMMITTED);

for(const [id,level,conc,count=1] of [
  ["arcane-eye",4,true],["mage-hand",0,false],["floating-disk",1,false],["dancing-lights",0,true,4],
  ["major-image",3,true],["major-image",6,false],["mislead",5,true],["project-image",7,true],
  ["silent-image",1,true],["unseen-servant",1,false]
])test("E5.6 · "+id+" · slot "+level+" · visibilità, durata e Annulla",async()=>{
  resetScene();
  const visibility=["arcane-eye","unseen-servant"].includes(id)?"gm":"all";
  await castPack(id,level,Array(count).fill("sign"),count-1,{visibility},{requestedConcentration:conc});
  assert.equal(sceneState.items.length,1+count);
  assert.ok(actor(source())[SPELLS_KEY].some(p=>p.spellId===id));
  const hp=["project-image","unseen-servant"].includes(id);
  for(const t of sceneState.items.slice(1)){
    assert.equal(t.layer,hp?"CHARACTER":"PROP");
    assert.equal(t.visible,visibility==="all");
    assert.equal(actor(t).inInitiative,false);
    assert.equal(actor(t).spellPack.sign,true);
    assert.equal(actor(t).hp,hp?1:undefined);
  }
  if(hp){
    await damagePack(0,id);
    assert.equal(sceneState.items.length,1);
    assert.equal(actor(source())[SPELLS_KEY].length,0);
    await undoLast();
  }
  await undoLast();
  assert.equal(sceneState.items.length,1);
});

test("E5.5 · trasformazione in posto, ritorno individuale, movimento, 0 PF, concentrazione e Annulla",async()=>{
  resetScene();
  for(let i=0;i<3;i++)sceneState.items.push({...casterItem(),name:"Insetto"+i,id:"member-"+i,
    layer:i===1?"PROP":"CHARACTER",position:{x:225+150*i,y:75},image:{url:"local"},scale:{x:1,y:1},
    metadata:{keep:42,[META_KEY]:{hp:1,hpMax:1,attitude:"neutral"}}});
  const spellId="giant-insect",casterId=source().id;
  await castPack(spellId,4,Array(3).fill("Giant Centipede"),0);
  assert.equal(sceneState.items.length,4);
  assert.equal(actor(summon()).hp,11);
  assert.equal(sceneState.items[2].layer,"CHARACTER");
  assert.equal(actor(summon()).spellPack.follows,true);
  const expected=actor(summon()).spellPack.instanceId;
  summon().position.y=225;
  await damagePack(0,"schiacciato");
  assert.equal(actor(summon()).hp,1);
  assert.equal(summon().position.y,225);
  assert.equal(summon().metadata.keep,42);
  await undoLast();
  assert.equal(actor(summon()).hp,11);
  await command("congeda",[],[{type:"pack:manage",spellId,casterId,targetId:"member-1",expected}]);
  assert.equal(sceneState.items[2].layer,"PROP");
  assert.equal(actor(summon()).hp,11);
  await command("stop-insetti",[{type:"concentration:break",casterIds:[casterId],reference:expected}]);
  assert.ok(sceneState.items.slice(1).every(t=>actor(t).hp===1 && !actor(t).spellPack));
});

test("E5.4 · simulacro con risorse separate, sostituzione, Annulla e fine a 0 PF",async()=>{
  resetScene();
  Object.assign(actor(source()),{hpMax:51,attitude:"pc",creatureType:"umanoide",initiativeCard:{
    characterBuild:[{classId:"mago",level:13}],armorClass:15,spellAttackBonus:9},
    classFeatureState:{resources:{"spell-slot-3":{current:0,maximum:3}}}});
  const cast=id=>castPack("simulacrum",7,["copy"],0,{}, {requestedConcentration:false,memberPrefix:id,commandId:id});
  await cast("ice");
  assert.equal(actor(summon()).hpMax,25);
  assert.equal(actor(summon()).creatureType,"costrutto");
  assert.equal(actor(summon()).classFeatureState.resources["spell-slot-3"].current,0);
  const first=actor(summon()).actorProfileId;
  await cast("snow");
  assert.equal(sceneState.items.length,2);
  assert.notEqual(actor(summon()).actorProfileId,first);
  await undoLast();
  assert.equal(actor(summon()).actorProfileId,first);
  await damagePack(0,"melts");
  assert.equal(sceneState.items.length,1);
  assert.equal(actor(source())[SPELLS_KEY].length,0);
});
test("E5.4 · alleato planare, partenza e collegamento che conserva il soggetto",async()=>{
  resetScene();
  const spellId="planar-ally",casterId=source().id;
  const end=(t,p)=>command("end-"+t.id,[],[{type:"pack:manage",casterId,spellId,targetId:t.id,expected:p.instanceId}]);
  await castPack(spellId,6,["Pegasus"],0,{}, {recordOnly:true});
  assert.equal(actor(summon()).inInitiative,false);
  assert.equal(actor(summon()).attitude,"neutral");
  await end(summon(),actor(summon()).spellPack);
  assert.equal(sceneState.items.length,1);
  const t={...casterItem(),id:"friend",position:{x:400,y:0}};
  actor(t).creatureType="celestiale";
  sceneState.items.push(t);
  await castPack(spellId,6,[],0,{link:t.id},{recordOnly:true,commandId:"link"});
  assert.equal(actor(summon()).planarAgreement.casterId,casterId);
  await end(summon(),actor(summon()).planarAgreement);
  assert.equal(sceneState.items.length,2);
  assert.equal(actor(summon()).planarAgreement,undefined);
});

test("E5.3 · omuncolo, costo, unicità, dono dei DV e morte del creatore",async()=>{
  const {homunculusGift,endGift}=await import("../src/summonHomunculus.js");
  resetScene();
  Object.assign(actor(source()),{attitude:"pc",initiativeCard:{characterBuild:[{classId:"mago",level:11}]}});
  const create=(roll,commandId,expected)=>castPack("xanathar-creare-omuncolo",6,["Homunculus"],0,{roll,expected},
    {recordOnly:true,commandId,memberPrefix:commandId});
  await assert.rejects(create(9,"bad-roll"));
  await create(5,"new-pet");
  assert.equal(actor(source()).hp,45);
  assert.equal(actor(summon()).creatureType,"costrutto");
  await assert.rejects(create(4,"duplicate-pet",actor(source()).summonBonds.homunculus.instanceId));
  assert.equal(actor(source()).hp,45);
  assert.throws(()=>homunculusGift(source(),summon(),6,20));
  assert.throws(()=>homunculusGift(source(),summon(),5,50));
  await command("dono",homunculusGift(source(),summon(),2,9));
  assert.equal(actor(source()).hpMax,41);
  assert.equal(actor(summon()).hpMax,20);
  assert.equal(actor(source()).summonBonds.homunculus.hpMax,20);
  assert.equal(actor(summon()).hp,20);
  await command("riposo",endGift(sceneState.items,source().id));
  assert.equal(actor(source()).hpMax,50);
  assert.equal(actor(summon()).hpMax,11);
  assert.equal(actor(source()).summonBonds.homunculus.hpMax,11);
  await command("incosciente",[{type:"hp:set",updates:[{itemId:source().id,hp:0,hpMax:50,hpIntent:{mode:"damage",amount:41}}]}]);
  assert.equal(sceneState.items.length,2);
  await command("creatore-morto",[{type:"condition:add",targetIds:[source().id],conditionName:"Morto",options:{}}]);
  assert.equal(sceneState.items.length,1);
  assert.equal(actor(source()).summonBonds.homunculus,null);
  await undoLast();
  assert.equal(sceneState.items.length,2);
});

test("E5.2 · vincolo comune, cavalcatura a PF pieni e congedo definitivo",async()=>{
  resetScene();
  const greater="xanathar-trova-cavalcatura-superiore";
  const saved=()=>actor(source()).summonBonds.steed;
  const cast=(id,name,cmd,expected)=>castPack(id,4,[name],0,{expected,nature:"fiend"},
    {recordOnly:true,commandId:cmd,memberPrefix:cmd});
  await cast("find-steed","Pony","pony");
  assert.equal(actor(summon()).initiativeCard.abilityModifiers.int,-2);
  const profile=saved().actorProfileId;
  await damagePack(0,"horse-fell");
  await assert.rejects(cast(greater,"Pegasus","bad",saved().instanceId));
  await cast("find-steed","Pony","same",saved().instanceId);
  assert.equal(saved().actorProfileId,profile);
  assert.equal(actor(summon()).hp,11);
  await manage(saved(),"release","free");
  await cast(greater,"Pegasus","fly");
  assert.notEqual(saved().actorProfileId,profile);
  actor(summon()).conditions={version:2,instances:[{id:"poisoned",condition:"Avvelenato"}]};
  await manage(saved(),"dismiss","home");
  await assert.rejects(manage(saved(),"return","no-free"));
  await cast(greater,"Pegasus","back-again",saved().instanceId);
  assert.equal(actor(summon()).conditions?.instances?.length || 0,0);
});
test("E5.2 · al primo danno il destriero concede dieci round per scendere",async()=>{
  resetScene();
  await castPack("phantom-steed",3,["Riding Horse"],0,{}, {requestedConcentration:false});
  assert.equal(actor(summon()).initiativeCard.speed,30);
  await damagePack(10,"graffio");
  assert.equal(actor(source())[SPELLS_KEY].length,0);
  assert.equal(actor(summon()).spellPack.remaining,10);
  assert.equal(actor(summon()).inInitiative,false);
  const tick=n=>command("dissolvenza"+n,[{type:"effects:tick-round",delta:-n,targetIds:sceneState.items.map(t=>t.id)}]);
  await tick(9);
  assert.equal(actor(summon()).spellPack.remaining,1);
  await tick(1);
  assert.equal(sceneState.items.length,1);
});

test("E5.1 · famiglio, congedo, richiamo, cambio forma, 0 PF e scioglimento",async()=>{
  resetScene();
  const id="find-familiar";
  const saved=()=>actor(source()).summonBonds?.familiar;
  const create=(form,commandId,expected)=>castPack(id,1,[form],0,{nature:"fey",expected},
    {recordOnly:true,commandId,memberPrefix:commandId});
  await assert.rejects(create("Imp","fake"));
  await create("Owl","owl");
  assert.equal(actor(summon()).creatureType,"folletto");
  const identity=actor(summon()).actorProfileId;
  actor(summon()).initiativeCard.notes="Piuma";
  await damagePack(5,"ferita");
  await manage(saved(),"dismiss","pocket");
  assert.equal(sceneState.items.length,1);
  assert.equal(saved().status,"away");
  await manage(saved(),"return","back");
  assert.equal(actor(summon()).hp,5);
  assert.equal(actor(summon()).initiativeCard.notes.startsWith("Piuma"),true);
  assert.equal(actor(summon()).actorProfileId,identity);
  await undoLast();
  assert.equal(saved().status,"away");
  await manage(saved(),"return","back2",225);
  await assert.rejects(create("Cat","stale"));
  await create("Cat","cat",saved().instanceId);
  assert.equal(sceneState.items.length,2);
  assert.equal(actor(summon()).actorProfileId,identity);
  await damagePack(0,"fell");
  assert.equal(saved().status,"fallen");
  await assert.rejects(manage(saved(),"return","invalid"));
  await create("Cat","cat2",saved().instanceId);
  assert.equal(actor(summon()).actorProfileId,identity);
  assert.equal(actor(summon()).hp,11);
  await manage(saved(),"release","end");
  assert.equal(sceneState.items.length,1);
  assert.equal(saved(),null);
});
test("E5.1 · l'archivio mantiene il vincolo ma non esporta ID della pedina e scheda MM",async()=>{
  const {actorStateFromMeta,actorStateRestoreMeta,sameActorState}=await import("../src/actorStateArchiveCore.js");
  resetScene();
  await castPack("find-familiar",1,["Owl"],0,{}, {recordOnly:true,commandId:"traveller"});
  const saved=actor(source()).summonBonds.familiar;
  const state=actorStateFromMeta(actor(source()));
  assert.ok(!JSON.stringify(state).includes("member-0"));
  assert.ok(!sameActorState(state,actorStateFromMeta({})));
  const restored=actorStateRestoreMeta({},state);
  assert.deepEqual(restored.summonBonds.familiar,saved);
  resetScene();
  Object.assign(actor(source()),restored);
  await manage(saved,"return","new-scene");
  assert.equal(actor(summon()).actorProfileId,saved.actorProfileId);
});

test("E4.5 · benefici sulla singola scheda, limite del negromante e nessun bonus se disattivato",async()=>{
  const {shepherdSummon}=await import("../src/druidOptions.js");
  const {thrallDamage}=await import("../src/wizardThralls.js");
  const setup=(classId,subclassId,level,off=false)=>{
    resetScene();
    sceneState.items[0].metadata[META_KEY].initiativeCard={characterBuild:[{classId,subclassId,level}],
      ...(off?{classFeaturesConfigured:true,enabledClassFeatureIds:[]}:{})};
  };
  const member=()=>sceneState.items[1].metadata[META_KEY];
  setup("druido","druido-circolo-del-pastore",6);
  await castPack("conjure-animals",3,["Wolf"],0);
  assert.equal(member().hp,15);
  assert.equal(member().hpMax,15);
  assert.equal(shepherdSummon(member()).sourceId,sceneState.items[0].id);
  setup("mago","mago-scuola-di-evocazione",14);
  await castPack("conjure-animals",3,["Wolf"],0);
  assert.equal(member().tempHp,30);
  setup("mago","mago-scuola-di-evocazione",14,true);
  await castPack("conjure-animals",3,["Wolf"],0);
  assert.ok(!member().tempHp);
  setup("mago","mago-scuola-di-negromanzia",7);
  await castPack("animate-dead",3,["Skeleton","Zombie"],0,{}, {recordOnly:true});
  assert.equal(sceneState.items.length,3);
  assert.equal(member().hpMax,18);
  assert.equal(thrallDamage(sceneState.items[2],{kind:"attack"}),3);
  setup("mago","mago-scuola-di-negromanzia",7,true);
  await assert.rejects(castPack("animate-dead",3,["Skeleton","Zombie"],0,{thrall:true},{recordOnly:true}));
  assert.equal(sceneState.items.length,1);
});

test("E4.5 · Evocazioni Fedeli, quattro bestie collegate alla capacità e congedo senza concentrazione",async()=>{
  const {FAITHFUL_SUMMONS:spellId}=await import("../src/druidOptions.js");
  resetScene();
  const source=sceneState.items[0],sourceId=source.id;
  Object.assign(source.metadata[META_KEY],{hp:0,attitude:"pc",inInitiative:true,
    initiativeCard:{characterBuild:[{classId:"druido",level:14,subclassId:"druido-circolo-del-pastore"}]}});
  sceneState.metadata[META_KEY.replace("/meta","/state")]={order:[sourceId],round:1,current:0};
  let released=false;
  const prompt=mock.module("../src/summonFaithful.js",{exports:{chooseFaithful:async(obr,casterId,instanceId)=>{
    const members=Array.from({length:4},(_,i)=>({id:"faithful-"+i,ref:"Wolf|MM"}));
    const positions=members.map((m,i)=>({position:{x:225+150*(i%2),y:75+150*Math.floor(i/2)},reviewKey:"a".repeat(32)+"."+i}));
    return {release(){released=true;},descriptor:{type:"pack:cast",spellId,casterId,instanceId,
      record:{slotLevel:9,pack:{members,option:0,choices:{}}},placement:{positions,control:"gm",initiative:""}}};
  }}});
  try{
    const {activateClassFeature,deactivateClassFeature}=await import("../src/classFeatureRuntime.js");
    const {instance}=await activateClassFeature({sourceId,featureId:spellId});
    assert.ok(released);
    assert.equal(sceneState.items.length,5);
    assert.equal(sceneState.items[1].metadata[META_KEY].hp,15);
    assert.deepEqual(sceneState.items[0].metadata[META_KEY][CONCENTRATION_KEY],{});
    await deactivateClassFeature(sourceId,instance.instanceId);
    assert.equal(sceneState.items.length,1);
  }finally{prompt.restore();}
});

test("E4.4 · controllo per 24 ore, rinnovo senza duplicare e scadenza senza scomparire",async()=>{
  for(const [id,level,name,slot] of [["animate-dead",3,"Skeleton",0],["create-undead",9,"Mummy",3]]){
    resetScene();
    await castPack(id,level,[name],slot,{},{recordOnly:true});
    assert.equal(sceneState.items.length,2);
    const actor=()=>sceneState.items[1].metadata[META_KEY];
    const original=actor().actorProfileId;
    const tick=async n=>{
      const ctx=await effects.getEffectsMutationSceneContext({commandId:"tick-"+id+n});
      effects.requireAppliedEffectsMutation(await effects.runEffectsMutation([{type:"effects:tick-round",delta:-n,
        targetIds:sceneState.items.map(t=>t.id)}],{kind:"spell",targetIds:sceneState.items.map(t=>t.id),
        label:"tempo",commandId:ctx.commandId,sceneIdentity:ctx.sceneIdentity}));
    };
    await tick(1);
    assert.equal(actor().spellPack.remaining,14399);
    actor().hp=4;
    await castPack(id,level,[name],slot,{renew:true},{recordOnly:true,commandId:"renew-"+id});
    assert.equal(sceneState.items.length,2);
    assert.equal(actor().actorProfileId,original);
    assert.equal(actor().hp,4);
    assert.equal(actor().spellPack.remaining,14400);
    await tick(14400);
    assert.equal(actor().spellPack.uncontrolled,true);
    await assert.rejects(castPack(id,level,[name],slot,{renew:true},{recordOnly:true,commandId:"late-"+id}));
  }
});
test("E4.4 · danza su un cadavere e scheda del Servitore Minuscolo senza MM",async()=>{
  resetScene();
  const body={...casterItem(),id:"body",position:{x:225,y:75}};
  Object.assign(body.metadata[META_KEY],{hp:0,attitude:"enemy"});
  sceneState.items.push(body);
  await castPack("xanathar-danza-macabra",5,["Zombie"],0,{mod:4});
  assert.equal(sceneState.items[2].metadata[META_KEY].spellPack.bodyId,"body");
  resetScene();
  await castPack("xanathar-servitore-minuscolo",3,["Tiny Servant"],0,{}, {requestedConcentration:false});
  const m=sceneState.items[1].metadata[META_KEY];
  assert.equal(m.hp,10);
  assert.equal(m.initiativeCard.armorClass,15);
  assert.equal(m.initiativeCard.quickActions[0].attackBonus,5);
});

test("E4.4 · risveglio differito unico, vincolato al vero turno e annullabile",async()=>{
  const {offerRise}=await import("../src/catalogueNecroticEvents.js");
  for(const [spellId,effectId,side] of [["finger-of-death","finger-of-death-zombie","ally"],
      ["xanathar-flusso-di-energia-negativa","negative-energy-flood-zombie","enemy"]]){
    resetScene();
    const casterId=sceneState.items[0].id,targetId="body",instanceId="dead";
    const body={...casterItem(),id:targetId,position:{x:225,y:75}};
    const turnKey="2:0:"+casterId;
    const activationId=targetId+":"+instanceId+":deferred:"+effectId+":turn-start:"+turnKey;
    const row={activationId,targets:[{id:targetId}],resolution:{mode:"consume",source:{id:casterId},
      target:{id:targetId},effect:{kind:"condition",targetId,instanceId},activation:{kind:"deferred-effect",turnKey,activationId}}};
    Object.assign(body.metadata[META_KEY],{hp:0,attitude:"enemy",conditions:{version:2,instances:[{id:instanceId,condition:"Si rianima come zombi",
      sourceId:casterId,targetId,spellId,effectId,appliedAt:{round:1,turnKey:"1:0:"+casterId},
      deferredEffects:[{id:effectId,timing:"turn-start",actor:"source",anchor:"next-turn",provenance:{casterId,spellId}}]}]}});
    sceneState.items.push(body);
    const state=sceneState.metadata[META_KEY.replace("/meta","/state")]={order:[casterId,targetId],round:1,current:0};
    const doc={createElement:()=>({ownerDocument:doc,dataset:{},children:[],isConnected:true,appendChild(c){this.children.push(c)},
      addEventListener(_,fn){this.click=()=>fn({stopPropagation(){}})}})};
    const line=doc.createElement();
    const show=()=>offerRise(sdkStub,line,row,()=>true,()=>{});
    await show();
    assert.equal(line.children.length,0);
    state.round=2;
    await show();
    const button=line.children[0].children[0].children.at(-1);
    await button.click();
    await button.click();
    assert.equal(button.textContent,"Zombi creato");
    assert.equal(sceneState.items.length,3);
    assert.equal(sceneState.items[2].metadata[META_KEY].attitude,side);
    assert.equal((await undoEntry((await history.getHistoryEntries()).at(-1))).outcome,HISTORY_UNDO_OUTCOME.COMMITTED);
    assert.equal(sceneState.items.length,2);
  }
});

test("E4.5 · dissoluzione diretta e scadenza naturale non lasciano una creatura ostile",async()=>{
  for(const dispel of [true,false]){
    resetScene();
    await castPack("conjure-elemental",5,["Mud Mephit"],0);
    const caster=sceneState.items[0],pill=caster.metadata[META_KEY][SPELLS_KEY][0];
    const ctx=await effects.getEffectsMutationSceneContext({commandId:"dispel-"+dispel});
    const op=dispel?{type:"spell:remove-requested",targetIds:[caster.id],instanceId:pill.instanceId}:
      {type:"effects:tick-round",delta:-600,targetIds:sceneState.items.map(t=>t.id)};
    effects.requireAppliedEffectsMutation(await effects.runEffectsMutation([op],{kind:"spell",targetIds:[caster.id],
      label:"Fine",commandId:ctx.commandId,sceneIdentity:ctx.sceneIdentity}));
    assert.equal(sceneState.items.length,1);
  }
});

test("E4.5 · la stessa richiesta non duplica il gruppo e una posa bloccata non crea gruppi parziali",async()=>{
  resetScene();
  sceneState.items.push({...casterItem(),id:"block",position:{x:1275,y:75}});
  await assert.rejects(castPack(),/occupato/);
  assert.equal(sceneState.items.length,2);
  assert.equal(sceneState.addCalls.length,0);
  assert.equal(sceneState.items[0].metadata[META_KEY][SPELLS_KEY].length,0);
  resetScene();
  await castPack("conjure-animals",3,undefined,3,{},{commandId:"repeated-group"});
  await castPack("conjure-animals",3,undefined,3,{},{commandId:"repeated-group"});
  assert.equal(sceneState.addCalls.length,1);
  assert.equal(sceneState.items.length,9);
  assert.equal((await history.getHistoryEntries()).length,1);
});

test("E4.3 · ostilità, sopravvivenza dopo interruzione e scadenza",async()=>{
  for(const [id,level,name,slot,choices,turns] of [
    ["conjure-elemental",5,"Mud Mephit",0,{},600],["conjure-fey",6,"Wolf",1,{},600],
    ["xanathar-evoca-demone-maggiore",4,"Dretch",0,{},3],["xanathar-richiamo-infernale",5,"Imp",0,{},30],
    ["xanathar-evoca-demoni-minori",3,"Dretch",0,{roll:1},0],
  ]){
    resetScene();
    await castPack(id,level,turns?[name]:[name,name],slot,choices);
    const caster=sceneState.items[0],pill=caster.metadata[META_KEY][SPELLS_KEY][0];
    const actor=()=>sceneState.items[1]?.metadata[META_KEY];
    if(turns && turns<600)Object.assign(actor().spellPack,{uncontrolled:true,linger:turns});
    if(!turns)assert.equal(actor().attitude,"enemy");
    const run=async(op,step)=>{
      const ctx=await effects.getEffectsMutationSceneContext({commandId:step+id});
      effects.requireAppliedEffectsMutation(await effects.runEffectsMutation([op],{kind:"spell",targetIds:[caster.id],
        label:step,commandId:ctx.commandId,sceneIdentity:ctx.sceneIdentity}));
    };
    await run({type:"concentration:break",casterIds:[caster.id],reference:pill.instanceId},"stop");
    if(turns){
      assert.equal(actor()?.attitude,"enemy",id);
      assert.equal(actor().spellPack.remaining,turns);
      await run({type:"effects:tick-round",delta:-turns,targetIds:sceneState.items.map(t=>t.id)},"expiry");
    }
    assert.equal(sceneState.items.length,1,id);
  }
});

test("E4.2 · lancio reale di Creature Boschive, Elementali Minori e Celestiale",async()=>{
  for(const [id,slot,ref] of [["conjure-woodland-beings",4,"Pixie"],["conjure-minor-elementals",4,"Mud Mephit"],
    ["conjure-celestial",7,"Pegasus"]]){
    resetScene();
    await castPack(id,slot,[ref],0);
    assert.equal(sceneState.items.length,2);
    assert.equal(sceneState.items[1].scale.x,slot===7?2:1);
    assert.equal(sceneState.items[1].metadata[META_KEY].spellPack.ref,ref+"|MM");
  }
});

test("E4.1 · gruppo misto, una scrittura e una Cronologia, morte individuale, concentrazione e Annulla",async()=>{
  resetScene();
  await castPack();
  assert.equal(sceneState.addCalls.length,1);
  assert.equal(sceneState.items.length,9);
  const group=sceneState.items.slice(1).map(i=>i.metadata[META_KEY]);
  assert.equal(new Set(group.map(m=>m.spellPack.group)).size,1);
  assert.equal(new Set(group.map(m=>m.actorProfileId)).size,8);
  assert.ok(group.every(m=>m.hp===11 && m.initiative===12));
  assert.equal((await history.getHistoryEntries()).length,1);
  const ctx=await effects.getEffectsMutationSceneContext({commandId:"kill-one"});
  effects.requireAppliedEffectsMutation(await effects.runEffectsMutation([{type:"hp:set",updates:[
    {itemId:"member-0",hp:0,hpMax:11,hpIntent:{mode:"damage",amount:11}},
  ]}],{kind:"hp",label:"Danno",targetIds:["member-0"],commandId:ctx.commandId,sceneIdentity:ctx.sceneIdentity}));
  assert.equal(sceneState.items.length,8);
  const caster=sceneState.items[0],pill=caster.metadata[META_KEY][SPELLS_KEY][0];
  assert.equal(pill.castContext.packPlacement,undefined);
  const end=await effects.getEffectsMutationSceneContext({commandId:"end-pack"});
  effects.requireAppliedEffectsMutation(await effects.runEffectsMutation([
    {type:"concentration:break",casterIds:[caster.id],reference:pill.instanceId},
  ],{kind:"spell",targetIds:[caster.id],label:"Fine concentrazione",commandId:end.commandId,sceneIdentity:end.sceneIdentity}));
  assert.equal(sceneState.items.length,1);
  for (const n of [8,9,1]) {
    assert.equal((await undoEntry((await history.getHistoryEntries()).at(-1))).outcome,HISTORY_UNDO_OUTCOME.COMMITTED);
    assert.equal(sceneState.items.length,n);
  }
});

test("E3 · schede reali delle 27 forme di Tasha dal livello base al 9° e ritratti locali",async()=>{
  const {spiritForms}=await import("../src/spellPresenceCore.js");
  const {spiritPlacement,spiritProfile}=await import("../src/spellSpiritCore.js");
  const {sanitizeInitiativeCard}=await import("../src/initiativeCards.js");
  const {getSpellDefinition}=await import("../src/spells-srd.js");
  const {existsSync}=await import("node:fs");
  let count=0;
  for (const slug of ["evocare-bestia","evoca-folletto","evoca-bestia-dombra","evoca-non-morto","evoca-aberrazione",
    "evoca-costrutto","evoca-elementale","evoca-celestiale","evoca-immondo"]) {
    const spellId="tasha-"+slug;
    const {level}=getSpellDefinition(spellId);
    for (const {id} of spiritForms(spellId)) {
      count++;
      const rule=spiritPlacement(spellId+":spirit:"+id);
      assert.equal(spiritProfile(spellId,id,level-1),null);
      assert.equal(spiritProfile(spellId,id,10),null);
      assert.ok(existsSync(new URL("../public"+rule.boardToken.spirit,import.meta.url)));
      for (let slot=level;slot<=9;slot++) {
        const info=spiritProfile(spellId,id,slot,7,15);
        const card=sanitizeInitiativeCard(info.card);
        assert.equal(card.armorClass,info.card.armorClass);
        assert.equal(card.monster.hitPoints.value,info.hpMax);
        assert.equal(card.quickActions[0].attackBonus,7);
        assert.equal(card.quickActions[0].components.length,info.card.quickActions[0].components.length);
        assert.equal(info.attacks,Math.floor(slot/2));
        assert.equal(info.cells,rule.boardToken.spaceCells);
        assert.equal(info.asset,rule.boardToken.spirit);
        if (slug==="evocare-bestia") {
          assert.equal(info.hpMax,(id==="air"?20:30)+5*(slot-2));
          assert.equal(card.armorClass,11+slot);
          assert.equal(card.monster.tokenSize,"small");
          assert.deepEqual(card.monster.speeds,{land:{climb:9},air:{fly:18},water:{swim:9}}[id]);
          assert.equal(card.quickActions[0].components[0].formula,"1d8+"+(slot+4));
        }
      }
      resetScene();
      await summonSpirit(false,id,{x:600,y:300},spellId,level);
      assert.equal(sceneState.items.length,2,spellId+" / "+id);
      const spirit=sceneState.items[1].metadata[META_KEY];
      assert.equal(spirit.spellSpirit.form,id);
      assert.equal(spirit.hp,spiritProfile(spellId,id,level).hpMax);
      assert.equal((await undoEntry((await history.getHistoryEntries())[0])).outcome,HISTORY_UNDO_OUTCOME.COMMITTED);
      assert.equal(sceneState.items.length,1);
    }
  }
  assert.equal(count,27);
});

async function summonSpirit(linked=false, form="land", position={x:375,y:75}, spellId="tasha-evocare-bestia",slotLevel=4) {
  const { executeSpellApplication } = await import("../src/spellApplicationExecutor.js");
  const { getSpellDefinition } = await import("../src/spells-srd.js");
  const spell=getSpellDefinition(spellId);
  const casterId=sceneState.items[0].id;
  const summon={ id:"spirit-"+form,form,...(linked?{}:{origin:"created"}) };
  const ctx=await effects.getEffectsMutationSceneContext({commandId:"summon-"+form});
  return executeSpellApplication({spell,casterId,targetIds:[casterId],turns:600,requestedConcentration:true,
    appliedAt:{round:2,actorId:casterId,phase:"turn",turnKey:"2:mage"},sceneEpoch:currentSceneEpoch(),
    commandId:ctx.commandId,sceneIdentity:ctx.sceneIdentity,
    castContext:{slotLevel,phase:"cast",summon,...(linked?{}:{spiritPlacement:{
      position,bonus:7,control:"gm",reviewKey:"a".repeat(32),
    }})}});
}

test("E3 · un nuovo lancio fuori gittata o un collegamento perso non consumano la concentrazione precedente",async()=>{
  resetScene();
  await summonSpirit();
  const before=clone(sceneState.items);
  await assert.rejects(summonSpirit(false,"water",{x:9000,y:75}),/fuori gittata/);
  assert.deepEqual(sceneState.items,before);
  await assert.rejects(summonSpirit(true,"air"),/non è più disponibile/);
  assert.deepEqual(sceneState.items,before);
  assert.equal((await history.getHistoryEntries()).length,1);
});

test("E3 · sostituire lo spirito nella stessa casella e annullare il secondo lancio",async()=>{
  resetScene();
  await summonSpirit();
  const first=sceneState.items[1];
  await summonSpirit(false,"water");
  assert.equal(sceneState.items.length,2);
  assert.equal(sceneState.items[1].metadata[META_KEY].spellSpirit.form,"water");
  const entries=await history.getHistoryEntries();
  assert.equal(entries.length,2);
  assert.equal((await undoEntry(entries[1])).outcome,HISTORY_UNDO_OUTCOME.COMMITTED);
  assert.equal(sceneState.items.length,2);
  assert.deepEqual(sceneState.items[1],first);
});

test("E3 · la Bestia creata segue il mago, si muove, subisce danni, scompare a 0 e torna con Annulla",async()=>{
  resetScene();
  await summonSpirit();
  const {followingOwner}=await import("../src/initiativeIncrementalRenderCore.js");
  const pet=()=>sceneState.items.find(t=>t.metadata?.[META_KEY]?.spellSpirit);
  const caster=()=>sceneState.items[0].metadata[META_KEY];
  assert.equal(sceneState.items.length,2);
  assert.equal(pet().layer,"CHARACTER");
  assert.equal(pet().metadata[META_KEY].hp,40);
  assert.equal(followingOwner(pet().metadata[META_KEY]),sceneState.items[0].id);
  assert.equal(pet().metadata[META_KEY].initiativeCard.quickActions[0].attackBonus,7);
  assert.equal(pet().metadata[META_KEY].spellSpirit.instanceId,caster()[SPELLS_KEY][0].instanceId);
  assert.equal(caster()[SPELLS_KEY][0].castContext.spiritPlacement,undefined);
  assert.equal((await history.getHistoryEntries()).length,1);
  pet().position.x+=150;
  for (const hp of [24,0]) {
    const id=pet().id;
    const ctx=await effects.getEffectsMutationSceneContext({ commandId:"spirit-hp-"+hp });
    effects.requireAppliedEffectsMutation(await effects.runEffectsMutation([{type:"hp:set",updates:[
      {itemId:id,hp,hpMax:40,hpIntent:{mode:"damage",amount:pet().metadata[META_KEY].hp-hp}},
    ]}],{kind:"hp",label:"Danni allo spirito",targetIds:[id],commandId:ctx.commandId,sceneIdentity:ctx.sceneIdentity}));
    if (hp) assert.equal(pet().metadata[META_KEY].hp,hp);
  }
  assert.equal(pet(),undefined);
  assert.equal(caster()[SPELLS_KEY].length,0);
  assert.deepEqual(caster()[CONCENTRATION_KEY],{});
  assert.equal((await undoEntry((await history.getHistoryEntries()).at(-1))).outcome,HISTORY_UNDO_OUTCOME.COMMITTED);
  assert.equal(pet().metadata[META_KEY].hp,24);
  assert.equal(pet().position.x,525);
  assert.equal(caster()[SPELLS_KEY].length,1);
});

test("E3 · la concentrazione rimuove solo la creatura generata. Annulla ripristina il legame",async()=>{
  for (const linked of [true,false]) {
    resetScene();
    if (linked) sceneState.items.push({...casterItem(),id:"spirit-air",position:{x:375,y:75}});
    await summonSpirit(linked,"air");
    const id=sceneState.items[0].id;
    const pill=sceneState.items[0].metadata[META_KEY][SPELLS_KEY][0];
    const ctx=await effects.getEffectsMutationSceneContext({commandId:"end-"+linked});
    effects.requireAppliedEffectsMutation(await effects.runEffectsMutation([
      {type:"concentration:break",casterIds:[id],reference:pill.instanceId},
    ],{kind:"spell",targetIds:[id],label:"Fine concentrazione",commandId:ctx.commandId,sceneIdentity:ctx.sceneIdentity}));
    assert.equal(sceneState.items.length,linked?2:1);
    assert.equal((await undoEntry((await history.getHistoryEntries()).at(-1))).outcome,HISTORY_UNDO_OUTCOME.COMMITTED);
    assert.equal(sceneState.items.length,2);
    const undoCast=await undoEntry((await history.getHistoryEntries())[0]);
    assert.equal(undoCast.outcome,HISTORY_UNDO_OUTCOME.COMMITTED,JSON.stringify(undoCast));
    assert.equal(sceneState.items.length,linked?2:1);
  }
});

test("R1/T1/T4/T5 — un solo token Animate Objects è nella stessa History e l'Undo lo rimuove", async () => {
  resetScene();
  const castResult = await cast(animateObjectsCommand([{ x: 75, y: 75 }]));
  const created = await boardTokens();
  const entries = await history.getHistoryEntries();
  assert.equal(created.length, 1);
  assert.equal(entries.length, 1);
  assert.equal(castResult.historyEntryId, entries[0].id);

  const entry = entries[0];
  const itemChanges = entry.effectsMutation.sideEffects
    .filter((change) => change.type === "item");
  assert.deepEqual(itemChanges.map((change) => change.id), created.map((item) => item.id));
  assert.ok(itemChanges.every((change) => change.before === null && change.after?.id));
  for (const change of itemChanges) {
    const [current] = await sdkStub.scene.items.getItems([change.id]);
    assert.deepEqual(sdkCanonicalItem(current), change.after);
    assert.equal(current.zIndex, 0);
    assert.equal(change.after.zIndex, undefined);
  }
  assert.equal(entry.effectsMutation.changes.some((change) => change.id === "caster-board-token"), true);
  assert.deepEqual(
    entry.changes.filter(isSceneLifecycleChange).map((change) => change.id),
    [],
  );

  const readiness = await history.getHistoryUndoReadiness({ sceneEpoch: currentSceneEpoch() });
  const row = readiness.rows.find((candidate) => candidate.id === entry.id);
  assert.equal(row?.undoable, true, JSON.stringify(row));
  const outcome = await undoEntry(entry);
  assert.equal(outcome.outcome, HISTORY_UNDO_OUTCOME.COMMITTED, JSON.stringify(outcome));
  assert.equal((await boardTokens()).length, 0);
  const [caster] = await sdkStub.scene.items.getItems(["caster-board-token"]);
  assert.deepEqual(caster.metadata[META_KEY][SPELLS_KEY], []);
  assert.deepEqual(caster.metadata[META_KEY][CONCENTRATION_KEY], {});
});

test("R2/T2/T3/T7 — Animate Objects multi-token conserva tutte le identità in una sola azione", async () => {
  resetScene();
  await cast(animateObjectsCommand([{ x: 75, y: 75 }, { x: 300, y: 300 }]));
  const created = await boardTokens();
  assert.deepEqual(created.map(item => item.metadata["com.thebigpicture.initiative/spellBoardToken"].reviewKey).sort(),
    [0,1].map(n => "a".repeat(32) + "." + n));
  const [entry] = await history.getHistoryEntries();
  const itemChanges = entry.effectsMutation.sideEffects.filter((change) => change.type === "item");
  assert.equal(created.length, 2);
  assert.equal(itemChanges.length, 2);
  assert.deepEqual(
    new Set(itemChanges.map((change) => change.id)),
    new Set(created.map((item) => item.id)),
  );
  assert.equal((await history.getHistoryEntries()).length, 1);
  assert.equal((await undoEntry(entry)).outcome, HISTORY_UNDO_OUTCOME.COMMITTED);
  assert.equal((await boardTokens()).length, 0);
  assert.equal(
    (await sdkStub.scene.items.getItems()).some((item) => item.metadata?.[BOARD_TOKEN_KEY]),
    false,
  );
});

test("MG5o · la scelta al lancio della Mano Arcana accompagna il pugno successivo",async()=>{
  resetScene();
  await cast(arcaneHandCommand({overchannel:true}));
  const [actor]=await sdkStub.scene.items.getItems(["caster-board-token"]);
  const group=actor.metadata[META_KEY][SPELLS_KEY][0];
  assert.equal(group.castContext.overchannel,true);
  const {getSpellResolutionAction,buildSpellActiveResolutionPayload}=await import("../src/spellActiveResolutionCore.js");
  const action=getSpellResolutionAction("arcane-hand","arcane-hand-clenched");
  const payload=buildSpellActiveResolutionPayload({spell:{id:"arcane-hand"},action,group,
    sceneEpoch:currentSceneEpoch(),zoneItemId:(await boardTokens())[0].id});
  const {activeDamageMaximum}=await import("../src/wizardActiveDamage.js");
  assert.equal(activeDamageMaximum(payload,"critical"),64);
});

test("T10 — Mano Arcana usa la stessa primitive board-token e l'Undo ripristina il parent", async () => {
  resetScene();
  await cast(arcaneHandCommand());
  assert.equal((await boardTokens()).length, 1);
  const [entry] = await history.getHistoryEntries();
  assert.equal((await undoEntry(entry)).outcome, HISTORY_UNDO_OUTCOME.COMMITTED);
  assert.equal((await boardTokens()).length, 0);
  const [caster] = await sdkStub.scene.items.getItems(["caster-board-token"]);
  assert.deepEqual(caster.metadata[META_KEY][CONCENTRATION_KEY], {});
});

test("Mano Arcana a 0 PF da una console: niente TS contro la morte, pedina rimossa, incantesimo finito, un Undo", async () => {
  resetScene();
  // The hand copies the caster's attitude: a PC's hand must still never get death saves or Privo di sensi.
  sceneState.items[0].metadata[META_KEY].attitude = "pc";
  await cast(arcaneHandCommand());
  const [hand] = await boardTokens();
  const handMeta = hand.metadata[META_KEY];
  assert.equal(handMeta.attitude, "pc");
  const [castCaster] = await sdkStub.scene.items.getItems(["caster-board-token"]);
  const instanceId = castCaster.metadata[META_KEY][SPELLS_KEY][0].instanceId;
  const context = await effects.getEffectsMutationSceneContext({ commandId: "hand-to-zero" });
  const result = await effects.runEffectsMutation([{ type: "hp:set", updates: [{
    itemId: hand.id, hp: 0, hpMax: handMeta.hpMax, hpIntent: { mode: "damage", amount: handMeta.hp },
  }] }], { kind: "hp", label: "Danni alla mano", targetIds: [hand.id], commandId: context.commandId, sceneIdentity: context.sceneIdentity });
  effects.requireAppliedEffectsMutation(result);
  assert.equal((await boardTokens()).length, 0, "the hand leaves the map");
  const [caster] = await sdkStub.scene.items.getItems(["caster-board-token"]);
  assert.equal(caster.metadata[META_KEY][SPELLS_KEY].some((spell) => spell.instanceId === instanceId), false);
  assert.deepEqual(caster.metadata[META_KEY][CONCENTRATION_KEY], {});

  const entries = await history.getHistoryEntries();
  assert.equal((await undoEntry(entries[entries.length - 1])).outcome, HISTORY_UNDO_OUTCOME.COMMITTED);
  const [restored] = await boardTokens();
  assert.equal(restored?.metadata[META_KEY].hp, handMeta.hp, "Undo puts the hand back with its HP");
  assert.equal(restored.metadata[META_KEY].deathSaves, undefined);
  const [undoneCaster] = await sdkStub.scene.items.getItems(["caster-board-token"]);
  assert.equal(undoneCaster.metadata[META_KEY][SPELLS_KEY].some((spell) => spell.instanceId === instanceId), true);
});

test("T6 — una modifica canonica successiva dell'identità blocca l'Undo del cast", async () => {
  resetScene();
  await cast(animateObjectsCommand([{ x: 75, y: 75 }, { x: 300, y: 300 }]));
  const created = await boardTokens();
  const [entry] = await history.getHistoryEntries();
  await sdkStub.scene.items.updateItems([created[0].id], (drafts) => {
    drafts[0].metadata[BOARD_TOKEN_KEY].instanceId = "tampered-instance-id";
  });

  const readiness = await history.getHistoryUndoReadiness({ sceneEpoch: currentSceneEpoch() });
  const row = readiness.rows.find((candidate) => candidate.id === entry.id);
  assert.equal(row?.undoable, false);
  const outcome = await undoEntry(entry);
  assert.equal(outcome.outcome, HISTORY_UNDO_OUTCOME.CONFLICT);
  assert.equal((await boardTokens()).length, 2);
  const [caster] = await sdkStub.scene.items.getItems(["caster-board-token"]);
  assert.equal(caster.metadata[META_KEY][SPELLS_KEY].length, 1);
  assert.equal(Object.keys(caster.metadata[META_KEY][CONCENTRATION_KEY]).length, 1);
});

test("T8/T9 — dopo Undo il reconcile non ricrea child e il cast successivo usa nuove identità", async () => {
  resetScene();
  await cast(animateObjectsCommand([{ x: 75, y: 75 }]));
  const firstTokenId = (await boardTokens())[0].id;
  const [firstEntry] = await history.getHistoryEntries();
  assert.equal((await undoEntry(firstEntry)).outcome, HISTORY_UNDO_OUTCOME.COMMITTED);

  await effects.runEffectsMutation([], {
    commandId: "board-token-reconcile-after-undo",
    kind: "board-token-reconcile",
    history: false,
    targetIds: [],
    sceneEpoch: currentSceneEpoch(),
  });
  assert.equal((await boardTokens()).length, 0);

  await cast(animateObjectsCommand([{ x: 75, y: 75 }]));
  const secondTokenId = (await boardTokens())[0].id;
  assert.notEqual(secondTokenId, firstTokenId);
  assert.equal((await history.getHistoryEntries()).length, 1);
});

test("T11 — il failure sequenziale segue il contract pending e converge senza perdere i token", async () => {
  resetScene();
  const instanceId = "injected-board-token-instance";
  const options = {
    commandId: "board-token-sequential-failure",
    kind: "board-token-sequential-create",
    label: "Create board tokens failure injection",
    targetIds: [],
    sceneEpoch: currentSceneEpoch(),
    sideEffects: directBoardTokenPlaces({ instanceId }),
  };
  sceneState.failAddAt = 3;
  const previousLocation = globalThis.location;
  effects.unmountEffectsMutationCoordinatorService();
  globalThis.location = { pathname: "/background.html" };
  await backgroundEffects.mountEffectsMutationCoordinatorService();
  globalThis.location = { pathname: "/plugin.html" };
  try {
    const partial = await clientEffects.runEffectsMutation([], options);
    assert.equal(partial.status, "applied");
    assert.equal(partial.commitResult.sideEffectChanges.length, 2);
    assert.equal(partial.commitResult.sideEffectsPending.length, 1);
    assert.equal((await boardTokens()).length, 2);
    assert.equal((await history.getHistoryEntries()).length, 0);

    sceneState.failAddAt = null;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      clientEffects.flushPendingEffectsHistory(currentSceneEpoch());
      backgroundEffects.flushPendingEffectsHistory(currentSceneEpoch());
      await new Promise((resolve) => setTimeout(resolve, 10));
      if (
        !clientEffects.hasPendingEffectsHistory(currentSceneEpoch())
        && !backgroundEffects.hasPendingEffectsHistory(currentSceneEpoch())
      ) break;
    }
    assert.equal((await boardTokens()).length, 3);
    const entries = await history.getHistoryEntries();
    assert.equal(entries.length, 1);
    assert.equal(entries[0].effectsMutation.sideEffects.filter((change) => change.type === "item").length, 3);
  } finally {
    backgroundEffects.unmountEffectsMutationCoordinatorService();
    if (previousLocation === undefined) delete globalThis.location;
    else globalThis.location = previousLocation;
    await effects.mountEffectsMutationCoordinatorService();
  }
});

test("T12 — retry dello stesso commandId è idempotente per scena e History", async () => {
  resetScene();
  const options = {
    commandId: "board-token-idempotent-command",
    kind: "board-token-idempotent-create",
    label: "Idempotent board token create",
    targetIds: [],
    sceneEpoch: currentSceneEpoch(),
    sideEffects: directBoardTokenPlaces({
      instanceId: "idempotent-board-token-instance",
      count: 1,
    }),
  };
  const first = await effects.runEffectsMutation([], options);
  const second = await effects.runEffectsMutation([], options);
  assert.equal(first.status, "applied");
  assert.equal(second.status, "applied");
  assert.equal((await boardTokens()).length, 1);
  const entries = await history.getHistoryEntries();
  assert.equal(entries.length, 1);
  assert.equal(entries[0].effectsMutation.sideEffects.filter((change) => change.type === "item").length, 1);
});
