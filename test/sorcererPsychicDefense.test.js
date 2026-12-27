import test from "node:test";
import assert from "node:assert/strict";
import {ID} from "../src/constants.js";
import {fearHint} from "../src/rangerHunterDefense.js";
import {buildUnifiedPanelViewModel} from "../src/spellUnifiedPanelViewCore.js";
import {buildSpellUnifiedPanelContract,createSpellPanelSession} from "../src/spellUnifiedPanelCore.js";

const target=(level,extra={})=>({metadata:{[ID+"/meta"]:{initiativeCard:{
  characterBuild:[{classId:"stregone",subclassId:"stregone-mente-aberrante",level},{classId:"mago",level:13}],...extra
}}}});
test("ST9c · Difese Psichiche solo per fascino e paura, dal sesto livello della classe",()=>{
  for(const effect of [[{condition:"Affascinato"}],{condition:"Spaventato"},{condition:"Prono",also:["Affascinato"]}]) {
    assert.equal(fearHint(target(5),effect),"");
    assert.match(fearHint(target(6),effect),/Difese Psichiche · vantaggio/);
    assert.equal(fearHint(target(6,{classFeaturesConfigured:true,enabledClassFeatureIds:["stregone-incantesimi"]}),effect),"");
  }
  assert.equal(fearHint(target(6),{condition:"Prono"}),"");
});
test("ST9c · il pannello distingue il TS contro Charme o Paura dagli altri TS Saggezza",()=>{
  function view(spellId,psychicDefenses=true,extra={}) {
    const contract=buildSpellUnifiedPanelContract({spellId});
    const session=createSpellPanelSession({contract,casterId:"m"});
    return JSON.stringify(buildUnifiedPanelViewModel({contract,session,casterOptions:[{value:"m",label:"Mago"}],
      targetCandidates:[{key:"s",label:"Stregone",psychicDefenses,...extra}]}).targets);
  }
  for(const id of ["charm-person","fear","dominate-person","hypnotic-pattern"]) {
    assert.match(view(id),/Difese Psichiche/);
    assert.doesNotMatch(view(id,false),/Difese Psichiche/);
    assert.equal((view(id,true,{countercharm:true,beguiling:true}).match(/vantaggio al TS/g)||[]).length,1);
  }
  assert.doesNotMatch(view("hold-person"),/Difese Psichiche/);
});
