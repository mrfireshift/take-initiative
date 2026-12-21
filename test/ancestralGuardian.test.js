import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, items, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";

const { speciesSpellActionId, speciesSpellCast, planSpeciesSpellCost, speciesSpellOpenRequest }=await import("../src/speciesInnateSpellCore.js");
const { runEffectsMutation, requireAppliedEffectsMutation }=await import("../src/effectsMutations.js");
const runtime=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const path="barbaro-cammino-del-guardiano-ancestrale", consult=path+"-consultare-gli-spiriti", pool=consult+"-usi";
const card=level=>({characterBuild:[{classId:"barbaro",level,subclassId:path},{classId:"mago",level:3}],
  abilityModifiers:{wis:1,int:4},spellbook:{spellIds:["augury","clairvoyance"]}});
const cast=(spellId,profile=card(10),resources={})=>speciesSpellCast({actionId:speciesSpellActionId(consult),spellId,card:profile,resources});
const cost=(c,resources={})=>planSpeciesSpellCost({cast:c,sourceId:"b",card:card(10),resources});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("BA7a1 · Consultare gli Spiriti dà solo due magie su Saggezza dal 10° e può essere disabilitato",()=>{
  assert.equal(cast("augury",card(9)),null);
  assert.equal(cast("clairvoyance",{...card(10),classFeaturesConfigured:true,enabledClassFeatureIds:[]}),null);
  assert.equal(cast("darkvision"),null);
  for(const [id,level] of [["augury",2],["clairvoyance",3]]){
    const c=cast(id);
    assert.equal(c.ability,"wis");
    assert.equal(c.slotLevel,level);
    assert.equal(c.uses.pool.id,pool);
    assert.equal(c.uses.maximum,1);
    const req=speciesSpellOpenRequest(c.feature,"b",card(10));
    assert.deepEqual([req.spellId,req.slotSource,req.targetIds],[id,"none",["b"]]);
    assert.ok(cost(c,{[pool]:{current:0,maximum:1}}).exhausted);
  }
});

test("BA7a1 · Presagio e Chiaroveggenza condividono un uso, Annulla e recupero senza toccare il libro del Mago",async()=>{
  for (const rest of [runtime.shortRestClassFeatureResources,runtime.resetClassFeatureResources]) {
    await reset([token("b",{initiativeCard:card(10),attitude:"pc",hp:42,hpMax:55})]);
    const resources=()=>meta("b").classFeatureState?.resources;
    const use=async id=>{
      const charge=cost(cast(id,card(10),resources()),resources());
      assert.equal(charge.slotOperation,undefined);
      assert.equal(charge.operation.requireAvailable,true);
      requireAppliedEffectsMutation(await runEffectsMutation([charge.operation],{kind:"class-feature",label:consult,targetIds:["b"]}));
    };
    await use("augury");
    assert.equal(resources()[pool].current,0);
    assert.ok(cost(cast("clairvoyance",card(10),resources()),resources()).exhausted);
    await undo();
    assert.equal(resources()?.[pool],undefined);
    await use("clairvoyance");
    await rest("b");
    assert.equal(resources()?.[pool]?.current??1,1);
    assert.deepEqual(meta("b").initiativeCard.spellbook.spellIds,["augury","clairvoyance"]);
  }
});

const protect=path+"-protettori-ancestrali";
const {buildPcAttackMutation,pcAttackPreview,pcAttackActivationOptions}=await import("../src/pcAttackCore.js");
const turn={order:["b","e","a"],current:0,round:2};
const weapon={id:"axe",kind:"attack",targetMode:"selection",label:"Ascia",range:"ranged",
  components:[{id:"c1",type:"slashing",formula:"1d6"},{id:"c2",type:"fire",formula:"1d6"}]};
const mark=()=>meta("e").conditions?.instances?.find(i=>i.effectId===protect);
async function execute(plan){requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,{kind:"pc-attack",targetIds:["b","e","a"],...plan.options}));}
async function raging(){
  await reset(["b","e","a"].map((id,i)=>token(id,{hp:42,hpMax:55,attitude:i===1?"enemy":"pc",inInitiative:true,
    initiativeCard:{...(i===0?card(6):{}),quickActions:[weapon]}})));
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  await runtime.activateClassFeature({sourceId:"b",featureId:"barbaro-ira"});
}
const swing=(i=0,j=1,outcome="hit",current=i)=>({sourceItem:items[i],targetItem:items[j],action:weapon,
  outcome,turnState:{...turn,current},attackInstanceId:"swing"+i+j+current+outcome,amounts:{c1:7,c2:5},componentAmounts:outcome==="miss"?{}:{c1:7,c2:5}});
test("BA7a2 · Protettori al primo colpo in Ira anche a distanza, mai fuori turno, e Annulla",async()=>{
  await raging();
  await execute(buildPcAttackMutation(swing(0,1,"miss")));
  assert.equal(mark(),undefined);
  await execute(buildPcAttackMutation(swing(0,1,"hit",1)));
  assert.equal(mark(),undefined);
  assert.ok(pcAttackActivationOptions(swing()).find(o=>o.id===protect)?.automatic);
  await execute(buildPcAttackMutation(swing()));
  assert.equal(mark().sourceId,"b");
  assert.equal(mark().expiry.mode,"turn-start");
  assert.equal(mark().expiry.actorId,"b");
  assert.equal(pcAttackActivationOptions(swing(0,2)).find(o=>o.id===protect)?.available,false);
  await execute(buildPcAttackMutation(swing(0,2)));
  assert.ok(!meta("a").conditions?.instances?.some(c=>c.effectId===protect));
  await undo();await undo();
  assert.equal(mark(),undefined);
});
test("BA7a2 · la creatura segnata infligge danni resistiti solo contro altri, senza cumuli né difese permanenti",async()=>{
  await raging();
  await execute(buildPcAttackMutation(swing()));
  assert.equal(pcAttackPreview(swing(1,0)).total,8); // Il Barbaro resiste ai soli taglienti per Ira.
  const target=swing(1,2);
  assert.equal(pcAttackPreview(target).total,5);
  assert.equal(pcAttackPreview({...target,ignoredDefenses:["fire"]}).total,8);
  await execute(buildPcAttackMutation(target));
  assert.equal(meta("a").hp,37);
  await undo();
  assert.equal(meta("a").hp,42);
  await runtime.deactivateClassFeature("b",meta("b").classFeatureState.instances.find(i=>i.featureId==="barbaro-ira").instanceId);
  assert.equal(mark(),undefined);
  assert.equal(pcAttackPreview(swing(1,2)).total,12);
});

test("BA7a2 · una difesa fisica limitata alle armi non magiche non cancella la resistenza dei Protettori",async()=>{
  await raging();
  await runtime.activateClassFeature({sourceId:"b",featureId:protect,targetIds:["e"]});
  await assert.rejects(runtime.activateClassFeature({sourceId:"b",featureId:protect,targetIds:["a"]}),/già attivi/);
  const c=meta("a").initiativeCard;
  c.damageDefenses={resistances:["slashing"]};
  c.monster={source:"manual",nonmagicalDefenses:{types:["slashing"],except:["silvered"]}};
  const hit={...swing(1,2),action:{...weapon,magical:true}};
  assert.equal(pcAttackPreview(hit).total,5);
  c.damageDefenses={immunities:["slashing"]};
  assert.equal(pcAttackPreview(hit).total,5);
  await execute(buildPcAttackMutation(hit));
  assert.equal(meta("a").hp,37);
});
