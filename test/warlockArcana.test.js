import test from "node:test";
import assert from "node:assert/strict";
import { getClassFeatureDefinition, getEnabledClassFeatures, CLASS_FEATURE_RESOURCE_POOL_BY_ID as pools } from "../src/classFeatureCatalog.js";
import { planClassFeatureResourceAdjustment, classFeatureResourceEntries } from "../src/classFeatureCore.js";
import { planClassFeatureStateMutations } from "../src/classFeatureStateMutationCore.js";
import { eldritchMasterOperations } from "../src/warlockOptions.js";
import { planSpeciesSpellCost, speciesSpellCast, speciesSpellActionId, speciesSpellOpenRequest } from "../src/speciesInnateSpellCore.js";

const arcana = "warlock-arcanum-mistico";
const master = "warlock-maestro-dell-occulto";
const spells = ["circle-of-death","finger-of-death","demiplane","true-polymorph"];
const card = (level=17) => ({ characterBuild:[{classId:"warlock",level}], spellbook:{spellIds:spells},
  classFeaturesConfigured:true, enabledClassFeatureIds:[arcana,master] });

test("Gli Arcani compaiono uno per livello da Warlock 11/13/15/17", () => {
  for (const [level,count] of [[10,0],[11,1],[12,1],[13,2],[15,3],[17,4],[20,4]]) {
    const profile=card(level);
    const entries=classFeatureResourceEntries(null,getEnabledClassFeatures(profile),pools,profile.characterBuild);
    const individual=entries.filter(e=>e.pool.id.startsWith(arcana+"-livello-"));
    assert.equal(individual.length,count);
    assert.ok(individual.every(e=>e.maximum===1 && e.pool.refresh[0].event==="riposo_lungo"));
    for (const [i,spellId] of spells.entries()) {
      const cast=speciesSpellCast({actionId:speciesSpellActionId(arcana),card:profile,spellId});
      assert.equal(cast?.slotLevel,i<count ? i+6 : undefined,spellId);
      if (cast) assert.equal(speciesSpellOpenRequest(cast.feature,"w",profile).slotSource,"none");
    }
  }
});

test("Al 17° l'Arcano di 6° non consuma il 7°, non si ripete e non spende slot", () => {
  const profile=card();
  let state=null;
  const spend = spellId => {
    const cast=speciesSpellCast({actionId:speciesSpellActionId(arcana),card:profile,spellId,resources:state?.resources});
    assert.ok(cast,spellId);
    return planSpeciesSpellCost({cast,sourceId:"w",card:profile,resources:state?.resources});
  };
  for (const [i,spellId] of spells.entries()) {
    const cost=spend(spellId);
    assert.equal(cost.exhausted,false);
    for(const op of [cost.operation,cost.counterOperation]) {
      assert.ok(op.pool.id.startsWith(arcana));
      state=planClassFeatureResourceAdjustment(state,op.pool,profile.characterBuild,op.adjustment).state;
    }
    assert.equal(state.resources[arcana+"-usi"].current,3-i);
    assert.equal(spend(spellId).exhausted,true);
  }
  state={resources:{[arcana+"-usi"]:{current:0,maximum:4}}};
  assert.equal(spend(spells[2]).exhausted,true,"il vecchio totale speso resta vincolante");
  assert.equal(speciesSpellCast({actionId:speciesSpellActionId(arcana),card:profile,spellId:"wish"}),null);
  assert.equal(speciesSpellCast({actionId:speciesSpellActionId(arcana),card:{...profile,spellbook:{spellIds:["slow"]}},spellId:"slow"}),null);
});

test("Maestro dell'Occulto e Fortuna dell'Oscuro hanno recuperi diversi", () => {
  assert.ok(!getEnabledClassFeatures(card(19)).some(f=>f.id===master));
  const refresh = id => pools.get(getClassFeatureDefinition(id).resourceCosts[0].poolId).refresh.map(x=>x.event);
  assert.deepEqual(refresh(master),["riposo_lungo"]);
  assert.deepEqual(refresh("warlock-l-immondo-fortuna-dell-oscuro"),["riposo_breve","riposo_lungo"]);
});

test("Maestro spende l'uso e restituisce solo gli slot del Patto nella stessa modifica annullabile", () => {
  const profile=card(20), feature=getClassFeatureDefinition(master);
  const resources={"spell-slot-pact":{current:0}, [arcana+"-usi"]:{current:1}};
  const ops=eldritchMasterOperations(feature,profile,resources,pools,"w","master-1");
  assert.equal(ops.length,2);
  const plan=values=>planClassFeatureStateMutations([{id:"w",metadata:{key:{classFeatureState:{resources:values}}}}],ops,{metadataKey:"key"});
  const result=plan(resources);
  assert.equal(result.patches.length,1);
  const patch=result.patches[0].fields.classFeatureState;
  assert.equal(patch.expected.value.resources["spell-slot-pact"].current,0);
  const after=patch.value.resources;
  assert.equal(after["spell-slot-pact"].current,4);
  assert.equal(after[master+"-usi"].current,0);
  assert.equal(after[arcana+"-usi"].current,1);
  assert.deepEqual(eldritchMasterOperations(feature,profile,after,pools,"w","master-2"),[]);
  const repeated=plan({...after,"spell-slot-pact":{current:1}});
  assert.equal(repeated.status,"conflict");
  assert.deepEqual(repeated.patches,[]);
});
