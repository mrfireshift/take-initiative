import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ID } from "../src/constants.js";
import { ANIMATION_META_KEY, PREPARE_AHEAD_MS } from "../src/animationClockCore.js";
import { SENSOR_CONTROL, SENSOR_VIEW, approveSensor, sensorAudience, sensorSight, sensorVisibleHere } from "../src/catalogueAmbientSensorFacts.js";
import { mountSensor, sensorSession } from "../src/catalogueAmbientSensorSession.js";
import { sensorFilm } from "../src/catalogueAmbientSensorFilm.js";

const meta=ID+"/meta", spells=ID+"/spells", conc=ID+"/concentration", state=ID+"/state";
const point=(x,y)=>({x,y});
const actor=(id,x,owner)=>({id,type:"IMAGE",layer:"CHARACTER",position:point(x,375),
  metadata:{[meta]:{inInitiative:false,...(owner?{assignedPlayer:{id:owner}}:{})}}});
const decision={action:"approve",instance:"instance-9",casterId:"source",outcome:"failed",samePlane:true,
  subject:"ogre",seesInvisible:true,eyes:[{id:"ally",player:"Marco"}]};
function scene() {
  const item={spellId:"scrying",instanceId:decision.instance,casterId:"source",appliedAt:{actorId:null,turnKey:""}};
  const items=[actor("source",375,"Zelda"),actor("ally",675,"Marco"),actor("ogre",975)];
  Object.assign(items[0].metadata[meta],{[spells]:[item],[conc]:{[item.instanceId]:item}});
  items[1].metadata[meta].initiativeCard={senses:{truesight:6}};
  return {role:"GM",connection:"gm-tab",player:"gm",mode:"online",room:"test",map:{scene:"a",floor:"1"},
    now:10100,items,metadata:{[state]:{order:[],current:-1}},cell:150};
}
function memory() {
  const rows=new Map();
  return {rows,removeItem:k=>rows.delete(k),setItem:(k,v)=>rows.set(k,v),getItem:k=>rows.get(k)};
}

test("no inferred GM, caster, creature, point or outcome. Actual concentration outside initiative",()=>{
  const c=scene(), approved=approveSensor(c,decision);
  assert(approved);
  assert.deepEqual(sensorAudience(c,approved),{at:point(975,252),eyes:decision.eyes});
  for(const delta of [{instance:"else"},{outcome:"passed"},{outcome:"immune"},{samePlane:false},{subject:"none"},
      {seesInvisible:false},{eyes:[]},{eyes:[{id:"source",player:"Zelda"}]},{eyes:[{id:"ally",player:"Zelda"}]}])
    assert.equal(approveSensor(c,{...decision,...delta}),null);
  c.items[2].visible=false;
  assert.equal(sensorAudience(c,approved),null);
  c.items[2].visible=true;
  c.items[2].position=point(1200,375);
  assert.deepEqual(sensorAudience(c,approved).at,point(1200,252));
  c.items[2].position=point(1400,375);
  assert.equal(sensorAudience(c,approved),null,"out of truesight range");
  c.items[2].position=point(975,375);
  c.items[1].metadata[meta].assignedPlayer.id="Zelda";
  assert.equal(sensorAudience(c,approved),null);
  c.items[1].metadata[meta].assignedPlayer.id="Marco";
  c.metadata[state].order=["source"];
  assert.equal(sensorAudience(c,approved),null);
  c.metadata[state].order=[];
  c.items[0].metadata[meta][conc]={};
  assert.equal(sensorAudience(c,approved),null);
});

