import test from "node:test";
import assert from "node:assert/strict";
import {pcAttackPreview,buildPcAttackMutation} from "../src/pcAttackCore.js";
import {pcAttackTargetNotes} from "../src/pcAttackTurnActionCore.js";
const key="com.thebigpicture.initiative/meta";
const creature=(id,card)=>({id,name:id,layer:"CHARACTER",type:"IMAGE",metadata:{[key]:{
  hp:120,hpMax:120,inInitiative:true,attitude:id==="r"?"pc":"enemy",initiativeCard:card,
}}});
const rogue=level=>creature("r",{characterBuild:[{classId:"ladro",level,subclassId:"ladro-assassino"}],abilityModifiers:{dex:4}});
const action={id:"arma",kind:"attack",label:"Pugnale",range:"melee",sneakWeapon:"finesse",
  components:[{id:"c1",type:"piercing",formula:"1d4+4"}]};
const targetItem=creature("t",{}), turnState={order:["r","t"],round:1,current:0};
const assassin={targetId:"t",turnKey:"1:0:r",actionId:"arma",spellId:"",save:"failed"};
const base={action,sourceItem:rogue(17),targetItem,turnState,assassin,componentAmounts:{c1:7},amounts:{c1:7},
  outcome:"critical",attackInstanceId:"ambush"};
test("L5 · vantaggio prima del turno del bersaglio, anche fuori turno, rispettando Inafferrabile",()=>{
  const notes=extra=>pcAttackTargetNotes({...base,...extra,attack:action}).join(" ");
  assert.match(notes({sourceItem:rogue(3)}),/Assassinare.*vantaggio/);
  assert.match(notes({turnState:{...turnState,order:["x","t","r"]}}),/Assassinare.*vantaggio/);
  assert.doesNotMatch(notes({turnState:{...turnState,order:["t::p1","r","t"],current:1}}),/Assassinare/);
  assert.doesNotMatch(notes({turnState:{...turnState,round:2}}),/Assassinare/);
  assert.doesNotMatch(notes({targetItem:creature("t",{characterBuild:[{classId:"ladro",level:18}]})}),/Assassinare.*vantaggio/);
});
test("L5 · la sorpresa confermata richiede il critico e dal 17° il TS di Colpo Mortale. Le scelte scadono al cambio di turno",()=>{
  const block=extra=>{
    assert.match(pcAttackPreview({...base,...extra}).blocker,/Assassinare|Colpo Mortale/);
    assert.throws(()=>buildPcAttackMutation({...base,...extra}),/Assassinare|Colpo Mortale/);
  };
  block({outcome:"hit"});
  block({sourceItem:rogue(16)});
  block({assassin:{...assassin,save:""}});
  block({assassin:{...assassin,targetId:"x"}});
  block({turnState:{...turnState,round:2}});
  block({turnState:{...turnState,current:1}});
  assert.equal(pcAttackPreview({...base,sourceItem:rogue(3),assassin:{...assassin,save:""}}).total,7);
  assert.equal(pcAttackPreview({...base,outcome:"hit",assassin:{...assassin,negated:true}}).total,14);
});
test("L5 · raddoppia il danno dell’attacco compreso il Furtivo, poi applica le resistenze. Il tiro già critico resta invariato",()=>{
  const amount=21;
  const args={...base,riders:[{id:"ladro-attacco-furtivo",type:"piercing",amount}]};
  const check=(extra,expected)=>{
    const preview=pcAttackPreview({...args,...extra});
    assert.ok(preview.ready,preview.blocker);
    assert.equal(preview.total,expected);
    const plan=buildPcAttackMutation({...args,...extra,expectedDefenses:preview.profileDefenses});
    assert.equal(plan.change.afterHP,120-expected);
    return plan;
  };
  check({assassin:null},28);
  check({assassin:{...assassin,save:"passed"}},28);
  const plan=check({},56);
  assert.equal(plan.causality.assassin.dc,18);
  assert.equal(plan.causality.assassin.save,"failed");
  assert.equal(plan.causality.riders[0].inputAmount,21);
  check({targetItem:creature("t",{damageDefenses:{resistances:["piercing"]}})},28);
});

test("L5 · Allerta su una creatura cosciente impedisce la sorpresa ma non il vantaggio d’iniziativa",()=>{
  const targetItem=creature("t",{feats:[{id:"allerta"}]});
  const notes=pcAttackTargetNotes({...base,targetItem,attack:action}).join(" ");
  assert.match(notes,/Assassinare.*vantaggio/);
  assert.match(notes,/Allerta/);
  assert.throws(()=>buildPcAttackMutation({...base,targetItem}),/Assassinare/);
});

test("L5 · Colpo di Fortuna può trasformare un mancato nel colpo critico dell’Assassino",()=>{
  const args={...base,sourceItem:rogue(20),stroke:{targetId:"t",actionId:"arma",spellId:""}};
  assert.equal(pcAttackPreview(args).total,14);
  const plan=buildPcAttackMutation(args);
  assert.equal(plan.causality.stroke.to,"critical");
  assert.equal(plan.options.metadataPatches.find(p=>p.id==="r").fields.classFeatureState.value.resources["ladro-colpo-di-fortuna-usi"].current,0);
});
