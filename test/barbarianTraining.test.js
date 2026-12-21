import test from "node:test";
import assert from "node:assert/strict";
import {cleanup} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import * as stats from "../src/characterDerivedStatsCore.js";
const {sanitizeInitiativeCard,mergeInitiativeCardFields}=await import("../src/initiativeCards.js");
const {resolveItemMovementProfile}=await import("../src/movementProfileItemCore.js");
test.after(cleanup);
const barb={classId:"barbaro",level:5}, monk={classId:"monaco",level:2};
const base={characterBuild:[barb],abilityModifiers:{dex:2,con:3,wis:1},speed:9,armorClass:18};
const speed=card=>resolveItemMovementProfile({id:"b",metadata:{[ID+"/meta"]:{initiativeCard:card}}}).speedMeters;

test("BA1 · CA con scudo, classi in ordine, modificatori assenti e armature",()=>{
  const ac=(barbarianEquipment,other={})=>stats.barbarianAC({...base,barbarianEquipment,...other});
  assert.equal(ac("bare"),15);
  assert.equal(ac("shield"),17);
  for(const name of ["","armor","heavy","sconosciuto"]) assert.equal(ac(name),null);
  assert.equal(ac("bare",{abilityModifiers:{dex:2}}),null);
  assert.equal(ac("bare",{abilityModifiers:{dex:-2,con:0}}),8);
  assert.equal(ac("bare",{characterBuild:[monk,barb]}),null);
  assert.equal(ac("bare",{characterBuild:[barb,monk]}),15);
  assert.equal(ac("bare",{characterBuild:[monk]}),null);
  assert.equal(ac("bare",{classFeaturesConfigured:true,enabledClassFeatureIds:[]}),null);
});

test("BA1 · movimento in mappa e salvataggio senza alterare velocità e CA registrate",()=>{
  const b=sanitizeInitiativeCard({...base,barbarianEquipment:"heavy"});
  assert.equal(b.barbarianEquipment,"heavy");
  assert.equal(speed(b),9);
  assert.equal(mergeInitiativeCardFields(b,{armorClass:17}).barbarianEquipment,"heavy");
  for(const barbarianEquipment of ["bare","shield","armor",""]) {
    const next=mergeInitiativeCardFields(b,{barbarianEquipment});
    assert.equal(next.barbarianEquipment,barbarianEquipment);
    assert.equal(speed(next),12);
    assert.equal(next.speed,9);
    assert.equal(next.armorClass,18);
  }
  assert.equal(speed(base),12);
  assert.equal(speed({...base,characterBuild:[{...barb,level:4},monk]}),9);
  assert.equal(speed({...base,classFeaturesConfigured:true,enabledClassFeatureIds:[]}),9);
  assert.equal(sanitizeInitiativeCard({...base,barbarianEquipment:"x"}).barbarianEquipment,"");
  assert.equal(Object.hasOwn(sanitizeInitiativeCard(base),"barbarianEquipment"),false);
});

const {parseCharacterSheetImport}=await import("../src/characterSheetImportCore.js");
const endgame={...base,characterBuild:[{classId:"barbaro",level:20}]};
test("BA4b · Forza esatta, soglia del 18°, prova e disattivazione",()=>{
  for (const str of [18,19]) {
    const card={...endgame,barbarianScores:{str},abilityModifiers:{str:4,con:3}};
    assert.match(stats.strengthCheckNote(card),new RegExp("minimo "+str));
    assert.match(stats.strengthCheckNote({...card,barbarianScores:{}}),/punteggio/);
    assert.equal(stats.strengthCheckNote({...card,characterBuild:[{...barb,level:17},monk]}),"");
    assert.equal(stats.strengthCheckNote({...card,classFeaturesConfigured:true,enabledClassFeatureIds:[]}),"");
    const b=sanitizeInitiativeCard(card);
    assert.equal(mergeInitiativeCardFields(b,{armorClass:22}).barbarianScores.str,str);
    assert.equal(mergeInitiativeCardFields(b,{abilityModifiers:{str:3}}).barbarianScores.str,undefined);
    assert.equal(mergeInitiativeCardFields(b,{barbarianScores:{}}).barbarianScores.str,undefined);
  }
  assert.equal(Object.hasOwn(sanitizeInitiativeCard(base),"barbarianScores"),false);
});

