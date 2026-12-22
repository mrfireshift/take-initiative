import test from "node:test";
import assert from "node:assert/strict";
import { cleanup,token } from "../test-support/sharedHpHarness.js";
import { getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
import { classFeaturePassiveMovementMechanics } from "../src/classFeatureCore.js";
import { resolveConditionSpeed } from "../src/conditionSpeedCore.js";
import { initiativeCheck, explorerInitiativeTotal } from "../src/classInitiative.js";
import { buildUnifiedPanelViewModel } from "../src/spellUnifiedPanelViewCore.js";
import { buildSpellUnifiedPanelContract,createSpellPanelSession } from "../src/spellUnifiedPanelCore.js";
const {pcAttackTargetNotes}=await import("../src/pcAttackTurnActionCore.js");
test.after(cleanup);
const ua={characterBuild:[{classId:"ranger-revised",level:1}],abilityModifiers:{dex:3,wis:5}};
const off={...ua,classFeaturesConfigured:true,enabledClassFeatureIds:[]};
const phb={...ua,characterBuild:[{classId:"ranger",level:1}]};
const state={round:1,current:1,order:["a","r","t"]};
const notes=(turnState=state,target="t",attack={range:"melee"},card=ua)=>pcAttackTargetNotes({
  sourceItem:token("r",{initiativeCard:card}),targetItem:token(target,{}),turnState,attack
}).join(" ");

test("RR2 · vantaggio all'iniziativa senza aggiungere Saggezza o modificare l'ordine",()=>{
  const check=c=>initiativeCheck(c,getEnabledClassFeatures(c));
  assert.equal(check(ua).modifier,3);
  assert.equal(explorerInitiativeTotal(check(ua),17,4),20);
  assert.equal(explorerInitiativeTotal(check(ua),3,18),21);
  assert.equal(explorerInitiativeTotal(check(ua),0,19),null);
  assert.equal(explorerInitiativeTotal(check(off),12,19),null);
  assert.deepEqual(check(ua).advantageSources,["Esploratore Nato"]);
  assert.equal(check(ua).advantage,true);
  assert.equal(check(phb),null);
  assert.equal(check(off),null);
});

test("RR2 · vantaggio su tutti i tiri per colpire del primo turno contro chi deve ancora agire",()=>{
  assert.match(notes(),/Esploratore Nato/);
  assert.match(notes(state,"t",{spellAttack:true}),/Esploratore Nato/);
  for (const result of [notes(state,"a"),notes(state,"r"),notes(state,"x"),notes({...state,round:2}),
    notes({...state,current:0}),notes({...state,order:["r","r::p1","t"]}),notes({...state,order:["t::p1","r","t"]}),
    notes(state,"t",{save:"dex"}),notes(state,"t",{spell:{delivery:"auto"}}),notes(state,"t",{},off),notes(state,"t",{},phb)])
    assert.doesNotMatch(result,/Esploratore Nato/);
});

test("RR2 · terreno difficile magico e naturale ignorato, altri impedimenti conservati",()=>{
  function speed(card,magical,extra=[]) {
    const features=getEnabledClassFeatures(card);
    const passive=features.map(f=>({condition:f.name,mechanics:{movement:classFeaturePassiveMovementMechanics(f,card,features)}}));
    return resolveConditionSpeed(9,[...passive,{condition:"Terreno difficile",active:true,mechanics:{
      movement:{category:"difficult-terrain",costMultiplier:2,magical}}},...extra]);
  }
  for(const magical of [true,false]){
    assert.equal(speed(ua,magical).movementCostMultiplier,1);
    assert.ok(speed(ua,magical).movementImmunities.includes("difficult-terrain"));
    assert.equal(speed(phb,magical).movementCostMultiplier,2);
    assert.equal(speed(off,magical).movementCostMultiplier,2);
    assert.equal(speed(ua,magical,[{condition:"Trattenuto",active:true}]).speedMeters,0);
    assert.equal(speed(ua,magical,[{condition:"Peso",mechanics:{movement:{costMultiplier:2}}}]).movementCostMultiplier,2);
  }
});

test("RR2 · incantesimi con tiro per colpire e TS contro il nemico migliorato restano distinti",()=>{
  function view(spellId,caster="r") {
    const contract=buildSpellUnifiedPanelContract({spellId});
    const session=createSpellPanelSession({contract,casterId:caster});
    return JSON.stringify(buildUnifiedPanelViewModel({contract,session,casterOptions:[{value:caster,label:"Mago"}],
      targetCandidates:[{key:"r",label:"Origine",uaType:"fiend"},{key:"t",label:"Bersaglio",uaFirst:"r",uaGreater:"fiend"}]}).targets);
  }
  assert.match(view("guiding-bolt"),/Esploratore Nato/);
  assert.doesNotMatch(view("guiding-bolt","x"),/Esploratore Nato/);
  assert.match(view("entangle"),/Nemico Prescelto Migliorato/);
  assert.doesNotMatch(view("entangle"),/Esploratore Nato/);
});
