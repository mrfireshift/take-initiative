import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { getSpellDefinition } from "../src/spells-srd.js";
import { buildSpellUnifiedPanelContract } from "../src/spellUnifiedPanelCore.js";
import { metamagicOffers, metamagicSpend } from "../src/metamagicCast.js";
import { castSaveAvailable, reconcileSavePicks, PHYSICAL_SAVE } from "../src/metamagicSaves.js";

import {routeSpellUnifiedPanelOpenRequest,buildSpellUnifiedPanelRouteQuery} from "../src/spellUnifiedPanelRoutingCore.js";
import {createSpellPanelSession} from "../src/spellUnifiedPanelCore.js";

const pool = "stregone-punti-stregoneria", adept = "talento-adepto-di-metamagia-punti-usi";
function caster(cha = 2, current = 4, feat = false, option = "preciso") {
  const initiativeCard = {
    abilityModifiers: {cha}, characterBuild: [{classId: feat ? "mago" : "stregone", level: 5}],
    ...(feat ? {feats:[{id:"adepto-di-metamagia",choice:{optionIds:["incantesimo-"+option]}}]}
      : {classFeaturesConfigured:true, enabledClassFeatureIds:[
        "stregone-fonte-di-magia","stregone-metamagia","stregone-metamagia-incantesimo-"+option,
      ]}),
  };
  return {id:"a", metadata:{[ID+"/meta"]:{initiativeCard,
    classFeatureState:{resources:{[pool]:{current},[adept]:{current:Math.min(2,current)}}}}}};
}
const targets = spellId => ({initialSave:castSaveAvailable(buildSpellUnifiedPanelContract({spellId}).presentation)});
const offer = (person, id="fireball", session={}) =>
  metamagicOffers(person,getSpellDefinition(id),{},session,targets(id));
const spell = getSpellDefinition("fireball");
const session = {casterId:"a",spellId:"fireball",targetIds:["b","c","d"],outcomes:{b:"failed",c:"passed"}};

test("ST5b · un incantesimo dell’Impulso esclude Metamagia di classe e talento, anche sui danni",()=>{
  const launch=(origin)=>{
    const query=buildSpellUnifiedPanelRouteQuery({sourceId:"a",casterId:"a",spellId:"fireball",slotLevel:3,slotSource:"none",withoutConcentration:true,origin});
    const route=routeSpellUnifiedPanelOpenRequest(Object.fromEntries(query));
    return createSpellPanelSession({contract:route.contract,...route.session});
  };
  const wild=launch("wild-magic-surge"),free=launch("quick-action");
  for (const feat of [false,true]) {
    const actor=caster(3,5,feat);
    const [normal]=offer(actor,"fireball",free);
    assert.ok(normal);
    assert.deepEqual(offer(actor,"fireball",wild),[]);
    assert.throws(()=>metamagicSpend(actor,spell,{},wild,normal.value,"pay",targets("fireball")),/non più disponibile/);
    assert.equal(offer(actor,"shatter",wild).length,1);
    const empowered=caster(3,5,feat,"potenziato");
    const roll=cast=>metamagicOffers(empowered,spell,{},cast,{rollOption:"stregone-metamagia-incantesimo-potenziato"});
    assert.equal(roll(free).length,1);
    assert.deepEqual(roll(wild),[]);
  }
});

test("ST3f · Preciso richiede un TS al lancio e un punto della fonte scelta", () => {
  for (const id of ["fireball","shatter","xanathar-morsa-del-gelo"]) assert.equal(offer(caster(),id).length,1,id);
  for (const id of ["magic-missile","heroism","ray-of-frost","delayed-blast-fireball","phb2014-punizione-tonante"]) {
    assert.deepEqual(offer(caster(),id),[],id);
  }
  assert.deepEqual(offer(caster(3,0)),[]);
  assert.deepEqual(offer(caster(),"fireball",{phase:"resolve"}),[]);
  assert.equal(offer(caster(-1))[0].limit,1);
  for (const feat of [false,true]) {
    const person = caster(2,2,feat), [option] = offer(person);
    const spend = (picks, s=session) => metamagicSpend(person,spell,{},s,option.value,"test",{...targets(spell.id),savePicks:picks});
    const payment = spend(["c"]);
    assert.equal(payment.pointCost.adjustment.delta,-1);
    assert.equal(payment.pointCost.pool.id,feat ? adept : pool);
    assert.ok(!payment.patch.fields.pcAttackState);
    for (const ids of [[],["a"],["b"],["c","c"],["c","absent"],["b","c","d"]]) assert.throws(()=>spend(ids),/bersagli/i);
    assert.throws(()=>spend(["c"],{...session,targetIds:["b"]}),/bersagli/i);
  }
});

test("ST3g · un solo primo TS con svantaggio, tre punti e nessuna modifica al risultato fisico", () => {
  const person = caster(4,3,false,"intensificato");
  const [option] = offer(person);
  assert.equal(option.limit,1);
  assert.deepEqual(offer(caster(4,2,false,"intensificato")),[]);
  assert.deepEqual(offer(caster(4,2,true,"intensificato")),[]);
  assert.deepEqual(offer(person,"ray-of-frost"),[]);
  const spend = ids => metamagicSpend(person,spell,{},session,option.value,"test",{...targets(spell.id),savePicks:ids});
  const picks = new Map([["b",PHYSICAL_SAVE]]);
  assert.equal(reconcileSavePicks(session,option,picks).outcomes.b,"failed");
  assert.equal(reconcileSavePicks({...session,outcomes:{b:"passed"}},option,picks).outcomes.b,"passed");
  assert.equal(reconcileSavePicks({...session,outcomes:{b:"passed"}},null,picks).outcomes.b,"passed");
  assert.equal(picks.size,0);
  assert.equal(spend(["b"]).pointCost.adjustment.delta,-3);
  assert.equal(spend(["c"]).pointCost.adjustment.delta,-3);
  for (const ids of [[],["a"],["b","c"]]) assert.throws(()=>spend(ids),/bersagli/i);
});

test("ST3f · successi automatici nel limite, rinuncia e cambio di bersagli", () => {
  const [option] = offer(caster());
  const picks = new Map([["b","failed"],["c","passed"],["d",undefined]]);
  const next = reconcileSavePicks(session,option,picks);
  assert.deepEqual([...picks.keys()],["b","c"]);
  assert.deepEqual(next.outcomes,{b:"passed",c:"passed"});
  assert.equal(session.outcomes.b,"failed");
  const bulk = reconcileSavePicks({...next,outcomes:{b:"failed",c:"failed",d:"failed"}},option,picks);
  assert.deepEqual(bulk.outcomes,{b:"passed",c:"passed",d:"failed"});
  reconcileSavePicks({...bulk,targetIds:["b","d"]},option,picks);
  assert.deepEqual([...picks.keys()],["b"]);
  assert.equal(reconcileSavePicks(bulk,null,picks).outcomes.b,"failed");
  assert.equal(picks.size,0);
  picks.set("d",undefined);
  assert.equal(reconcileSavePicks(next,null,picks).outcomes.d,undefined);
});
