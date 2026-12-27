import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {getClassFeatureDefinition,getClassFeatureResourcePool}=await import("../src/classFeatureCatalog.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
const {classFeatureResourceRefreshEvents}=await import("../src/classFeatureCore.js");
test.after(cleanup);
const id="stregone-anima-meccanica-cavalleria-meccanica",day=id+"-usi",pool="stregone-punti-stregoneria",spells=ID+"/spells";
const turn={order:["s","a","b"],round:1,current:0};
const area={type:"rectangle",start:{x:100,y:0},end:{x:700,y:0},gridOrigin:{x:0,y:0},dpi:100,widthSquares:6,targetIds:["a","b"]};
const spell=(instanceId,slotLevel,zone=false)=>({instanceId,name:instanceId,spellId:"bless",casterId:"s",castContext:{slotLevel,staticZoneOwner:zone}});
async function setup({level=18,points=7,used=false}={}){
  const characterBuild=[{classId:"stregone",subclassId:"stregone-anima-meccanica",level},{classId:"mago",level:20-level}];
  await reset([token("s",{attitude:"pc",hp:14,hpMax:25,inInitiative:true,initiativeCard:{characterBuild},
    classFeatureState:{resources:{[pool]:{current:points},...(used?{[day]:{current:0}}:{})}}}),
    {...token("a",{hp:10,hpMax:100,tempHp:8,attitude:"ally",[spells]:[spell("old",3)]}),position:{x:200,y:0}},
    {...token("b",{hp:40,hpMax:120,attitude:"enemy",[spells]:[spell("low",1),spell("six",6),spell("high",7),spell("area",1,true),{instanceId:"unknown",spellId:"manual"}]}),position:{x:400,y:0}},
    {...token("out",{hp:10,hpMax:80}),position:{x:900,y:0}}]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  sdk.player.getRole=async()=>"GM";
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  sdk.scene.items.getItemBounds=async([target])=>{
    const {x,y}=items.find(t=>t.id===target).position;
    return {min:{x:x-50,y:y-50},max:{x:x+50,y:y+50}};
  };
}
const feature=getClassFeatureDefinition(id);
const form=values=>pcAttackFeatureForm(feature,{}, {item:items[0],turnState:turn,values});
const request=(f,values={})=>pcAttackFeatureRequest(feature,f,values,{sourceId:"s"});
const draw=(preview=area)=>request(form({})).prepare(preview,items);
function confirm(draft,values={}) {
  const data={...draft,...values};
  return request(form(data),data);
}
const uses=()=>meta("s").classFeatureState.resources;
const action=()=>meta("s").pcAttackState?.monkTurn?.actionFeature;
const remaining=()=>meta("b")[spells].map(s=>s.instanceId);
test("ST9j · il cubo propone solo i presenti, nessuna spesa prima della conferma",async()=>{
  await setup({points:0});
  assert.equal(form({}).label,"Scegli il cubo");
  assert.equal(request(form({})).cell.ruleId,"pc-monster-area:cube:30ft:force");
  const draft=draw(),f=form(draft);
  assert.equal(f.label,"Evoca");
  assert.deepEqual(f.fields.filter(v=>v.type==="number").map(v=>v.id).sort(),["heal-a","heal-b","heal-s"]);
  assert.deepEqual(f.fields.filter(v=>v.type==="checkbox").map(v=>v.id).sort(),["end-a","end-b"]);
  assert.ok(confirm(draft,{"heal-a":"70","heal-b":31}).error);
  assert.ok(confirm(draft,{"heal-s":"12"}).error);
  assert.ok(confirm(draft,{"heal-a":"-1"}).error);
  assert.ok(confirm(draft,{"heal-b":"1.5"}).error);
  assert.ok(!uses()[day] && !action());
});
test("ST9j · 100 PF, magie di livello 1 e 6 sulla sola creatura scelta, azione e Annulla",async()=>{
  await setup({points:0});
  const sortedSpells=()=>structuredClone(meta("b")[spells]).sort((a,b)=>a.instanceId.localeCompare(b.instanceId));
  const before=sortedSpells();
  const req=confirm(draw(),{"heal-s":"10","heal-a":"90","end-b":true});
  assert.equal(req.fn,"activateClassFeature");
  await activateClassFeature(req.params);
  assert.deepEqual([meta("s").hp,meta("a").hp,meta("a").tempHp,meta("b").hp,meta("out").hp],[24,100,8,40,10]);
  assert.deepEqual(remaining(),["high","area","unknown"]);
  assert.equal(meta("a")[spells].length,1);
  assert.equal(uses()[day].current,0);
  assert.equal(uses()[pool].current,0);
  assert.equal(action(),id);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.deepEqual([meta("s").hp,meta("a").hp,meta("a").tempHp],[14,10,8]);
  assert.deepEqual(sortedSpells(),before);
  assert.equal(uses()[day]?.current??1,1);
  assert.ok(!action());
});
test("ST9j · solo oggetti, 7 punti e recupero lungo",async()=>{
  await setup({used:true});
  assert.match(form({}).note,/7 punti/);
  const req=confirm(draw({...area,targetIds:[]}));
  await activateClassFeature(req.params);
  assert.equal(uses()[pool].current,0);
  assert.equal(action(),id);
  assert.deepEqual(classFeatureResourceRefreshEvents(getClassFeatureResourcePool(day),meta("s").initiativeCard.characterBuild),["riposo_lungo"]);
  await assert.rejects(activateClassFeature(req.params));
  await setup({used:true,points:6});
  assert.match(form({}).disabledReason,/insufficienti/i);
});
test("ST9j · ricontrolla area, destinatari, costo, PF e incantesimi prima di agire",async()=>{
  for(const change of [
    p=>{p.cavalcade.choices.push({id:"out",hp:2});},
    p=>{p.cavalcade.choices.push({id:"a",hp:2});},
    p=>{p.cavalcade.choices[0].hp=99;},
    ()=>{items[1].position.x+=100;},
    ()=>{meta("a").hp++;},
    ()=>{meta("b")[spells].push(spell("other",4));},
    ()=>{uses()[day]={current:0};},
    ()=>{meta("s").conditions={instances:[{id:"stun",condition:"Stordito",active:true}]};},
    ()=>sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}}),
    ()=>sdk.scene.setMetadata({[ID+"/state"]:{...turn,round:2}}),
    p=>{p.cavalcade.area.start.x=300;},
  ]){
    await setup();
    const {params}=confirm(draw(),{"heal-a":50,"heal-b":50,"end-b":true});
    await change(params);
    await assert.rejects(activateClassFeature(params),String(change));
    assert.equal(uses()[pool].current,7);
    assert.ok(!action());
    assert.equal(meta("b").hp,40);
  }
  await setup({level:17});
  await assert.rejects(activateClassFeature(confirm(draw(),{"heal-a":10}).params));
  await setup();
  await assert.rejects(activateClassFeature({featureId:id,sourceId:"s"}));
  await assert.rejects(activateClassFeature(confirm(draw({...area,targetIds:["out"]}),{"heal-out":10}).params));
  meta("a").elevation=35;
  await assert.rejects(activateClassFeature(confirm(draw(),{"heal-a":10}).params));
  assert.ok(!action());
});
