// Exercise the real active-spell executor and visual broadcaster. Only the
// in-memory SDK and the transaction transport are substituted.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";

const items=new Map(),calls=[],events=[],videos=new Map();
let observe=null;
let serial=0, duplicate=false;
const meta=ID+"/meta",spells=ID+"/spells",concentration=ID+"/concentration",zone=ID+"/spellStaticZone";
const pt=(x,y=0)=>({x,y});
const circle=x=>({type:"circle",start:pt(x),end:pt(x+100),gridOrigin:pt(0),dpi:100,targetIds:[]});
function chain(image){
  const item={id:"zone-"+(++serial),type:image ? "IMAGE" : "PATH",position:pt(0),image};
  const proxy=new Proxy({}, {get:(_,field)=>field==="build" ? ()=>structuredClone(item)
    : value=>{item[field]=value;return proxy;}});
  return proxy;
}
const sdk={
  onReady(){},
  room:{id:"barrier-lab",getMetadata:async()=>({})},
  player:{getRole:async()=>"GM",getId:async()=>"gm"},
  scene:{
    isReady:async()=>true,onReadyChange:()=>()=>{},
    getMetadata:async()=>({[ID+"/state"]:{round:2,current:0,order:["mage","token"]}}),
    onMetadataChange:()=>()=>{},
    items:{
      getItems:async ids=>structuredClone([...items.values()].filter(item=>typeof ids==="function"
        ? ids(item) : !ids || ids.includes(item.id))),
      getItemBounds:async ([id])=>{
        const center=items.get(id).position;
        return {center,min:pt(center.x-50,center.y-50),max:pt(center.x+50,center.y+50),width:100,height:100};
      },
      onChange:fn=>{observe=fn;return ()=>{observe=null;};},
    },
    grid:{getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}}),snapPosition:async p=>p},
    local:{
      getItems:async predicate=>structuredClone([...videos.values()].filter(item=>!predicate||predicate(item))),
      addItems:async list=>list.forEach(item=>videos.set(item.id,structuredClone(item))),
      deleteItems:async ids=>ids.forEach(id=>videos.delete(id)),
      updateItems:async(ids,update)=>update(ids.map(id=>videos.get(id)).filter(Boolean)),
    },
  },
  broadcast:{onMessage:()=>()=>{},sendMessage:async(channel,event,options)=>{
    if (event?.layers) events.push(structuredClone({channel,event,options}));
  }},
};
mock.module("@owlbear-rodeo/sdk",{exports:{
  default:sdk, buildPath:chain,buildLabel:chain,buildText:chain,buildShape:chain,buildImage:chain,
  Command:{MOVE:0,LINE:1,CUBIC:2,CLOSE:3},
}});
mock.module("../src/effectsMutations.js",{exports:{
  requireAppliedEffectsMutation:result=>result,
  getEffectsMutationSceneContext:async()=>({sceneIdentity:"scene-1"}),
  tickRoundEffects:async()=>({status:"applied",changedIds:[]}),
  runEffectsMutation:async (operations,options)=>{
    calls.push({operations,options});
    const changes=[];
    for(const action of options.sideEffects || []){
      if(action.type==="static-zone:child-zones") for(const item of action.items){
        if(!duplicate) items.set(item.id,item);
        changes.push({id:item.id,type:"item",before:null,after:item});
      }
      if(action.type==="token:teleport"){
        const token=items.get(action.targetId);
        changes.push({type:action.type,id:token.id,beforePosition:token.position,afterPosition:action.position});
        if(!duplicate) token.position=action.position;
      }
    }
    return {status:"applied",commandId:options.commandId,duplicate,committed:true,changedIds:["mage"],
      commitResult:{sideEffectChanges:changes}};
  },
}});

const { buildSpellActiveResolutionPayload }=await import("../src/spellActiveResolutionCore.js");
const { getSpellActiveResolutionActions }=await import("../src/spellActiveResolutionRules.js");
const { executeSpellActiveResolution }=await import("../src/spellApplicationExecutor.js");
const { buildStaticSpellZoneItems }=await import("../src/spellStaticZone.js");
const { getSpellDefinition }=await import("../src/spells-srd.js");
const { emitMatchedVisualEndsFromMutation,emitMatchedSpellVisual,mountEmbersMatchedVisualRenderer,
  unmountEmbersMatchedVisualRenderer,rehydratePersistentVisuals }=await import("../src/embersMatchedVisualRenderer.js");
