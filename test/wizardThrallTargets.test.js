import test from "node:test";
import assert from "node:assert/strict";
import {ID} from "../src/constants.js";
import {buildSpellUnifiedPanelContract,createSpellPanelSession} from "../src/spellUnifiedPanelCore.js";
import {buildSpellUnifiedLifecycleRequest} from "../src/spellUnifiedLifecycleAdapter.js";
import {thrallTargets} from "../src/wizardThralls.js";

const card=(level=6,subclassId="mago-scuola-di-negromanzia")=>({characterBuild:[{classId:"mago",subclassId,level},{classId:"chierico",level:11}]});
const actor=(initiativeCard=card())=>({id:"a",metadata:{[ID+"/meta"]:{initiativeCard}}});
const cast=(slotLevel,count,source=actor(),spellId="animate-dead",extra={})=>{
  const base=buildSpellUnifiedPanelContract({spellId,phase:"cast",castContext:{slotLevel}});
  const targetIds=Array.from({length:count},(_,i)=>"b"+i);
  const session={...createSpellPanelSession({contract:base,casterId:"a",slotLevel,targetIds}),...extra};
  return {contract:thrallTargets(base,source,session),session,base};
};
test("MG7d · un solo cadavere in più anche con slot superiori, mai un aggiramento del limite",()=>{
  for (let slot=3;slot<=9;slot++){
    const count=2+2*(slot-3);
    const input=cast(slot,count);
    assert.equal(input.contract.presentation.targeting.limit.maximum,count);
    assert.equal(input.base.presentation.targeting.limit.maximum,count-1);
    const request=buildSpellUnifiedLifecycleRequest(input);
    assert.equal(request.targetIds.length,count);
    assert.equal(request.ignoreTargetLimit,false);
    assert.throws(()=>buildSpellUnifiedLifecycleRequest(cast(slot,count+1)),/Completa/);
  }
  assert.equal(buildSpellUnifiedLifecycleRequest(cast(3,1)).targetIds.length,1);
});
test("MG7d · limite ordinario senza il privilegio e per Creare Non Morti",()=>{
  for(const input of [cast(3,2,actor(card(5))),cast(3,2,actor(card(10,"mago-scuola-di-illusione"))),
    cast(3,2,actor({...card(),classFeaturesConfigured:true,enabledClassFeatureIds:[]})),
    cast(6,3,actor(),"create-undead"),cast(3,2,actor(),"animate-dead",{phase:"resolve"})]){
    assert.equal(input.contract,input.base);
  }
});