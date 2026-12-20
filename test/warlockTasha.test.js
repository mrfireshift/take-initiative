import test from "node:test";
import assert from "node:assert/strict";
import { getSpellDefinition } from "../src/spells-srd.js";
import {
  getClassFeatureDefinition, getEnabledClassFeatures, getAvailableClassFeatures,
  CLASS_FEATURE_RESOURCE_POOL_BY_ID, featBorrowedCandidates
} from "../src/classFeatureCatalog.js";
import { classChoiceStatus } from "../src/classChoiceCore.js";
import { resolveClassFeatureResourceMaximum } from "../src/classFeatureCore.js";
import { subclassSuggestedSpells, subclassGrantedSpells } from "../src/subclassSpellsCatalog.js";
import { concentrationSaveHint } from "../src/concentrationSaveReminderCore.js";

const inv = "warlock-suppliche-occulte";
const pact = "warlock-dono-del-patto";
const talisman = pact+"-patto-del-talismano";
const profile = (level, ids, subclassId="") => ({ characterBuild:[{classId:"warlock",level,subclassId}],
  classFeaturesConfigured:true, enabledClassFeatureIds:ids });

test("Tasha: otto suppliche e il talismano sono opzionali, il patto resta esclusivo", () => {
  const base = profile(20, []);
  const available = getAvailableClassFeatures(base.characterBuild);
  assert.equal(available.filter(f=>f.parentFeatureId===inv&&f.source==="tasha").length,8);
  assert.equal(featBorrowedCandidates("adepto-occulto").length,54);
  assert.ok(!getEnabledClassFeatures({characterBuild:base.characterBuild}).some(f=>f.source==="tasha"));
  assert.equal(getEnabledClassFeatures(profile(2,[talisman])).length,0);
  assert.equal(getEnabledClassFeatures(profile(3,[talisman]))[0].name,"Patto del Talismano");
  assert.equal(getEnabledClassFeatures(profile(3,[talisman,pact+"-patto-della-lama"])).length,1);
  assert.equal(getEnabledClassFeatures(profile(3,["warlock-versatilita-occulta"])).length,0);
  assert.equal(getEnabledClassFeatures(profile(4,["warlock-versatilita-occulta"])).length,1);
});

test("Tasha: prerequisiti e riserve del talismano sono distinti, contano la competenza totale", () => {
  const selections = ["castigo-del-talismano","legame-del-talismano","protezione-del-talismano"].map(x=>inv+"-"+x);
  const warning = ids => classChoiceStatus(profile(12,ids)).get(inv).warnings.filter(x=>x.includes("Patto del Talismano"));
  assert.equal(warning(selections).length,3);
  assert.deepEqual(warning([talisman,...selections]),[]);
  const pools = [talisman, ...selections.slice(1)].map(id=>getClassFeatureDefinition(id).resourceCosts[0].poolId);
  assert.equal(new Set(pools).size,3);
  for (const id of pools) {
    const pool = CLASS_FEATURE_RESOURCE_POOL_BY_ID.get(id);
    assert.equal(resolveClassFeatureResourceMaximum(pool,[{classId:"warlock",level:12},{classId:"mago",level:1}]).maximum,5);
    assert.deepEqual(pool.refresh.map(x=>x.event),["riposo_lungo"]);
  }
  assert.equal(getEnabledClassFeatures(profile(6,selections)).length,1);
  assert.equal(getEnabledClassFeatures(profile(7,selections)).length,2);
  assert.equal(getEnabledClassFeatures(profile(11,selections)).length,2);
});

test("Tasha: lista facoltativa, soglie del Patto e degli Arcani, magie suggerite senza prepararle", () => {
  const optional="warlock-incantesimi-aggiuntivi";
  assert.deepEqual(subclassSuggestedSpells(profile(20,[])),[]);
  for (const [level,count] of [[1,5],[5,10],[7,11],[9,14],[11,16],[13,17],[17,20]]) {
    const p = profile(level,[optional]);
    const spells = subclassSuggestedSpells(p);
    assert.equal(spells.length,count);
    assert.ok(spells.every(s=>getSpellDefinition(s.spellId)));
    assert.deepEqual(subclassGrantedSpells(p),[]);
    if (level===5) assert.ok(spells.some(s=>s.spellId==="tasha-evoca-folletto"));
  }
});

test("Il Genio suggerisce solo la colonna scelta e sblocca Desiderio al 17°", () => {
  const genie = "warlock-il-genio";
  for (const [kind,id] of [["dao","sanctuary"],["djinni","thunderwave"],["efreeti","burning-hands"],["marid","fog-cloud"]]) {
    const list = l => subclassSuggestedSpells(profile(l,[genie+"-lista-degli-incantesimi-espansa-"+kind],genie)).map(s=>s.spellId);
    assert.equal(list(1).length,2);
    assert.ok(list(1).includes(id));
    assert.equal(list(9).length,10);
    assert.ok(!list(16).includes("wish"));
    assert.ok(list(17).includes("wish"));
  }
});

test("Mente Occulta dà vantaggio anche senza Incantatore da Guerra e non si cumula", () => {
  const hint = concentrationSaveHint({eldritchMind:true});
  assert.equal(hint.roll,"vantaggio");
  assert.match(hint.reason,/Mente Occulta/);
  assert.match(concentrationSaveHint({eldritchMind:true,advantage:true,disadvantage:true}).roll,/annullati/);
});