test("BA4b · Campione Primordiale solo su richiesta, limite 24, CA, TS e secondo salvataggio",()=>{
  const scores={str:20,con:19,champion:true};
  const result=stats.barbarianScoreView(endgame,scores);
  assert.deepEqual([result.str,result.con,result.hpBonus],[24,23,40]);
  assert.equal(stats.barbarianScoreView(endgame,{...scores,str:21}).str,24);
  assert.equal(stats.barbarianScoreView(endgame,{...scores,con:22}).hpBonus,20);
  assert.equal(stats.barbarianScoreView({...endgame,classFeaturesConfigured:true,enabledClassFeatureIds:[]},scores).con,19);
  assert.equal(stats.barbarianScoreView({...endgame,characterBuild:[{...barb,level:19}]},scores).str,20);
  assert.equal(stats.barbarianScoreView(endgame,{str:20}).str,20);
  const b=sanitizeInitiativeCard({...endgame,barbarianEquipment:"bare",barbarianScores:scores,
    abilityModifiers:{str:7,con:6,dex:2}});
  assert.equal(stats.barbarianAC(b),18);
  assert.equal(b.savingThrows.str,13);
  assert.equal(b.savingThrows.con,12);
  assert.match(stats.strengthCheckNote(sanitizeInitiativeCard(b)),/minimo 24/);
  assert.equal(stats.barbarianScoreView(b,b.barbarianScores).con,23);
});
test("BA4b · importazione dei punteggi dichiarati senza inferirli dal modificatore",()=>{
  const parse=data=>parseCharacterSheetImport(JSON.stringify(data)).barbarianScores;
  assert.deepEqual(parse({abilities:{FOR:19,COS:{score:18}}}),{str:19,con:18});
  assert.deepEqual(parse({abilityScores:{str:19,con:24},abilityModifiers:{str:2}}),{con:24});
  assert.equal(parse({abilityModifiers:{str:4,con:3}}),undefined);
});

test("BA4b · solo massimo, protezione contro la doppia applicazione, Aiuto e Annulla",async()=>{
  const {reset,token,meta,history}=await import("../test-support/sharedHpHarness.js");
  const {currentSceneEpoch}=await import("../src/sceneEpoch.js");
  const {applyPrimalMaximum}=await import("../src/classFeatureRuntime.js");
  const initiativeCard=sanitizeInitiativeCard({...endgame,barbarianScores:{str:20,con:18,champion:true,baseMax:180},
    abilityModifiers:{str:7,con:6,dex:2}});
  const aid={id:"aid",condition:"Aiuto",active:true,mechanics:{maxHp:{amount:5,raisesCurrent:true}}};
  await reset([token("a",{hp:93,hpMax:185,tempHp:8,attitude:"pc",initiativeCard,conditions:{instances:[aid]}})]);
  const values=()=>[meta("a").hp,meta("a").hpMax,meta("a").tempHp];
  await applyPrimalMaximum("a",225);
  assert.deepEqual(values(),[93,225,8]);
  await assert.rejects(applyPrimalMaximum("a",225));
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.deepEqual(values(),[93,185,8]);
  await assert.rejects(applyPrimalMaximum("a",220));
  meta("a").initiativeCard.characterBuild[0].level=19;
  await assert.rejects(applyPrimalMaximum("a",225));
});

test("BA7b2 · Anima Tempestosa del Mare concede nuoto anche senza Ira solo dal 6° livello",()=>{
  const path="barbaro-cammino-dell-araldo-della-tempesta",aura=path+"-aura-tempestosa",soul=path+"-anima-tempestosa";
  const swim=(level,choice="mare",include=true)=>{
    const card={...base,characterBuild:[{classId:"barbaro",level,subclassId:path}],classFeaturesConfigured:true,
      enabledClassFeatureIds:[aura,aura+"-"+choice,...(include?[soul]:[])]};
    return resolveItemMovementProfile({id:"herald",metadata:{[ID+"/meta"]:{initiativeCard:card}}},9,"swim");
  };
  assert.equal(swim(6).activeMode,"swim");
  assert.equal(swim(6).speedMeters,9);
  assert.equal(swim(5).activeMode,"walk");
  assert.equal(swim(6,"tundra").activeMode,"walk");
  assert.equal(swim(6,"mare",false).activeMode,"walk");
});

test("BA7c1 · Furia Divina conserva il tipo sulla scheda e ammette la vecchia scheda senza scelta",()=>{
  const card=sanitizeInitiativeCard({...base,zealotDamage:"necrotic"});
  assert.equal(card.zealotDamage,"necrotic");
  assert.equal(mergeInitiativeCardFields(card,{armorClass:22}).zealotDamage,"necrotic");
  assert.equal(mergeInitiativeCardFields(card,{zealotDamage:"radiant"}).zealotDamage,"radiant");
  assert.equal(mergeInitiativeCardFields(card,{zealotDamage:"acid"}).zealotDamage,"");
  assert.equal(Object.hasOwn(sanitizeInitiativeCard(base),"zealotDamage"),false);
});
