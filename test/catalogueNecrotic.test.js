import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,items,token,meta,sdk,history,setRole,META_KEY} from "../test-support/sharedHpHarness.js";
const { ID } = await import("../src/constants.js");
const { buildSpellUnifiedPanelContract } = await import("../src/spellUnifiedPanelCore.js");
const { buildSpellAreaResolutionCommand } = await import("../src/spellAreaResolutionCommandCore.js");
const { executeSpellAreaResolution } = await import("../src/spellAreaResolutionExecutor.js");
const { planEffectSaveReminderNotices } = await import("../src/effectSaveReminderCore.js");
const { currentSceneEpoch } = await import("../src/sceneEpoch.js");
const finger = "finger-of-death", flood = "xanathar-flusso-di-energia-negativa", blight = "blight";
const casterId = "caster", targetId = "ogre";
const state = (round=1,current=0) => ({order:[casterId,targetId],round,current});
const frame = s => sdk.scene.setMetadata({[ID+"/state"]:s});
async function example(spellId=finger,{current=0,hp=30,hpMax=40,outcome="failed",amount=60,creatureKind, ...options}={}) {
  await reset([token(casterId,{attitude:"pc",inInitiative:true}),token(targetId,{attitude:"enemy",inInitiative:true,hp,hpMax,...options})]);
  items[0].position={x:75,y:75};items[1].position={x:375,y:75};
  await frame(state(1,current));
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{unit:"m",multiplier:1.5}})};
  sdk.scene.items.getItemBounds=async([id])=>{const center=items.find(i=>i.id===id).position;return {center,width:150,height:150,min:{x:center.x-75,y:center.y-75},max:{x:center.x+75,y:center.y+75}}};
  const slotLevel=spellId===finger?7:spellId===flood?5:4;
  const contract=buildSpellUnifiedPanelContract({spellId,phase:"cast",castContext:{slotLevel}});
  const targetIds=[targetId];
  const cmd=buildSpellAreaResolutionCommand({contract,spellId,casterId,targetIds,phase:"cast",slotLevel,
    candidateTargetIds:targetIds,outcomes:{[targetId]:outcome},hpAmount:amount,
    ...(creatureKind?{targetContexts:{[targetId]:{creatureKind}}}:{}),
    targetLocked:true,validateSpatial:false});
  assert(cmd.valid,JSON.stringify(cmd.errors));
  const sent=[];
  const result=await executeSpellAreaResolution(cmd,{syncHPVisuals:async()=>{},emitMatchedSpellVisual:async e=>sent.push(e)});
  const notices=(round=2,current=0)=>planEffectSaveReminderNotices({items,previousInitiativeState:state(round-1,1),initiativeState:state(round,current)});
  return {result,sent,notices};
}
test.after(cleanup);
const {awakening,awakeningAt,riseVisual,plantVisual}=await import("../src/catalogueNecrotic.js");
const {playRise,offerRise,offerPlant,onFloodTurn}=await import("../src/catalogueNecroticEvents.js");
const { saveReminderNoticeBatchPresentation,mergeSaveReminderNoticeBatch } = await import("../src/saveReminderNoticeCore.js");

const channel=ID+"/embers-matched-visual";
const active = () => true;
const view = humanoid => ({sceneEpoch:currentSceneEpoch(),current:active,humanoid});
function rowOf(notices) {
  const n=notices.find(x=>x.activationId.includes(":deferred:"));
  if(!n)return;
  const batch=mergeSaveReminderNoticeBatch(null,[{...n,targets:[n.target],spellName:n.effectName,label:n.saveLabel}]);
  return saveReminderNoticeBatchPresentation(batch).rows[0];
}

function observe() {
  const events=[];
  const old=sdk.broadcast.sendMessage;
  sdk.broadcast.sendMessage=async (name,data,options)=>{
    if(name===channel)events.push({event:data,destination:options?.destination});
    return old.call(sdk.broadcast,name,data,options);
  };
  return {events,stop:()=>{sdk.broadcast.sendMessage=old}};
}

function sceneFixture() {
  const doc = {createElement:tag=>({
    tag,dataset:{},children:[],isConnected:true,ownerDocument:doc,
    appendChild(n){this.children.push(n)},
    after(...nodes){this.children.push(...nodes)},
    addEventListener(key,fn){this[key]=()=>fn({stopPropagation(){}})},
  })};
  const anchor=doc.createElement("section");
  const root={ownerDocument:doc,querySelector:()=>anchor};
  return {root,anchor};
}

