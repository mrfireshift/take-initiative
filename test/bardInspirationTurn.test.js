import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {INSPIRATION as die,SUPERIOR_INSPIRATION as superior,superiorInspiration} from "../src/bardInspiration.js";
import {initiativeChoice,initiativeInputPatch} from "../src/pcAttackInitiativeCore.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
const {activateClassFeature,shortRestClassFeatureResources,resetClassFeatureResources,regainSuperiority,
  spendBardicInspirationDie}=await import("../src/classFeatureRuntime.js");
const {pcAttackFeatureForm}=await import("../src/pcAttackFeatureFormCore.js");
test.after(cleanup);
const turn={order:["b","a"],current:0,round:1};
const pool=die+"-usi";
const setup=async(level=5,current=0)=>{
  const initiativeCard={characterBuild:[{classId:"bardo",subclassId:"bardo-collegio-della-sapienza",level}],
    abilityModifiers:{cha:3}};
  await reset([token("b",{initiativeCard,attitude:"pc",inInitiative:true}),
    {...token("a",{attitude:"ally",inInitiative:true}),position:{x:1200,y:0}},
    token("other"),{...token("far"),position:{x:1600,y:0}}]);
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current}});
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
};
const grant=target=>activateClassFeature({sourceId:"b",featureId:die,targetIds:[target]});
const uses=()=>meta("b").classFeatureState?.resources?.[pool]?.current;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const condition=(id,name)=>{meta(id).conditions={instances:name?[{condition:name,id:"status",active:true}]:[]};};

const potential=async(cha=3)=>{
  await setup(5);
  const card=meta("b").initiativeCard;
  card.characterBuild[0].subclassId="bardo-collegio-della-creazione";
  card.abilityModifiers.cha=cha;
  const result=await grant("a");
  return (mode,roll,targetIds=[])=>spendBardicInspirationDie("b",result.instance.instanceId,{mote:{mode,roll,targetIds}});
};
const held=()=>meta("a").conditions?.instances?.some(c=>c.effectId===die);

test("BD8b · il Granello sul TS aggiunge PF temporanei una volta, minimo uno, Annulla ripristina il dado",async()=>{
  for (const [cha,previous,after] of [[3,0,7],[-4,0,1],[3,12,12]]){
    const spend=await potential(cha);
    meta("a").tempHp=previous;
    const before=uses();
    await assert.rejects(spend("save",9),/d8/);
    await spend("save",4);
    assert.equal(meta("a").tempHp,after);
    assert.ok(!held());
    assert.equal(uses(),before);
    await undo();
    assert.equal(meta("a").tempHp??0,previous);
    assert.ok(held());
  }
});

test("MG4b16 · il Granello può colpire il Bardo Abiuratore senza restituire il dado speso",async()=>{
  const spend=await potential();
  const ward="mago-interdizione-arcana-pf",actor=meta("b");
  actor.initiativeCard.characterBuild.push({classId:"mago",level:9,subclassId:"mago-scuola-di-abiurazione"});
  actor.initiativeCard.abilityModifiers.int=4;
  actor.classFeatureState.resources[ward]={current:9,maximum:22};
  const hp=actor.hp;
  await spend("attack",7,["b"]);
  assert.equal(meta("b").hp,hp);
  assert.equal(meta("b").classFeatureState.resources[ward].current,2);
  assert.ok(!held());
  await assert.rejects(spend("attack",7,["b"]),/terminata/);
  await undo();
  assert.ok(held());
  assert.equal(meta("b").classFeatureState.resources[ward].current,9);
});

test("BD8b · tuono sui fallimenti scelti, difese per creatura e un solo Annulla",async()=>{
  const spend=await potential();
  const hp=meta("other").hp;
  meta("other").initiativeCard={damageDefenses:{resistances:["thunder"]}};
  await assert.rejects(spend("attack",7,[]),/Seleziona/);
  await assert.rejects(spend("attack",7,["far","missing"]),/Seleziona/);
  assert.ok(held());
  await spend("attack",7,["other","far","other"]);
  assert.equal(meta("other").hp,hp-3);
  assert.equal(meta("far").hp,hp-7);
  assert.equal(meta("a").hp,hp);
  assert.ok(!held());
  await assert.rejects(spend("attack",7,["other"]),/terminata/);
  await undo();
  assert.ok(held());
  assert.equal(meta("other").hp,hp);
  assert.equal(meta("far").hp,hp);
});

