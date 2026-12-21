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

const explorer=level=>creature("L","pc",{initiativeCard:{characterBuild:[{classId:"ladro",level,subclassId:"ladro-esploratore"}]}});
const afterScout=(actor,plan)=>creature("L","pc",{initiativeCard:actor.metadata[key].initiativeCard,
  pcAttackState:plan.options.metadataPatches[0].fields.pcAttackState.value});
const sudden=(sourceItem,targetItem=target,extra={})=>({...plan(30),turnState:{...turnState,round:2},
  sourceItem,targetItem,monkMode:"sudden",attackInstanceId:"sudden",...extra});
test("L8d · azione Attacco anche mancata, livello 17, bonus e turno proprio",async()=>{
  const {monkAttackChoices}=await import("../src/monkTurn.js");
  const actor=explorer(17);
  assert.throws(()=>buildPcAttackMutation(sudden(actor)),/azione Attacco/);
  assert.throws(()=>buildPcAttackMutation(sudden(explorer(16))),/Colpo Improvviso/);
  const miss=buildPcAttackMutation(sudden(actor,target,{monkMode:"attack",outcome:"miss",riders:[],componentAmounts:{}}));
  const ready=afterScout(actor,miss);
  const input=sudden(ready);
  assert.ok(monkAttackChoices(ready,input.turnState,weapon,target).some(o=>o.id==="sudden"));
  const used=afterScout(ready,buildPcAttackMutation(input));
  assert.equal(used.metadata[key].pcAttackState.monkTurn.bonus,"sudden");
  assert.throws(()=>buildPcAttackMutation(sudden(used,target,{riders:[]})),/bonus/i);
  assert.throws(()=>buildPcAttackMutation({...input,turnState:{...input.turnState,current:1}}),/turno del personaggio/);
});
test("L8d · secondo Furtivo soltanto sul Colpo Improvviso e su un bersaglio diverso",()=>{
  const actor=explorer(17),another=creature("A","enemy");
  const ready=afterScout(actor,buildPcAttackMutation(sudden(actor,target,{monkMode:"attack",attackInstanceId:"one"})));
  const input=sudden(ready,another);
  assert.equal(get(weapon,input).available,true);
  assert.equal(get(weapon,{...input,monkMode:""}).available,false);
  assert.equal(get(weapon,sudden(ready)).available,false);
  assert.throws(()=>buildPcAttackMutation(sudden(ready)),/bersaglio/);
  assert.doesNotThrow(()=>buildPcAttackMutation(sudden(ready,target,{riders:[]})));
  const result=buildPcAttackMutation(input);
  const used=afterScout(ready,result);
  assert.deepEqual(used.metadata[key].pcAttackState.riderUses.map(u=>u.targetId),["T","A"]);
  assert.equal(get(weapon,sudden(used,creature("B","enemy"))).available,false);
  assert.equal(get(weapon,{...input,sourceItem:used,monkMode:"",turnState:{...input.turnState,current:1}}).available,true);
});

test("L8e · Audacia misura dal Ladro, anche per la terza creatura e anche se neutrale",()=>{
  const actor=creature("L","pc",{initiativeCard:{characterBuild:[{classId:"ladro",level:3,subclassId:"ladro-spadaccino"}]}});
  const other=creature("N","neutral");
  const hint=(adjacent,extra=1.5,sourceItem=actor)=>get(weapon,{sourceItem,items:[sourceItem,target,other],
    distance:(a,b)=>a.id==="L"?b.id==="T"?extra:adjacent:1.5}).warning;
  assert.match(hint(3),/Audacia del Fanfarone.*svantaggio/);
  for (const n of [1.5,null]) assert.doesNotMatch(hint(n),/Audacia del Fanfarone/);
  assert.doesNotMatch(hint(3,3),/Audacia del Fanfarone/);
  assert.doesNotMatch(hint(3,1.5,rogue),/Audacia del Fanfarone/);
  const miss=buildPcAttackMutation({...plan(0),sourceItem:actor,outcome:"miss",componentAmounts:{},riders:[]});
  assert.ok(miss.operations.some(o=>o.options?.mechanics?.noOpportunityFrom?.includes("T")));
});
