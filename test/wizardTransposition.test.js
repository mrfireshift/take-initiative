import test from "node:test";
import assert from "node:assert/strict";
import {cleanup} from "../test-support/sharedHpHarness.js";
const {getSpellDefinition:spell}=await import("../src/spells-srd.js");
const {planClassFeatureStateMutations}=await import("../src/classFeatureStateMutationCore.js");
const {transpositionRecharge}=await import("../src/wizardConjuration.js");
test.after(cleanup);
const key="com.thebigpicture.initiative/meta",id="mago-scuola-di-evocazione-trasposizione-benevola",pool=id+"-usi";
function mage(current=0,level=6,patch={}) {
  const characterBuild=[{classId:"mago",subclassId:"mago-scuola-di-evocazione",level},{classId:"druido",level:5}];
  return {id:"hero",metadata:{[key]:{initiativeCard:{characterBuild,...patch},classFeatureState:{resources:{[pool]:{current}}}}}};
}
const run=(item,op)=>planClassFeatureStateMutations([item],[op],{metadataKey:key});
test("MG5j · ricarica al lancio di Evocazione, anche rituale o di un’altra classe",()=>{
  for(const name of ["web","find-familiar","conjure-animals","xanathar-colpo-del-vento-dacciaio"]){
    const hero=mage();
    const op=transpositionRecharge(hero,spell(name));
    assert.equal(run(hero,op).results[0].state.resources[pool].current,1,name);
    assert.equal(run(mage(1),op).status,"conflict");
    assert.equal(run(mage(0,5),op).status,"conflict");
  }
});
test("MG5j · nessuna scrittura senza uso precedente, per trucchetti, altre scuole e privilegi disattivati",()=>{
  for(const name of ["acid-splash","magic-missile","fireball","unknown"])assert.ok(!transpositionRecharge(mage(),spell(name)));
  const web=spell("web");
  const noEntry=mage();
  delete noEntry.metadata[key].classFeatureState.resources[pool];
  for(const hero of [noEntry,mage(1),mage(0,5),mage(0,6,{classFeaturesConfigured:true,enabledClassFeatureIds:[]}),
    mage(0,6,{characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-invocazione",level:14}]})])
    assert.ok(!transpositionRecharge(hero,web));
});
