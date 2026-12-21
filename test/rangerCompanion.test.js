import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,meta,history,items } from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const runtime=await import("../src/classFeatureRuntime.js");
const {naturalOutcome}=await import("../src/pcAttackTargetFactsCore.js");
const {pcAttackTargetSaveBonus}=await import("../src/pcAttackCore.js");
test.after(cleanup);
const subclassId="ranger-signore-delle-bestie";
const featureId=subclassId+"-compagno-del-ranger";
const bond=(target="b",sourceId="r")=>runtime.activateClassFeature({featureId,sourceId,targetIds:[target]});
const wolf=()=>items.find(i=>i.id==="b");
const ranger=()=>({attitude:"pc",initiativeCard:{characterBuild:[{classId:"ranger",level:7,subclassId},{classId:"ladro",level:2}]}});
async function scene(extra={}) {
  await reset([token("r",ranger()),token("s",ranger()),token("b",{
    attitude:"ally",hp:6,hpMax:11,creatureType:"bestia",
    initiativeCard:{armorClass:13,monster:{tokenSize:"medium",cr:"1/4"},abilityModifiers:{dex:2,con:1},savingThrows:{dex:4}},
    ...extra}),token("c",{hp:9,hpMax:12})]);
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("R6a · il livello di classe determina i PF, quello totale determina la competenza, senza curare",async()=>{
  await scene();
  await bond();
  assert.equal(meta("b").hpMax,28);
  assert.equal(meta("b").hp,6);
  assert.equal(naturalOutcome(15,{targetItem:wolf(),attackBonus:1}),"miss");
  assert.equal(naturalOutcome(16,{targetItem:wolf(),attackBonus:1}),"hit");
  assert.equal(pcAttackTargetSaveBonus(wolf(),"dex"),8);
  assert.equal(pcAttackTargetSaveBonus(wolf(),"con"),1);
  await assert.rejects(bond("c"));
  await assert.rejects(bond("b","s"));
  await undo();
  assert.equal(meta("b").hpMax,11);
  assert.equal(meta("b").hp,6);
  assert.equal(pcAttackTargetSaveBonus(wolf(),"dex"),4);
  assert.equal(naturalOutcome(15,{targetItem:wolf(),attackBonus:1}),"hit");
});

test("R6a · il legame considera il massimo ordinario, rispetta Aiuto e si può sciogliere",async()=>{
  for (const base of [11,34]) {
    const aid={id:"aid",type:"spell",condition:"Aiuto",mechanics:{maxHp:{amount:5,raisesCurrent:true,stack:"aid"}}};
    await scene({hpMax:base+5,conditions:{instances:[aid]}});
    await bond();
    assert.equal(meta("b").hpMax,Math.max(28,base)+5);
    const id=meta("r").classFeatureState.instances.find(i=>i.featureId===featureId).instanceId;
    await runtime.deactivateClassFeature("r",id);
    assert.equal(meta("b").hpMax,base+5);
    assert.equal(meta("b").hp,6);
    await bond("c");
    assert.equal(meta("c").hpMax,28);
  }
});

test("R6a · esclude tipo, taglia, sciami e GS incompatibili senza scritture",async()=>{
  for(const extra of [{creatureType:"dragon"},{creatureType:"swarm of Tiny beasts"},
    {initiativeCard:{monster:{tokenSize:"large"}}},{initiativeCard:{monster:{cr:"1/2"}}}]) {
    await scene(extra);
    await assert.rejects(bond(),/bestia|taglia|GS|sciame/i);
    assert.equal(meta("b").hpMax,11);
    assert.ok(!meta("r").classFeatureState?.instances?.length);
  }
});

test("R6a · la competenza si aggiunge una volta, anche su critico, prima delle difese. Dal 7° gli attacchi sono magici",async()=>{
  const {buildPcAttackMutation,pcAttackPreview,pcAttackRollBonus}=await import("../src/pcAttackCore.js");
  const {companionStrike}=await import("../src/rangerCompanion.js");
  const action={id:"bite",label:"Morso",kind:"attack",range:"melee",attackBonus:4,
    components:[{type:"piercing",formula:"2d4+2"},{type:"cold",formula:"1d4"}]};
  const targetItem=token("d",{hp:40,hpMax:40,initiativeCard:{damageDefenses:{resistances:["piercing"]},
    monster:{nonmagicalDefenses:{types:["piercing"],except:["silvered"]}}}});
  for(const [level,total,bonus] of [[6,7,3],[7,13,4]]) {
    await scene();
    meta("r").initiativeCard.characterBuild[0].level=level;
    await bond();
    const sourceItem=wolf();
    assert.equal(pcAttackRollBonus(companionStrike(action,sourceItem)),4+bonus);
    assert.equal(companionStrike({...action,save:"con"},sourceItem).attackBonus,4);
    for(const outcome of ["hit","critical","miss"]) {
      const expected=outcome==="miss"?0:total;
      const options={action,sourceItem,targetItem,outcome,turnState:{round:3,current:0,order:["b","d"]}};
      const amounts=expected?{c1:7,c2:2}:{};
      const preview=pcAttackPreview({...options,amounts});
      assert.equal(preview.total,expected,preview.blocker);
      const plan=buildPcAttackMutation({...options,componentAmounts:amounts,attackInstanceId:"bite-1"});
      assert.equal(plan.change?.afterHP ?? 40,40-expected);
    }
    assert.equal(action.attackBonus,4);
    assert.ok(!action.magical);
  }
});

test("R6a · verifica i dati locali del GM e calcola le abilità senza alterare o diffondere il blocco",async()=>{
  const {linkCompanion}=await import("../src/rangerCompanionBond.js");
  const {companionChecks}=await import("../src/rangerCompanion.js");
  const {fiveToolsStatblockSections}=await import("../src/fiveToolsMonsterCore.js");
  const build=ranger().initiativeCard.characterBuild;
  const block=extra=>fiveToolsStatblockSections({name:"Lupo",size:["M"],type:"beast",cr:"1/4",
    skill:{perception:"+3",stealth:"+4"},...extra});
  for(const other of [{size:["L"]},{type:"undead"},{cr:"1/2"}])
    assert.throws(()=>linkCompanion({},build,{hpMax:10},block(other)),/bestia|taglia|GS/i);
  const pill={effectId:featureId},view=block({});
  const original=structuredClone(view);
  linkCompanion(pill,build,{hpMax:10},view);
  assert.doesNotMatch(JSON.stringify(pill),/Perception|Stealth|Lupo/i);
  assert.equal(companionChecks(view,{conditions:[pill]}),"Perception +7, Stealth +8");
  assert.equal(companionChecks(view,{}),"");
  assert.deepEqual(view,original);
});

test("R6d · ricalcolo dopo una variazione della scheda, senza raddoppiare bonus o riattivare Schivata",async()=>{
  await scene();
  await bond();
  const dodge=()=>meta("b").conditions?.instances?.find(p=>p.condition==="Schivata");
  const original=structuredClone(dodge());
  const state=meta("r").initiativeCard.characterBuild;
  state[0].level=11;
  assert.equal(await runtime.syncRangerCompanion("r"),true);
  assert.equal(meta("b").hpMax,44);
  assert.equal(meta("b").hp,6);
  assert.deepEqual(dodge(),original);
  assert.equal(await runtime.syncRangerCompanion("r"),false);
  meta("r").initiativeCard.characterBuild[0].level=3;
  await runtime.syncRangerCompanion("r");
  assert.equal(meta("b").hpMax,12);
  const stats=meta("b").conditions.instances.find(p=>p.effectId===featureId).mechanics.companion;
  assert.equal(stats.bonus,3);
  assert.equal(stats.magical,false);
  meta("r").initiativeCard.characterBuild[0].level=2;
  await runtime.syncRangerCompanion("r");
  assert.equal(meta("b").hpMax,11);
  assert.equal(dodge(),undefined);
});

test("R6d · l’archivio ricorda solo l’identità del compagno. Un omonimo o due copie non bastano",async()=>{
  const {actorStateFromMeta,actorStateRestoreMeta,sameActorState}=await import("../src/actorStateArchiveCore.js");
  await scene({actorProfileId:"actor_Wolf",initiativeCard:{followsCharacter:true}});
  await bond();
  const saved=actorStateFromMeta(meta("r"));
  assert.equal(saved.rangerCompanion.actorProfileId,"actor_Wolf");
  assert.ok(saved.rangerCompanion.key);
  assert.deepEqual(Object.keys(saved.rangerCompanion).sort(),["actorProfileId","key","name"]);
  const fresh=ranger();
  const restored=actorStateRestoreMeta(fresh,saved,{appeared:true});
  assert.deepEqual(restored.rangerCompanion,saved.rangerCompanion);
  assert.equal(sameActorState(saved,{...saved,rangerCompanion:null}),false);
  assert.equal(sameActorState({...saved,rangerCompanion:undefined},{...saved,rangerCompanion:null}),false);
  assert.equal(actorStateRestoreMeta(restored,{...saved,rangerCompanion:null}).rangerCompanion,null);
  assert.equal(actorStateRestoreMeta(restored,{...saved,rangerCompanion:undefined}),null);
  const other=()=>({attitude:"ally",hp:4,hpMax:10,initiativeCard:{followsCharacter:true}});
  await reset([token("r2",restored),token("b",other()),token("b2",other())]);
  assert.equal(await runtime.syncRangerCompanion("r2"),false);
  meta("b").actorProfileId=meta("b2").actorProfileId="actor_Wolf";
  assert.equal(await runtime.syncRangerCompanion("r2"),false);
  delete meta("b").actorProfileId;
  assert.equal(await runtime.syncRangerCompanion("r2"),true);
  assert.equal(meta("b2").hpMax,28);
  assert.equal(meta("b2").hp,4);
  assert.equal(meta("b").hpMax,10);
  assert.equal(await runtime.syncRangerCompanion("r2"),false);
  await runtime.deactivateClassFeature("r2",meta("r2").classFeatureState.instances[0].instanceId);
  assert.equal(meta("r2").rangerCompanion,null);
  assert.equal(await runtime.syncRangerCompanion("r2"),false);
  await undo();
  assert.equal(meta("r2").rangerCompanion.key,saved.rangerCompanion.key);
  assert.equal(meta("b2").hpMax,28);
});

test("R6d · due token trasferiti su un’altra mappa si ritrovano per chiave, senza sommare i PF",async()=>{
  await scene();
  await bond();
  const owner=structuredClone(meta("r")),beast=structuredClone(meta("b"));
  await reset([token("r2",owner),token("b2",beast)]);
  assert.equal(await runtime.syncRangerCompanion("r2"),true);
  assert.deepEqual(meta("r2").classFeatureState.instances[0].targetIds,["b2"]);
  assert.equal(meta("b2").hpMax,28);
  assert.equal(meta("b2").hp,6);
  assert.deepEqual(meta("b2").conditions.instances.map(i=>i.sourceId),["r2","r2"]);
  assert.equal(await runtime.syncRangerCompanion("r2"),false);
});

test("R6d · una modifica concorrente alla bestia blocca il ricalcolo, senza cancellare le altre condizioni",async()=>{
  const {sdk}=await import("../test-support/sharedHpHarness.js");
  await scene();
  await bond();
  meta("r").initiativeCard.characterBuild[0].level=15;
  const original=sdk.scene.items.updateItems;
  const concurrent={id:"new",type:"manual",condition:"Avvelenato"};
  sdk.scene.items.updateItems=async(ids,update)=>{
    meta("b").conditions.instances.push(concurrent);
    return original(ids,update);
  };
  try { await assert.rejects(runtime.syncRangerCompanion("r"),/conflict/i); }
  finally { sdk.scene.items.updateItems=original; }
  assert.equal(meta("b").hpMax,28);
  assert.equal(meta("b").conditions.instances.at(-1).id,"new");
  assert.equal(await runtime.syncRangerCompanion("r"),true);
  assert.equal(meta("b").conditions.instances.at(-1).id,"new");
  assert.equal(meta("b").hpMax,60);
});

test("R6d · tornando su una mappa precedente si scioglie il vecchio legame, resta quello dell’archivio",async()=>{
  await scene();
  await bond();
  const next={key:"new",name:"Nube",actorProfileId:"actor_next"};
  meta("r").rangerCompanion=next;
  meta("c").actorProfileId="actor_next";
  assert.equal(await runtime.syncRangerCompanion("r"),true);
  assert.equal(meta("b").hpMax,11);
  assert.deepEqual(meta("r").classFeatureState.instances[0].targetIds,["c"]);
  assert.equal(meta("c").hpMax,28);
  assert.equal(await runtime.syncRangerCompanion("r"),false);
});

test("R6d · il controllo automatico ignora spostamenti, ordini e aggiornamenti dei PF. Ferma il lavoro al cambio scena",async t=>{
  const {affectsCompanion,mountCompanionSync}=await import("../src/rangerCompanionSync.js");
  const item=token("r",{rangerCompanion:{key:"A"}});
  const before={item,metadataSignatures:{initiativeCard:"one",rangerCompanion:"A"}};
  const after={item,metadataSignatures:{...before.metadataSignatures,conditions:"dodge",hpMax:"20"}};
  assert.equal(affectsCompanion({before,after}),false);
  after.metadataSignatures.initiativeCard="two";
  assert.equal(affectsCompanion({before,after}),true);
  t.mock.timers.enable({apis:["setTimeout"]});
  let epoch=3,changed,scene;
  const calls=[];
  const stop=mountCompanionSync({
    subscribeItems:cb=>{changed=cb;return ()=>{};},subscribeEpoch:cb=>{scene=cb;return ()=>{};},
    getItems:async()=>[item],current:()=>epoch,isCurrent:n=>n===epoch,sync:async id=>calls.push(id),
  });
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  t.mock.timers.tick(251);
  epoch++;
  await flush();
  assert.deepEqual(calls,[]);
  scene({phase:"ready"});
  changed({changedRecords:[{before,after}]});
  t.mock.timers.tick(251);
  await flush();
  assert.deepEqual(calls,["r"]);
  changed({changedRecords:[{before,after}]});
  stop();
  t.mock.timers.tick(300);
  await flush();
  assert.deepEqual(calls,["r"]);
});

test("R6e · riposo breve e lungo del compagno scelto, senza includere altri alleati nella panoramica",async()=>{
  const {groupRestMembers}=await import("../src/groupRestCore.js");
  await scene();
  await bond();
  meta("c").attitude="ally";
  const rests=()=>groupRestMembers(items,{companions:true});
  assert.equal(groupRestMembers(items).some(m=>m.id==="b"),false);
  assert.equal(rests().find(m=>m.id==="b")?.companionOf,"r");
  assert.equal(rests().some(m=>m.id==="c"),false);
  await runtime.takeGroupRest({sourceIds:["r"]});
  assert.equal(meta("b").hp,6);
  await runtime.takeGroupRest({sourceIds:["b"],recovered:{b:5}});
  assert.equal(meta("b").hp,11);
  await runtime.takeGroupRest({sourceIds:["r","b"],longRest:true});
  assert.equal(meta("b").hp,28);
  assert.ok(!Object.keys(meta("r").classFeatureState.resources).some(id=>id.startsWith("ranger-primal-awareness-")));
  assert.equal(meta("b").hpMax,28);
  await undo();
  assert.equal(meta("b").hp,11);
  meta("b").hp=0;
  await runtime.takeGroupRest({sourceIds:["b"],longRest:true});
  assert.equal(meta("b").hp,0);
  meta("b").conditions.instances.push({id:"dead",condition:"Morto",type:"manual"});
  await runtime.takeGroupRest({sourceIds:["b"],recovered:{b:10}});
  assert.equal(meta("b").hp,0);
  meta("r").classFeatureState.instances=[];
  assert.equal(rests().some(m=>m.id==="b"),false);
});

test("R9d · riposo simultaneo di bestia e Ranger, usi facoltativi, Annulla e cambio del legame",async()=>{
  const {sdk}=await import("../test-support/sharedHpHarness.js");
  await scene();
  await bond();
  const primal="ranger-primal-awareness",deft="ranger-deft-explorer";
  const spell=primal+"-speak-with-animals-usi",tireless=deft+"-instancabile-usi";
  const card=meta("r").initiativeCard;
  card.characterBuild[0].level=10;
  card.classFeaturesConfigured=true;
  card.enabledClassFeatureIds=[featureId,primal,deft];
  await runtime.syncRangerCompanion("r");
  const uses=()=>meta("r").classFeatureState.resources;
  uses()[spell]={current:0,max:1};
  uses()[tireless]={current:2,max:4};
  const rest=()=>runtime.takeGroupRest({sourceIds:["r","b"],longRest:true});
  await rest();
  assert.equal(meta("b").hp,40);
  assert.equal(uses()[spell].current,1);
  assert.equal(uses()[tireless].current,4);
  await undo();
  assert.equal(meta("b").hp,6);
  assert.equal(uses()[spell].current,0);
  assert.equal(uses()[tireless].current,2);
  const original=sdk.scene.items.updateItems;
  sdk.scene.items.updateItems=async(ids,update)=>{
    meta("r").classFeatureState.instances=[];
    return original(ids,update);
  };
  try { await assert.rejects(rest()); }
  finally { sdk.scene.items.updateItems=original; }
  assert.equal(meta("b").hp,6);
  assert.equal(uses()[spell].current,0);
  assert.deepEqual(meta("r").classFeatureState.instances,[]);
});