const { GATE,WALL,SPHERE,GLOBE }=await import("../src/catalogueBarrier.js");
const { gateTurn }=await import("../src/catalogueBarrierControls.js");
const { currentSceneEpoch }=await import("../src/sceneEpoch.js");
const epoch=currentSceneEpoch();
const instanceId="gate-27",casterId="mage";
const actor=(id,x,fields={})=>({id,name:id,layer:"CHARACTER",type:"IMAGE",position:pt(x),metadata:{[meta]:fields}});
const entry=spellId=>({spellId,instanceId,casterId,casterName:"Maga",name:getSpellDefinition(spellId).displayName,
  conc:true,turns:100,appliedAt:{round:1,actorId:casterId,turnKey:"1:0:mage"},castContext:{slotLevel:6}});
const clips=({event})=>event.layers.map(l=>l.effectId.split("--")[0]);
const prepare=(id,preview,ruleChoice="")=>{
  const [root]=buildStaticSpellZoneItems({ruleId:id+":cast",instanceId,casterId,spellName:entry(id).name,preview,ruleChoice});
  items.clear();events.length=calls.length=0;
  items.set(casterId,actor(casterId,-100,{[spells]:[entry(id)],[concentration]:{[instanceId]:{...entry(id),targets:[casterId]}}}));
  items.set("token",actor("token",100));
  items.set(root.id,root);
  return root;
};

test("Due azioni del pannello. Secondo portale attivo, viaggio confermato, duplicazione e selezione errata",async()=>{
  const root=prepare(GATE,circle(0));
  const spell=getSpellDefinition(GATE);
  const payloads=getSpellActiveResolutionActions(GATE).map(action=>buildSpellActiveResolutionPayload({
    spell,action,group:entry(GATE),zoneItemId:root.id,sceneEpoch:epoch,turnKey:"1:0:mage",
  }));
  const execute=(i,placement,targetIds=[],suffix="")=>executeSpellActiveResolution({
    payload:payloads[i],placement,targetIds,sceneEpoch:epoch,commandId:"cmd-"+i+suffix,isCurrent:()=>true,
  });
  const result=await emitMatchedSpellVisual({spellId:GATE,casterId,eventId:instanceId,lifecycleId:instanceId,
    zoneId:root.id,preview:circle(0),sceneEpoch:epoch,targetIds:[]});
  assert.equal(result.sent,true,result.reason);
  assert.deepEqual(clips(events[0]),["s-spatial-threshold-C"]);
  await execute(0,circle(900));
  assert.equal(calls.length,1);
  assert.equal(events.length,2);
  assert.deepEqual(clips(events[1]),["s-spatial-threshold-C"]);
  const child=items.get(events[1].event.zoneId);
  assert.equal(child.metadata[zone].parentZoneId,root.id);
  assert.equal(events[1].event.layers[0].rotation,180);
  await assert.rejects(execute(1,{position:pt(900,-100)}),/teleport-target-required/);
  assert.equal(events.length,2);
  await execute(1,{position:pt(900,-100)},["token"]);
  assert.equal(calls.length,2);
  assert.deepEqual(calls[1].operations,[]);
  assert.deepEqual(calls[1].options.sideEffects,[{type:"token:teleport",spellId:GATE,targetId:"token",
    position:pt(900,-100),skipAnimation:true}]);
  assert.equal(events.length,3);
  assert.deepEqual(clips(events[2]),["s-spatial-transit-C","s-spatial-transit-C"]);
  assert.ok(events.every(e=>e.options.destination==="ALL"));
  assert.deepEqual(events[2].event.layers[0].passage,{origin:pt(100),destination:pt(900,-100)});
  duplicate=true;
  try { await execute(1,{position:pt(0,100)},["token"],"-replay"); }
  finally { duplicate=false; }
  assert.equal(events.length,3);
});

