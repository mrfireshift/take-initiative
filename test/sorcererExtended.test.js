import test from "node:test";
import assert from "node:assert/strict";
import {getSpellDefinition,getSpellEffects, getSpellDurationTurns, getSpellChoiceTiming, extendedSpellTurns} from "../src/spells-srd.js";
import {buildSpellUnifiedPanelContract,createSpellPanelSession} from "../src/spellUnifiedPanelCore.js";
import {buildSpellUnifiedLifecycleRequest} from "../src/spellUnifiedLifecycleAdapter.js";
import {metamagicOffers,metamagicSpend} from "../src/metamagicCast.js";
import {ID} from "../src/constants.js";

const id="stregone-metamagia-incantesimo-esteso",pool="stregone-punti-stregoneria";
const card={characterBuild:[{classId:"stregone",level:17}],classFeaturesConfigured:true,
  enabledClassFeatureIds:["stregone-fonte-di-magia","stregone-metamagia",id]};
const caster={id:"a",metadata:{[ID+"/meta"]:{initiativeCard:card,
  classFeatureState:{resources:{[pool]:{current:2}}}}}};
const offers=(spellId,slotLevel)=>metamagicOffers(caster,getSpellDefinition(spellId),{},{slotLevel});
test("ST3d · ammissibilità, limiti e risorse per Esteso",()=>{
  for (const spellId of ["shield","acid-arrow","fireball","xanathar-scossa-sinaptica","xanathar-scossa-tellurica","plant-growth"])
    assert.deepEqual(offers(spellId),[],spellId);
  for (const [spellId,normal] of [["heroism",10],["mage-armor",4800],["moonbeam",10],["xanathar-passo-remoto",10]]) {
    const spell=getSpellDefinition(spellId),option=offers(spellId)[0];
    assert.equal(option.id,id);
    const payment=metamagicSpend(caster,spell,{}, {},option.value,"test");
    assert.equal(payment.pointCost.adjustment.delta,-1);
    assert.ok(!payment.patch.fields.pcAttackState);
    const extendedSpell=payment.extendedSpell;
    assert.equal(getSpellDurationTurns(spell,{extendedSpell}),normal*2);
    assert.equal(getSpellDurationTurns(spell),normal);
  }
  assert.equal(extendedSpellTurns({duration:"16 hours"},9600),14400);
  assert.equal(extendedSpellTurns({duration:"1 day"},14400),null);
  assert.equal(extendedSpellTurns({duration:"Instantaneous"},600),null);
});
test("ST3d · Sortilegio rispetta la durata dello slot e non offre la spesa a 24 ore",()=>{
  const spell=getSpellDefinition("phb2014-sortilegio");
  for(const [slotLevel,turns] of [[1,1200],[3,9600],[4,9600],[5,14400]]) {
    const context={slotLevel,extendedSpell:true};
    assert.equal(offers(spell.id,slotLevel).length,slotLevel===5?0:1);
    assert.equal(getSpellChoiceTiming(spell,"",context).defaultTurns,turns);
  }
});
test("ST3d · Immagine Maggiore permanente non consuma punti e gli effetti a tempo seguono il lancio",()=>{
  assert.equal(offers("major-image",5).length,1);
  assert.deepEqual(offers("major-image",6),[]);
  assert.equal(getSpellChoiceTiming("major-image","",{slotLevel:5,extendedSpell:true}).defaultTurns,200);
  for(const [spell,normal] of [["enthrall",10],["phb2014-morte-apparente",600]]) {
    assert.ok(getSpellEffects(spell,"",{extendedSpell:true}).some(e=>e.expiry?.remaining===normal*2));
    assert.ok(getSpellEffects(spell).some(e=>e.expiry?.remaining===normal));
  }
});
test("ST3d · Eroismo invia venti round una sola volta e mantiene il bersaglio",()=>{
  const spellId="heroism",spell=getSpellDefinition(spellId);
  const contract=buildSpellUnifiedPanelContract({spellId});
  for(const extendedSpell of [false,true]) {
    const session=createSpellPanelSession({contract,casterId:"a",targetIds:["b"],slotLevel:1,castContext:{extendedSpell}});
    const request=buildSpellUnifiedLifecycleRequest({spell,contract,session});
    assert.equal(request.turns,extendedSpell?20:10);
    assert.deepEqual(request.targetIds,["b"]);
    assert.equal(contract.presentation.duration.defaultTurns,10);
  }
});
