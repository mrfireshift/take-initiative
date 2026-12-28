import assert from "node:assert/strict";
import test from "node:test";
import {ID} from "../src/constants.js";
import {pcAttackRiderOptions,buildPcAttackMutation} from "../src/pcAttackCore.js";

const song="mago-canto-della-lama-melodia-della-lama";
const victory="mago-canto-della-lama-canzone-di-vittoria";
const key=ID+"/meta",turnState={round:1,current:0,order:["m","t"]};
const sword={id:"sword",kind:"attack",label:"Spada",range:"melee",components:[{type:"slashing"}]};
const cantrip={id:"cantrip",kind:"attack",label:"Trucchetto",source:{kind:"cantrip"}};
const targetItem={id:"t",name:"Bersaglio",type:"IMAGE",layer:"CHARACTER",metadata:{[key]:{hp:30,hpMax:30,inInitiative:true}}};
const wizard=(level=14,int=4)=>({id:"m",name:"Cantore",type:"IMAGE",layer:"CHARACTER",metadata:{[key]:{hp:20,hpMax:20,inInitiative:true,
  initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-canto-della-lama",level}],abilityModifiers:{int},quickActions:[sword,cantrip]},
  conditions:{instances:[{id:"blade",effectId:song,type:"class-feature",condition:"Melodia della Lama",active:true,targetId:"m",sourceId:"m"}]}}}});
const option=(sourceItem,action=sword,spellId="")=>pcAttackRiderOptions({sourceItem,targetItem,action,spellId,turnState}).find(r=>r.id===victory);
const hit=(sourceItem,amount=4,type="slashing")=>buildPcAttackMutation({sourceItem,targetItem,turnState,action:sword,
  componentAmounts:{c1:6},riders:[{id:victory,type,amount}],attackInstanceId:"blade",outcome:"critical"});
test("MG8i · Vittoria sul colpo in mischia, anche critico, danno fisso dello stesso tipo",()=>{
  const actor=wizard();
  const bonus=option(actor);
  assert.deepEqual([bonus.auto,bonus.fixedAmount,bonus.types],[true,4,["slashing"]]);
  assert.equal(hit(actor).change.afterHP,20);
  assert.equal(hit(wizard(14,-2),1).change.afterHP,23);
  assert.throws(()=>hit(actor,8),/Vittoria/);
  assert.throws(()=>hit(actor,4,"force"),/tipo/);
  actor.metadata[key].conditions.instances[0].active=false;
  assert.equal(option(actor),undefined);
  assert.throws(()=>hit(actor),/non disponibile/);
});
test("MG8i · livello, scelta della capacità e tipo di attacco",()=>{
  assert.equal(option(wizard(13)),undefined);
  assert.equal(option(wizard(),{...sword,range:"ranged"}),undefined);
  assert.equal(option(wizard(),cantrip,"shocking-grasp"),undefined);
  const actor=wizard();
  Object.assign(actor.metadata[key].initiativeCard,{classFeaturesConfigured:true,enabledClassFeatureIds:[song]});
  assert.equal(option(actor),undefined);
});
