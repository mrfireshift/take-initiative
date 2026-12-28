import assert from "node:assert/strict";
import test from "node:test";
import {ID} from "../src/constants.js";
import {getSpellDefinition} from "../src/spells-srd.js";
import {buildSpellUnifiedPanelContract} from "../src/spellUnifiedPanelCore.js";
import {sculptLimit, sculptFactor, validSculpt} from "../src/wizardSculpt.js";

const key=ID+"/meta";
function wizard(level=5,overrides={}) {
  return {id:"mage",metadata:{[key]:{initiativeCard:{characterBuild:[
    {classId:"mago",subclassId:"mago-scuola-di-invocazione",level}],...overrides}}}};
}
const offer=(caster,spellId="fireball",slotLevel=3,other={})=>sculptLimit(caster,getSpellDefinition(spellId),
  {phase:"cast",slotLevel,...other},buildSpellUnifiedPanelContract({spellId}).presentation);

test("MG5a · Plasmare Incantesimi usa il livello del lancio, solo su Invocazioni con TS",()=>{
  assert.equal(offer(wizard()),4);
  assert.equal(offer(wizard(10),"fireball",5),6);
  assert.equal(offer(wizard(2),"shatter",2),3);
  assert.equal(offer(wizard(1)),0);
  assert.equal(offer(wizard(10,{classFeaturesConfigured:true,enabledClassFeatureIds:[]})),0);
  assert.equal(offer(wizard(),"hold-person",2),0);
  assert.equal(offer(wizard(),"magic-missile",1),0);
  assert.equal(offer(wizard(),"fireball",3,{phase:"resolve"}),0);
  const blind=wizard();
  blind.metadata[key].conditions={version:2,instances:[{id:"b",active:true,condition:"Accecato"}]};
  assert.equal(offer(blind),0);
});

test("MG5a · solo altre creature nella selezione, senza ripetizioni, con successo garantito",()=>{
  const valid=(ids,outcomes={a:"passed",b:"passed",mage:"passed"})=>validSculpt(ids,"mage",["a","b","mage"],outcomes,1);
  assert.ok(valid(["a"]));
  assert.ok(!valid(["a","a"]));
  assert.ok(!valid(["a","b"]));
  assert.ok(!valid(["mage"]));
  assert.ok(!valid(["a"],{a:"failed"}));
  assert.ok(!valid(["third"],{third:"passed"}));
  assert.equal(sculptFactor("half",["a"],"a"),"zero");
  assert.equal(sculptFactor("half",["a"],"b"),"half");
  assert.equal(sculptFactor("full",["a"],"a"),"full");
});