test("La rimozione instradata dal renderer distingue il lanciatore del raggio e la zona terminata",async()=>{
  const prior=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  const storage=new Map();
  try {
    Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
      getItem:key=>storage.get(key)??null,removeItem:key=>storage.delete(key),
    }});
    for (const id of [WALL,SPHERE]) {
      const wall=id===WALL;
      const preview={...circle(0),type:"line",start:pt(450,-200),end:pt(450,200)};
      const root=prepare(WALL,preview);
      const owner=wall?casterId:"token";
      const effect=entry(id);
      if (wall) {
        items.get(casterId).visible=false;
        const surface=await emitMatchedSpellVisual({spellId:id,casterId,targetIds:[],zoneId:root.id,
          preview,eventId:instanceId,lifecycleId:instanceId,sceneEpoch:epoch});
        assert.equal(surface.sent,true);
        const initial=events.pop();
        assert.equal(initial.options.destination,"ALL");
        assert.deepEqual(clips(initial),["s-force-wall-C"]);
        assert.equal(initial.event.casterId,undefined);
      } else {
        items.set(casterId,actor(casterId,-100));
      }
      const source="other-mage";
      items.set(source,actor(source,-320));
      items.delete(root.id);
      const changes=[{id:owner,before:{spells:[effect]},after:{spells:[]}}];
      const operations=[{type:"spell:remove-instance",instanceId,targetIds:[owner]}];
      const mutation={status:"applied",commandId:"removed-"+id,operations,changes,
        commitResult:{sideEffectChanges:wall?[{id:root.id,before:root,after:null}]:[]}};
      const arm=()=>storage.set("ti-barrier:barrier-lab:"+instanceId, JSON.stringify({
        spellId:id,instanceId,casterId,player:"gm",owner,source,until:Date.now()+60000,
      }));
      arm();
      const sent=await emitMatchedVisualEndsFromMutation(mutation,{sceneEpoch:epoch});
      assert.equal(sent.sent,1);
      const cue=events.pop();
      assert.equal(cue.event.mode,"end");
      assert.equal(cue.event.casterId,source);
      assert.equal(cue.event.lifecycleId,instanceId);
      assert.equal(cue.options.destination,"ALL");
      assert.deepEqual(clips(cue),wall ? ["s-force-thread-C"] : ["s-force-thread-A","s-force-fracture-A"]);
      assert.deepEqual(cue.event.layers[0].destination,pt(wall ? 450 : 40));
      assert.equal(storage.size,0);
      arm();
      items.get(source).visible=false;
      await emitMatchedVisualEndsFromMutation({...mutation,commandId:"hidden-"+id},{sceneEpoch:epoch});
      const silent=events.pop();
      assert.deepEqual(clips(silent),[]);
      assert.equal(silent.event.mode,"end");
      assert.equal(storage.size,0);
    }
  } finally {
    if (prior) Object.defineProperty(globalThis,"localStorage",prior);
    else delete globalThis.localStorage;
  }
});

async function until(check) {
  const end=Date.now()+1800;
  while (!check() && Date.now()<end) await new Promise(done=>setTimeout(done,10));
  assert.ok(check(),JSON.stringify([...videos.values()].map(item=>[item.image?.url,item.attachedTo,item.rotation])));
}

