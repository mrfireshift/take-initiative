import test from "node:test";
import assert from "node:assert/strict";
import { pcAttackWeaponCantripIds } from "../src/pcAttackCore.js";
import { getSpellDefinition } from "../src/spells-srd.js";
import {getAvailableClassFeatures,getEnabledClassFeatures} from "../src/classFeatureCatalog.js";
import {optionalBardFeatures,EXTRA_BARD,extraBardSpells} from "../src/bardOptions.js";
import {knownBardSpell} from "../src/bardSpells.js";
import { bardSpells } from "../src/bardSpellIds.js";
import { activeBardBook, bardSpellStatus } from "../src/bardSpells.js";
import { sanitizeSpellbook } from "../src/spellbookCore.js";
import { spellbookGroupsForProfile,spellbookPreparation,spellbookRitualCastable,spellbookSpell,spellbookTrackerQuickActions } from "../src/spellbookCatalog.js";
import { parseCharacterSheetImport,mergeImportedSpellbook } from "../src/characterSheetImportCore.js";
const lore="bardo-collegio-della-sapienza";
const pc=(level,spellbook={},other=null,subclassId=lore)=>({
  characterBuild:[{classId:"bardo",level,subclassId},...(other?[{classId:other,level:20-level}]:[])],
  spellbook,abilityModifiers:{int:3,cha:3},
});
const book=secrets=>({spellIds:Object.keys(secrets),bardSecrets:secrets,
  classBySpell:Object.fromEntries(Object.keys(secrets).map(id=>[id,"bardo"]))});
const spells=profile=>spellbookGroupsForProfile(profile).flatMap(g=>g.spells);

test("BD2 · lista PHB e Xanathar, soglie e limiti della classe",()=>{
  assert.equal(new Set(bardSpells).size,132);
  for (const id of bardSpells) assert.ok(spellbookSpell(id).launchable,id);
  const known={spellIds:["light","message","mage-hand","bane","cure-wounds","alarm","sleep","shatter"]};
  const status=bardSpellStatus(pc(1,known));
  assert.equal(status.count,5);
  assert.equal(status.cantrips,3);
  assert.equal(status.warnings.length,4);
  assert.equal(bardSpellStatus(pc(4,known)).warnings.length,1);
  assert.equal(bardSpellStatus(pc(1,known,"mago")).count,0);
  assert.equal(bardSpellStatus({characterBuild:[{classId:"mago",level:20}]}),null);
});

test("BD8a · tre opzioni indipendenti, soglie da Bardo e nessuna attivazione implicita",()=>{
  for (const [i,f] of optionalBardFeatures.entries()){
    const minimum=[1,2,4][i];
    assert.equal(f.minimumLevel,minimum);
    const card=pc(minimum,{},"guerriero");
    assert.ok(getAvailableClassFeatures(card.characterBuild).some(x=>x.id===f.id));
    assert.ok(!getEnabledClassFeatures(card).some(x=>x.id===f.id));
    card.classFeaturesConfigured=true;
    card.enabledClassFeatureIds=[f.id];
    assert.deepEqual(getEnabledClassFeatures(card).filter(x=>optionalBardFeatures.some(y=>y.id===x.id)).map(x=>x.id),[f.id]);
    if(minimum===1) card.characterBuild.shift();
    else card.characterBuild[0].level--;
    assert.ok(!getEnabledClassFeatures(card).some(x=>x.id===f.id));
  }
});

test("BD8a · 15 estensioni della lista, senza apprendere magie o usare Segreti",()=>{
  assert.equal(new Set(extraBardSpells).size,15);
  assert.deepEqual(extraBardSpells.map(id=>getSpellDefinition(id)?.level),[1,1,2,2,2,3,3,3,4,5,6,7,7,8,9]);
  const card=pc(20,{spellIds:extraBardSpells});
  assert.match(bardSpellStatus(card).summary,/Fuori lista/);
  assert.ok(!knownBardSpell(card,"command"));
  card.classFeaturesConfigured=true;
  card.enabledClassFeatureIds=["bardo-incantesimi",EXTRA_BARD];
  assert.equal(bardSpellStatus(card).summary,"");
  assert.equal(bardSpellStatus(card).count,15);
  assert.ok(knownBardSpell(card,"command"));
  card.spellbook={spellIds:["aid"]};
  assert.ok(!knownBardSpell(card,"command"));
  card.characterBuild[0].level=1;
  assert.match(bardSpellStatus(card).summary,/Oltre il livello/);
});

