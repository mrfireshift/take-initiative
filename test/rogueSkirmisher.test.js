import test,{mock} from "node:test";
import assert from "node:assert/strict";
mock.module("@owlbear-rodeo/sdk",{exports:{
  default:{onReady(){},scene:{items:{getItems:async()=>[]}}},
  buildPath:()=>({}),buildLabel:()=>({}),buildImage:()=>({}),buildText:()=>({}),buildShape:()=>({}),
  Command:{MOVE:0,LINE:1,CUBIC:2,CLOSE:3},
}});
const {scoutEvent,scoutMovement,scoutTurnMatches}=await import("../src/rogueScout.js");
const {reactionPromptCandidates,reactionPromptEffectText}=await import("../src/reactionPromptView.js");
const META="com.thebigpicture.initiative/meta";
const creature=(id,x,meta)=>({id,name:id,position:{x,y:0},metadata:{[META]:{hp:20,hpMax:20,attitude:"pc",...meta}}});
const foe=creature("Orco",0,{attitude:"enemy"});
const scout=(level=9,meta={})=>creature("Mira",1.5,{initiativeCard:{speed:9,
  characterBuild:[{classId:"ladro",level,subclassId:"ladro-esploratore"}]},...meta});
const state={round:3,current:0,order:["Orco::p1","Mira"]};
const distance=(a,b)=>Math.abs(a.position.x-b.position.x);
const options={enabled:true,triggers:{move:true}};
const prompt=(items,opts=options,measure=distance,turn=state)=>{
  const event=scoutEvent(items,turn,measure);
  return event?reactionPromptCandidates({event,items,state:turn,options:opts},"after"):[];
};
test("L8b · fine turno anche senza movimento, opzione del GM e portata esatta",()=>{
  const items=[foe,scout()];
  const [candidate]=prompt(items);
  assert.equal(candidate.reactionId,"skirmisher");
  assert.equal(candidate.flow,"use-feature");
  assert.deepEqual(candidate.targetIds,["Orco"]);
  assert.match(reactionPromptEffectText(candidate,items),/6 m/);
  assert.match(scoutMovement(scout(3)),/4,5 m/);
  assert.deepEqual(prompt(items,{}),[]);
  assert.deepEqual(prompt(items,options,()=>1.51),[]);
  assert.deepEqual(prompt(items,options,()=>null),[]);
  assert.deepEqual(prompt(items,options,distance,{...state,order:["Orco"]}),[]);
});
test("L8b · esclusi alleati, reazione già spesa, incapacità e movimento impedito",()=>{
  assert.deepEqual(prompt([creature("Orco",0,{}),scout()]),[]);
  assert.deepEqual(prompt([foe,scout(2)]),[]);
  for (const condition of ["Reazione usata","Incapacitato","Afferrato"]) {
    assert.deepEqual(prompt([foe,scout(9,{conditions:{instances:[{id:"x",active:true,condition}]}})]),[],condition);
  }
});
test("L8b · l’avviso vale soltanto per lo stesso turno e la stessa creatura",()=>{
  const expected={turn:"3:0",moverId:"Orco",entryId:"Orco::p1"};
  assert.equal(scoutTurnMatches(state,expected),true);
  for (const change of [{order:["Orco","Mira"]},{round:4},{current:1},{order:["Altro","Mira"]}]) {
    assert.equal(scoutTurnMatches({...state,...change},expected),false);
  }
});