for (const spellId of [finger,flood]) test(spellId+" · committed kill, next caster turn only, no creature creation or history entry",async()=>{
  const {result,sent,notices} = await example(spellId,{creatureKind:spellId===finger?"humanoid":undefined});
  assert.equal(result.status,"applied");
  assert.equal(meta(targetId).hp,0);
  assert.equal(sent.length,1);
  assert.equal(sent[0].facts.cue,undefined);
  assert.deepEqual(sent[0].facts.damaged,[targetId]);
  const row=rowOf(notices());
  const humanoid=spellId===finger;
  assert.equal(awakening(row).needsHumanoid,humanoid);
  assert.equal(riseVisual(row,items,state(),humanoid),undefined);
  assert.equal(riseVisual(row,items,state(1,1),humanoid),undefined);
  assert.equal(riseVisual(row,items,state(3),humanoid),undefined);
  assert.equal(riseVisual(rowOf(notices(3)),items,state(3),humanoid),undefined);
  await frame(state(2));
  const baseline=structuredClone(items), prior=(await history.getHistoryEntries()).map(x=>x.id);
  const channel=observe();
  try {
    assert.equal(await playRise(sdk,row,view(!humanoid)),false);
    assert.deepEqual(channel.events,[]);
    const twice=await Promise.all([playRise(sdk,row,view(humanoid)),playRise(sdk,row,view(humanoid))]);
    assert.deepEqual(twice.sort(),[false,true]);
    assert.equal(channel.events.length,1);
    const [{event,destination}]=channel.events;
    assert.equal(destination,"ALL");
    assert.equal(event.spellId,spellId);
    assert.deepEqual(event.targetIds,[targetId]);
    assert.equal(event.casterId,casterId);
    assert.equal(event.layers.length,1);
    const [layer]=event.layers;
    assert.equal(layer.effect.asset,"/vfx/s-necrotic-stir-"+(humanoid?"A":"B")+".webm");
    assert.equal(layer.targetId,targetId);
    assert.equal(layer.attachedTo,"target");
    assert.equal(layer.delay,0);
    assert.equal(layer.radius,.884*75);
    assert.equal(layer.persistent,false);
    assert.deepEqual(items,baseline);
    assert.deepEqual((await history.getHistoryEntries()).map(x=>x.id),prior);
  } finally {channel.stop()}
});

test("Dito requires the GM's explicit confirmation on the exact deferred row, even when type was unknown",async()=>{
  const w=await example(finger);
  const row=rowOf(w.notices());
  await frame(state(2));
  assert.equal(riseVisual(row,items,state(2)),undefined);
  const {anchor}=sceneFixture(), channel=observe();
  try{
    await offerRise(sdk,anchor,row,active,()=>{});
    const b=anchor.children[0].children[0].children[0];
    assert.equal(b.dataset.rise,targetId);
    assert.deepEqual(channel.events,[]);
    await b.click();
    await b.click();
    assert.equal(b.disabled,true);
    assert.equal(channel.events.length,1);
  }finally{channel.stop()}
});

test("Flusso is automatic only for a live first-turn reminder; no automation for Dito, a replay or another turn",async()=>{
  const death=await example(finger);
  const wrong=death.notices();
  const actual=await example(flood);
  await frame(state(2));
  const channel=observe();
  try {
    onFloodTurn(sdk,wrong,currentSceneEpoch(),active);
    onFloodTurn(sdk,actual.notices(),currentSceneEpoch(),()=>false);
    onFloodTurn(sdk,actual.notices(3),currentSceneEpoch(),active);
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(channel.events,[]);
    onFloodTurn(sdk,actual.notices(),currentSceneEpoch(),active);
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(channel.events.length,1);
    assert.equal(channel.events[0].event.spellId,flood);
  } finally {channel.stop()}
});

test("death predicates: living, wrong creature, PC merely at 0, undead gaining temporary HP, actual PC death",async()=>{
  for (const [id,options] of [[finger,{amount:59,outcome:"passed"}],[finger,{creatureKind:"other"}],
    [finger,{creatureType:"demon"}],[finger,{attitude:"pc"}],[flood,{attitude:"pc"}],
    [flood,{outcome:"immune"}],[blight,{}]]) {
    const {result,notices}=await example(id,options);
    assert.equal(result.status,"applied");
    assert(!riseVisual(rowOf(notices()),items,state(2),true));
    if(options.outcome==="immune") assert.equal(meta(targetId).tempHp,30);
  }
  for(const id of [finger,flood]){
    const {notices}=await example(id,{attitude:"pc",hpMax:30,creatureTypeName:"Humanoid (elf)"});
    const row=rowOf(notices());
    assert(awakeningAt(row,items,state(2)));
    const dead=meta(targetId).conditions.instances.find(c=>c.condition==="Morto");
    assert(dead);
    dead.active=false;
    assert(!awakeningAt(row,items,state(2)));
  }
});