test("BD2 · Sapienza e Segreti usano il livello di acquisizione anche con slot multiclasse",()=>{
  const tiers=[6,10,14,18];
  for(let n=1;n<=20;n++){
    const status=bardSpellStatus(pc(n,{},n<20?"mago":null));
    assert.deepEqual(status.tiers,tiers.filter(l=>l<=n));
    for(let i=0;i<=9;i++) assert.deepEqual(status.options({level:i}),tiers.filter(l=>l<=n && i<=l/2));
  }
  const picked=book({alarm:6,fireball:6,light:10,"wall-of-force":10});
  const status=bardSpellStatus(pc(10,picked,"mago"));
  assert.equal(status.count,2);
  assert.equal(status.cantrips,0);
  assert.deepEqual(status.options({level:0}),[]);
  assert.deepEqual(status.options(spellbookSpell("alarm")),[6]);
  assert.equal(status.warnings.length,0);
  assert.deepEqual(activeBardBook(pc(10,picked,null,"bardo-collegio-del-valore")).spellIds,["light","wall-of-force"]);
  assert.deepEqual(activeBardBook(pc(9,picked)).spellIds,["alarm","fireball"]);
  assert.deepEqual(activeBardBook(pc(10,picked)).spellIds,picked.spellIds);
});

test("BD2 · import, libro misto, rituali noti e nessuna preparazione da Mago",()=>{
  const data={spells:[{id:"alarm",classId:"bardo",bardSecretLevel:6,prepared:false},{id:"detect-magic",classId:"mago"}]};
  const imported=parseCharacterSheetImport(JSON.stringify(data)).sections.spells;
  for (const mode of ["add","replace"]) {
    const merged=mergeImportedSpellbook(imported,{spellIds:["alarm","detect-magic"]},mode);
    assert.deepEqual(merged.bardSecrets,{alarm:6});
    const profile=pc(6,merged,"mago");
    assert.equal(spellbookPreparation(profile).prepared,1);
    const ritual=spells(profile).find(s=>s.id==="alarm");
    assert.ok(ritual.known && ritual.prepared && spellbookRitualCastable(profile,ritual));
    assert.equal(sanitizeSpellbook({...merged,spellIds:[]}).bardSecrets,undefined);
    assert.equal(sanitizeSpellbook({...merged,classBySpell:{alarm:"mago"}}).bardSecrets,undefined);
  }
  const mixed=pc(6,{spellIds:["alarm","detect-magic"],classBySpell:{alarm:"stregone"}},"stregone");
  for (const s of spells(mixed)) assert.equal(spellbookRitualCastable(mixed,s),false);
  assert.equal(spellbookRitualCastable(pc(3),{...spellbookSpell("alarm"),granted:"Talento"}),false);
});

test("BD2 · un terzo segreto, uno troppo alto o una scelta sospesa restano correggibili, fuori dal lancio",()=>{
  const picked=book({alarm:6,fireball:6,"magic-missile":6,wish:10});
  const profile=pc(10,picked);
  assert.equal(bardSpellStatus(profile).warnings.length,2);
  assert.deepEqual(spells(profile).map(s=>s.id),["alarm","fireball"]);
  assert.equal(spellbookTrackerQuickActions(profile).length,2);
  assert.equal(spells(pc(5,picked)).length,0);
  assert.equal(picked.spellIds.length,4);
});

test("BD2 · il trucchetto appreso con la Sapienza è disponibile con la spada solo finché attivo",()=>{
  const sword={id:"sword",label:"Spada",kind:"attack",range:"melee",components:[{type:"slashing",formula:"1d8"}]};
  const blade="tasha-lama-roboante";
  const picked=book({[blade]:6});
  assert.deepEqual(pcAttackWeaponCantripIds(sword,pc(6,picked)),[blade]);
  assert.deepEqual(pcAttackWeaponCantripIds(sword,pc(5,picked)),[]);
});
