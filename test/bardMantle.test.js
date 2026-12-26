import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {MANTLE} from "../src/bardSongs.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
const {buildPcNoOpportunityMutation:plan}=await import("../src/pcAttackTurnActionViaCore.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);
const key="com.thebigpicture.initiative/state",turn={order:["b","a","c"],round:4,current:0};
const pool="bardo-ispirazione-bardica-usi";
const setup=async(level=5,cha=3)=>{
  const characterBuild=[{classId:"bardo",subclassId:"bardo-collegio-dell-incanto",level}];
  if (level<=15) characterBuild.push({classId:"guerriero",level:5});
  const base={hp:7,hpMax:24,attitude:"pc",inInitiative:true};
  await reset([token("b",{...base,initiativeCard:{characterBuild,abilityModifiers:{cha}}}),
    token("a",base),token("c",base)]);
  await sdk.scene.setMetadata({[key]:turn});
};
const build=(opts={})=>plan({sourceItem:items[0],featureId:MANTLE,turnState:turn,attackInstanceId:"m1",
  targetItems:items.slice(1),distance:()=>18,...opts});
const apply=async p=>requireAppliedEffectsMutation(await runEffectsMutation(p.operations,p.options));
const condition=(id,condition)=>{meta(id).conditions={version:2,instances:[{id:"old-"+id,condition,active:true}]};};
const has=(id,name)=>!!meta(id).conditions?.instances?.some(c=>c.condition===name && c.active!==false);
const form=()=>pcAttackFeatureForm(getClassFeatureDefinition(MANTLE),{},{item:items[0],turnState:turn,selectedItems:items.slice(1)});

test("BD5a · PF per livello da Bardo, fino al Carisma, entro 18 m e senza sommare",async()=>{
  for(const [lv,n] of [[3,5],[4,5],[5,8],[9,8],[10,11],[14,11],[15,14],[20,14]]){
    await setup(lv);
    meta("c").tempHp=20;
    const p=build();
    assert.deepEqual(p.causality.turnAction.mantle,{amount:n,beneficiaries:["a"]});
    assert.equal(p.operations.some(o=>o.conditionName),false);
    assert.throws(()=>build({movingIds:["c"]}),/reazione/);
    assert.throws(()=>build({distance:()=>18.1}),/18 m/);
    assert.throws(()=>build({movingIds:["x"]}),/Selezione/);
  }
  await setup(5,0);
  assert.throws(()=>build(),/al massimo 1/);
  assert.ok(build({targetItems:[items[1]]}));
});

test("BD5a · reazione facoltativa, solo ai destinatari che si muovono. Un uso e un solo Annulla",async()=>{
  await setup();
  condition("a","Assordato");
  condition("c","Reazione usata");
  assert.deepEqual(form().fields.map(f=>f.id),["move:a"]);
  assert.throws(()=>build({movingIds:["c"]}),/reazione/);
  const request=targetIds=>pcAttackFeatureRequest(getClassFeatureDefinition(MANTLE),form(),{"move:a":true},{targetIds});
  assert.ok(request(["a"]).error);
  const {movingIds}=request(["a","c"]).noOpportunity;
  assert.deepEqual(movingIds,["a"]);
  await apply(build({movingIds,targetItems:items}));
  for(const id of turn.order) assert.deepEqual([meta(id).hp,meta(id).tempHp],[7,8]);
  assert.ok(has("a","Reazione usata") && has("a","Movimento: no AdO"));
  assert.ok(!has("c","Movimento: no AdO") && !has("b","Reazione usata"));
  assert.equal(meta("b").pcAttackState.monkTurn.bonus,"mantle");
  assert.equal(meta("b").classFeatureState.resources[pool].current,2);
  meta("c").tempHp=0;
  assert.throws(()=>build(),/bonus/);
  meta("c").tempHp=8;
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(has("c","Reazione usata") && !has("a","Reazione usata"));
  assert.ok(!meta("b").pcAttackState?.monkTurn?.bonus);
  for(const id of turn.order) assert.equal(meta(id).tempHp??0,0);
  assert.equal(meta("b").classFeatureState?.resources?.[pool]?.current??3,3);
});

test("BD5a · vista, turno, assenza di iniziativa e PF già maggiori",async()=>{
  await setup();
  condition("a","Accecato");
  assert.throws(()=>build(),/visibilità/);
  condition("a","Afferrato");
  assert.throws(()=>build({movingIds:["a"]}),/reazione/);
  assert.throws(()=>build({turnState:{...turn,current:1}}),/turno/);
  meta("a").tempHp=18;
  await sdk.scene.setMetadata({[key]:{order:[]}});
  const p=build({turnState:{order:[]}});
  assert.ok(!p.operations.some(o=>o.conditionName));
  await apply(p);
  assert.deepEqual([meta("a").tempHp,meta("c").tempHp],[18,8]);
  assert.ok(!meta("b").pcAttackState);
});

test("BD5a · un turno o una reazione cambiati prima della conferma impediscono spesa e PF",async()=>{
  for(const changed of ["round","reaction","tempHp"]){
    await setup();
    const p=build({movingIds:["a"]});
    if (changed==="round") await sdk.scene.setMetadata({[key]:{...turn,round:5}});
    if (changed==="reaction") condition("a","Reazione usata");
    if (changed==="tempHp") meta("a").tempHp=22;
    await assert.rejects(apply(p));
    assert.ok(!meta("b").classFeatureState?.resources?.[pool]);
    assert.ok(!meta("c").tempHp);
  }
});
