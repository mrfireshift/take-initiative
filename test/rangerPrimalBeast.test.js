import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,sdk,history } from "../test-support/sharedHpHarness.js";
import { ID } from "../src/constants.js";
import { getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
const {getInitiativeCard}=await import("../src/initiativeCards.js");
import { companionSave,companionStrike,companionChecks,TRAINING } from "../src/rangerCompanion.js";
import { monsterSpeedsMovementInstance } from "../src/monsterProfileCore.js";
import { resolveMovementProfile } from "../src/movementProfileCore.js";
const {buildPcAttackMutation,pcAttackPreview}=await import("../src/pcAttackCore.js");
import { primalBeast,primalLink } from "../src/rangerPrimalBeast.js";

test.after(cleanup);
const subclassId="ranger-signore-delle-bestie";
const primal=subclassId+"-compagno-primordiale",phb=subclassId+"-compagno-del-ranger";
const card=(level=7)=>({characterBuild:[{classId:"ranger",level,subclassId},{classId:"mago",level:2}],
  classFeaturesConfigured:true,enabledClassFeatureIds:[primal,phb,TRAINING],abilityModifiers:{wis:3,int:5},
  spellAttackBonus:9,spellSaveDC:17});
const enabled=profile=>new Set(getEnabledClassFeatures(profile).map(f=>f.id));
const view=(form,profile=card())=>primalBeast(profile,form,enabled(profile));

test("R10a · la scelta sostituisce solo il compagno PHB, al 3° da Signore delle Bestie",()=>{
  assert.equal(enabled(card(2)).has(primal),false);
  assert.equal(enabled({...card(),classFeaturesConfigured:false}).has(primal),false);
  assert.ok(enabled({...card(),classFeaturesConfigured:false}).has(phb));
  assert.equal(enabled(card(3)).has(phb),false);
  assert.ok(enabled(card(3)).has(primal));
  for (const profile of [card(2),{...card(),classFeaturesConfigured:false},
    {...card(),characterBuild:[{classId:"ranger",level:20,subclassId:"ranger-cacciatore"}]}]) {
    assert.throws(()=>view("land",profile));
  }
  assert.throws(()=>view("moon"));
  assert.throws(()=>view("land",{...card(),abilityModifiers:{}}),/Saggezza/);
});
test("R10a · tre forme, livello di classe per i PF e totale per la competenza, anche dopo la lettura della scheda",()=>{
  for(let level=3;level<=20;level++) for(const [form,speed,mode,extra,base,ac,dice] of [
    ["land",12,"climb",12,5,13,"1d8+2"],["sea",1.5,"swim",18,5,13,"1d6+2"],["sky",3,"fly",18,4,13,"1d4+3"]]) {
    const pb=2+Math.floor((Math.min(level+2,20)-1)/4);
    const stats=view(form,card(level));
    const pill={id:"link",effectId:primal,sourceId:"r",parentEffectId:"bond"};
    primalLink(pill,stats,"unique");
    const beast=token("b",{initiativeCard:stats.card,conditions:{instances:[pill]}});
    const profile=getInitiativeCard(beast);
    assert.equal(stats.hpMax,(level+1)*base);
    assert.equal(profile.armorClass,ac+pb);
    assert.equal(profile.senses.darkvision,18);
    assert.equal(profile.speed,speed);
    assert.equal(profile.monster.tokenSize,form==="sky"?"small":"medium");
    assert.equal(profile.monster.hitPoints.value,stats.hpMax);
    const movement=resolveMovementProfile(speed,[monsterSpeedsMovementInstance(profile)],[],mode);
    assert.equal(movement.speedMeters,extra);
    assert.equal(profile.savingThrows.int,pb-1);
    assert.equal(companionSave(beast.metadata[ID+"/meta"],"dex",profile.savingThrows.dex),pb+(form==="sky"?3:2));
    assert.match(companionChecks(null,beast.metadata[ID+"/meta"]),/prove/i);
    assert.equal(stats.dc,8+pb+3);
    assert.equal(profile.quickActions.length,form==="sea"?2:1);
    for(const action of profile.quickActions) {
      const strike=companionStrike(action,beast);
      assert.equal(strike.attackBonus,3+pb);
      assert.equal(strike.companionBonus,pb);
      assert.equal(!!strike.magical,level>=7);
      assert.equal(action.components[0].formula,dice);
      const attack={action,sourceItem:beast,targetItem:token("t",{hp:42,hpMax:42}),attackInstanceId:"bite",
        outcome:"critical",amounts:{c1:10},componentAmounts:{c1:10}};
      assert.equal(pcAttackPreview(attack).total,10+pb);
      assert.equal(buildPcAttackMutation(attack).change.afterHP,32-pb);
    }
  }
});
test("R10a · i valori del Ranger puro rispettano le correzioni esplicite",()=>{
  const profile={...card(),characterBuild:card().characterBuild.slice(0,1)};
  const stats=view("sea",profile);
  assert.equal(stats.dc,17);
  assert.equal(stats.card.quickActions[0].attackBonus,9);
  assert.deepEqual(stats.card.quickActions.map(a=>a.components[0].type),["piercing","bludgeoning"]);
});

const {summonPrimal}=await import("../src/rangerPrimalSummon.js");
const runtime=await import("../src/classFeatureRuntime.js");
const {currentSceneEpoch}=await import("../src/sceneEpoch.js");
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function scene(profile=card()) {
  await reset([token("r",{attitude:"pc",inInitiative:true,initiativeCard:profile}),token("t")]);
  items[1].position={x:100,y:0};
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  await sdk.scene.setMetadata({[ID+"/state"]:{round:2,order:["r","t"],current:0}});
}
const makeImage=(image,grid)=>{
  const item={type:"IMAGE",image,grid};
  const builder={build:()=>item};
  for (const key of ["name","id","plainText","position","layer","visible","metadata"])
    builder[key]=value=>{item[key]=value;return builder};
  return builder;
};
const summon=(form="land")=>summonPrimal({sourceId:"r",form,name:"Luna",makeImage});
const bond=()=>meta("r").classFeatureState?.instances?.find(i=>i.featureId===primal);
test("R10a · evoca accanto al Ranger senza sovrapposizioni e annulla insieme il legame e il token",async()=>{
  await scene();
  await summon();
  const id=bond().targetIds[0],pet=items.find(i=>i.id===id);
  assert.ok(pet && pet.layer==="CHARACTER");
  assert.notDeepEqual(pet.position,items[1].position);
  assert.equal(Math.max(Math.abs(pet.position.x),Math.abs(pet.position.y)),100);
  assert.equal(meta(id).hp,40);
  assert.equal(meta(id).hpMax,40);
  assert.equal(meta(id).attitude,"ally");
  assert.equal(meta(id).initiativeCard.armorClass,17);
  assert.equal(meta(id).conditions.instances[0].sourceId,"r");
  assert.equal(meta(id).conditions.instances[1].condition,"Schivata");
  assert.equal(meta("r").rangerCompanion.name,"Luna");
  await assert.rejects(summon("sea"));
  assert.equal(items.length,3);
  await undo();
  assert.ok(!bond());
  assert.equal(items.length,2);
});
test("R10a · interrompere il legame rimuove solo la creatura evocata. Annulla la riporta",async()=>{
  await scene();
  await summon("sky");
  const pet=bond().targetIds[0],instanceId=bond().instanceId;
  items[1].name="Luna";
  await runtime.deactivateClassFeature("r",instanceId);
  assert.deepEqual(items.map(i=>i.id),["r","t"]);
  await undo();
  assert.equal(meta(pet).hp,32);
  assert.equal(bond().targetIds[0],pet);
  delete meta(pet).rangerSummon;
  await assert.rejects(runtime.deactivateClassFeature("r",instanceId));
  assert.equal(meta(pet).hp,32);
  assert.ok(bond());
});
test("R10a · niente evocazione senza spazi liberi o con il legame PHB già in uso",async()=>{
  await scene();
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)items.push({...token(x+"/"+y),position:{x:x*100,y:y*100}});
  await assert.rejects(summon(),/spazio/);
  assert.ok(!bond());
  await scene();
  meta("r").classFeatureState={instances:[{featureId:phb,instanceId:"old",sourceId:"r",targetIds:["t"]}]};
  await assert.rejects(summon());
  assert.equal(items.length,2);
});