test("Il lettore locale riprende i due portali del giocatore, segue la rotazione e toglie il ciclo alla rimozione",async()=>{
  const root=prepare(GATE,circle(0));
  const payload=buildSpellActiveResolutionPayload({
    spell:getSpellDefinition(GATE),action:getSpellActiveResolutionActions(GATE)[0],
    group:entry(GATE),zoneItemId:root.id,sceneEpoch:epoch,turnKey:"1:0:mage",
  });
  await executeSpellActiveResolution({payload,placement:circle(700),commandId:"actual",
    sceneEpoch:epoch,isCurrent:()=>true});
  const far=events.at(-1).event.zoneId;
  const caster=items.get(casterId), role=sdk.player.getRole;
  try {
    assert.ok(gateTurn(caster,entry(GATE),"both",30));
    sdk.player.getRole=async()=>"PLAYER";
    mountEmbersMatchedVisualRenderer();
    assert.equal((await rehydratePersistentVisuals()).rendered,2);
    await until(()=>videos.size===2);
    const near=[...videos.values()].find(item=>item.attachedTo===root.id);
    const second=[...videos.values()].find(item=>item.attachedTo===far);
    assert.deepEqual(near.position,pt(0));
    assert.deepEqual(second.position,pt(700));
    assert.equal(near.rotation,30);
    assert.equal(second.rotation,210);
    assert.ok(near.image.url.endsWith("/vfx/s-spatial-threshold-C.webm"));
    assert.ok(second.image.url.includes("/vfx/s-spatial-threshold-C.webm"));
    assert.equal((await rehydratePersistentVisuals()).rendered,0);
    assert.ok(gateTurn(caster,entry(GATE),"far",45));
    observe([...items.values()]);
    await until(()=>second.rotation===255);
    assert.equal(near.rotation,30);
    items.delete(far);
    observe([...items.values()]);
    assert.equal(videos.size,2,"La sparizione della zona conserva l’uscita del secondo anello.");
    await until(()=>videos.size===1);
    assert.equal(videos.get(near.id),near);
    items.delete(root.id);
    delete caster.metadata[meta][spells];
    delete caster.metadata[meta][concentration];
    observe([...items.values()]);
    await until(()=>!videos.size);
    assert.equal((await rehydratePersistentVisuals()).rendered,0);
  } finally {
    await unmountEmbersMatchedVisualRenderer();
    sdk.player.getRole=role;
  }
  assert.equal(videos.size,0);
});

test("Globo fermo durante lo spostamento del mago. Il guscio riappare senza ingresso e si spegne alla scadenza",async()=>{
  const root=prepare(GLOBE,{...circle(0),end:pt(200)});
  const caster=items.get(casterId);
  try {
    mountEmbersMatchedVisualRenderer();
    assert.equal((await rehydratePersistentVisuals()).rendered,1);
    await until(()=>videos.size===1);
    const [globe]=videos.values();
    assert.equal(globe.attachedTo,root.id);
    assert.equal(globe.layer,"DRAWING");
    caster.position=pt(500);
    observe([...items.values()]);
    assert.deepEqual(globe.position,pt(0));
    items.delete(root.id);
    delete caster.metadata[meta][spells];
    delete caster.metadata[meta][concentration];
    observe([...items.values()]);
    await until(()=>!videos.size);
  } finally {
    await unmountEmbersMatchedVisualRenderer();
  }
  const token=items.get("token");
  token.metadata[meta][spells]=[entry(SPHERE)];
  try {
    mountEmbersMatchedVisualRenderer();
    assert.equal((await rehydratePersistentVisuals()).rendered,1);
    await until(()=>videos.size===1);
    const [sphere]=videos.values();
    assert.ok(sphere.image.url.endsWith("/vfx/s-force-orb-A.webm"));
    assert.equal(sphere.attachedTo,token.id);
    const before={spells:token.metadata[meta][spells]};
    delete token.metadata[meta][spells];
    const expiry={status:"applied",commandId:"round",operations:[{type:"effects:tick-round"}],
      changes:[{id:token.id,before,after:{spells:[]}}]};
    await emitMatchedVisualEndsFromMutation(expiry,{sceneEpoch:epoch});
    await until(()=>!videos.size);
    assert.deepEqual(clips(events.at(-1)),[]);
    assert.equal((await rehydratePersistentVisuals()).rendered,0);
  } finally {
    await unmountEmbersMatchedVisualRenderer();
  }
});

test("Una zona nascosta o un mago occultato disattivano subito il filmato del giocatore",async()=>{
  const root=prepare(GLOBE,{...circle(0),end:pt(200)});
  const caster=items.get(casterId), role=sdk.player.getRole;
  try {
    sdk.player.getRole=async()=>"PLAYER";
    mountEmbersMatchedVisualRenderer();
    observe([...items.values()]);
    assert.equal((await rehydratePersistentVisuals()).rendered,1);
    await until(()=>videos.size===1);
    root.visible=false;
    observe([...items.values()]);
    assert.equal(videos.size,0);
    assert.equal((await rehydratePersistentVisuals()).rendered,0);
    root.visible=true;
    observe([...items.values()]);
    await until(()=>videos.size===1);
    caster.visible=false;
    items.delete(root.id);
    observe([...items.values()]);
    assert.equal(videos.size,0);
  } finally {
    await unmountEmbersMatchedVisualRenderer();
    sdk.player.getRole=role;
  }
});
