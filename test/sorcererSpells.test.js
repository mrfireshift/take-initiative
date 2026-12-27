import test from "node:test";
import assert from "node:assert/strict";
import {getAvailableClassFeatures,getEnabledClassFeatures} from "../src/classFeatureCatalog.js";
import {getSpellDefinition} from "../src/spells-srd.js";
import {sorcererSpells,sorcererSpellStatus} from "../src/sorcererSpells.js";
import {EXTRA_SORCERER,extraSorcererSpells,SORCERER_VERSATILITY} from "../src/sorcererOptions.js";
const profile=(level,spellIds=[],subclassId="")=>({
  characterBuild:[{classId:"stregone",level,subclassId}],spellbook:{spellIds},
});
const withExtra=pc=>({...pc,classFeaturesConfigured:true,enabledClassFeatureIds:["stregone-incantesimi",EXTRA_SORCERER]});

test("ST1 · lista PHB e Xanathar, soglie e due opzioni indipendenti",()=>{
  assert.equal(new Set([...sorcererSpells,...extraSorcererSpells]).size,205);
  for(const id of [...sorcererSpells,...extraSorcererSpells])assert.equal(getSpellDefinition(id)?.id,id);
  assert.equal(sorcererSpells.filter(id=>id.startsWith("xanathar-")).length,55);
  for(let level=1;level<=20;level++){
    const pc=profile(level),row=sorcererSpellStatus(pc);
    const expected=level<=11?level+1:Math.min(15,Math.ceil(level/2)+6);
    assert.deepEqual([row.limit,row.maximum,row.cantripLimit],[expected,Math.min(9,Math.ceil(level/2)),level>=10?6:level>=4?5:4]);
    assert.equal(row.choices.length,[49,83,111,126,144,160,171,177,184][row.maximum-1]);
    assert.deepEqual(row.choices.filter(id=>extraSorcererSpells.includes(id)),[]);
    const more=sorcererSpellStatus(withExtra(pc));
    assert.deepEqual(more.choices.filter(id=>extraSorcererSpells.includes(id)),
      extraSorcererSpells.filter(id=>getSpellDefinition(id).level<=row.maximum));
    assert.equal(getAvailableClassFeatures(pc.characterBuild).some(f=>f.id===SORCERER_VERSATILITY),level>=4);
    assert.ok(!getEnabledClassFeatures(withExtra(pc)).some(f=>f.id===SORCERER_VERSATILITY));
  }
});
test("ST1 · avvisi senza cancellare il libro, separazione di trucchetti e incantesimi conosciuti",()=>{
  const pc=profile(1,["shield","magic-missile","fireball","grease","fire-bolt","light","message","mage-hand","chill-touch"]);
  const before=JSON.stringify(pc);
  const row=sorcererSpellStatus(pc);
  assert.deepEqual([row.count,row.cantrips,row.tooHigh,row.outside],[4,5,["fireball"],["grease"]]);
  assert.equal(row.warnings.length,4);
  assert.deepEqual(sorcererSpellStatus(withExtra(pc)).outside,[]);
  assert.equal(JSON.stringify(pc),before);
});
test("ST1 · concessioni, incantesimi manuali e multiclasse",()=>{
  const pc=profile(3,["shield","detect-magic","wish","healing-word"],"stregone-mente-aberrante");
  pc.characterBuild.push({classId:"mago",level:17});
  pc.spellbook.classBySpell={shield:"stregone",wish:"mago","healing-word":"stregone"};
  pc.spellbook.manualIds=["healing-word"];
  const row=sorcererSpellStatus(pc);
  assert.deepEqual([row.count,row.cantrips,row.warnings],[1,0,[]]);
  assert.ok(row.choices.includes("misty-step"));
  for(const id of ["shield","detect-magic","fireball","detect-thoughts","tasha-scheggia-della-mente"])
    assert.ok(!row.choices.includes(id),id);
  assert.equal(sorcererSpellStatus({characterBuild:[{classId:"mago",level:20}]}),null);
  assert.equal(sorcererSpellStatus({...pc,classFeaturesConfigured:true,enabledClassFeatureIds:[EXTRA_SORCERER]}),null);
});
