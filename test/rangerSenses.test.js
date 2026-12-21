import test from "node:test";
import assert from "node:assert/strict";
import {cleanup,token} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
const {buildPcTurnActionMutation,pcAttackTargetNotes}=await import("../src/pcAttackTurnActionCore.js");
test.after(cleanup);
const key=ID+"/meta";
const conditions=(...names)=>({instances:names.map(condition=>({condition,id:condition,active:true}))});
const ranger=(level,...names)=>token("r",{attitude:"pc",inInitiative:true,conditions:conditions(...names),
  initiativeCard:{characterBuild:[{classId:"ranger",level}]}});
const invisible=token("u",{conditions:conditions("Invisibile")});
const hidden=token("h",{conditions:conditions("Invisibile","Nascosto")});
const turn={round:1,current:0,order:["r","u"]};

test("R3b · Svanire consuma il bonus soltanto nel proprio turno dal 14°",()=>{
  function hide(sourceItem,turnState=turn) {
    return buildPcTurnActionMutation({sourceItem,turnState,kind:"hide",via:"ranger-svanire",attackInstanceId:"hide"});
  }
  assert.throws(()=>hide(ranger(13)));
  const source=ranger(14);
  assert.throws(()=>hide(source,{...turn,current:1}));
  const plan=hide(source);
  const state=plan.options.metadataPatches[0].fields.pcAttackState.value;
  assert.equal(state.monkTurn.bonus,"vanish");
  source.metadata[key].pcAttackState=state;
  assert.throws(()=>hide(source),/bonus/i);
  assert.ok(hide(source,{...turn,round:2}));
});

test("R3b · Sensi Ferini distingue svantaggio, posizione e copertura senza rivelare i nascosti",()=>{
  const notes=(sourceItem,targetItem=invisible,distance=9)=>pcAttackTargetNotes({sourceItem,targetItem,
    attack:{range:"melee"},map:{sees:"no",cover:"total"},distance:()=>distance}).join(" ");
  assert.match(notes(ranger(17)),/svantaggio/);
  const near=notes(ranger(18));
  assert.doesNotMatch(near,/svantaggio/);
  assert.match(near,/posizione nota/);
  assert.match(near,/Copertura totale/);
  for (const impaired of ["Accecato","Assordato"])
    assert.doesNotMatch(notes(ranger(19,impaired)),/posizione nota/);
  assert.doesNotMatch(notes(ranger(18),hidden),/svantaggio|posizione nota/);
  assert.doesNotMatch(notes(ranger(18),invisible,9.1),/posizione nota/);
  const off=ranger(20);
  Object.assign(off.metadata[key].initiativeCard,{classFeaturesConfigured:true,enabledClassFeatureIds:[]});
  assert.match(notes(off),/svantaggio/);
  const dodge=token("t",{conditions:conditions("Schivata")});
  assert.match(notes(ranger(18),dodge),/Schivata/);
});

test("R3b · il GM legge le sole posizioni relative senza nomi o identificativi",async()=>{
  const {invisibleLocations}=await import("../src/rangerSenses.js");
  const target={...invisible,position:{x:-200,y:100}};
  const actors=[target,hidden,{...target,id:"attached",attachedTo:"t"}];
  const elevation=t=>t===target?1:0;
  assert.deepEqual(invisibleLocations(ranger(18),actors,()=>4,100,elevation),["2 a sinistra, 1 in basso · sopra"]);
  assert.deepEqual(invisibleLocations(ranger(18,"Assordato"),actors,()=>4,100,elevation),[]);
});
