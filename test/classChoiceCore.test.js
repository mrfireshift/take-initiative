import test from "node:test";
import assert from "node:assert/strict";
import { classChoiceStatus } from "../src/classChoiceCore.js";
import { getAvailableClassFeatures } from "../src/classFeatureCatalog.js";

const pact = "warlock-dono-del-patto";
const inv = "warlock-suppliche-occulte";
function check(parent, level, choices = [], subclassId = "", spells = [], extra = []) {
  const characterBuild = [{ classId: parent.split("-")[0], level, subclassId }, { classId: "mago", level: 2 }];
  const ids = [...extra, ...choices.map(x => parent + "-" + x)];
  return classChoiceStatus({ characterBuild, enabledClassFeatureIds: ids, spellbook: { spellIds: spells } }).get(parent);
}

test("C1: il numero di suppliche usa il livello da warlock e comprende Xanathar", () => {
  assert.equal(check(inv, 1), undefined);
  for (const [level, limit] of [[2,2],[4,2],[5,3],[7,4],[9,5],[12,6],[15,7],[18,8]]) {
    assert.equal(check(inv, level).limit, limit);
  }
  assert.equal(check(inv, 2, ["vista-del-diavolo", "aspetto-della-luna"]).count, 2);
  assert.match(check(inv, 2).warnings.join(), /mancano 2/i);
  assert.match(check(inv, 2, ["vista-del-diavolo","armatura-delle-ombre","influenza-seducente"]).warnings.join(), /eccesso/i);
});

test("C1: patto e trucchetto cambiano i prerequisiti senza perdere le scelte", () => {
  const ids = ["deflagrazione-agonizzante", "libro-degli-antichi-segreti"];
  const wrong = check(inv, 2, ids, "", [], [pact+"-patto-del-tomo"]);
  assert.match(wrong.warnings.join(), /Deflagrazione occulta/);
  assert.match(wrong.warnings.join(), /Patto del Tomo/);
  assert.deepEqual(check(inv, 3, ids, "", ["eldritch-blast"], [pact+"-patto-del-tomo"]).warnings, []);
  assert.match(check(inv, 5, ["lama-assetata"], "", [], [pact+"-patto-del-tomo"]).warnings.join(), /Patto della Lama/);
  assert.match(check(inv, 3, ["dono-degli-imperituri"]).warnings.join(), /Patto della Catena/);
  assert.equal(check(pact, 3).limit, 1);
});

test("C1: le opzioni dello stregone e del guerriero seguono soglie diverse", () => {
  const styles = "guerriero-stile-di-combattimento";
  assert.equal(check(styles, 10).limit, 1);
  assert.equal(check(styles, 9, [], "guerriero-campione").limit, 1);
  assert.equal(check(styles, 10, [], "guerriero-campione").limit, 2);
  for (const [l,n] of [[3,3],[7,5],[10,7],[15,9]]) {
    assert.equal(check("guerriero-maestro-di-battaglia-manovre", l, [], "guerriero-maestro-di-battaglia").limit, n);
  }
  for (const [l,n] of [[3,2],[10,3],[17,4]]) assert.equal(check("stregone-metamagia", l).limit,n);
});

test("C1: gruppi indipendenti del totem e Sintonia sostituibile solo dal 6°", () => {
  const totem = "barbaro-cammino-del-combattente-totemico";
  for (const slug of ["spirito-totemico","aspetto-della-bestia","sintonia-totemica"]) {
    assert.equal(check(totem+"-"+slug,14,[],totem).limit,1);
  }
  const way = "monaco-via-dei-quattro-elementi";
  const disciplines = way+"-discipline-elementali";
  const picks = ["frusta-d-acqua","pugno-dei-quattro-tuoni"];
  assert.match(check(disciplines,3,picks,way).warnings.join(),/Sintonia Elementale/);
  assert.deepEqual(check(disciplines,6,[...picks,"gong-della-sommita"],way).warnings,[]);
  assert.equal(check(disciplines,17,[],way).limit,5);
  assert.equal(check("monaco-ki",3),undefined);
});

test("C1: con tutte le manovre selezionate il GM vede l'eccesso e conserva la selezione", () => {
  const characterBuild = [{classId:"guerriero",level:3,subclassId:"guerriero-maestro-di-battaglia"}];
  const parent = "guerriero-maestro-di-battaglia-manovre";
  const ids = getAvailableClassFeatures(characterBuild).filter(x=>x.parentFeatureId===parent).map(x=>x.id);
  const state = classChoiceStatus({characterBuild,enabledClassFeatureIds:ids}).get(parent);
  assert.equal(state.count,23);
  assert.equal(ids.length,23);
  assert.match(state.warnings.join(),/20/);
});

test("BA8 · le sei competenze di Tasha sono facoltative e dipendono dai livelli da Barbaro",async()=>{
  const {getEnabledClassFeatures}=await import("../src/classFeatureCatalog.js");
  const {primalSkills}=await import("../src/barbarianOptions.js");
  const parent="barbaro-primal-knowledge",pounce="barbaro-instinctive-pounce";
  const card={characterBuild:[{classId:"barbaro",level:3},{classId:"mago",level:2}],abilityModifiers:{str:4,wis:2},
    enabledClassFeatureIds:[parent,pounce,parent+"-atletica",parent+"-percezione"]};
  const selected=()=>getEnabledClassFeatures(card).filter(f=>f.id.startsWith(parent)||f.id===pounce).map(f=>f.id);
  assert.deepEqual(selected(),[]);
  assert.equal(check(parent,3),undefined);
  assert.equal(check(parent,2,[],"",[],[parent]),undefined);
  assert.equal(getAvailableClassFeatures(card.characterBuild).filter(f=>f.parentFeatureId===parent).length,6);
  card.classFeaturesConfigured=true;
  assert.equal(selected().length,2);
  assert.match(classChoiceStatus(card).get(parent).warnings.join(),/eccesso/);
  assert.deepEqual(primalSkills(card).map(s=>s.bonus),[7]);
  card.characterBuild[0].level=10;
  assert.equal(selected().length,4);
  assert.deepEqual(classChoiceStatus(card).get(parent).warnings,[]);
  assert.deepEqual(primalSkills(card).map(s=>s.bonus),[8,6]);
  assert.equal(primalSkills(card)[1].passive,16);
  card.enabledClassFeatureIds.shift();
  assert.deepEqual(selected(),[pounce]);
  assert.deepEqual(primalSkills(card),[]);
});