test("R10a · ricalcolo senza cura, senza accumulare Aiuto, con riposo di gruppo e stacco dall’opzione",async()=>{
  await scene();
  await summon("land");
  const pet=bond().targetIds[0],m=meta(pet);
  m.conditions.instances.push({id:"aid",type:"spell",condition:"Aiuto",mechanics:{maxHp:{amount:5,raisesCurrent:true,stack:"aid"}}});
  m.hp=12;m.hpMax=45;
  m.initiativeCard.notes="Promemoria del GM";
  assert.equal(await runtime.syncRangerCompanion("r"),false);
  meta("r").initiativeCard.characterBuild[0].level=15;
  meta("r").initiativeCard.abilityModifiers.wis=4;
  assert.equal(await runtime.syncRangerCompanion("r"),true);
  assert.equal(meta(pet).hpMax,85);
  assert.equal(meta(pet).hp,12);
  assert.equal(meta(pet).initiativeCard.armorClass,19);
  assert.equal(meta(pet).initiativeCard.quickActions[0].attackBonus,10);
  assert.equal(meta(pet).initiativeCard.notes,"Promemoria del GM");
  assert.equal(await runtime.syncRangerCompanion("r"),false);
  await runtime.takeGroupRest({sourceIds:["r",pet],longRest:true});
  assert.equal(meta(pet).hp,85);
  await undo();
  assert.equal(meta(pet).hp,12);
  meta("r").initiativeCard.enabledClassFeatureIds=[phb];
  assert.equal(await runtime.syncRangerCompanion("r"),true);
  assert.ok(!items.some(i=>i.id===pet));
  assert.ok(!bond());
});