test("seen location stays put. Blindsight and darkvision alone never reveal the invisible object",()=>{
  const c=scene(), eye=c.items[1], info=eye.metadata[meta];
  const request={...decision,outcome:"known-site",subject:null,site:{...c.map,x:481,y:365}};
  const approved=approveSensor(c,request);
  assert.deepEqual(sensorAudience(c,approved).at,point(481,365));
  c.items[2].position=point(1200,250);
  assert.deepEqual(sensorAudience(c,approved).at,point(481,365));
  assert.equal(approveSensor(c,{...request,site:{...request.site,floor:"2"}}),null);
  info.initiativeCard.senses={blindsight:18,darkvision:72};
  assert.equal(sensorSight(eye),0);
  assert.equal(sensorAudience(c,approved),null);
  info[spells]=[{spellId:"see-invisibility",instanceId:"see",castContext:{phase:"prepare"}}];
  assert.equal(sensorSight(eye),0);
  info[spells][0].castContext.phase="cast";
  assert.equal(sensorSight(eye),Infinity);
  assert(sensorVisibleHere({...c,player:"Marco"},{eye:eye.id,at:point(900,200)}));
  info.conditions={instances:[{id:"blind",condition:"Accecato",active:true}]};
  assert.equal(sensorSight(eye),0);
});

test("session recovery validates every live entitlement and discards stale GM decisions",()=>{
  const c=scene(), grant={...approveSensor(c,decision),key:"k",start:11000};
  const store=memory(), cache=sensorSession(store);
  cache.save(c,[grant]);
  assert.deepEqual(cache.read(c),[grant]);
  for(const delta of [{mode:"tavolo"},{room:"other"},{role:"PLAYER"},{player:"other"},{connection:""},
      {map:{scene:"a",floor:"2"}},{map:{scene:"b",floor:"1"}},{now:c.now+21000}]){
    cache.save(c,[grant]);
    assert.deepEqual(cache.read({...c,...delta}),[]);
    assert.equal(store.rows.size,0);
  }
  cache.save(c,[grant]);
  c.items[1].metadata[meta].assignedPlayer.id="other";
  assert.deepEqual(cache.read(c),[]);
  assert.equal(store.rows.size,0);
});

function hub(c, user, storage=memory(), addressable=true) {
  const messages=[], images=new Map(), listeners=new Map(), releases=[], timers=new Map();
  let sequence=0;
  const deliver=async(recipients,channel,data)=>{messages.push(structuredClone({recipients,channel,data}));return true;};
  const api={
    room:{id:c.room},
    player:{getRole:async()=>user==="gm"?"GM":"PLAYER",getId:async()=>user,getConnectionId:async()=>user+"-tab"},
    party:{getPlayers:async()=>[{id:"gm",role:"GM",connectionId:"gm-tab"},{id:"Marco",role:"PLAYER",connectionId:"Marco-tab"}]},
    scene:{getMetadata:async()=>structuredClone(c.metadata),items:{getItems:async()=>structuredClone(c.items)},
      grid:{getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})},
      local:{addItems:async list=>list.forEach(item=>images.set(item.id,item)),updateItems:async(ids,fn)=>fn(ids.map(i=>images.get(i)))}},
    broadcast:{onMessage:(name,fn)=>{listeners.set(name,fn);return ()=>listeners.delete(name);},
      sendMessage:()=>assert.fail("no remote broadcasts")},
  };
  function buildImage(image,grid) {
    const item={id:"local-"+(++sequence),image,grid};
    const builder=new Proxy({},{get:(_,field)=>field==="build" ? ()=>item : v=>{item[field]=v;return builder;}});
    return builder;
  }
  const service=mountSensor(api,{storage,addressable,enabled:async()=>true,now:()=>c.now,mode:()=>c.mode,map:()=>c.map,
    modeChanged:()=>()=>{},deliver,buildImage,own:id=>assert(images.has(id)),
    remove:(id,fade)=>{releases.push(fade);images.delete(id);},
    timer:fn=>{timers.set(++sequence,fn);return sequence;},cancel:i=>timers.delete(i)});
  return {messages,service,images,releases,storage,listeners,
    change:async()=>{service.changed();await service.flush();},
    tick:async()=>{const fn=[...timers.values()].at(-1);assert(fn);fn();await service.flush();},
    route:(channel,data,connectionId="gm-tab")=>listeners.get(channel)({data,connectionId})};
}