test("BD8b · il Granello si usa sul dado, senza un secondo comando sulla scheda",async()=>{
  const {classFeatureIsReferenceOnly}=await import("../src/classFeatureCore.js");
  const {MOTE}=await import("../src/bardOptions.js");
  assert.ok(classFeatureIsReferenceOnly(getClassFeatureDefinition(MOTE)));
});

test("BD8b · niente Granello senza Collegio della Creazione",async()=>{
  await setup();
  const {instance}=await grant("a");
  await assert.rejects(spendBardicInspirationDie("b",instance.instanceId,{mote:{mode:"save",roll:3}}),/Granello/);
  assert.ok(held());
});

test("BD8a · Ispirazione Magica sul dado consegnato, senza duplicare la risorsa del Valore",async()=>{
  for(const on of [false,true]){
    await setup(6);
    const card=meta("b").initiativeCard;
    card.characterBuild[0].subclassId="bardo-collegio-del-valore";
    card.classFeaturesConfigured=true;
    card.enabledClassFeatureIds=[die,"bardo-collegio-del-valore-ispirazione-in-combattimento",...(on?["bardo-ispirazione-magica"]:[])];
    await grant("a");
    const instances=meta("a").conditions.instances.filter(c=>c.effectId===die);
    assert.equal(instances.length,1);
    assert.equal(instances[0].effectDetail.includes("un solo bersaglio"),on);
    assert.ok(instances[0].effectDetail.includes("CA contro un attacco"));
    assert.equal(uses(),2);
  }
});

test("BD1 · turno, capacità di agire, udito e distanza prima della spesa",async()=>{
  await setup(5,1);
  await assert.rejects(grant("a"),/turno/);
  await setup();
  await assert.rejects(grant("b"));
  await assert.rejects(grant("far"));
  condition("a","Assordato");
  await assert.rejects(grant("a"),/sentirti/);
  condition("a","");
  condition("b","Stordito");
  await assert.rejects(grant("a"),/incapacitato/);
  assert.ok(!meta("b").pcAttackState);
  condition("b","");
  const result=await grant("a");
  assert.equal(uses(),2);
  assert.equal(result.instance.expiresRound,100);
  assert.equal(meta("b").pcAttackState.monkTurn.bonus,"inspiration");
  await assert.rejects(grant("other"),/bonus/);
  const form=pcAttackFeatureForm(getClassFeatureDefinition(die),{}, {item:items[0],turnState:turn});
  assert.match(form.disabledReason,/bonus/);
  await undo();
  assert.ok(!meta("b").pcAttackState?.monkTurn?.bonus);
  assert.ok(!meta("a").conditions?.instances?.some(c=>c.effectId===die));
  await grant("a");
  assert.equal(uses(),2);
});

test("BD1 · spendere il dado non restituisce la riserva. Solo dal quinto il riposo breve la ricarica",async()=>{
  for(const level of [4,5]){
    await setup(level);
    const result=await grant("a");
    await sdk.scene.setMetadata({[ID+"/state"]:{...turn,round:2}});
    await assert.rejects(grant("a"),/già/);
    await spendBardicInspirationDie("b",result.instance.instanceId);
    assert.equal(uses(),2);
    await shortRestClassFeatureResources("b");
    assert.equal(uses(),level===4?2:3);
    await resetClassFeatureResources("b",{longRest:true});
    assert.equal(uses(),3);
  }
});

test("BD1 · Ispirazione Superiore solo a zero al 20°, conferma del tiro, revisione e Annulla",async()=>{
  for(const level of [19,20]){
    await setup(level);
    assert.ok(!superiorInspiration(items[0]));
    meta("b").classFeatureState={version:1,resources:{[pool]:{current:0,maximum:3}},instances:[]};
    Object.assign(meta("b"),initiativeInputPatch(items[0],13),{initiative:13});
    const choice=initiativeChoice(superior,items[0],turn);
    assert.equal(choice.offer,level===20);
    if(level<20) continue;
    const {args}=choice.request({},"b");
    await regainSuperiority(...args);
    assert.equal(uses(),1);
    assert.ok(!superiorInspiration(items[0]));
    await assert.rejects(regainSuperiority(...args));
    await undo();
    assert.equal(uses(),0);
    Object.assign(meta("b"),initiativeInputPatch(items[0],14),{initiative:14});
    await assert.rejects(regainSuperiority(...args),/cambiata/);
    assert.equal(uses(),0);
  }
});
