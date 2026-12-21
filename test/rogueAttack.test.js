import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeQuickAction } from "../src/quickActionsCore.js";
import { pcAttackRiderOptions,pcAttackPreview,buildPcAttackMutation } from "../src/pcAttackCore.js";

const key="com.thebigpicture.initiative/meta", sneak="ladro-attacco-furtivo";
const creature=(id,attitude,meta={})=>({id,name:id,layer:"CHARACTER",type:"IMAGE",
  metadata:{[key]:{hp:30,hpMax:30,inInitiative:true,attitude,...meta}}});
const weapon={kind:"attack",id:"arma",label:"Pugnale",range:"melee",targetMode:"selection",
  components:[{id:"c1",type:"piercing",formula:"1d4+3"}]};
const rogue=creature("L","pc",{initiativeCard:{characterBuild:[{classId:"ladro",level:5},{classId:"mago",level:6}]}});
const target=creature("T","enemy");
const turnState={round:1,current:0,order:["L","T","A"]};
const base={sourceItem:rogue,targetItem:target,turnState};
const get=(action,extra={})=>pcAttackRiderOptions({...base,action,...extra}).find(r=>r.id===sneak);
const plan=(amount,action=weapon,outcome="hit")=>({...base,action,outcome,attackInstanceId:"L2",
  componentAmounts:{c1:6},amounts:{c1:6},riders:[{id:sneak,type:"piercing",amount}]});

test("L2a · arma accurata o a distanza, lancio distinto, schede vecchie con avviso",()=>{
  for (const [type,range] of [["finesse","melee"],["finesse","ranged"],["ranged","ranged"]]) {
    const action=sanitizeQuickAction({...weapon,sneakWeapon:type,range});
    assert.equal(action.sneakWeapon,type);
    assert.ok(get(action).available);
    assert.doesNotMatch(get(action).warning,/Verifica l’arma/);
  }
  assert.equal(sanitizeQuickAction({...weapon,sneakWeapon:"?"}).sneakWeapon,undefined);
  assert.match(get(weapon).warning,/Verifica l’arma/);
  for (const attack of [{...weapon,monkWeapon:"unarmed"},{...weapon,sneakWeapon:"other",range:"ranged"}]) {
    assert.equal(get(attack).available,false);
    assert.throws(()=>buildPcAttackMutation(plan(9,attack)),/accurata/);
  }
});

test("L2a · nemico del bersaglio entro 1,5 m, incapacità, distanza mancante e vantaggio da condizioni",()=>{
  const ally=creature("A","ally"),neutral=creature("N","neutral"),foe=creature("F","enemy");
  const extra={items:[rogue,target,neutral,ally,foe],distance:()=>1.5};
  assert.match(get(weapon,extra).warning,/entro 1,5 m · A/);
  for (const distance of [null,()=>null,()=>1.6]) assert.doesNotMatch(get(weapon,{...extra,distance}).warning,/entro 1,5 m · /);
  ally.metadata[key].conditions={instances:[{id:"s",condition:"Stordito",active:true}]};
  assert.doesNotMatch(get(weapon,extra).warning,/entro 1,5 m · /);
  const hidden=structuredClone(rogue);
  hidden.metadata[key].conditions={instances:[{id:"n",condition:"Nascosto",active:true}]};
  assert.match(get(weapon,{...extra,sourceItem:hidden}).warning,/Nascosto/);
});

test("L2a · la console e il comando verificano i d6 del livello da Ladro e il critico",()=>{
  assert.equal(get(weapon).dice,"3d6");
  for (const [amount,outcome] of [[2,"hit"],[19,"hit"],[5,"critical"],[37,"critical"]]) {
    const args=plan(amount,weapon,outcome);
    assert.match(pcAttackPreview(args).blocker,/Furtivo/);
    assert.throws(()=>buildPcAttackMutation(args),/Furtivo/);
  }
  for (const [amount,outcome] of [[3,"hit"],[18,"hit"],[6,"critical"],[36,"critical"]])
    assert.equal(buildPcAttackMutation(plan(amount,weapon,outcome)).causality.riders[0].inputAmount,amount);
});
