import test from "node:test";
import assert from "node:assert/strict";
import {getSpellDefinition} from "../src/spells-srd.js";
import {metamagicOffers,metamagicSpend} from "../src/metamagicCast.js";
import {spellDamageTypes,spellPanelDamageTypes} from "../src/spellDamageDefenseCore.js";
import {getSpellEffects,getAreaSaveAutomation} from "../src/spells-srd.js";
import {getSpellOverviewActions} from "../src/spellActiveActionCore.js";
import {getSpellResolutionAction,buildSpellActiveResolutionPayload} from "../src/spellActiveResolutionCore.js";
import {ID} from "../src/constants.js";

const feature="stregone-metamagia-incantesimo-trasmutato",pool="stregone-punti-stregoneria",feat="talento-adepto-di-metamagia-punti-usi";
const card={characterBuild:[{classId:"stregone",level:5}],classFeaturesConfigured:true,
  enabledClassFeatureIds:["stregone-fonte-di-magia","stregone-metamagia",feature]};
const caster=(current=1,initiativeCard=card)=>({id:"a",metadata:{[ID+"/meta"]:{initiativeCard,
  classFeatureState:{resources:{[pool]:{current},[feat]:{current:1}}}}}});
const offers=(spellId,person=caster(),session={})=>metamagicOffers(person,getSpellDefinition(spellId),{},session);
test("ST3e · cinque tipi alternativi per un punto, niente duplicati o danni non ammessi",()=>{
  for(const id of ["xanathar-immolazione","wall-of-fire","wall-of-ice","xanathar-creare-falo","incendiary-cloud","acid-arrow","xanathar-sfera-al-vetriolo","fireball","ray-of-frost","phb2014-raggio-di-infermita","chain-lightning","shatter"]) {
    const spell=getSpellDefinition(id),[original]=spellDamageTypes(id);
    const options=offers(id);
    assert.equal(options.length,5,id);
    assert.equal(new Set(options.map(o=>o.value)).size,5);
    for(const option of options){
      const pay=metamagicSpend(caster(),spell,{}, {},option.value,"test");
      assert.equal(pay.pointCost.adjustment.delta,-1);
      assert.ok(!pay.patch.fields.pcAttackState);
      assert.notEqual(pay.transmutedType,original);
      assert.deepEqual(spellPanelDamageTypes(id,null,pay.transmutedType),[option.transmutedType]);
      assert.deepEqual(spellPanelDamageTypes(id),[original]);
    }
  }
  for(const id of ["heroism","chill-touch","guiding-bolt","magic-missile","disintegrate"]) assert.deepEqual(offers(id),[]);
  assert.deepEqual(offers("fireball",caster(),{triggerRuntime:{}}),[]);
  assert.deepEqual(spellPanelDamageTypes("fireball",null,"force"),["fire"]);
});
test("ST3e3 · le azioni successive usano il tipo scelto senza un nuovo lancio",()=>{
  for(const [id,actionId,original] of [
    ["phb2014-dardo-stregato","witch-bolt-repeat","fulmine"],
    ["heat-metal","heat-metal-repeat","fuoco"],
    ["call-lightning","call-lightning-strike","fulmine"],
    ["xanathar-minuscole-meteore-di-melf","melf-meteor","fuoco"],
    ["xanathar-sfera-della-tempesta","storm-sphere-lightning","fulmine"],
  ]){
    const spell=getSpellDefinition(id),action=getSpellResolutionAction(id,actionId);
    const options=offers(id);
    assert.equal(options.length,5,id);
    const option=options.find(o=>o.transmutedType==="cold");
    const payment=metamagicSpend(caster(),spell,{}, {},option.value,"test");
    const group={casterId:"a",instanceId:"spell",castContext:{slotLevel:5,transmutedType:payment.transmutedType},
      effectInstances:[{itemId:"b",effectId:"witch-bolt-link"}]};
    const payload=buildSpellActiveResolutionPayload({spell,action,group,sceneEpoch:2});
    assert.equal(payload.action.damage.type,"freddo");
    assert.equal(payload.action.damage.formula,action.damage.formula);
    assert.equal(action.damage.type,original);
    assert.deepEqual(offers(id,caster(),{activeActionId:actionId}),[]);
    if(id==="xanathar-sfera-della-tempesta")
      assert.deepEqual(spellPanelDamageTypes(id,null,"cold"),["bludgeoning"]);
  }
});
test("ST3e3 · Dardo Stregato conserva il legame, il danno e il momento della ripetizione",()=>{
  const spell=getSpellDefinition("phb2014-dardo-stregato");
  const castContext={transmutedType:"poison"};
  const rule=getAreaSaveAutomation(spell,"",castContext).failed[0];
  assert.equal(rule.effectId,"witch-bolt-link");
  assert.match(rule.condition,/1d12 veleno/);
  assert.match(rule.effectDetail,/danni da veleno/);
  assert.equal(getSpellEffects(spell,"",castContext)[0].summaryParts[0].label,"1d12 veleno");
  const group={spell,castContext,casterId:"a",targetIds:["b"],effectInstances:[{itemId:"b",effectId:"witch-bolt-link"}],appliedAt:{turnKey:"1:0:a"}};
  const overview=turn=>getSpellOverviewActions({...group,currentTurnKey:turn}).find(a=>a.id==="witch-bolt-repeat");
  assert.match(overview("1:0:a").unavailableReason,/successivo/);
  assert.match(overview("2:0:a").label,/1d12 veleno/);
  assert.match(getAreaSaveAutomation(spell).failed[0].condition,/fulmine/);
});
test("ST3e5 · i promemoria ricorrenti conservano momento, TS, progressione e rimozione",()=>{
  for(const [id,timing,original] of [["xanathar-immolazione","turn-end","fuoco"],["tasha-miscela-caustica-di-tasha","turn-start","acido"]]) {
    const options=offers(id);
    assert.equal(options.length,5);
    assert.ok(!options.some(o=>o.label.includes(original)));
    if(timing==="turn-start") assert.deepEqual(spellPanelDamageTypes(id,null,"cold"),[],"nessun danno al lancio");
    const rule=getAreaSaveAutomation(id,"",{transmutedType:"cold"}).failed[0];
    const base=getAreaSaveAutomation(id).failed[0];
    assert.match(rule.condition,/freddo/);
    assert.equal(rule.effectId,base.effectId);
    assert.equal(rule.saveReminder.timing,timing);
    assert.deepEqual(rule.saveReminder.damage,{...base.saveReminder.damage,type:"freddo"});
    assert.equal(rule.saveReminder.success,base.saveReminder.success);
    assert.equal(rule.saveReminder.mode,base.saveReminder.mode);
    assert.equal(rule.saveReminder.ability,base.saveReminder.ability);
    assert.equal(rule.endsParentOnRemoval,base.endsParentOnRemoval);
    assert.equal(getSpellEffects(id,"",{transmutedType:"cold"})[0].saveReminder.damage.type,"freddo");
    assert.equal(base.saveReminder.damage.type,original);
  }
});
test("ST3e · ricontrollo del tipo, della fonte e dei punti al lancio",()=>{
  const spell=getSpellDefinition("fireball"),choice=offers(spell.id)[0].value;
  assert.throws(()=>metamagicSpend(caster(0),spell,{},{},choice,"a"));
  assert.throws(()=>metamagicSpend(caster(),spell,{},{},choice.replace("acid","force"),"a"));
  const adept=caster(0,{characterBuild:[{classId:"mago",level:8}],feats:[{id:"adepto-di-metamagia",choice:{optionIds:["incantesimo-mirato","incantesimo-trasmutato"]}}]});
  const options=offers(spell.id,adept);
  assert.equal(options.length,5);
  assert.ok(options.every(o=>o.poolId===feat));
  assert.throws(()=>metamagicSpend(adept,spell,{},{},choice,"a"));
});
