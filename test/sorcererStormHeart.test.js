import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {resolveStormHeart}=await import("../src/classFeatureRuntime.js");
const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
test.after(cleanup);
const id="stregone-stregoneria-della-tempesta-cuore-della-tempesta";
const ability=getClassFeatureDefinition(id);
const use=(targetIds=["a","b"],element="lightning")=>resolveStormHeart({sourceId:"s",targetIds,element});
async function setup(level=11) {
  const characterBuild=[{classId:"stregone",level,subclassId:"stregone-stregoneria-della-tempesta"},{classId:"mago",level:5}];
  const target=(id,x,defenses={})=>({...token(id,{hp:20,hpMax:20,tempHp:1,attitude:"ally",initiativeCard:{damageDefenses:defenses}}),position:{x,y:0}});
  await reset([token("s",{hp:20,hpMax:20,attitude:"pc",inInitiative:true,initiativeCard:{characterBuild}}),
    target("a",100,{resistances:["lightning"]}),target("b",200,{vulnerabilities:["lightning"]}),
    target("c",-100,{immunities:["thunder"]}),target("d",300)]);
  sdk.player.getRole=async()=>"GM";
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["s","a"],round:1,current:1}});
}
test("MG4b16 · Cuore della Tempesta consuma le riserve anche senza variazione dei PF",async()=>{
  await setup();
  const ward="mago-interdizione-arcana-pf";
  const equip=(target,current)=>{
    target.initiativeCard={...target.initiativeCard,characterBuild:[{classId:"mago",level:9,subclassId:"mago-scuola-di-abiurazione"}],abilityModifiers:{int:4}};
    target.classFeatureState={resources:{[ward]:{current,maximum:22}}};
  };
  equip(meta("a"),4);
  equip(meta("b"),7);
  const values=()=>["a","b"].map(id=>[meta(id).hp,meta(id).tempHp,meta(id).classFeatureState.resources[ward].current]);
  await use(["a","b","a"]);
  assert.deepEqual(values(),[[20,1,0],[20,1,2]]);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.deepEqual(values(),[[20,1,4],[20,1,7]]);
});

test("ST8b · il lancio può avvenire fuori turno, dimezza solo il livello da Stregone, applica difese e PF temporanei una volta",async()=>{
  await setup();
  await use(["a","b","a"]);
  assert.deepEqual(["s","a","b","c","d"].map(k=>meta(k).hp),[20,19,11,20,20]);
  assert.equal(meta("a").tempHp,undefined);
  assert.ok(!meta("s").pcAttackState?.monkTurn?.bonus);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.deepEqual(["a","b"].map(k=>[meta(k).hp,meta(k).tempHp]),[[20,1],[20,1]]);
});
test("ST8b · tuono su bersagli scelti, inclusa un’immunità, dalla console",async()=>{
  await setup(6);
  const form=pcAttackFeatureForm(ability,{},{item:items[0],card:meta("s").initiativeCard});
  assert.equal(form.label,"Applica danni");
  assert.equal(form.targetLabel,"Entro 3 m");
  assert.match(form.note,/3 danni/);
  const request=pcAttackFeatureRequest(ability,form,{element:"thunder"},{sourceId:"s",targetIds:["a","c"]});
  assert.equal(request.fn,"resolveStormHeart");
  await resolveStormHeart(request.params);
  assert.deepEqual(["a","b","c"].map(k=>[meta(k).hp,meta(k).tempHp]),[[18,undefined],[20,1],[20,1]]);
});
test("ST8b · se anche un bersaglio è fuori portata, la selezione non è valida o lo Stregone non può vedere, nessun addebito parziale",async()=>{
  await setup(5);
  await assert.rejects(use(),/disponibile/);
  await setup();
  await assert.rejects(use(["a","d"]),/3 m/);
  await assert.rejects(use(["a","x"]),/3 m/);
  await assert.rejects(use([]),/eleziona/);
  await assert.rejects(use(["a"],"fire"),/fulmine/);
  meta("b").elevation=6;
  await assert.rejects(use(),/3 m/);
  meta("s").conditions={instances:[{id:"blind",condition:"Accecato",active:true}]};
  await assert.rejects(use(["a"]),/vedere/);
  assert.equal(meta("a").hp,20);
});
