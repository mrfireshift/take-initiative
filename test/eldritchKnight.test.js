import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { sanitizeQuickActions } from "../src/quickActionsCore.js";
import { getClassFeatureDefinition } from "../src/classFeatureCatalog.js";
import { pcAttackFeatureForm,pcAttackFeatureRequest } from "../src/pcAttackFeatureFormCore.js";
import { getSpellDefinition } from "../src/spells-srd.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {wizardOptions,thirdCasterStatus}=await import("../src/thirdCaster.js");
test.after(cleanup);
const knight="guerriero-cavaliere-mistico", rogue="ladro-mistificatore-arcano";
const bond=knight+"-arma-vincolata";
const sword=id=>({id,kind:"attack",targetMode:"selection",label:"Spada "+id,range:"melee",bondedWeapon:true,
  components:[{id:"c1",type:"slashing",formula:"1d8+4"}]});
const card=(level=3,subclassId=knight)=>({characterBuild:[{classId:subclassId.split("-")[0],subclassId,level}],
  enabledClassFeatureIds:[subclassId+"-incantesimi",bond],classFeaturesConfigured:true,quickActions:[sword("one"),sword("two")]});
const turn={order:["f","t"],current:0,round:2};
async function scene(profile=card(),overrides={}) {
  await reset([token("f",{initiativeCard:profile,inInitiative:true,attitude:"pc",...overrides}),token("t",{attitude:"enemy",inInitiative:true})]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("G5a · progressione del terzo d’incantatore e scelte di scuola libera",()=>{
  assert.equal(new Set(wizardOptions).size,196);
  for(const id of wizardOptions) assert.ok(getSpellDefinition(id)?.level<=4,id);
  const known=[3,4,4,4,5,6,6,7,8,8,9,10,10,11,11,11,12,13];
  for (const subclass of [knight,rogue]) for(let level=3;level<=20;level++) {
    const [row]=thirdCasterStatus(card(level,subclass));
    assert.deepEqual([row.spells,row.cantrips,row.open,row.maximum],[known[level-3],(subclass===rogue?3:2)+(level>=10?1:0),
      [3,8,14,20].filter(n=>n<=level).length,level>=19?4:level>=13?3:level>=7?2:1]);
  }
  assert.deepEqual(thirdCasterStatus(card(2)),[]);
  assert.deepEqual(thirdCasterStatus({...card(),enabledClassFeatureIds:[]}),[]);
});
test("G5a · lista del Mago, Invocazione distinta da Evocazione, livello proprio anche multiclasse",()=>{
  const read=(profile,spellIds,manualIds=[])=>thirdCasterStatus({...profile,spellbook:{spellIds,manualIds}})[0];
  const row=read(card(),["shield","phb2014-globo-cromatico","find-familiar","fire-bolt","light","cure-wounds"],["cure-wounds"]);
  assert.deepEqual([row.spellCount,row.cantripCount,row.other,row.warnings.length],[3,2,1,0]);
  const extra=read(card(7),["tasha-miscela-caustica-di-tasha","xanathar-assorbire-elementi","xanathar-coltello-di-ghiaccio","fog-cloud"]);
  assert.equal(extra.other,2);
  assert.match(extra.warnings.join(),/scuola/);
  const multi=read({...card(),characterBuild:[...card().characterBuild,{classId:"mago",level:5}]},["fireball","cure-wounds"]);
  assert.match(multi.warnings.join(),/condiviso/i);
  assert.match(multi.warnings.join(),/livello/);
  assert.match(multi.warnings.join(),/lista/);
  assert.match(read(card(4,rogue),["light"]).warnings.join(),/Mano Magica/i);
  assert.equal(read(card(3,rogue),["mage-hand","light","message","sleep","silent-image","shield"]).warnings.length,0);
});
test("G5a · due vincoli, richiamo sul proprio turno, conservazione del patto e Annulla",async()=>{
  const actions=sanitizeQuickActions([{...sword("one"),pactWeapon:true},sword("two"),sword("three"),{...sword("pugno"),monkWeapon:"unarmed"}]);
  assert.deepEqual(actions.filter(a=>a.bondedWeapon).map(a=>a.id),["one","two"]);
  assert.equal(actions[0].pactWeapon,true);
  assert.ok(!sanitizeQuickActions([{...sword("x"),monkWeapon:"unarmed"}])[0].bondedWeapon);
  const feature=getClassFeatureDefinition(bond),form=pcAttackFeatureForm(feature,{},card());
  assert.deepEqual(form.fields[0].options.map(o=>o.value),["one","two"]);
  const use=weaponId=>activateClassFeature({sourceId:"f",featureId:bond,weaponId});
  await scene();
  await assert.rejects(use("missing"),/vincolata/);
  const request=pcAttackFeatureRequest(feature,form,{weaponId:"two"},{sourceId:"f"});
  await activateClassFeature(request.params);
  assert.equal(meta("f").pcAttackState.monkTurn.bondedWeaponId,"two");
  await assert.rejects(use("one"),/bonus/);
  await undo();
  assert.ok(!meta("f").pcAttackState?.monkTurn?.bonus);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":{...turn,current:1}});
  await assert.rejects(use("one"),/turno/);
});