test("addressed views are private, follow real movement, recover on either reload, end with the actual cast",async()=>{
  const c=scene(), gm=hub(c,"gm"), p=hub(c,"Marco"), other=hub(c,"Zelda");
  await Promise.all([gm.service.ready,p.service.ready,other.service.ready]);
  assert.equal(hub(c,"gm",memory(),false).service,null,"no addressed channel, no sensor");
  await gm.route(SENSOR_CONTROL,decision,"Marco-tab");
  assert.equal(gm.messages.length,0);
  await gm.route(SENSOR_CONTROL,decision);
  assert.equal(gm.messages.length,1);
  const msg=gm.messages[0];
  assert.equal(msg.channel,SENSOR_VIEW);
  assert.deepEqual(msg.recipients,{players:["Marco"]});
  assert.deepEqual(Object.keys(msg.data).sort(),["at","eye","key","kind","start","until"]);
  assert(!JSON.stringify(msg).includes("source")&&!JSON.stringify(msg).includes("ogre"));
  await p.route(SENSOR_VIEW,msg.data,"Marco-tab");
  await other.route(SENSOR_VIEW,msg.data);
  assert.equal(p.images.size+other.images.size,0);
  await p.route(SENSOR_VIEW,msg.data);
  const first=[...p.images.values()][0];
  assert.equal(gm.images.size,0);
  assert.equal(p.images.size,1);
  assert.equal(p.storage.rows.size,0);
  assert.deepEqual(first.position,point(975,252));
  assert.equal(first.attachedTo,undefined);
  assert.equal(first.image.url,sensorFilm.url);
  assert.equal(first.grid.dpi,288);
  assert(readFileSync(new URL("../public"+first.image.url,import.meta.url)).includes(Buffer.from("V_VP9")));
  assert.deepEqual(first.metadata,{[ANIMATION_META_KEY]:{loop:true,fadeInMs:1000/3,startAt:c.now+PREPARE_AHEAD_MS}});
  c.items[2].position=point(1125,375);
  await gm.change();
  await p.route(SENSOR_VIEW,gm.messages.at(-1).data);
  assert.equal(p.images.size,1);
  assert.deepEqual(first.position,point(1125,252));
  c.now+=1800;
  const again=hub(c,"Marco"), renewed=hub(c,"gm",gm.storage);
  await Promise.all([renewed.service.ready,again.service.ready]);
  assert.equal(renewed.messages.length,1);
  assert.equal(renewed.messages[0].data.start,msg.data.start);
  await again.route(SENSOR_VIEW,renewed.messages[0].data);
  assert.equal(again.images.size,1);
  c.items[0].metadata[meta][conc]={};
  await renewed.change();
  assert.equal(renewed.messages.at(-1).data.kind,"end");
  assert.equal(renewed.storage.rows.size,0);
  await again.route(SENSOR_VIEW,renewed.messages.at(-1).data);
  assert.equal(again.images.size,0);
  assert.deepEqual(again.releases,[8000/30]);
});

test("lease expiry, revocation and assignment changes never broadcast a stale pose",async()=>{
  const c=scene(),gm=hub(c,"gm"),p=hub(c,"Marco");
  await Promise.all([gm.service.ready,p.service.ready]);
  await gm.route(SENSOR_CONTROL,decision);
  await p.route(SENSOR_VIEW,gm.messages[0].data);
  c.now+=5200;
  await p.tick();
  assert.equal(p.images.size,0);
  await gm.tick();
  await p.route(SENSOR_VIEW,gm.messages.at(-1).data);
  assert.equal(p.images.size,1);
  await gm.route(SENSOR_CONTROL,{...decision,action:"revoke"});
  assert.equal(gm.messages.at(-1).data.kind,"stop");
  await p.route(SENSOR_VIEW,gm.messages.at(-1).data);
  assert.equal(p.images.size,0);
  assert.equal(gm.storage.rows.size,0);
  await gm.route(SENSOR_CONTROL,decision);
  await p.route(SENSOR_VIEW,gm.messages.at(-1).data);
  c.items[1].metadata[meta].assignedPlayer.id="Zelda";
  await p.change();await gm.change();
  assert.equal(p.images.size,0);
  assert.deepEqual(p.releases,[0,0,0]);
  assert(gm.messages.every(m=>m.recipients.players[0]==="Marco"&&!m.recipients.gm));
  assert.equal(gm.messages.at(-1).data.kind,"stop");
  gm.service.stop();p.service.stop();
  assert.equal(p.listeners.size+gm.listeners.size,0);
});
