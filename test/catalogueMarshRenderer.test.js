import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";

const items=new Map(),videos=new Map();
let observe=null;
let serial=0;
const meta=ID+"/meta",spells=ID+"/spells",concentration=ID+"/concentration",zone=ID+"/spellStaticZone";
const pt=(x,y=0)=>({x,y});
function chain(image){
  const item={id:"zone-"+(++serial),type:image ? "IMAGE" : "PATH",position:pt(0),image};
  const proxy=new Proxy({}, {get:(_,field)=>field==="build" ? ()=>structuredClone(item)
    : value=>{item[field]=value;return proxy;}});
  return proxy;
}
const sdk={
  onReady(){},
  room:{id:"marsh-lab",getMetadata:async()=>({})},
  player:{getRole:async()=>"PLAYER",getId:async()=>"viewer"},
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
  broadcast:{onMessage:()=>()=>{},sendMessage:async()=>{}},
};
mock.module("@owlbear-rodeo/sdk",{exports:{
  default:sdk, buildPath:chain,buildLabel:chain,buildText:chain,buildShape:chain,buildImage:chain,
  Command:{MOVE:0,LINE:1,CUBIC:2,CLOSE:3},
}});
const { mountEmbersMatchedVisualRenderer, unmountEmbersMatchedVisualRenderer,
  rehydratePersistentVisuals }=await import("../src/embersMatchedVisualRenderer.js");
const { EMBERS_ZONE_VISUAL_KEY,zoneVisualMetadata }=await import("../src/embersVisualRehydrationCore.js");
const actor=id=>({id,name:id,layer:"CHARACTER",type:"IMAGE",position:pt(100),metadata:{[meta]:{}}});
function field(spellId) {
  items.clear();
  const caster=actor("mage"),victim=actor("token");
  const area={spellId,instanceId:"cast",casterId:caster.id,targets:[victim.id]};
  caster.metadata[meta][spells]=[area];
  caster.metadata[meta][concentration]={cast:area};
  const preview=spellId==="cloudkill" ? {start:pt(250),type:"circle",radius:400,dpi:100} :
    {start:pt(0,-200),end:pt(400,200),type:"square",dpi:100};
  const root={id:"zone",type:"PATH",position:pt(0),metadata:{
    [zone]:{...area,role:"root"},[EMBERS_ZONE_VISUAL_KEY]:zoneVisualMetadata({ preview,zonePosition:pt(0) }),
  }};
  for(const item of [root,caster,victim])items.set(item.id,item);
  return {root,caster,victim};
}
async function until(check) {
  const end=Date.now()+1800;
  while (!check() && Date.now()<end)await new Promise(done=>setTimeout(done,15));
  assert.ok(check(),JSON.stringify([...videos.values()].map(item=>[item.image?.url,item.attachedTo])));
}
const refresh=()=>observe([...items.values()]);
const find=id=>[...videos.values()].find(x=>x.attachedTo===id);

test("restored player sees one hold, losing it cannot restart or remove the field",async()=>{
  const {root,victim}=field("black-tentacles");
  victim.metadata[meta].conditions={instances:[{id:"pill",active:true,sourceId:"mage",condition:"Trattenuto",
    parentEffectId:"cast",effectId:"black-tentacles-save-on-entry"}]};
  try {
    mountEmbersMatchedVisualRenderer();
    assert.equal((await rehydratePersistentVisuals()).rendered,2);
    await until(()=>videos.size===2);
    const floor=find(root.id),hold=find(victim.id);
    assert(floor.image.url.includes("/vfx/s-marsh-ebony-A.webm"));
    assert(hold.image.url.includes("/vfx/s-marsh-bind-A.webm"));
    assert.equal((await rehydratePersistentVisuals()).rendered,0);
    victim.visible=false;refresh();
    await until(()=>videos.size===1);
    assert.equal(find(root.id),floor);
    victim.visible=true;refresh();
    await until(()=>videos.size===2);
    victim.metadata[meta].conditions.instances[0].active=false;refresh();
    await until(()=>videos.size===1);
    assert.equal(find(root.id),floor);
    assert.equal((await rehydratePersistentVisuals()).rendered,0);
    items.delete(root.id);refresh();
    await until(()=>!videos.size);
    assert.equal((await rehydratePersistentVisuals()).rendered,0);
  } finally {await unmountEmbersMatchedVisualRenderer()}
});

test("cloud tracks its own root, survives movement and does not reveal a hidden participant",async()=>{
  const {root,victim,caster}=field("cloudkill");
  victim.visible=false;
  try {
    mountEmbersMatchedVisualRenderer();
    assert.equal((await rehydratePersistentVisuals()).rendered,1);
    await until(()=>videos.size===1);
    const fog=find(root.id);
    assert.equal(fog.position.x,250);
    assert(fog.disableAttachmentBehavior.includes("POSITION"));
    root.position=pt(200);refresh();
    await until(()=>fog.position.x>250);
    assert(fog.position.x<450);
    await until(()=>fog.position.x===450);
    assert.equal(find(root.id),fog);
    assert.deepEqual(victim.position,pt(100));
    caster.visible=false;refresh();
    await until(()=>!videos.size);
    caster.visible=true;refresh();
    await until(()=>videos.size===1);
    assert.deepEqual(find(root.id).position,pt(450));
    root.visible=false;refresh();
    await until(()=>!videos.size);
    root.position=pt(300);root.visible=true;refresh();
    await until(()=>videos.size===1);
    assert.deepEqual(find(root.id).position,pt(550));
    items.delete(root.id);refresh();
    await until(()=>!videos.size);
    assert.equal((await rehydratePersistentVisuals()).rendered,0);
  } finally {await unmountEmbersMatchedVisualRenderer()}
});

test("player reconnecting to a hidden field gets only active loops on reveal",async()=>{
  const {root,victim}=field("black-tentacles");
  victim.metadata[meta].conditions={instances:[{id:"pill",active:true,sourceId:"mage",condition:"Trattenuto",
    parentEffectId:"cast",effectId:"black-tentacles-save-on-entry"}]};
  root.visible=false;
  try {
    mountEmbersMatchedVisualRenderer();
    await rehydratePersistentVisuals();
    await new Promise(done=>setTimeout(done,150));
    assert.equal(videos.size,0);
    root.visible=true;refresh();
    await until(()=>videos.size===2);
    assert(find(root.id).image.url.includes("/vfx/s-marsh-ebony-A.webm"));
    assert(find(victim.id).image.url.includes("/vfx/s-marsh-bind-A.webm"));
    root.visible=false;refresh();
    await until(()=>!videos.size);
    victim.metadata[meta].conditions.instances.length=0;
    root.visible=true;refresh();
    await until(()=>videos.size===1);
    assert(find(root.id).image.url.includes("/vfx/s-marsh-ebony-A.webm"));
    assert.equal((await rehydratePersistentVisuals()).rendered,0);
  } finally {await unmountEmbersMatchedVisualRenderer()}
});