test("the turn owner can move in the initiative order; resurrection, missing victims and stale conditions cancel",async()=>{
  const {notices}=await example(finger);
  const row=rowOf(notices());
  const current=state(2);
  assert(awakeningAt(row,items,current));
  assert(!awakeningAt({...row,targets:[{id:casterId}]},items,current));
  assert(!awakeningAt({...row,activationId:"wrong"},items,current));
  for (const select of [casterId,targetId])
    assert(!awakeningAt(row,items.filter(t=>t.id!==select),current));
  const body=meta(targetId);
  body.hp=1;
  assert(!awakeningAt(row,items,current));
  body.hp=0;
  const [present]=body.conditions.instances;
  for (const changes of [{active:false},{id:"another"},{sourceId:"another"},{targetId:casterId},
    {spellId:flood},{deferredEffects:[]},{appliedAt:null},{appliedAt:{round:2,turnKey:"2:0:caster"}}]){
    body.conditions.instances=[{...present,...changes}];
    assert(!awakeningAt(row,items,current));
  }
  body.conditions.instances=[present];
  const reordered={order:["other",casterId,targetId],round:2,current:1};
  const [changed]=planEffectSaveReminderNotices({items,initiativeState:reordered});
  assert(awakeningAt(changed,items,reordered));
});

test("a hidden victim stays local; a player cannot trigger the presentation",async()=>{
  const {notices}=await example(flood);
  const row=rowOf(notices());
  await frame(state(2));
  items[1].visible=false;
  const channel=observe();
  try {
    setRole("PLAYER");
    assert(!await playRise(sdk,row,view(false)));
    assert.deepEqual(channel.events,[]);
    setRole("GM");
    assert(await playRise(sdk,row,view(false)));
    assert.equal(channel.events[0].destination,"LOCAL");
  } finally {setRole("GM");channel.stop()}
});

const prop={id:"plant",name:"Arbusto",type:"IMAGE",layer:"PROP",metadata:{},visible:true,position:{x:375,y:225}};
test("Inaridire accepts one identified prop only; never a creature, spell token or empty point",async()=>{
  await example(blight,{hp:36,amount:10});
  const pick={items:[...items,prop],selected:[prop.id],casterId,confirmed:true,eventId:"plant"};
  const event=plantVisual(pick);
  assert.equal(event.spellId,blight);
  assert.deepEqual(event.facts,{cue:"plant",plants:[prop.id]});
  for(const variant of [{selected:[]},{selected:[targetId]},{selected:[targetId,prop.id]},
    {confirmed:false},{eventId:""},{casterId:"deleted"},{items}]) assert(!plantVisual({...pick,...variant}));
  for (const invalid of [{type:"TEXT"},{layer:"CHARACTER"},{attachedTo:casterId},{position:null},
    {metadata:{[META_KEY]:{hp:0,hpMax:1}}},{metadata:{[ID+"/spellBoardToken"]:{kind:"spell-board-token"}}}]){
    assert(!plantVisual({...pick,items:[...items,{...prop,...invalid}]}));
  }
});

test("Inaridire uses the confirmed map selection, rechecks identity, leaves HP, slots and history alone",async()=>{
  await example(blight,{amount:9});
  items.push(structuredClone(prop),{...prop,id:"second"});
  const before=structuredClone(items),previous=await history.getHistoryEntries();
  let select=[prop.id];
  const channel=observe();
  sdk.player.getSelection=async()=>select;
  const model={contract:{spell:{id:blight}},session:{casterId,phase:"cast"}};
  try {
    const {root,anchor}=sceneFixture();
    await offerPlant(sdk,root,model,()=>({operationId:"wither"}),active);
    const [button]=anchor.children;
    await button.click();
    assert.equal(button.dataset.plant,"confirm");
    assert.deepEqual(channel.events,[]);
    select=["second"];
    await button.click();
    assert.equal(button.dataset.plant,"pick");
    assert.deepEqual(channel.events,[]);
    select=[prop.id];
    await button.click();
    await button.click();
    assert.equal(button.disabled,true);
    assert.equal(channel.events.length,1);
    const [layer]=channel.events[0].event.layers;
    assert.equal(layer.effect.asset,"/vfx/s-necrotic-bough-C.webm");
    assert.deepEqual(layer.center,prop.position);
    assert.equal(layer.targetId,prop.id);
    assert.equal(layer.persistent,false);
    assert.deepEqual(items,before);
    assert.deepEqual(await history.getHistoryEntries(),previous);
  } finally {delete sdk.player.getSelection;channel.stop()}
});
