import test from "node:test";
import assert from "node:assert/strict";
import { getClassFeatureDefinition, getEnabledClassFeatures, featBorrowedCandidates } from "../src/classFeatureCatalog.js";
import { classChoiceStatus } from "../src/classChoiceCore.js";
import { speciesSpellActionId, speciesSpellCast, planSpeciesSpellCost } from "../src/speciesInnateSpellCore.js";
import { arcanumLevels, INVOCATIONS, PACT } from "../src/warlockOptions.js";
import { spellSlotMaximums } from "../src/spellSlotCore.js";
import { featPluginLine } from "../src/featCatalog.js";

const adept = (slug, level=0, ability="wis") => ({
  characterBuild:[{classId:"mago",level:20-level},...(level?[{classId:"warlock",level}]:[])],
  classFeaturesConfigured:true, enabledClassFeatureIds:[], abilityModifiers:{int:5,wis:3,cha:1},
  feats:[{id:"adepto-occulto", ability, choice:{optionIds:[slug]}}],
});
import { adeptWarnings } from "../src/classChoiceCore.js";
import { pcAttackRidersForCard } from "../src/pcAttackRiderCatalog.js";
import { pcAttackActivationsForCard } from "../src/pcAttackActivationCatalog.js";
const actionId = slug => speciesSpellActionId("talento-adepto-occulto-"+slug);

test("W11 · prerequisiti e attacchi di Adepto senza doppioni", () => {
  const card = adept("deflagrazione-agonizzante");
  const warnings = () => adeptWarnings(card.feats[0],card);
  assert.match(warnings().join(" "),/warlock/i);
  assert.match(warnings().join(" "),/Deflagrazione occulta/);
  card.characterBuild = [{classId:"warlock",level:5}];
  card.spellbook = {spellIds:["eldritch-blast"]};
  assert.deepEqual(warnings(),[]);
  const id = INVOCATIONS+"-deflagrazione-agonizzante";
  assert.ok(pcAttackRidersForCard(card).some(r=>r.id===id));
  card.enabledClassFeatureIds = [id];
  assert.match(warnings().join(" "),/già/);
  assert.equal(pcAttackRidersForCard(card).filter(r=>r.id===id).length,1);
  assert.ok(pcAttackActivationsForCard(adept("deflagrazione-respingente",4)).some(a=>a.id===INVOCATIONS+"-deflagrazione-respingente"));
});
test("W11 · progressione del Patto, suppliche e Arcani da 1 a 20 anche in multiclasse", () => {
  for (let level=1;level<=20;level++) {
    for (const extra of level===20 ? [0] : [0,20-level]) {
      const characterBuild = [{classId:"warlock",level},...(extra ? [{classId:"mago",level:extra}] : [])];
      const choices = classChoiceStatus({characterBuild,enabledClassFeatureIds:[]});
      assert.equal(choices.get(INVOCATIONS)?.limit || 0,[0,2,2,2,3,3,4,4,5,5,5,6,6,6,7,7,7,8,8,8][level-1]);
      assert.equal(choices.get(PACT)?.limit || 0,Number(level>=3));
      const pact = spellSlotMaximums(characterBuild).pact;
      assert.equal(pact.level,Math.min(5,Math.ceil(level/2)));
      assert.equal(pact.count,level===1 ? 1 : level<11 ? 2 : level<17 ? 3 : 4);
      assert.deepEqual(arcanumLevels(characterBuild),[6,7,8,9].filter(n=>level>=n*2-1));
    }
  }
});

test("W11 · Adepto offre 54 scelte senza aggiungere una supplica di classe", () => {
  const options = featBorrowedCandidates("adepto-occulto");
  assert.equal(options.length,54);
  for (const {slug,featureId} of options) {
    const card = adept(slug,17);
    const borrowed = getEnabledClassFeatures(card).filter(f=>f.featOption);
    assert.deepEqual(borrowed.map(f=>f.id),[featureId]);
    assert.equal(classChoiceStatus(card).get(INVOCATIONS).count,0);
    const source = getClassFeatureDefinition(INVOCATIONS+"-"+slug);
    if (!source.innateSpell) continue;
    const cast = speciesSpellCast({card,actionId:actionId(slug)});
    assert.equal(cast?.spellId,source.innateSpell.spellId,slug);
    assert.deepEqual(cast.feature.resourceCosts,source.resourceCosts);
    assert.equal(cast.dc,17);
    assert.equal(speciesSpellCast({card:{...card,feats:[]},actionId:actionId(slug)}),null);
  }
});

test("W11 · Adepto senza Patto, caratteristica propria e nessun +1", () => {
  const slug = "armatura-delle-ombre";
  for (const [ability,dc] of [["int",19],["wis",17],["cha",15],["",null]]) {
    const card = adept(slug,0,ability);
    const cast = speciesSpellCast({card,actionId:actionId(slug)});
    assert.equal(cast?.spellId,"mage-armor");
    assert.equal(cast.dc,dc);
    assert.equal(cast.self,true);
    assert.equal(cast.uses,null);
    assert.doesNotMatch(featPluginLine(getClassFeatureDefinition("talento-adepto-occulto"),card),/\+1/);
  }
});

test("W11 · Adepto con Fardello Mentale non converte gli slot del mago", () => {
  const slug = "fardello-mentale";
  for (const level of [0,1,5,12]) {
    const card = adept(slug,level);
    const cast = speciesSpellCast({card,actionId:actionId(slug)});
    assert.ok(cast?.uses);
    const cost = planSpeciesSpellCost({cast,sourceId:"w",card});
    assert.equal(cost.exhausted,level<5);
    if (level>=5) {
      const resources = {[cast.uses.pool.id]:{current:0,maximum:1}};
      const spent = speciesSpellCast({card,actionId:actionId(slug),resources});
      assert.equal(planSpeciesSpellCost({cast:spent,sourceId:"w",card,resources}).exhausted,true);
    }
  }
});
