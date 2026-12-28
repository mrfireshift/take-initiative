import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ID } from "../src/constants.js";
import { outsideScores } from "../src/catalogueAmbient.js";
import { confirmedReply } from "../src/catalogueAmbientControls.js";
import { confirmedOutside, currentCharm, resolveOutside } from "../src/catalogueAmbientFacts.js";
import { outsideSample, outsideOptions } from "../src/catalogueAmbientStudio.js";
import { visibleOutside, outsideObserver, hutView } from "../src/catalogueAmbientView.js";
import { buildMatchedVisualEvent, isMatchedSpellVisualSpell, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { rehydrationLayers, activeMatchedVisualLifecycles, removedZonePreview, zoneVisualMetadata, EMBERS_ZONE_VISUAL_KEY } from "../src/embersVisualRehydrationCore.js";
import { publicAnchors, receiverViews, reservedVisual, visualAnchors } from "../src/visualAudience.js";
import { compileDirections, directionFor } from "../src/spellDirection.js";
import { buildSpellUnifiedPanelContract } from "../src/spellUnifiedPanelCore.js";
import { buildSpellApplicationIntent, buildSpellApplicationPlan } from "../src/spellApplicationPlanCore.js";
import { buildEffectsMutationPlan } from "../src/effectsMutationCore.js";
import { getSpellDefinition } from "../src/spells-srd.js";
import { getSpellAreaRules } from "../src/spellAreaRules.js";
import { staticSpellZoneOwnerOperation, staticSpellZoneMetadata, SPELL_STATIC_ZONE_META_KEY as ZONE } from "../src/spellStaticZoneCore.js";
import { catalogueFacts, visualHpWrite } from "../src/catalogueFacts.js";
import { areaVisualTargets } from "../src/partyResults.js";
import { prepareLocalGesture } from "../src/catalogueGesturesPlayback.js";

const META=ID+"/meta", SPELLS=ID+"/spells", CONC=ID+"/concentration", STATE=ID+"/state";
const c="mage", t="ally", p="pet", dpi=150, instanceId="outside-36", player="Zelda", buddy="Marco";
const at={round:1,actorId:null,turnKey:"",phase:"turn"};
const scene={ [STATE]:{ order:[], current:-1, round:1 } };
const combat={ [STATE]:{ order:[c,t], current:0, round:1 } };
const pt=(x,y=150)=>({x,y});
const actor=(id,x,owner)=>({id,type:"IMAGE",layer:"CHARACTER",position:pt(x),visible:true,
  metadata:{[META]:{hp:20,hpMax:20,inInitiative:false,...(owner?{assignedPlayer:{id:owner}}:{})}}});
const fixtures=()=>[actor(c,150,player),actor(t,750,buddy),actor(p,900)];
const geometry=t=>({id:t.id,center:t.position,diameter:dpi});
const api=(items,user=player,metadata=scene)=>({
  scene:{getMetadata:async()=>metadata,items:{getItems:async()=>items}},
  player:{getRole:async()=>user==="gm"?"GM":"PLAYER",getId:async()=>user},
});
const names=layers=>layers?.map(l=>l.effect.asset.split("/").pop().slice(0,-5));
const frame=ms=>Math.round(ms*.03);
const call=(spellId,ids,facts,extra={})=>({
  spellId, casterId:c, lifecycleId:instanceId, targetIds:ids, facts, zoneKey:ZONE, ...extra,
});
function event(items,request) {
  const valid=confirmedOutside(scene,items,request);
  return valid && buildMatchedVisualEvent({ ...request,...valid,eventId:instanceId,
    sceneDpi:dpi, caster:geometry(items[0]), targets:items.filter(i=>valid.targetIds.includes(i.id)).map(geometry) });
}
function execute(spellId,appliedAt=at) {
  const spell=getSpellDefinition(spellId);
  const targetIds=[spellId==="scrying"?c:t];
  const intent=buildSpellApplicationIntent({ spell, casterId:c, targetIds, enteredName:spell.name,
    turns:buildSpellUnifiedPanelContract({spellId}).presentation.duration.defaultTurns, trackConcentration:spell.concentration });
  const plan=buildSpellApplicationPlan({intent,instanceId,casterName:"Mage",appliedAt});
  const result=buildEffectsMutationPlan([{id:c},{id:t}],plan.operations);
  const items=fixtures();
  for(const {id,after} of result.changes)Object.assign(items.find(i=>i.id===id).metadata[META],{
    [SPELLS]:after.spells,[CONC]:after.concentrations,conditions:{instances:after.conditions},
  });
  const facts=catalogueFacts({spellId,instanceId,casterId:c,targetIds},{...result,status:"applied"});
  return {items,request:call(spellId,targetIds,facts)};
}
function recover(items) {
  const [live]=activeMatchedVisualLifecycles(items,{isSpellVisual:isMatchedSpellVisualSpell,isFeatureVisual:()=>false,zoneMetaKey:ZONE});
  return live && event(items,{...live,restoring:true,zoneKey:ZONE});
}
async function show(items,ev,who,metadata) {
  return visibleOutside(api(items,who,metadata),ev,ev.layers,publicAnchors,visualAnchors);
}

test("six outside-only scores compile to the same verified clips on both hosts",()=>{
  assert.equal(outsideScores.length,6);
  const {effects}=compileDirections(outsideScores);
  const clips=new Set();
  for(const s of outsideScores){
    assert(directionFor(s.id)?.outside);
    assert(isMatchedSpellVisualSpell(s.id));
    assert(outsideOptions(s.id).length>0);
    for(const p of s.phases) {
      const file=effects[p.id].asset;
      assert.equal(file,"/vfx/"+p.clip+".webm");
      assert(!/jb2a/i.test(file));
      if(!clips.has(file))assert(readFileSync(new URL("../public"+file,import.meta.url)).includes(Buffer.from("V_VP9")));
      clips.add(file);
    }
    const items=fixtures(), args={spellId:s.id, casterId:c, caster:geometry(items[0]), targets:items.map(geometry), targetIds:[t],
      sceneDpi:dpi,lifecycleId:instanceId,zoneId:"root",preview:{start:pt(150),radius:300,type:"circle",dpi}};
    const sample=outsideSample(s.id,t);
    assert(buildMatchedVisualEvent({...args,facts:sample})?.layers.length,s.id);
    assert.equal(buildMatchedVisualEvent({...args,facts:{...sample,outside:false}}),null,s.id);
    assert.deepEqual(buildMatchedVisualEvent({...args,facts:sample,mode:"end"}).layers,[]);
  }
  assert.equal(Object.keys(effects).length,12);
  assert.equal(clips.size,11); // The two Message endpoints play the same film in opposite directions.
  assert(!clips.has("/vfx/s-ambient-sensor-A.webm"));
});

test("consistency of the order, actor flags, cast origin and metadata read",async()=>{
  const {items,request}=execute("message");
  assert(await resolveOutside(api(items),request));
  for (const metadata of [combat,null,{[STATE]:null},{[STATE]:{order:""}}])assert.equal(confirmedOutside(metadata,items,request),null);
  const failed=api(items);
  failed.scene.getMetadata=async()=>{throw Error("scene unavailable")};
  assert.equal(await resolveOutside(failed,request),null);
  items[2].metadata[META].inInitiative=true;
  assert.equal(confirmedOutside(scene,items,request),null);
  for(const id of ["message","nondetection","scrying"]){
    const during=execute(id,{...at,actorId:c,turnKey:"1:0:mage"});
    assert.equal(event(during.items,during.request),null,id);
    assert(!recover(during.items),id);
  }
  assert(!confirmedOutside(scene,fixtures(),request));
});

test("a confirmed Message has two private opposite endpoints, no bystanders, no inferred reply",async()=>{
  const {items,request}=execute("message");
  const e=event(items,request);
  assert(reservedVisual(directionFor(e.spellId),e));
  assert.deepEqual(e.layers.map(l=>[l.targetId,frame(l.delay),!!l.reverse,l.rotation]),[[c,0,false,0],[t,12,true,180]]);
  assert.equal((await show(items,e,"gm")).length,2);
  assert.deepEqual((await show(items,e,player)).map(l=>l.targetId),[c]);
  assert.deepEqual((await show(items,e,buddy)).map(l=>l.targetId),[t]);
  assert.deepEqual(await show(items,e,"table"),[]);
  assert.deepEqual(await show(items,e,player,combat),[]);
  assert(!recover(items));
  const score=directionFor(e.spellId);
  const views=receiverViews(score,e,items);
  assert.equal(views.length,2);
  for(const [i,v] of views.entries()){
    assert.equal(v.remote,null);
    assert.deepEqual(v.players,[i?buddy:player]);
    assert.deepEqual(visualAnchors(v.personal),[i?t:c]);
    assert.equal(v.personal.layers.length,1);
    assert.deepEqual((await show(items,v.personal,v.players[0])).map(l=>l.targetId),[i?t:c]);
    assert.deepEqual(await show(items,v.personal,"table"),[]);
  }
  items[1].createdUserId=buddy;
  delete items[1].metadata[META].assignedPlayer;
  assert.equal(receiverViews(score,e,items).length,1);
  assert.deepEqual(await show(items,e,buddy),[]);
  items[1].visible=false;
  assert.deepEqual(receiverViews(score,e,items),[]);
  assert.deepEqual(await show(items,e,player),[]);
});

test("the GM can confirm a reply only for the same live message outside initiative",async()=>{
  const {items}=execute("message"), spell=items[1].metadata[META][SPELLS][0];
  const current=()=>true;
  const reply=await confirmedReply(api(items,"gm"),current,t,spell);
  assert.equal(reply.lifecycleId,spell.instanceId);
  const e=event(items,reply);
  assert.deepEqual(e.layers.map(l=>[l.targetId,frame(l.delay),!!l.reverse]),[[c,12,true],[t,0,false]]);
  assert.equal(await confirmedReply(api(items,buddy),current,t,spell),null);
  assert.equal(await confirmedReply(api(items,"gm",combat),current,t,spell),null);
  assert.equal(await confirmedReply(api(items,"gm"),()=>false,t,spell),null);
  assert.equal(await confirmedReply(api(items,"gm"),current,p,spell),null);
  assert.equal(await confirmedReply(api(items,"gm"),current,t,{...spell,instanceId:"expired"}),null);
  items[1].metadata[META][SPELLS]=[];
  assert.equal(await confirmedReply(api(items,"gm"),current,t,spell),null);
});

test("Nondetection has a single public veil and a private reminder on the real subject",async()=>{
  const {items,request}=execute("nondetection");
  const e=event(items,request);
  const [view]=receiverViews(directionFor(e.spellId),e,items);
  assert.deepEqual(names(view.remote.layers),["s-ambient-veil-A"]);
  assert.deepEqual(names(view.personal.layers),["s-ambient-secret-A"]);
  assert.deepEqual(view.players,[buddy]);
  assert.equal(frame(view.personal.layers[0].delay),36);
  assert.equal(frame(view.personal.layers[0].effect.fadeInMs),13);
  assert.equal((await show(items,e,player)).length,1);
  assert.equal((await show(items,e,buddy)).length,2);
  const restored=recover(items);
  assert.deepEqual(names(restored.layers),["s-ambient-secret-A"]);
  assert.equal(restored.layers[0].delay,0);
  assert.deepEqual(await show(items,restored,player),[]);
  assert.equal((await show(items,restored,buddy)).length,1);
  assert.equal(event(items,{...request,facts:{applied:[]}}),null);
});

test("Scrying confirms a private focus on concentration, never a speculative sensor",async()=>{
  const {items,request}=execute("scrying");
  const e=event(items,request);
  assert.deepEqual(names(e.layers),["s-ambient-focus-A"]);
  assert.deepEqual(e.layers[0].shift,{x:dpi,y:0});
  assert.equal(frame(e.layers[0].fadeOutMs),9);
  assert.deepEqual(names((await show(items,e,player))),names(e.layers));
  assert.deepEqual(await show(items,e,buddy),[]);
  const [view]=receiverViews(directionFor(e.spellId),e,items);
  assert.equal(view.remote,null);assert.deepEqual(view.players,[player]);
  assert.deepEqual(names(recover(items).layers),names(e.layers));
  items[0].metadata[META][CONC]={};
  assert.equal(event(items,request),null);
  assert(!recover(items));
});

function fixedZone(spellId) {
  const spell=getSpellDefinition(spellId), rule=getSpellAreaRules(spellId).find(q=>q.id.endsWith(":cast"));
  const op={instanceId,casterId:c,appliedAt:at};
  const action=staticSpellZoneOwnerOperation({...op,spell,rule,trackConcentration:true});
  const result=buildEffectsMutationPlan([{id:c}],[action]);
  const items=fixtures();
  items[0].metadata[META][SPELLS]=result.changes[0].after.spells;
  const preview={type:"circle",start:pt(150),end:pt(450),radius:dpi*2,dpi};
  const position=pt(0,0);
  const zone={id:"z",type:"PATH",position,visible:true,metadata:{
    [ZONE]:staticSpellZoneMetadata({ ...op,spellId,ruleId:rule.id }),
    [EMBERS_ZONE_VISUAL_KEY]:zoneVisualMetadata({ preview,zonePosition:position }),
  }};
  return {items:[...items,zone],zone,request:call(spellId,[],{}, {zoneId:"z",preview})};
}
test("Tiny Hut uses the active root and one view per observer",async()=>{
  const {items,request}=fixedZone("tiny-hut");
  const e=event(items,request);
  assert.deepEqual(names(e.layers),["s-ambient-canopy-A","s-ambient-lining-A"]);
  assert.deepEqual(e.targetIds,[]);
  for(const [who,expected] of [["gm","outside"],[player,"inside"],[buddy,"outside"],["table","outside"]]){
    const [layer,...others]=await show(items,e,who);
    assert.equal(layer.hutView,expected); assert.deepEqual(others,[]);
    assert.deepEqual(layer.center,pt(150));
    assert.equal(layer.attachedTo,"zone"); assert.equal(frame(layer.fadeOutMs),7);
    assert.equal(matchedVisualLayerPlan(layer,dpi).scale,1);
  }
  assert.equal(event(items,{...request,zoneId:"other"}),null);
  items[1].position=pt(280);
  assert.equal((await show(items,e,buddy))[0].hutView,"inside");
  items[2].metadata[META].assignedPlayer={id:buddy};
  assert.equal(hutView(items,buddy,"PLAYER",e.layers[0],dpi),"");
  assert.deepEqual(await show(items,e,buddy),[]);
  assert.equal(hutView(items,buddy,"GM",e.layers[0],dpi),"outside");
  assert.deepEqual(names(recover(items).layers),names(e.layers));
  items[3].visible=false;
  assert.deepEqual(await show(items,e,buddy),[]);
});

test("prayer places the two accents on the same frame and never on overhealing",()=>{
  const spellId="prayer-of-healing",items=fixtures();
  const ids=areaVisualTargets(spellId,{spellTargetIds:[]},[t,p]);
  assert.deepEqual(ids,[t,p]);
  const facts=catalogueFacts({spellId,instanceId,casterId:c,targetIds:ids},null,
    [visualHpWrite(t,{hp:18},{hp:20}),visualHpWrite(p,{hp:20},{hp:20})]);
  const e=event(items,call(spellId,ids,facts));
  assert.deepEqual(e.targetIds,[t]);
  assert.deepEqual(names(e.layers),["s-ambient-prayer-A","s-ambient-mercy-A","p-recover-H"]);
  assert.deepEqual(e.layers.map(l=>frame(l.delay+l.effect.accentMs)),[43,43,43]);
  assert.deepEqual(e.layers.map(l=>matchedVisualLayerPlan(l,dpi).scale),[1,.92,.92]);
  assert.deepEqual(rehydrationLayers(e.layers),[]);
  assert.equal(event(items,call(spellId,[p],facts)),null);
  assert.equal(event(items,call(spellId,[t],{healed:[]})),null);
  assert.equal(event(items,call(spellId,[t],facts,{restoring:true})),null);
});

test("animal friendship needs the failed save, the exact spell and its active charm",()=>{
  const spellId="animal-friendship",items=fixtures();
  const subject=items[2].metadata[META];
  subject[SPELLS]=[{instanceId,casterId:c,spellId,appliedAt:at}];
  const condition={id:"bond",condition:"Affascinato",active:true,parentEffectId:instanceId,sourceId:c,spellId};
  subject.conditions={instances:[condition]};
  const facts={applied:[p],outcomes:{[p]:"failed",[t]:"passed"}};
  const request=call(spellId,[p,t],facts);
  const e=event(items,request);
  assert.deepEqual(e.targetIds,[p]);
  assert.deepEqual(names(e.layers),["s-ambient-tame-entry-A","s-ambient-tame-A"]);
  assert.deepEqual(e.layers.map(l=>frame(l.delay)),[7,28]);
  assert.equal(frame(e.layers[0].effect.fadeInMs),6);
  assert.equal(frame(e.layers[1].fadeOutMs),18);
  assert.equal(frame(e.layers[1].offsetMs),21);
  const overlay={image:{url:e.layers[1].effect.asset}};
  prepareLocalGesture(overlay,e.layers[1]);assert(overlay.image.url.endsWith("#t=0.7"));
  assert.deepEqual(names(recover(items).layers),["s-ambient-tame-A"]);
  for(const outcome of ["passed","immune","miss",undefined]){
    assert.equal(event(items,call(spellId,[p],{...facts,outcomes:{[p]:outcome}})),null);
  }
  for(const wrong of [{active:false},{parentEffectId:"new"},{condition:"Prono"},{sourceId:t},{spellId:"charm-person"}]){
    subject.conditions.instances=[{...condition,...wrong}];
    assert(!currentCharm(items[2],request));assert.equal(event(items,request),null);
    assert(!recover(items));
  }
});

test("coverage stops immediately on initiative and a changed owner revokes the reminder",()=>{
  const {items,request}=execute("nondetection"), e=event(items,request);
  const removed=[];let refresh=0;
  const view=outsideObserver(id=>removed.push(id),()=>refresh++);
  view.add("mark",e,e.layers[1],{role:"PLAYER",player:buddy});
  view.items(items);view.state(scene);assert.deepEqual(removed,[]);
  items[1].metadata[META].assignedPlayer={id:"other"};
  view.items(items);assert.deepEqual(removed,["mark"]);
  view.add("veil",e,e.layers[0],{role:"GM",player:"gm"});
  view.state(combat);assert.deepEqual(removed,["mark","veil"]);
  view.state(scene);assert.equal(refresh,1);
  view.reset();
});

test("an ended area uses the committed root position, never a fallback actor",()=>{
  const {items,zone,request}=fixedZone("silence");
  const entry={...request,mode:"end",preview:null,zoneId:"",targetIds:[c],targets:items.map(geometry),
    caster:geometry(items[0]),sceneDpi:dpi};
  const gone={status:"applied",commitResult:{sideEffectChanges:[{id:zone.id,before:zone,after:null}]}};
  zone.position=pt(300,450);
  assert.equal(buildMatchedVisualEvent(entry).layers.length,0);
  assert.equal(buildMatchedVisualEvent({...entry,spellId:"forcecage",mode:"start"}),null);
  const preview=removedZonePreview(entry,gone,ZONE);
  const end=buildMatchedVisualEvent({...entry,preview});
  assert.deepEqual(names(end.layers),["out-hush-C"]);
  assert.deepEqual(end.layers[0].center,pt(450,600));
  for(const more of [{committed:false},{status:"failed"},{duplicate:true},{commitResult:{}}])
    assert.equal(removedZonePreview(entry,{...gone,...more},ZONE),null);
  assert.equal(removedZonePreview({...entry,lifecycleId:"another"},gone,ZONE),null);
});
