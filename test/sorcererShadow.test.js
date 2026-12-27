import test from "node:test";
import assert from "node:assert/strict";
import {characterSenses} from "../src/tokenSensesCore.js";
import {subclassGrantedSpells} from "../src/subclassSpellsCatalog.js";
import {sorcererSpellStatus} from "../src/sorcererSpells.js";
import {spellbookGroupsForProfile} from "../src/spellbookCatalog.js";
import {darknessCastContext} from "../src/spellStaticZoneCore.js";
import {ID} from "../src/constants.js";
import {shadowCost} from "../src/sorcererShadow.js";
import {getSpellAreaRuleById} from "../src/spellAreaRules.js";
import {areaMembershipPlan} from "../src/spellAreaMembershipCore.js";
const shadow=(level)=>({characterBuild:[{classId:"stregone",level,subclassId:"stregone-magia-delle-ombre"},
  ...(level<20?[{classId:"mago",level:20-level}]:[])]});
const cast=(pc,points=2,context={})=>shadowCost({
  caster:{id:"s",metadata:{"com.thebigpicture.initiative/meta":{initiativeCard:pc,
    classFeatureState:{resources:{"stregone-punti-stregoneria":{current:points}}}}}},
  spellId:"darkness",slotLevel:2,operationId:"cast",...context,
});
test("ST7b · due punti di classe solo per Oscurità di 2°, mai per usi gratuiti o altri incantesimi",()=>{
  const cost=cast(shadow(3));
  assert.equal(cost.operation.adjustment.delta,-2);
  assert.equal(cost.operation.pool.id,"stregone-punti-stregoneria");
  assert.ok(cost.operation.requireAvailable);
  assert.ok(cost.castContext.shadowDarkness);
  assert.equal(cast(shadow(2)),null);
  assert.equal(cast(shadow(3),1),null);
  assert.equal(cast(shadow(3),2,{reserved:1}),null);
  assert.ok(cast(shadow(3),3,{reserved:1}));
  for (const context of [{spellId:"darkvision"},{slotLevel:3},{action:{cost:"free"}},{action:{cost:"uses"}}])
    assert.equal(cast(shadow(3),2,context),null);
});
test("ST7b · solo la propria zona pagata a punti non acceca la fonte",()=>{
  const plan=context=>areaMembershipPlan({
    instanceId:"d",sourceId:"s",rule:getSpellAreaRuleById("darkness:cast"),
    desiredTargetIds:["s","other"],items:[],castContext:context,
  }).operations.flatMap(op=>op.targetIds).sort();
  assert.deepEqual(plan({}),["other","s"]);
  assert.deepEqual(plan(cast(shadow(3)).castContext),["other"]);
  assert.deepEqual(plan({shadowDarkness:"other"}),["other","s"]);
});
test("ST7b · al rientro si rilegge solo il lancio corrispondente dal profilo del token",()=>{
  const context=cast(shadow(3)).castContext;
  const zone={spellId:"darkness",casterId:"s",instanceId:"d"};
  const caster={id:"s",metadata:{[ID+"/meta"]:{[ID+"/spells"]:[
    {spellId:"darkness",instanceId:"slot",castContext:{slotLevel:2}},
    {spellId:"darkness",instanceId:"d",castContext:context},
  ]}}};
  assert.deepEqual(darknessCastContext(caster,zone),context);
  assert.deepEqual(darknessCastContext(caster,{...zone,instanceId:"slot"}),{slotLevel:2});
  assert.equal(darknessCastContext(caster,{...zone,casterId:"other"}),null);
  assert.equal(darknessCastContext(caster,{...zone,instanceId:"ended"}),null);
});
const given=pc=>subclassGrantedSpells(pc).filter(g=>g.classId==="stregone").map(g=>g.spellId);
test("ST7a · 36 m di scurovisione, Oscurità solo dal terzo livello da Stregone",()=>{
  for(let level=1;level<=20;level++){
    const pc=shadow(level);
    assert.deepEqual(characterSenses(pc),{darkvision:36});
    assert.deepEqual(given(pc),level>=3?["darkness"]:[]);
    assert.ok(!sorcererSpellStatus(pc).choices.includes("darkness"));
  }
});
test("ST7a · nessuna vista attraverso altre oscurità, prevale la vista più lunga",()=>{
  const pc=shadow(3);
  pc.characterBuild[1]={classId:"chierico",level:17,subclassId:"chierico-dominio-del-crepuscolo"};
  assert.deepEqual(characterSenses(pc),{darkvision:90});
  const disabled={...pc,classFeaturesConfigured:true,enabledClassFeatureIds:["stregone-incantesimi"]};
  assert.deepEqual(characterSenses(disabled),{});
  assert.deepEqual(given(disabled),[]);
  assert.ok(sorcererSpellStatus(disabled).choices.includes("darkness"));
});
test("ST7a · Oscurità già nel libro non si duplica e non consuma il limite",()=>{
  const pc={...shadow(3),spellbook:{spellIds:["darkness"],classBySpell:{darkness:"stregone"}}};
  const spells=spellbookGroupsForProfile(pc).flatMap(g=>g.spells).filter(s=>s.id==="darkness");
  assert.equal(spells.length,1);
  assert.ok(spells[0].granted);
  assert.equal(sorcererSpellStatus(pc).count,0);
});
