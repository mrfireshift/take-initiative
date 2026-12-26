import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,items,sdk} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {buildCircleArea} from "../src/aoeGeometryCore.js";
import {groupRestFeatNotes} from "../src/groupRestCore.js";
import {COUNTERCHARM as song,hearsCountercharm} from "../src/bardSongs.js";
import {countercharmBlocker} from "../src/bardInspiration.js";
import {fearHint,countercharmSpellHint} from "../src/rangerHunterDefense.js";
import {classFeatureAuraTargetIds,classFeatureAuraEndsOnSourceCondition,collectActiveClassFeatureAuras} from "../src/classFeatureAuraCore.js";
import {CLASS_FEATURE_BY_ID} from "../src/classFeatureCatalog.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const key=ID+"/meta";
const bard=level=>token("b",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild:[{classId:"bardo",level}]}});
const setup=async(current=0)=>{
  await reset([bard(6),token("a",{attitude:"pc",inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["b","a"],current,round:2}});
};
const start=()=>activateClassFeature({sourceId:"b",featureId:song,targetIds:["b"]});
const deaf={id:"d",condition:"Assordato"};
const silence={...deaf,effectId:"silence-zone"};

test("BD3 · il dado di riposo segue la classe, senza recuperi automatici né somma di livelli",()=>{
  for (const [level,size] of [[1,0],[2,6],[8,6],[9,8],[12,8],[13,10],[16,10],[17,12],[20,12]]) {
    const item=bard(level);
    const card=item.metadata[key].initiativeCard;
    if(level<20)card.characterBuild.push({classId:"guerriero",level:20-level});
    const {party}=groupRestFeatNotes([item]);
    assert.equal(party[0]?.song??0,size);
    if(size)assert.ok(party[0].note.includes("1d"+size));
    card.classFeaturesConfigured=true;
    card.enabledClassFeatureIds=[];
    assert.equal(groupRestFeatNotes([item]).party.length,0);
  }
});

test("BD3 · turno, azione, silenzio e sordità del Bardo",async()=>{
  await setup(1);
  await assert.rejects(start(),/turno/);
  await setup();
  meta("b").conditions={instances:[silence]};
  await assert.rejects(start(),/silenzio/);
  meta("b").conditions.instances=[{...deaf,condition:"Stordito"}];
  await assert.rejects(start(),/incapacitato/);
  meta("b").conditions.instances=[deaf];
  await start();
  assert.equal(meta("b").pcAttackState.monkTurn.actionFeature,song);
  assert.match(countercharmBlocker(items[0],{order:["b","a"],current:0,round:2}),/Azione già usata/);
  assert.ok(!hearsCountercharm(meta("b")));
  meta("b").conditions.instances=meta("b").conditions.instances.filter(c=>c.id!==deaf.id);
  assert.ok(hearsCountercharm(meta("b")));
  assert.match(fearHint(items[0],{condition:"Spaventato"}),/Controfascino/);
  assert.equal(fearHint(items[0],{condition:"Accecato"}),"");
});

test("BD3 · nell’aura serve l’udito, il silenzio della sorgente termina l’effetto",async()=>{
  await setup();
  await start();
  const [aura]=collectActiveClassFeatureAuras(items,{metaKey:key,currentRound:2,featureById:CLASS_FEATURE_BY_ID});
  assert.equal(aura.featureId,song);
  const area=buildCircleArea({x:0,y:0},{x:9,y:0},1,{x:0,y:0});
  const candidates=items.map(item=>({item,bounds:{min:{x:0,y:0},max:{x:1,y:1}}}));
  const targets=()=>classFeatureAuraTargetIds({aura,area,candidates,metaKey:key});
  assert.deepEqual(targets(),["a"]);
  meta("a").conditions={instances:[deaf]};
  assert.deepEqual(targets(),[]);
  meta("a").conditions.instances=[{effectId:song+":area",condition:"Vantaggio"}];
  assert.match(fearHint(items[1],{condition:"Affascinato"}),/Controfascino/);
  assert.match(countercharmSpellHint("fear"),/Controfascino/);
  assert.match(countercharmSpellHint("charm-person"),/Controfascino/);
  assert.equal(countercharmSpellHint("fireball"),"");
  assert.ok(!classFeatureAuraEndsOnSourceCondition(aura,[deaf]));
  assert.ok(classFeatureAuraEndsOnSourceCondition(aura,[silence]));
  assert.ok(classFeatureAuraEndsOnSourceCondition(aura,[{condition:"Paralizzato"}]));
});
