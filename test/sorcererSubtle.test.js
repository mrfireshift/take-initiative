import test from "node:test";
import assert from "node:assert/strict";
import {getSpellDefinition, getSpellCatalog} from "../src/spells-srd.js";
import {mayCastSubtle, metamagicOffers, metamagicSpend} from "../src/metamagicCast.js";
import reference from "../src/spellReferenceItData.js";
import {ID} from "../src/constants.js";

const card={characterBuild:[{classId:"stregone",level:5}],classFeaturesConfigured:true,
  enabledClassFeatureIds:["stregone-fonte-di-magia","stregone-metamagia","stregone-metamagia-incantesimo-celato"]};
const caster={id:"a",metadata:{[ID+"/meta"]:{initiativeCard:card,
  classFeatureState:{resources:{"stregone-punti-stregoneria":{current:1}}}}}};
const offers=(spell,components=reference.spells[spell.id]?.components)=>metamagicOffers(caster,spell,{}, {},{components});

test("ST3h · Celato elimina solo V e S, mantiene M e costa un punto",()=>{
  assert.equal(mayCastSubtle(caster),true);
  assert.equal(mayCastSubtle({}),false);
  for (const [id,hidden] of [["blight",true],["fireball",false],["xanathar-morsa-del-gelo",true],
    ["burning-hands",true],["polymorph",false],["forcecage",false]]) {
    const spell=getSpellDefinition(id),[offer]=offers(spell);
    assert.equal(offer?.unseenCast,hidden,id);
    const spend=metamagicSpend(caster,spell,{}, {},offer.value,"test",{components:reference.spells[id]?.components});
    assert.equal(spend.pointCost.adjustment.delta,-1);
    assert.equal(spend.spent,"1 punto · Celato");
  }
  assert.deepEqual(offers({id:"only-material"},"M (un cristallo)"),[]);
  assert.deepEqual(offers({id:"unknown"},""),[]);
  assert.equal(offers({id:"s"},"S")[0].unseenCast,true);
  assert.equal(offers({id:"m"},"V, M (una perla)")[0].unseenCast,false);
});

test("ST3h · componenti del catalogo disponibili anche senza il testo privato",()=>{
  for (const spell of getSpellCatalog()) {
    const components=reference.spells[spell.id]?.components || spell.italianReference?.components;
    assert.ok(components,spell.id);
    assert.equal(offers(spell)[0]?.unseenCast,!/\bM\b/u.test(components.split("(")[0]),spell.id);
  }
});
