import test from "node:test";
import assert from "node:assert/strict";
import {ID} from "../src/constants.js";
import {buildPcAttackMutation,buildPcAttackAreaMutation,pcAttackRiderOptions} from "../src/pcAttackCore.js";
import {ANCESTOR,AFFINITY} from "../src/sorcererOptions.js";

const key=ID+"/meta",subclassId="stregone-discendenza-draconica";
const cantrip={id:"cantrip",label:"Trucchetto",kind:"attack",source:{kind:"cantrip"}};
const spell={id:"spell",label:"Incantesimi",kind:"attack",source:{kind:"spell"}};
const item=(id,initiativeCard)=>({id,name:id,layer:"CHARACTER",type:"IMAGE",metadata:{
  [key]:{initiativeCard,hp:30,hpMax:30,inInitiative:true}}});
const caster=(element="fire",cha=3,level=6)=>item("s",{characterBuild:[{classId:"stregone",level,subclassId},{classId:"mago",level:10}],
  classFeaturesConfigured:true,enabledClassFeatureIds:[ANCESTOR,AFFINITY,...(element?[ANCESTOR+"-"+element]:[])],
  abilityModifiers:{cha},quickActions:[cantrip,spell]});
const turnState={round:1,current:0,order:["s","a","b"]};
const targetItem=item("a");
const ray={action:spell,spellId:"scorching-ray",spellCast:{castId:"lancio",slotLevel:2}};
const base={targetItem,turnState,action:cantrip,spellId:"fire-bolt",outcome:"hit",componentAmounts:{c1:6},attackInstanceId:"st4b"};
const option=(sourceItem,extra={})=>pcAttackRiderOptions({...base,sourceItem,...extra}).find(o=>o.id===AFFINITY);
const bonus=(type="fire",amount=3)=>[{id:AFFINITY,type,amount}];
const shot=(sourceItem,extra={})=>buildPcAttackMutation({...base,sourceItem,riders:bonus(),...extra});
const advance=(s,result)=>{s.metadata[key].pcAttackState=result.options.metadataPatches[0].fields.pcAttackState.value;};

test("ST4b · solo un tipo compatibile, Carisma facoltativo e importo verificato anche al critico",()=>{
  const s=caster();
  assert.ok(option(s).available && !option(s).auto);
  assert.equal(option(s).fixedAmount,3);
  assert.equal(shot(s,{outcome:"critical"}).change.afterHP,21);
  assert.throws(()=>shot(s,{riders:bonus("fire",6)}),/Carisma/);
  assert.throws(()=>shot(caster("cold")));
  assert.ok(!option(s,{spellId:"ray-of-frost"})?.available);
  assert.ok(!option(caster("",3),{spellId:"eldritch-blast"})?.available);
  assert.ok(option(caster("",3),{spellId:"ray-of-frost"}).available);
  assert.ok(!option(caster("fire",0))?.available);
  assert.ok(!option(caster("fire",3,5))?.available);
  assert.ok(!option(caster(),{...ray,spellId:"phb2014-globo-cromatico",spellCast:{castId:"c",slotLevel:1,damageType:"cold"}})?.available);
  assert.ok(option(caster(),{...ray,spellId:"phb2014-globo-cromatico",spellCast:{castId:"c",slotLevel:1,damageType:"fire"}})?.available);
});

test("ST4b · Raggio Rovente può riservare il bonus a un raggio successivo, una volta per lancio",()=>{
  const s=caster();
  assert.equal(option(s,ray).fixedAmount,3);
  advance(s,shot(s,{...ray,riders:[]}));
  assert.ok(option(s,ray).available);
  const two=shot(s,{...ray,attackInstanceId:"r2"});
  assert.equal(two.change.afterHP,21);
  advance(s,two);
  assert.ok(!option(s,ray)?.available);
  assert.throws(()=>shot(s,{...ray,attackInstanceId:"r3"}));
  advance(s,shot(s,{...ray,attackInstanceId:"r3",riders:[]}));
  assert.ok(option(s,{...ray,spellCast:{castId:"nuovo",slotLevel:2}}).available);
});

test("ST4b · Dardo di Caos mantiene la spesa sul balzo anche cambiando elemento",()=>{
  const s=caster("");
  const strike=(damageType,doubles)=>({action:spell,spellId:"xanathar-dardo-di-caos",spellCast:{castId:"caos",slotLevel:1,damageType,doubles}});
  advance(s,shot(s,strike("fire",true)));
  assert.ok(!option(s,strike("cold",false))?.available);
  assert.throws(()=>shot(s,{...strike("cold",false),targetItem:item("b"),attackInstanceId:"balzo",riders:bonus("cold")}),/Affinità/);
});

test("ST4b · Fiotto Acido conserva il tipo, Rombo di Tuono non è un fulmine",()=>{
  assert.equal(shot(caster("acid"),{spellId:"acid-splash",outcome:"failed",riders:bonus("acid")}).change.afterHP,21);
  assert.throws(()=>buildPcAttackAreaMutation({...base,sourceItem:caster("lightning"),spellId:"xanathar-rombo-di-tuono",
    members:[{item:targetItem,outcome:"failed"},{item:item("b"),outcome:"failed"}],expectedDefenses:{},riders:bonus("thunder")}),/Affinità/);
});
