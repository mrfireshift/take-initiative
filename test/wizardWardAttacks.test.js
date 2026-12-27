import assert from "node:assert/strict";
import test from "node:test";
import {buildPcAttackMutation,pcAttackPreview,buildPcAttackAreaMutation,pcAttackAreaPreview,pcAttackAreaRowDamage} from "../src/pcAttackCore.js";
import {planClassFeatureStateMutations} from "../src/classFeatureStateMutationCore.js";

const key="com.thebigpicture.initiative/meta",pool="mago-interdizione-arcana-pf";
const sword={id:"spada",label:"Spada",range:"melee",kind:"attack",components:[{type:"slashing"},{type:"fire"}]};
const cantrips={id:"cantrip",label:"Trucchetto",kind:"attack",source:{kind:"cantrip"}};
const creature=(id,initiativeCard,hp)=>({id,name:id,layer:"CHARACTER",type:"IMAGE",metadata:{[key]:{
  hp:20,hpMax:20,tempHp:3,inInitiative:true,initiativeCard,
  classFeatureState:{resources:hp===undefined?{}:{[pool]:{current:hp,maximum:22}}}
}}});
const attacker=creature("a",{characterBuild:[{classId:"mago",level:5}],quickActions:[sword,cantrips],spellSaveDC:14});
const mage=(hp,id="b",damageDefenses={resistances:["slashing"]})=>creature(id,{
  characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level:9}],abilityModifiers:{int:4},damageDefenses,
},hp);
const attack=(hp,amounts={c1:13,c2:0},outcome="hit",targetItem=mage(hp))=>{
  const data={action:sword,sourceItem:attacker,targetItem,outcome,attackInstanceId:"test",turnState:{round:2,order:["a","b"],current:0}};
  const preview=pcAttackPreview({...data,amounts});
  assert.equal(preview.ready,true,preview.blocker);
  const plan=buildPcAttackMutation({...data,componentAmounts:amounts});
  assert.equal(preview.total,plan.change?.requested ?? 0);
  return {preview,plan,spend:plan.operations.find(o=>o.pool?.id===pool)};
};

test("MG4b3 · l’Interdizione precede resistenza e PF temporanei e l’anteprima usa il residuo",()=>{
  const {preview,plan,spend}=attack(5);
  assert.equal(preview.total,4);
  assert.equal(preview.wardAbsorbed,5);
  assert.equal(preview.defenseCounts[0].before,8);
  assert.equal(preview.defenseCounts[0].after,4);
  assert.equal(plan.change.afterHP,19);
  assert.equal(plan.change.afterTempHp,0);
  assert.equal(spend.adjustment.current,0);
  assert.equal(planClassFeatureStateMutations([mage(4)],[spend],{metadataKey:key}).status,"conflict");
});

test("MG4b3 · colpo interamente assorbito, mancato e critico, nessuna spesa contro una protezione esaurita",()=>{
  const {preview,plan,spend}=attack(16);
  assert.equal(preview.total,0);
  assert.equal(plan.operations.some(o=>o.type==="hp:set"),false);
  assert.equal(spend.adjustment.current,3);
  assert.equal(attack(16,{},"miss").spend,undefined);
  assert.equal(attack(16,{c1:13,c2:5},"critical").preview.total,2);
  for(const hp of [0,undefined]){
    const a=attack(hp);
    assert.equal(a.preview.total,6);
    assert.equal(a.spend,undefined);
  }
});
test("MG4b3 · le componenti seguono l’ordine della console. Immunità e vulnerabilità si applicano all’eccedenza",()=>{
  const before=mage(6,"b",{immunities:["slashing"],vulnerabilities:["fire"]});
  const result=attack(6,{c1:4,c2:8},"hit",before);
  assert.equal(result.preview.total,12);
  assert.equal(result.plan.operations.filter(o=>o.pool?.id===pool).length,1);
  assert.deepEqual(result.plan.damageComponents.map(c=>c.amount),[0,12]);
  assert.equal(attack(6,{c1:4,c2:0},"hit",before).spend.adjustment.current,2);
});
test("MG4b3 · ogni bersaglio dell’area ha il proprio esito e la propria riserva",()=>{
  const data={action:cantrips,spellId:"tasha-turbine-di-spade",sourceItem:attacker,
    members:[{item:mage(5,"b",{}),outcome:"failed"},{item:mage(8,"c",{}),outcome:"passed"},{item:mage(12,"d",{}),outcome:"failed"}]};
  const preview=pcAttackAreaPreview({...data,amounts:{c1:"9"}});
  assert.equal(preview.ready,true,preview.blocker);
  assert.deepEqual(preview.rows.map(r=>r.total),[4,0,0]);
  assert.match(pcAttackAreaRowDamage(preview.rows[2]).reason,/Interdizione/);
  const result=buildPcAttackAreaMutation({...data,componentAmounts:{c1:9},attackInstanceId:"area"});
  assert.deepEqual(result.rows.map(r=>r.change.requested),[4,0,0]);
  assert.deepEqual(result.operations.filter(o=>o.pool?.id===pool).map(o=>[o.sourceId,o.adjustment.current]),[["b",0],["d",3]]);
});
