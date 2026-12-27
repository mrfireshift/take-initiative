import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,sceneMetadata} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {planSpellSlotSpend} from "../src/spellSlotSpendCore.js";
import {spellSlotStatus} from "../src/spellSlotCore.js";
import {pcAttackFeatureForm} from "../src/pcAttackFeatureFormCore.js";
import {sorcererSpellStatus} from "../src/sorcererSpells.js";
import {getClassFeatureDefinition,getClassFeatureResourcePool} from "../src/classFeatureCatalog.js";
import {activeClassFeatureInstances,planClassFeatureResourceAdjustment} from "../src/classFeatureCore.js";
const {createClassFeatureSpellSlot:create,convertClassFeatureSpellSlot:convert,shortRestClassFeatureResources:short,
  resetClassFeatureResources:rest}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const id="stregone-fonte-di-magia",points="stregone-punti-stregoneria",sourceId="s";
const setup=async(level=7)=>{
  await reset([token("s",{attitude:"pc",hp:8,hpMax:20,initiativeCard:{characterBuild:[{classId:"stregone",level}]}})]);
  sceneMetadata["com.thebigpicture.initiative/state"].order=[];
};
const state=()=>meta("s").classFeatureState;
const value=pool=>state().resources[pool]?.current;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("ST2c · il costo effettivo governa le creazioni in console e la classe limita gli incantesimi appresi",async()=>{
  for (const [level,highest] of [[2,1],[3,2],[4,2],[5,3],[6,4],[7,5],[8,5],[9,5]]){
    const characterBuild=[{classId:"stregone",level}];
    const form=pcAttackFeatureForm(getClassFeatureDefinition(id),{},{characterBuild});
    const options=form.fields[0].options.filter(o=>o.value.startsWith("create:"));
    assert.equal(options.length,highest);
    const profile={characterBuild,spellbook:{spellIds:[]}};
    assert.equal(sorcererSpellStatus(profile).maximum,Math.ceil(level/2));
    await setup(level);
    await create({sourceId,slotLevel:highest});
    assert.equal(value(points),level-[0,2,3,5,6,7][highest]);
    assert.ok(spellSlotStatus(characterBuild,state().resources).some(r=>r.level===highest && r.temporary===1));
  }
  const slots={"spell-slot-5":{current:1,maximum:2}};
  assert.ok(!spellSlotStatus([{classId:"stregone",level:7}],slots).some(r=>r.level===5));
  assert.ok(!spellSlotStatus([{classId:"mago",level:7}],{"spell-slot-5":{current:1,maximum:0}}).some(r=>r.level===5));
});

test("ST2c · più creazioni, una sola spesa e riposi con Annulla",async()=>{
  await setup();
  const slot={sourceId,slotLevel:1};
  await create(slot);
  await create(slot);
  assert.equal(value("spell-slot-1"),6);
  assert.equal(value(points),3);
  assert.equal(activeClassFeatureInstances(state()).filter(f=>f.featureId===id).length,0);
  await convert(slot);
  assert.equal(value("spell-slot-1"),5);
  assert.equal(value(points),4);
  await undo();
  assert.equal(value("spell-slot-1"),6);
  await short(sourceId);
  assert.equal(value("spell-slot-1"),6);
  await rest(sourceId,{longRest:true});
  assert.equal(value("spell-slot-1"),4);
  assert.equal(value(points),7);
  await undo();
  assert.equal(value("spell-slot-1"),6);
  assert.equal(value(points),3);
});

test("ST2c · la spesa e il clic nella scheda non cancellano gli altri slot extra",()=>{
  const pool=getClassFeatureResourcePool("spell-slot-1"),build=[{classId:"stregone",level:7}];
  const initial={resources:{[pool.id]:{current:6,maximum:4}},instances:[
    {instanceId:"old",featureId:id,choiceId:"slot-1",sourceId,targetIds:[sourceId]}]};
  for(const change of [{delta:-1},{current:5}]){
    const next=planClassFeatureResourceAdjustment(initial,pool,build,change).state;
    assert.equal(next.resources[pool.id].current,5);
    assert.ok(!activeClassFeatureInstances(next).some(i=>i.featureId===id));
  }
});

test("ST2c · uno slot di 5° creato con sette punti può potenziare un incantesimo, senza concedere incantesimi di 5°",async()=>{
  await setup(7);
  const characterBuild=meta("s").initiativeCard.characterBuild;
  const slot={sourceId,slotLevel:5};
  await create(slot);
  assert.equal(value(points),0);
  const rows=()=>spellSlotStatus(characterBuild,state().resources).filter(r=>r.level===5);
  assert.deepEqual(rows().map(r=>[r.current,r.maximum,r.temporary]),[[1,0,1]]);
  assert.equal(planSpellSlotSpend({characterBuild,resources:state().resources,spellLevel:1,slotLevel:5}).spend?.level,5);
  await convert(slot);
  assert.equal(value(points),5);
  assert.equal(rows().length,0);
  await undo();
  assert.equal(rows().length,1);
  await rest(sourceId,{longRest:true});
  assert.equal(rows().length,0);
});
