import test from "node:test";
import assert from "node:assert/strict";
import {cleanup} from "../test-support/sharedHpHarness.js";
const {quickWardChange,absorbWard}=await import("../src/wizardWardDamage.js");
const {isQuickHPDamageChange,calculateQuickHPChange}=await import("../src/quickHpCore.js");
const {planClassFeatureStateMutations}=await import("../src/classFeatureStateMutationCore.js");
test.after(cleanup);
const id="mago-interdizione-arcana-pf",key="com.thebigpicture.initiative/meta";
function hero(current,subclassId="mago-scuola-di-abiurazione"){
  const characterBuild=[{classId:"mago",subclassId,level:6}];
  const resources=current===undefined?{}:{[id]:{current,maximum:16}};
  return {id:"hero",metadata:{[key]:{initiativeCard:{characterBuild,abilityModifiers:{int:4}},classFeatureState:{resources}}}};
}
const opts={mode:"damage",hp:18,hpMax:20,tempHp:3,value:13};
test("MG4b2 · il danno assorbito non raggiunge PF temporanei, concentrazione o tiri salvezza contro morte",()=>{
  for (const hp of [0,18]){
    const change=quickWardChange(hero(8),{...opts,hp,value:8,deathSaveDamage:true});
    assert.equal(change.changed,true);
    assert.equal(isQuickHPDamageChange(change),false);
    assert.equal(change.requested,0);
    assert.equal(change.deathSaveDamage,undefined);
    assert.equal(change.afterHP,hp);
    assert.equal(change.afterTempHp,3);
    assert.equal(change.ward.after,0);
  }
  assert.equal(quickWardChange(hero(8),{...opts,hp:0,deathSaveDamage:true}).deathSaveDamage,true);
});
test("MG4b2 · il danno eccedente arriva ai PF temporanei e conta per la concentrazione",()=>{
  const change=quickWardChange(hero(8),opts);
  assert.equal(change.requested,5);
  assert.equal(change.afterHP,16);
  assert.equal(change.afterTempHp,0);
  assert.ok(isQuickHPDamageChange(change));
  const half=quickWardChange(hero(8),{...opts,factor:"half"});
  assert.equal(half.ward.after,2);
  assert.equal(half.requested,0);
  assert.equal(quickWardChange(hero(8),{...opts,value:10}).afterTempHp,1);
});
test("MG4b2 · nessun effetto su cure, immunità, PF temporanei, altre classi o protezione esaurita",()=>{
  for (const [item,options] of [[hero(8),{...opts,mode:"heal"}],[hero(8),{...opts,mode:"temp"}],[hero(8),{...opts,value:0}],
    [hero(8,"mago-scuola-di-divinazione"),opts],[hero(0),opts],[hero(),opts]]) {
    assert.deepEqual(quickWardChange(item,options),calculateQuickHPChange(options));
  }
});
test("MG4b2 · il comando rifiuta una riserva cambiata dopo l’anteprima",()=>{
  const hit=absorbWard(hero(8),5);
  const spend=item=>planClassFeatureStateMutations([item],[hit.operation],{metadataKey:key});
  assert.equal(spend(hero(8)).results[0].state.resources[id].current,3);
  assert.equal(spend(hero(7)).status,"conflict");
  assert.equal(spend(hero()).status,"conflict");
});
