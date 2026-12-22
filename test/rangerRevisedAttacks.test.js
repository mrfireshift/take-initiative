import test from "node:test";
import assert from "node:assert/strict";
import {cleanup,token,META_KEY} from "../test-support/sharedHpHarness.js";
const {monkAttackLimit,monkAttackChoices,canCountAttacks}=await import("../src/monkTurn.js");
const {buildPcAttackMutation,pcAttackPreview}=await import("../src/pcAttackCore.js");
test.after(cleanup);
const beast="della-bestia",hunter="del-cacciatore",deep=hunter+"-delle-profondita";
const bow={id:"arco",label:"Arco",kind:"attack",range:"ranged",components:[{type:"piercing",formula:"1d8+3"}]};
function card(level,subclass,other=[]) {
  return {characterBuild:[{classId:"ranger-revised",level,subclassId:subclass?"ranger-revised-conclave-"+subclass:""},...other],quickActions:[bow]};
}

test("RR3 · Attacco Extra dipende dal conclave, senza concessioni per una scelta mancante",()=>{
  for (const name of [beast,hunter,deep,""]) {
    assert.equal(monkAttackLimit(card(4,name)),1);
    for(const level of [5,11,20]) assert.equal(monkAttackLimit(card(level,name)),[hunter,deep].includes(name)?2:1);
  }
  assert.equal(monkAttackLimit({...card(5,hunter),classFeaturesConfigured:true,enabledClassFeatureIds:[]}),1);
  assert.equal(monkAttackLimit({...card(5,beast),classFeaturesConfigured:true,enabledClassFeatureIds:["ranger-revised-conclave-del-cacciatore-attacco-extra"]}),1);
  assert.equal(monkAttackLimit({characterBuild:[{classId:"ranger",level:5}]}),2);
});

test("RR3 · multiclasse, nessuna somma dei livelli o degli Attacchi Extra",()=>{
  const fighter=level=>[{classId:"guerriero",level}];
  assert.equal(monkAttackLimit(card(3,beast,fighter(2))),1);
  assert.equal(monkAttackLimit(card(5,beast,fighter(5))),2);
  assert.equal(monkAttackLimit(card(5,hunter,fighter(5))),2);
  assert.equal(monkAttackLimit(card(5,deep,fighter(11))),3);
});

test("RR3 · console, anteprima e applicazione concordano sul limite, anche al cambio di turno",()=>{
  for (const name of [beast,hunter,deep]) {
    const initiativeCard=card(5,name);
    assert.ok(canCountAttacks(initiativeCard));
    const sourceItem=token("r",{attitude:"pc",inInitiative:true,initiativeCard});
    const targetItem=token("t",{hp:50,hpMax:50});
    const turnState={round:1,current:0,order:["r","t"]};
    const req={sourceItem,targetItem,action:bow,turnState,monkMode:"attack",outcome:"hit",componentAmounts:{c1:7},amounts:{c1:7}};
    const choices=()=>monkAttackChoices(sourceItem,turnState,bow,targetItem).find(c=>c.id==="attack");
    const limit=name===beast?1:2;
    for(let i=1;i<=limit;i++){
      req.attackInstanceId="shot"+i;
      assert.equal(choices()?.label,"Attacco "+i+"/"+limit);
      assert.equal(pcAttackPreview(req).ready,true);
      const result=buildPcAttackMutation(req);
      sourceItem.metadata[META_KEY].pcAttackState=result.options.metadataPatches.find(p=>p.id==="r").fields.pcAttackState.value;
    }
    assert.equal(choices(),undefined);
    assert.equal(pcAttackPreview(req).ready,false);
    assert.throws(()=>buildPcAttackMutation(req),/Attacco conclusa/);
    turnState.round++;
    assert.ok(choices());
  }
});
