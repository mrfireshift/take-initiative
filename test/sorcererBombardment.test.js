import test from "node:test";
import assert from "node:assert/strict";
import {cleanup,token} from "../test-support/sharedHpHarness.js";
const {buildSpellUnifiedPanelContract,createSpellPanelSession}=await import("../src/spellUnifiedPanelCore.js");
const {buildUnifiedPanelViewModel}=await import("../src/spellUnifiedPanelViewCore.js");
test.after(cleanup);

function fields(spellId,bombardment=true,characterLevel=18) {
  const castContext={slotLevel:5};
  const contract=buildSpellUnifiedPanelContract({spellId,phase:"cast",castContext});
  const session=createSpellPanelSession({contract,casterId:"caster",slotLevel:5,targetIds:["a"],
    hpValues:{damage:15,healing:10},outcomes:{a:"failed"},attackOutcome:"hit"});
  return buildUnifiedPanelViewModel({contract,session:{...session,castContext},targetCandidates:[
    {key:"caster",label:"Stregone",hp:5,hpMax:55,characterLevel,bombardment},
    {key:"a",label:"A",hp:15,hpMax:70}
  ]}).effects.fields;
}
const {pcAttackTargetNotes}=await import("../src/pcAttackTurnActionCore.js");
const wild=(level,extra={})=>({characterBuild:[{classId:"stregone",level,subclassId:"stregone-magia-selvaggia"},
  {classId:"mago",level:20-level}],...extra});
const hit=(initiativeCard,type,formula)=>pcAttackTargetNotes({
  sourceItem:token("s",{initiativeCard}),targetItem:token("e",{attitude:"enemy"}),
  attack:{range:"ranged",components:[{formula,type:"fire"}],...(type?{[type]:{spellId:"fire-bolt"}}:{})}
}).some(note=>note.includes("dado al massimo"));
test("ST5d · il tiro di danno dell’incantesimo ha una sola indicazione fisica e conserva il totale",()=>{
  for (const id of ["fireball","flame-strike","meteor-swarm","xanathar-morsa-del-gelo"]) {
    const after=fields(id),before=fields(id,false);
    assert.equal(after.filter(f=>f.hint?.includes("dado al massimo")).length,1,id);
    assert.deepEqual(after.map(f=>f.value),before.map(f=>f.value));
    for (const [i,f] of before.entries()) if (f.hint) assert.ok(after[i].hint.includes(f.hint));
  }
  for(const id of ["healing-word","heal","false-life","heroism"]) assert.deepEqual(fields(id),fields(id,false));
});
test("ST5d · dal 18° da Stregone su dadi di incantesimi e trucchetti, non armi o danni fissi",()=>{
  assert.equal(hit(wild(17),"spell","1d10"),false);
  assert.equal(hit(wild(18,{classFeaturesConfigured:true,enabledClassFeatureIds:["stregone-incantesimi"]}),"spell","1d10"),false);
  assert.equal(hit(wild(18),"spell","1d10"),true);
  assert.equal(hit(wild(18),"cantrip","4d10"),true);
  assert.equal(hit(wild(18),"spell","5"),false);
  assert.equal(hit(wild(18),"","1d10"),false);
});
