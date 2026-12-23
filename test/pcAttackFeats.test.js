import test from "node:test";
import assert from "node:assert/strict";
import {CLASS_FEATURE_BY_ID,featBorrowedWarnings} from "../src/classFeatureCatalog.js";
import {pcAttackFeatureEntries} from "../src/pcAttackPickerCore.js";
import {pcAttackFeatureForm,pcAttackFeatureRequest} from "../src/pcAttackFeatureFormCore.js";
import {pcAttackFeatureSpellRequest} from "../src/pcAttackFeatureSpellCore.js";
import {adeptWarnings} from "../src/classChoiceCore.js";
import {planSpeciesSpellCost} from "../src/speciesInnateSpellCore.js";

const spells=[...CLASS_FEATURE_BY_ID.values()].filter(f=>f.featId && f.innateSpell);
const adept="adepto-occulto";
const sourceId="pg";
function profile(f) {
  const grant={id:f.featId,ability:"wis"};
  if(f.featChoice) grant.choice={classId:"mago",spellIds:[f.innateSpell.spellId]};
  if(f.featOption) grant.choice={optionIds:[f.featOption.slug]};
  const pact=f.featOption?.slug==="catene-di-carceri"?"patto-della-catena":"patto-del-tomo";
  return {characterBuild:[{classId:f.featOption?"warlock":"mago",level:20}],
    classFeaturesConfigured:true,enabledClassFeatureIds:f.featOption?["warlock-dono-del-patto","warlock-dono-del-patto-"+pact]:[],
    abilityModifiers:{int:5,wis:3,cha:1},feats:[grant]};
}
const open=(featureId,card,resources={})=>pcAttackFeatureSpellRequest({featureId,sourceId,card,resources,
  spellId:CLASS_FEATURE_BY_ID.get(featureId).innateSpell.spellId});

test("T1 · inventario separato per i dieci talenti",()=>{
  const counts={};
  for(const f of spells) counts[f.featId]=(counts[f.featId]||0)+1;
  assert.deepEqual(counts,{"iniziato-alla-magia":73,"rudimenti-da-artefice":73,[adept]:24,
    "contaminazione-fatata":20,"contaminazione-ombrosa":9,"alta-magia-drow":3,
    "magia-degli-elfi-dei-boschi":2,"teletrasporto-fatato":1,telecinesi:1,telepatia:1});
});
for(const f of spells) test("T1 · "+f.id,()=>{
  const card=profile(f),spellId=f.innateSpell.spellId;
  const before=structuredClone(card);
  if(f.featOption){
    assert.deepEqual(adeptWarnings(card.feats[0],card),[]);
    assert.deepEqual(featBorrowedWarnings(card.feats[0],card.characterBuild),[]);
  }
  const entries=pcAttackFeatureEntries(card);
  assert.equal(entries.find(e=>e.featureId===f.id)?.mode,"activate");
  if(f.featChoice || f.featOption) assert.equal(entries.filter(e=>{
    const other=CLASS_FEATURE_BY_ID.get(e.featureId);
    return other.featId===f.featId && (other.featChoice || other.featOption);
  }).length,1);
  const form=pcAttackFeatureForm(f,{}, {card,sourceId});
  assert.equal(form.kind,"feature-spell");
  assert.equal(form.label,"Lancia");
  assert.deepEqual(pcAttackFeatureRequest(f,form),{featureSpell:{featureId:f.id,spellId}});
  const {request,cast}=open(f.id,card);
  assert.equal(request.quickActionId,"species-spell:"+f.id);
  assert.equal(request.spellId,spellId);
  assert.equal(request.slotSource,f.innateSpell.pact?"pact":"none");
  const ability=f.featOption?"wis":({class:"int",feat:"wis"})[f.innateSpell.ability] || f.innateSpell.ability;
  assert.equal(cast.ability,ability);
  assert.equal(cast.dc,14+card.abilityModifiers[ability]);
  const cost=planSpeciesSpellCost({cast,sourceId,card});
  assert.equal(cost.exhausted,false);
  assert.equal(cost.slotLevel,cast.slotLevel);
  assert.equal(!!cost.slotOperation,!!f.innateSpell.pact);
  const origin=f.featOption?CLASS_FEATURE_BY_ID.get(f.sourceFeatureId):f;
  assert.equal(cost.operation?.pool.id,origin.resourceCosts[0]?.poolId);
  if(cost.operation){
    const resources={[cost.operation.pool.id]:{current:0}};
    assert.match(open(f.id,card,resources).error,/uso|esaurit/i);
    assert.ok(open(f.id,card,{}).request);
    assert.equal(planSpeciesSpellCost({cast,sourceId,card,resources}).exhausted,true);
  }
  assert.ok(open(f.id,{...card,feats:[]}).error);
  if(f.featChoice || f.featOption) assert.ok(open(f.id,{...card,feats:[{id:f.featId}]}).error);
  assert.deepEqual(card,before);
});

test("T1 · Individuazione del magico preserva tre origini sullo stesso PG",()=>{
  const ids=["specie-firbolg-magia-firbolg-individuazione","warlock-suppliche-occulte-vista-dell-occulto",
    "talento-rudimenti-da-artefice-incantesimo-detect-magic"];
  const card={...profile(CLASS_FEATURE_BY_ID.get(ids[2])),species:{id:"firbolg"},characterBuild:[{classId:"warlock",level:20}],
    enabledClassFeatureIds:["warlock-suppliche-occulte",ids[1]]};
  const calls=ids.map(id=>open(id,card));
  assert.deepEqual(calls.map(r=>r.request.quickActionId),ids.map(id=>"species-spell:"+id));
  assert.deepEqual(calls.map(r=>r.cast.ability),["wis","cha","int"]);
  assert.equal(new Set(calls.map(r=>r.cast.uses?.pool.id)).size,3);
});

test("T1 · Adepto segnala i prerequisiti e non sostituisce il Patto con gli slot del mago",()=>{
  const f=CLASS_FEATURE_BY_ID.get("talento-adepto-occulto-fardello-mentale");
  const card={...profile(f),characterBuild:[{classId:"mago",level:10}],enabledClassFeatureIds:[]};
  const form=pcAttackFeatureForm(f,{}, {card,sourceId});
  assert.match(form.note,/warlock/i);
  assert.match(form.disabledReason,/Patto/);
});

test("T1 · cambio di scelta dopo l’apertura non spende la riserva condivisa",()=>{
  const f=CLASS_FEATURE_BY_ID.get("talento-iniziato-alla-magia-incantesimo-shield");
  const card=profile(f),{cast}=open(f.id,card);
  card.feats[0].choice.spellIds=["alarm"];
  const cost=planSpeciesSpellCost({cast,sourceId,card});
  assert.equal(cost.operation,null);
  assert.match(cost.message,/Talento cambiato/);
});

test("T1 · la console mostra i limiti di Catene di Carceri e Scrittura Lontana",()=>{
  for(const slug of ["catene-di-carceri","scrittura-lontana"]){
    const f=spells.find(entry=>entry.featOption?.slug===slug);
    const form=pcAttackFeatureForm(f,{}, {card:profile(f),sourceId});
    assert.ok(form.note.includes(f.innateSpell.note),form.note);
    assert.doesNotMatch(form.note,/A volontà/);
  }
});
