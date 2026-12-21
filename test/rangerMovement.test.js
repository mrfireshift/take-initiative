import test from "node:test";
import assert from "node:assert/strict";
import {getEnabledClassFeatures} from "../src/classFeatureCatalog.js";
import {classFeaturePassiveMovementMechanics} from "../src/classFeatureCore.js";
import {resolveConditionSpeed} from "../src/conditionSpeedCore.js";
import {buildUnifiedPanelViewModel} from "../src/spellUnifiedPanelViewCore.js";
import {buildSpellUnifiedPanelContract,createSpellPanelSession} from "../src/spellUnifiedPanelCore.js";

const stride="ranger-andatura-sul-territorio";
function walk(level,conditions,options={}) {
  const card={characterBuild:[{classId:"ranger",level}],...options};
  const features=getEnabledClassFeatures(card);
  const feature=features.find(f=>f.id===stride);
  const movement=feature && classFeaturePassiveMovementMechanics(feature,card,features);
  return resolveConditionSpeed(9,[{condition:"Andatura sul Territorio",mechanics:{movement}},...conditions]);
}
const terrain=(movement={},extra={})=>({condition:"Terreno difficile",active:true,...extra,
  mechanics:{movement:{category:"difficult-terrain",costMultiplier:2,...movement}}});

test("R3a · il Ranger dall’8° ignora i costi del terreno difficile non magico, anche per modalità",()=>{
  assert.equal(walk(7,[terrain()]).movementCostMultiplier,2);
  assert.equal(walk(8,[terrain()]).movementCostMultiplier,1);
  assert.equal(walk(8,[terrain({modes:{walk:{costMultiplier:3}}})]).movementCostMultiplier,1);
  assert.equal(walk(8,[terrain()],{classFeaturesConfigured:true,enabledClassFeatureIds:[]}).movementCostMultiplier,2);
  for (const effect of [terrain({magical:true}),terrain({}, {type:"spell"}),terrain({sourceType:"spell"}),
    {condition:"Fango incantato",type:"spell",mechanics:{movement:{costMultiplier:2,category:"difficult-terrain"}}}]) {
    assert.equal(walk(8,[effect]).movementCostMultiplier,2);
  }
  assert.equal(walk(8,[terrain(),{condition:"Trattenuto",active:true}]).speedMeters,0);
  assert.equal(walk(8,[{condition:"Peso",mechanics:{movement:{costMultiplier:2}}}]).movementCostMultiplier,2);
  assert.ok(!walk(8,[terrain()]).movementImmunities.includes("difficult-terrain"));
});

test("R3a · il pannello ricorda il vantaggio contro le piante di Intralciare solo al Ranger abilitato",()=>{
  function view(spellId,landStride) {
    const contract=buildSpellUnifiedPanelContract({spellId});
    const session=createSpellPanelSession({contract,casterId:"m"});
    return JSON.stringify(buildUnifiedPanelViewModel({contract,session,casterOptions:[{value:"m",label:"Mago"}],
      targetCandidates:[{key:"r",label:"Ranger",landStride}]}).targets);
  }
  assert.match(view("entangle",true),/Andatura sul Territorio/);
  assert.doesNotMatch(view("entangle",false),/Andatura sul Territorio/);
  assert.doesNotMatch(view("web",true),/Andatura sul Territorio/);
});

test("R5d · il vantaggio di Volontà di Acciaio vale contro la paura, non per ogni TS Saggezza",()=>{
  function view(spellId,steelWill) {
    const contract=buildSpellUnifiedPanelContract({spellId});
    const session=createSpellPanelSession({contract,casterId:"m"});
    return JSON.stringify(buildUnifiedPanelViewModel({contract,session,casterOptions:[{value:"m",label:"Mago"}],
      targetCandidates:[{key:"r",label:"Ranger",steelWill}]}).targets);
  }
  assert.match(view("fear",true),/Volontà di Acciaio/);
  assert.doesNotMatch(view("fear",false),/Volontà di Acciaio/);
  assert.doesNotMatch(view("hold-person",true),/Volontà di Acciaio/);
});

test("R8g · il pannello considera chi impone il TS per Difesa Soprannaturale",()=>{
  function view(preyId,spellId="hold-person") {
    const contract=buildSpellUnifiedPanelContract({spellId});
    const session=createSpellPanelSession({contract,casterId:"m"});
    return JSON.stringify(buildUnifiedPanelViewModel({contract,session,casterOptions:[{value:"m",label:"Mago"}],
      targetCandidates:[{key:"r",label:"Ranger",preyId}]}).targets);
  }
  assert.match(view("m"),/Difesa Soprannaturale/);
  assert.doesNotMatch(view("u"),/Difesa Soprannaturale/);
  assert.doesNotMatch(view("m","cure-wounds"),/Difesa Soprannaturale/);
});

test("R8i · il TS della magia offre Contrattacco solo al Ranger designato e solo contro la preda",()=>{
  function view(spellId) {
    const contract=buildSpellUnifiedPanelContract({spellId});
    const session=createSpellPanelSession({contract,casterId:"m"});
    return buildUnifiedPanelViewModel({contract,session,casterOptions:[{value:"m",label:"Mago"}],
      targetCandidates:[{key:"r",label:"Ranger",counterId:"m"},{key:"u",label:"Altro",counterId:"z"}]}).targets.candidates;
  }
  assert.deepEqual(view("hold-person").filter(c=>c.counterSave).map(c=>c.key),["r"]);
  assert.ok(!view("cure-wounds").some(c=>c.counterSave));
});

test("R11b · Scambio Seducente evidenzia paura e fascino nel pannello incantesimi",()=>{
  function view(spellId,beguiling) {
    const contract=buildSpellUnifiedPanelContract({spellId});
    const session=createSpellPanelSession({contract,casterId:"m"});
    return JSON.stringify(buildUnifiedPanelViewModel({contract,session,casterOptions:[{value:"m",label:"Mago"}],
      targetCandidates:[{key:"r",label:"Ranger",beguiling}]}).targets);
  }
  for(const spell of ["charm-person","fear","dominate-person","hypnotic-pattern"]) {
    assert.match(view(spell,true),/Scambio Seducente/);
    assert.doesNotMatch(view(spell,false),/Scambio Seducente/);
  }
  assert.doesNotMatch(view("hold-person",true),/Scambio Seducente/);
});
