import test from "node:test";
import assert from "node:assert/strict";
import { CLASS_FEATURES, getClassFeatureDefinition, classFeatureIsReferenceOnly, buildClassFeatureQuickActions } from "../src/classFeatureCatalog.js";
import { planClassFeatureResourceAdjustment, planClassFeatureResourceReset } from "../src/classFeatureCore.js";
import { getSpellDefinition } from "../src/spells-srd.js";
import { planSpeciesSpellCost, speciesSpellCast, speciesSpellActionId, speciesSpellOpenRequest } from "../src/speciesInnateSpellCore.js";

const prefix = "warlock-suppliche-occulte-";
const book = (id, level = 9) => ({ characterBuild: [{classId:"warlock", level},{classId:"mago",level:2}],
  classFeaturesConfigured:true, enabledClassFeatureIds:[id], abilityModifiers:{cha:4} });
function example(slug, resources = {}, level = 9) {
  const id = prefix + slug, card = book(id, level);
  const cast = speciesSpellCast({actionId:speciesSpellActionId(id), card, resources});
  const spend = (phase="cast") => planSpeciesSpellCost({cast,sourceId:"w", card, resources, phase});
  return {cast, spend, card};
}

test("24 suppliche lanciano dal catalogo al giusto livello, 7 spendono anche lo slot del Patto", () => {
  const rows = CLASS_FEATURES.filter(f=>f.id.startsWith(prefix) && f.innateSpell);
  assert.equal(rows.length,24);
  assert.equal(rows.filter(f=>f.source==="phb2014").length,19);
  assert.equal(rows.filter(f=>f.innateSpell.pact).length,7);
  assert.equal(rows.filter(f=>f.resourceCosts?.length).length,10);
  for (const f of rows) {
    const actions = buildClassFeatureQuickActions(book(f.id, 18));
    assert.ok(actions.some(action => action.featureId === f.id), f.id);
    assert.equal(getSpellDefinition(f.innateSpell.spellId)?.level,f.innateSpell.slotLevel,f.id);
    assert.equal(classFeatureIsReferenceOnly(f),false,f.id);
    const {cast} = example(f.id.slice(prefix.length),{},18);
    assert.equal(cast?.ability,"cha",f.id);
    if (f.resourceCosts.length) {
      assert.equal(cast.uses.maximum,1);
      assert.deepEqual(cast.uses.pool.refresh.map(x=>x.event),["riposo_lungo"]);
    }
  }
});

test("Armatura delle Ombre è a volontà su di sé. Schiavitù Immortale spende un uso senza slot", () => {
  const {cast,spend,card} = example("armatura-delle-ombre");
  const request = speciesSpellOpenRequest(cast.feature,"w",card);
  assert.equal(request.spellId,"mage-armor");
  assert.deepEqual(request.targetIds,["w"]);
  assert.equal(request.slotSource,"none");
  assert.equal(spend().slotLevel,1);
  assert.equal(spend().operation,null);
  assert.equal(cast.dc,16);
  const undead = example("schiavitu-immortale");
  assert.equal(undead.cast.spellId,"animate-dead");
  assert.equal(undead.spend().operation.adjustment.delta,-1);
  assert.ok(!undead.spend().slotOperation);
  assert.equal(undead.spend().slotLevel,3);
  assert.equal(example("schiavitu-immortale",{},4).cast,null);
  assert.equal(speciesSpellCast({actionId:request.quickActionId,card,spellId:"fireball"}),null);
});

test("Fardello Mentale al 9° spende il Patto di 5° e l'uso insieme, mai a metà", () => {
  const slug="fardello-mentale";
  const {card,cast,spend} = example(slug);
  assert.equal(cast.spellId,"slow");
  assert.equal(speciesSpellOpenRequest(cast.feature,"w",card).slotLevel,5);
  for (const phase of ["cast","prepare"]) {
    const cost=spend(phase);
    assert.equal(cost.slotLevel,5);
    assert.equal(cost.operation.pool.id,cast.uses.pool.id);
    assert.equal(cost.slotOperation.pool.id,"spell-slot-pact");
    assert.equal(cost.slotOperation.adjustment.delta,-1);
  }
  assert.equal(spend("resolve").operation,null);
  assert.ok(!spend("resolve").slotOperation);
  for (const pool of [cast.uses.pool.id,"spell-slot-pact"]) {
    const cost=example(slug,{[pool]:{current:0}}).spend();
    assert.equal(cost.exhausted,true,pool);
    assert.ok(!cost.operation && !cost.slotOperation);
  }
});

test("Catene di Carceri e Scrittura Lontana espongono i limiti manuali sul bersaglio", () => {
  assert.match(getClassFeatureDefinition(prefix+"catene-di-carceri").innateSpell.note,/bersaglio/);
  assert.match(getClassFeatureDefinition(prefix+"scrittura-lontana").innateSpell.note,/pagina/);
});

test("Dopo il riposo breve lo slot torna, l'uso della supplica aspetta il riposo lungo", () => {
  const { spend, card } = example("fardello-mentale");
  const { operation, slotOperation } = spend();
  let state = null;
  const pools = new Map();
  for (const op of [operation, slotOperation]) {
    state = planClassFeatureResourceAdjustment(state, op.pool, op.characterBuild, op.adjustment).state;
    pools.set(op.pool.id, op.pool);
  }
  const rest = event => {
    const ids = [...pools.values()].filter(p => p.refresh.some(r => r.event === event)).map(p => p.id);
    state = planClassFeatureResourceReset(state, pools, card.characterBuild, ids).state;
  };
  assert.equal(state.resources["spell-slot-pact"].current, 1);
  rest("riposo_breve");
  assert.equal(state.resources["spell-slot-pact"].current, 2);
  assert.equal(example("fardello-mentale", state.resources).spend().exhausted, true);
  rest("riposo_lungo");
  assert.equal(example("fardello-mentale", state.resources).spend().exhausted, false);
});
