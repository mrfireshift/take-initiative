import test from "node:test";
import assert from "node:assert/strict";
import {ID} from "../src/constants.js";
import {cleanup} from "../test-support/sharedHpHarness.js";
const {resolveItemMovementProfile}=await import("../src/movementProfileItemCore.js");
test.after(cleanup);
import {createSpellUnifiedPanelSceneProvider} from "../src/spellUnifiedPanelSceneProvider.js";
import {buildUnifiedPanelViewModel} from "../src/spellUnifiedPanelViewCore.js";
import {buildSpellUnifiedPanelContract,createSpellPanelSession} from "../src/spellUnifiedPanelCore.js";

const terra="druido-circolo-della-terra";
const person=(level,instances=[],options={})=>({id:"d",name:"Druido",metadata:{[ID+"/meta"]:{
  initiativeCard:{characterBuild:[{classId:"druido",subclassId:terra,level},{classId:"mago",level:14}],...options},
  conditions:{instances}}}});
const terrain=(movement={})=>({id:"bosco",condition:"Terreno difficile",active:true,
  mechanics:{movement:{category:"difficult-terrain",costMultiplier:2,...movement}}});
const disabled={classFeaturesConfigured:true,enabledClassFeatureIds:[]};
const moon={characterBuild:[{classId:"druido",level:20,subclassId:"druido-circolo-della-luna"}]};
test("DR4b · solo la Terra dal 6° ignora i costi del terreno difficile non magico",()=>{
  const move=(level,conditions,opts)=>resolveItemMovementProfile(person(level,conditions,opts),9);
  assert.equal(move(5,[terrain()]).movementCostMultiplier,2);
  assert.equal(move(6,[terrain()]).movementCostMultiplier,1);
  assert.equal(move(6,[terrain()],disabled).movementCostMultiplier,2);
  assert.equal(move(6,[terrain()],moon).movementCostMultiplier,2);
  assert.equal(move(6,[terrain({magical:true})]).movementCostMultiplier,2);
  assert.equal(move(6,[terrain({sourceType:"spell"})]).movementCostMultiplier,2);
  assert.equal(move(6,[terrain(),{id:"presa",condition:"Trattenuto",active:true}]).speedMeters,0);
});
test("DR4b · il bersaglio conserva il vantaggio al TS solo contro le piante pertinenti",()=>{
  const provider=createSpellUnifiedPanelSceneProvider({});
  function hint(spellId,actor) {
    const contract=buildSpellUnifiedPanelContract({spellId});
    const session=createSpellPanelSession({contract,casterId:"m"});
    const view=buildUnifiedPanelViewModel({contract,session,casterOptions:[{value:"m",label:"Mago"}],
      targetCandidates:[provider.targetCandidate(actor)]});
    return JSON.stringify(view.targets).includes("Andatura sul Territorio");
  }
  for(const id of ["entangle","phb2014-colpo-intrappolante","phb2014-rampicante-afferrante"])
    assert.equal(hint(id,person(6)),true,id);
  assert.equal(hint("web",person(6)),false);
  for(const target of [person(5),person(6,[],disabled),person(6,[],moon)])
    assert.equal(hint("entangle",target),false);
  assert.equal(hint("entangle",person(5,[],{characterBuild:[{classId:"ranger",level:8}]})),true);
});
