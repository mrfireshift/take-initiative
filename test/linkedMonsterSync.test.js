import test from "node:test";
import assert from "node:assert/strict";
import {ACTOR_META_KEY as K} from "../src/actorIdentityCore.js";
import {planModelRefresh} from "../src/linkedMonsterSync.js";

const model = {id:"model:guard",version:"new",card:{armorClass:16,monster:{ref:"guard",source:"manual",hitPoints:{value:20}}}};
function guard(id,extra={}) {
  return {id,type:"IMAGE",layer:"CHARACTER",metadata:{[K]:{attitude:"enemy",actorProfileId:id,hp:6,hpMax:20,
    assetMonster:true,linkedMonster:{id:model.id,version:"old"},reactionSpent:true,
    initiativeCard:{...structuredClone(model.card),actorProfileId:id,armorClass:14,exhaustion:2},...extra}}};
}
const targets=items=>items.map(i=>({id:i.id}));
test("SC-16 · una cura sblocca il ricalcolo sospeso del massimo",async()=>{
  const {refreshSignature}=await import("../src/linkedMonsterSync.js");
  const items=[guard("a",{sheetPending:true})];
  const next=structuredClone(model);
  next.card.monster.hitPoints.value=14;
  assert.equal(planModelRefresh(next,targets(items),items).conflicts[0].reason,"would-drop");
  const pending=refreshSignature(items);
  items[0].metadata[K].hp=10;
  assert.notEqual(refreshSignature(items),pending);
  const fields=planModelRefresh(next,targets(items),items).updates[0].fields;
  assert.equal(fields.hp.value,4);
  assert.equal(fields.sheetPending.mode,"delete");
});
test("SC-09 · base aggiornata, ferite e risorse preservate",()=>{
  const variant=guard("d",{linkedMonster:{id:"model:variant",version:"other"},initiativeCard:{armorClass:18}});
  const items=[guard("a"),guard("b"),variant];
  const {updates,excluded,conflicts}=planModelRefresh(model,targets(items),items);
  assert.deepEqual(excluded,["d"]);
  assert.deepEqual(conflicts,[]);
  assert.equal(updates.length,2);
  assert.equal(updates[0].fields.initiativeCard.value.armorClass,16);
  assert.equal(updates[0].fields.initiativeCard.value.exhaustion,2);
  assert.equal(updates[0].fields.hp,undefined);
  assert.equal(updates[1].fields.reactionSpent,undefined);
  const c=[guard("c")];
  assert.equal(planModelRefresh(model,targets(c),c).updates[0].fields.initiativeCard.value.armorClass,16);
  assert.equal(variant.metadata[K].initiativeCard.armorClass,18);
  assert.equal(items[0].metadata[K].initiativeCard.armorClass,14);
});
test("SC-09 · 6/20 diventa 10/24, zero resta zero, un massimo speciale richiede intervento",()=>{
  const next=structuredClone(model);
  next.card.monster.hitPoints.value=24;
  const items=[guard("a"),guard("b",{hp:0}),guard("c",{hpMax:28})];
  const {updates,conflicts}=planModelRefresh(next,targets(items),items);
  assert.equal(updates[0].fields.hp.value,10);
  assert.equal(updates[0].fields.hp.expected.value,6);
  assert.equal(updates[1].fields.hp.value,0);
  assert.equal(updates[1].fields.hpMax.value,24);
  assert.equal(conflicts[0].id,"c");
});
test("SC-09 · B2 protegge attori persistenti e riconosce le identità senza prendere il nome",()=>{
  const items=[guard("pc",{attitude:"pc"}),guard("rec",{initiativeCard:{followsCharacter:true}}),
    guard("a",{assetMonster:false,linkedMonster:null}),guard("b",{sceneClone:true})];
  const {updates,excluded}=planModelRefresh(model,targets(items),items,{assign:true});
  assert.deepEqual(excluded,["pc","rec","b"]);
  assert.equal(updates.length,1);
  assert.equal(updates[0].fields.initiativeCard.value.actorProfileId,"a");
  assert.equal(updates[0].fields.hp,undefined);
});


test("SC-09 · capacità con due usi spesi e riduzione pericolosa del massimo",()=>{
  const action={kind:"spell",spellId:"fireball",cost:"uses",uses:3,id:"fire",label:"Fuoco"};
  const a=guard("a",{classFeatureState:{resources:{"quick-action-uses:fire":{current:1}}}});
  a.metadata[K].initiativeCard.quickActions=[action];
  const next=structuredClone(model);
  next.card.quickActions=[{...action,uses:5}];
  const refresh=()=>planModelRefresh(next,[{id:"a"}],[a]);
  assert.equal(refresh().updates[0].fields.classFeatureState.value.resources["quick-action-uses:fire"].current,3);
  next.card.quickActions=[];
  assert.equal(refresh().conflicts[0].reason,"spent-resource");
  next.card.monster.hitPoints.value=14;
  assert.equal(refresh().conflicts[0].reason,"would-drop");
});
