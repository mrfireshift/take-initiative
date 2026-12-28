import test from "node:test";
import assert from "node:assert/strict";
import {getSpellDefinition} from "../src/spells-srd.js";
import {castDamageType,spellPanelDamageTypes} from "../src/spellDamageDefenseCore.js";
import {wizardBookDamageOptions} from "../src/wizardBookDamage.js";
import {AWAKENED_BOOK} from "../src/wizardScribe.js";

const card=(...spellIds)=>({
  characterBuild:[{classId:"mago",subclassId:"mago-ordine-degli-scribi",level:9}],
  classFeaturesConfigured:true,enabledClassFeatureIds:[AWAKENED_BOOK],
  spellbook:{spellIds},
});
const options=(pc,id="fireball",level=3)=>wizardBookDamageOptions(pc,getSpellDefinition(id),level);

test("MG9b · il libro considera anche formule non preparate e il livello dello slot effettivo",()=>{
  const pc=card("fireball","lightning-bolt","blight","burning-hands");
  pc.spellbook.unpreparedIds=["lightning-bolt","blight"];
  const [lightning]=options(pc);
  assert.equal(lightning.label,"Fulmine");
  assert.deepEqual(spellPanelDamageTypes("fireball",null,lightning.transmutedType),["lightning"]);
  const [necrotic]=options(pc,"fireball",4);
  assert.deepEqual(spellPanelDamageTypes("fireball",null,necrotic.transmutedType),["necrotic"]);
  assert.deepEqual(spellPanelDamageTypes("fireball"),["fire"]);
  assert.deepEqual(options(pc,"fireball",null),[]);
  assert.deepEqual(options(pc,"fireball",1),[]);
  assert.deepEqual(options(pc,"fireball",5),[]);
});
test("MG9b · tipi menzionati, nessun duplicato, Metamagia invariata",()=>{
  const pc=card("thunderwave","magic-missile","xanathar-assorbire-elementi","phb2014-globo-cromatico");
  const offers=options(pc,"thunderwave",1);
  assert.deepEqual(offers.map(o=>o.transmutedType.bookTo).sort(),["acid","cold","fire","force","lightning","poison"]);
  assert.equal(castDamageType("thunder",offers[0].transmutedType),"force");
  assert.equal(castDamageType("fire",offers[0].transmutedType),"fire");
  assert.equal(castDamageType("thunder","force"),"thunder");
  assert.equal(castDamageType("thunder","fire"),"fire");
});
test("MG9b · la fonte deve essere certa per entrambe le formule, il libro attivo",()=>{
  const pc=card("fireball","lightning-bolt");
  assert.deepEqual(options({...pc,enabledClassFeatureIds:[]}),[]);
  assert.deepEqual(options(card("lightning-bolt")),[]);
  pc.spellbook.manualIds=["lightning-bolt"];
  assert.deepEqual(options(pc),[]);
  delete pc.spellbook.manualIds;
  pc.characterBuild.push({classId:"stregone",level:6});
  assert.deepEqual(options(pc),[]);
  pc.spellbook.classBySpell={fireball:"mago","lightning-bolt":"stregone"};
  assert.deepEqual(options(pc),[]);
  pc.spellbook.classBySpell["lightning-bolt"]="mago";
  assert.equal(options(pc).length,1);
});
test("MG9b · niente cambio parziale per danni misti, zone o trucchetti",()=>{
  const pc=card("ice-storm","wall-of-fire","blight","ray-of-frost","fireball");
  for (const id of ["ice-storm","wall-of-fire","ray-of-frost"]) assert.deepEqual(options(pc,id,4),[]);
});
