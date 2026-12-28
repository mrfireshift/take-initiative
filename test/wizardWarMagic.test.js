import test from "node:test";
import assert from "node:assert/strict";
import {ID} from "../src/constants.js";
import {partyGlanceRows} from "../src/partyGlanceCore.js";
import {pcAttackTargetSaveBonus} from "../src/pcAttackCore.js";
import {naturalOutcome,pcAttackTargetFacts} from "../src/pcAttackTargetFactsCore.js";
import {CONCENTRATION_KEY,concentrationSaveWarningsForItems} from "../src/concentrationSaveReminderCore.js";
import {getEnabledClassFeatures} from "../src/classFeatureCatalog.js";
import {initiativeCheck} from "../src/classInitiative.js";

const school="mago-magia-della-guerra";
const durable=school+"-magia-durevole";
const fly={volare:{name:"Volare",instanceId:"spell",spellId:"fly"}};
const build=(level=10,subclassId=school)=>[{classId:"mago",subclassId,level},{classId:"guerriero",level:5}];
const sample=(profile={},concentration=fly)=>{
  const card={characterBuild:build(),armorClass:16,abilityModifiers:{int:4,dex:3},
    savingThrows:{str:0,dex:3,con:2,int:9,wis:5,cha:-1},...profile};
  const meta={attitude:"pc",inInitiative:true,initiativeCard:card,[CONCENTRATION_KEY]:concentration};
  const item={id:"m",name:"Bruno",metadata:{[ID+"/meta"]:meta}};
  const group=()=>partyGlanceRows([item],{profileOf:()=>card})[0];
  const attack=()=>pcAttackTargetFacts({targetItem:item,attackBonus:6,rollsToHit:true});
  return {card,meta,item,group,attack};
};

test("MG8a · CA, attacco, sei TS e concentrazione seguono l’incantesimo senza alterare la scheda",()=>{
  const {card,meta,item,group,attack}=sample();
  const original=structuredClone(card);
  assert.equal(attack().need,"Serve 12+");
  assert.deepEqual(attack().effects,["Magia Durevole: CA +2"]);
  assert.equal(naturalOutcome(11,{targetItem:item,attackBonus:6}),"miss");
  assert.equal(group().armorClass,18);
  for (const {key,value} of group().saves) {
    assert.equal(value,card.savingThrows[key]+2);
    assert.equal(pcAttackTargetSaveBonus(item,key),value);
  }
  assert.equal(concentrationSaveWarningsForItems({items:[item],changes:[{itemId:"m",damage:3}]})[0].notice.saveHint.bonus,4);
  delete meta[CONCENTRATION_KEY];
  assert.equal(attack().need,"Serve 10+");
  assert.equal(naturalOutcome(11,{targetItem:item,attackBonus:6}),"hit");
  assert.equal(group().armorClass,16);
  assert.equal(pcAttackTargetSaveBonus(item,"con"),2);
  assert.deepEqual(card,original);
});

test("MG8a · conta il livello nella scuola e la scelta della capacità. Concentrarsi su un privilegio non basta",()=>{
  for (const {item,attack} of [sample({characterBuild:build(9)}),sample({characterBuild:build(12,"mago-scuola-di-illusione")}),
    sample({classFeaturesConfigured:true,enabledClassFeatureIds:[]}),sample({},{}),
    sample({},{foe:{spellId:"ranger-favored-foe",instanceId:"f"}}),
    sample({},{majesty:{spellId:"bardo-collegio-dell-incanto-manto-di-maesta",instanceId:"m"}})]) {
    assert.equal(pcAttackTargetSaveBonus(item,"con"),2);
    assert.deepEqual(attack().effects,[]);
  }
  const {item,attack}=sample({classFeaturesConfigured:true,enabledClassFeatureIds:[durable]},{volare:{instanceId:"old",name:"Volare"}});
  assert.equal(pcAttackTargetSaveBonus(item,"str"),2);
  assert.equal(attack().need,"Serve 12+");
});

test("MG8a · due riferimenti, due aure, un solo +2 e la protezione migliore. Valori mancanti restano ignoti",()=>{
  const {meta,item,attack}=sample({},{...fly,second:{name:"Luce",instanceId:"two"}});
  meta.conditions={instances:[2,4].map(protectionBonus=>({effectId:"paladino-aura-di-protezione:area",mechanics:{protectionBonus}}))};
  assert.equal(pcAttackTargetSaveBonus(item,"cha"),5);
  assert.equal(attack().need,"Serve 12+");
  const empty=sample({armorClass:null,savingThrows:{},abilityModifiers:{}});
  assert.equal(empty.group().armorClass,null);
  assert.equal(empty.attack().need,"");
  assert.equal(pcAttackTargetSaveBonus(empty.item,"con"),null);
});

test("MG8a · Ingegno Tattico è facoltativo e usa Intelligenza già dal secondo livello",()=>{
  const {card}=sample({characterBuild:build(2)});
  assert.equal(initiativeCheck(card,getEnabledClassFeatures(card)).modifier,7);
  card.abilityModifiers.int=-1;
  assert.equal(initiativeCheck(card,getEnabledClassFeatures(card)).modifier,3);
});

test("MG8a · Metamorfosi sospende i privilegi, una forma che li conserva mantiene il +2",()=>{
  const {meta,attack,group}=sample();
  const form={name:"Orso bruno",armorClass:11,abilities:{str:19,dex:10,con:16,int:2,wis:13,cha:7}};
  const transformation={kind:"polymorph",keepsFeatures:false,form};
  meta.conditions={instances:[{id:"f",active:true,mechanics:{transformation}}]};
  assert.equal(attack().need,"Serve 5+");
  assert.equal(group().armorClass,11);
  transformation.kind="shapechange";
  transformation.keepsFeatures=true;
  assert.equal(attack().need,"Serve 7+");
  assert.equal(group().armorClass,13);
});
