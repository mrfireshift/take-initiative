import test from "node:test";
import assert from "node:assert/strict";
import {ID} from "../src/constants.js";
import {sorcererOriginSpells} from "../src/subclassSpellsCatalog.js";
import {psionicCost} from "../src/sorcererPsionic.js";

const original="phb2014-braccia-di-hadar";
const card=(level=9,changes={})=>({characterBuild:[{classId:"stregone",level,subclassId:"stregone-mente-aberrante"},
  {classId:"mago",level:8}],spellbook:{sorcererOrigin:changes}});
const cost=(pc,spellId=original,points=6,extra={})=>psionicCost({
  caster:{id:"s",metadata:{[ID+"/meta"]:{initiativeCard:pc,
    classFeatureState:{resources:{"stregone-punti-stregoneria":{current:points}}}}}},
  spellId,operationId:"cast",...extra
});
test("ST9d · i dieci incantesimi costano il loro livello, nessuna spesa per il trucchetto",()=>{
  const pc=card(),rows=sorcererOriginSpells(pc);
  assert.equal(rows.length,11);
  for(const {spellId,level} of rows){
    const c=cost(pc,spellId);
    if (!level) {assert.equal(c,null);continue;}
    assert.equal(c.slotLevel,level);
    assert.equal(c.operation.adjustment.delta,-level);
    assert.equal(c.operation.pool.id,"stregone-punti-stregoneria");
    assert.ok(c.operation.requireAvailable);
    assert.ok(c.unseenCast);
    assert.equal(cost(pc,spellId,level-1),null);
    assert.equal(cost(pc,spellId,level,{reserved:1}),null);
    assert.ok(cost(pc,spellId,level+1,{reserved:1}));
    assert.equal(cost(pc,spellId,6,{slotLevel:level+1}),null);
  }
});
test("ST9d · dopo la sostituzione si può pagare Charme e non più Braccia di Hadar",()=>{
  const pc=card(6,{[original]:"charm-person"});
  assert.ok(cost(pc,"charm-person"));
  assert.equal(cost(pc),null);
  assert.equal(cost(card(),"charm-person"),null);
  assert.equal(cost(card(5)),null);
  assert.equal(cost({...card(),classFeaturesConfigured:true,enabledClassFeatureIds:["stregone-mente-aberrante-incantesimi-psionici"]}),null);
  for (const extra of [{action:{cost:"free"}},{action:{cost:"uses"}},{ritual:true}]) assert.equal(cost(card(),original,4,extra),null);
});
test("ST9d · restano i materiali consumati, anche dopo uno scambio",()=>{
  const pc=card(9,{"black-tentacles":"divination","telepathic-bond":"legend-lore"});
  assert.equal(cost(pc,"divination").unseenCast,false);
  assert.equal(cost(pc,"legend-lore").unseenCast,false);
  assert.equal(cost(pc,"tasha-evoca-aberrazione").unseenCast,true);
});
