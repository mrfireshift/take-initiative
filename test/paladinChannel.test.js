import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,meta,history,sdk,META_KEY } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { CLASS_FEATURE_RESOURCE_POOL_BY_ID as pools,getClassFeatureDefinition as feature,classFeatureResourceStatus } from "../src/classFeatureCatalog.js";
import { classFeatureResourceEntries,planClassFeatureResourceAdjustment as adjust } from "../src/classFeatureCore.js";
const {planClassFeatureStateMutations}=await import("../src/classFeatureStateMutationCore.js");
const {activateClassFeature,shortRestClassFeatureResources,takeGroupRest}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const pal="paladino-incanalare-divinita-usi",cler="chierico-incanalare-divinita-usi";
const sword=feature("paladino-giuramento-di-devozione-incanalare-divinita-arma-consacrata");
const strike=feature("chierico-dominio-della-guerra-incanalare-divinita-colpo-guidato");
const profile=(level=6,p=4)=>({characterBuild:[{classId:"paladino",subclassId:"paladino-giuramento-di-devozione",level:p},
  {classId:"chierico",subclassId:"chierico-dominio-della-guerra",level}],abilityModifiers:{cha:3,wis:2}});
const rows=(state,card,features=[sword,strike])=>classFeatureResourceEntries(state,features,pools,card.characterBuild);
const use=f=>activateClassFeature({sourceId:"p",featureId:f.id});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("P3a · Paladino e Chierico hanno una riserva anche con due opzioni e la leggono da ciascuna classe",()=>{
  for (const [level,maximum] of [[2,1],[5,1],[6,2],[17,2]]) {
    const card=profile(level,3);
    assert.deepEqual(rows(null,card).map(r=>r.maximum),[maximum]);
    let state=adjust(null,pools.get(pal),card.characterBuild,{delta:-1}).state;
    for(const f of [strike,sword]) {
      assert.equal(rows(state,card,[f])[0].current,maximum-1);
      assert.equal(classFeatureResourceStatus(f,card,state).ready,maximum>1);
    }
    state=adjust(state,pools.get(cler),card.characterBuild,{reset:true}).state;
    assert.equal(rows(state,card,[sword])[0].current,maximum);
  }
  assert.equal(rows(null,profile(1),[sword])[0].maximum,1);
  assert.equal(rows(null,profile(18,2),[strike])[0].maximum,3);
});

test("P3a · schede precedenti conservano gli usi già spesi, senza contare due volte la riserva sincronizzata",()=>{
  const card=profile();
  const old={resources:{[pal]:{maximum:1,current:0},[cler]:{maximum:2,current:1}}};
  assert.equal(rows(old,card,[strike])[0].current,0);
  const updated=adjust(old,pools.get(pal),card.characterBuild,{delta:1}).state;
  assert.equal(rows(updated,card,[strike])[0].current,1);
  assert.equal(rows({resources:{[pal]:{maximum:1,current:1}}},card,[sword])[0].current,2);
  assert.equal(rows({resources:{[cler]:{maximum:2,current:1}}},card,[sword])[0].current,1);
});

test("P3a · attivazioni di entrambe le classi, rifiuto a zero, riposi e annullamento",async()=>{
  const card=profile();
  await reset([token("p",{attitude:"pc",inInitiative:true,initiativeCard:card})]);
  const remaining=()=>rows(meta("p").classFeatureState,card,[strike])[0].current;
  await sdk.scene.setMetadata({["com.thebigpicture.initiative/state"]:{order:["p"],current:0,round:1}});
  await use(sword);
  assert.equal(remaining(),1);
  await use(strike);
  assert.equal(remaining(),0);
  await assert.rejects(use(strike));
  await undo();
  assert.equal(remaining(),1);
  await shortRestClassFeatureResources("p");
  assert.equal(remaining(),2);
  await undo();
  assert.equal(remaining(),1);
  await takeGroupRest({sourceIds:["p"],longRest:true});
  assert.equal(remaining(),2);
});

test("P3a · la verifica della reazione rilegge gli usi condivisi anche su un vecchio salvataggio",()=>{
  const characterBuild=profile(2).characterBuild;
  const item=token("p",{classFeatureState:{resources:{[cler]:{maximum:1,current:0}}}});
  const op={type:"class-feature:adjust-resource",sourceId:"p",pool:pools.get(pal),characterBuild,
    adjustment:{delta:-1},requireAvailable:true};
  const plan=planClassFeatureStateMutations([item],[op],{metadataKey:META_KEY});
  assert.equal(plan.status,"conflict");
  assert.equal(plan.conflicts[0].reason,"resource-exhausted");
});
