import test from "node:test";
import assert from "node:assert/strict";
import { getClassFeatureDefinition } from "../src/classFeatureCatalog.js";
import { pcAttackFeatureEntries } from "../src/pcAttackPickerCore.js";
import { pcAttackFeatureForm, pcAttackFeatureRequest } from "../src/pcAttackFeatureFormCore.js";

const tiefling = level => ({ species:{id:"tiefling"}, characterBuild:[{classId:"mago",level}], abilityModifiers:{cha:3} });
test("A1 · in Capacità il Tiefling guadagna due lanci separati, ai livelli 3 e 5", () => {
  for (const [level, count] of [[1,0],[3,1],[5,2]]) {
    const card = tiefling(level);
    const entries = pcAttackFeatureEntries(card).filter(e=>e.species && e.mode==="activate");
    assert.equal(entries.length,count);
    for (const entry of entries) {
      const feature = getClassFeatureDefinition(entry.featureId);
      const form = pcAttackFeatureForm(feature, {}, {card,sourceId:"pg"});
      assert.equal(form.kind,"feature-spell");
      assert.equal(form.label,"Lancia");
      assert.match(form.note,/Carisma/);
      assert.deepEqual(pcAttackFeatureRequest(feature,form),{
        featureSpell:{featureId:entry.featureId,spellId:feature.innateSpell.spellId}
      });
    }
  }
});

import { readFileSync } from "node:fs";
import { getSpecies } from "../src/speciesTraitCore.js";
import { pcAttackFeatureSpellRequest } from "../src/pcAttackFeatureSpellCore.js";
import { speciesSpellOpenRequest, planSpeciesSpellCost, speciesSpellCast } from "../src/speciesInnateSpellCore.js";

// Independent inventory. The audit fixes both IDs and the level before any routing decisions.
const csv = new URL("../docs/superpowers/plans/2026-12-22-console-attacchi-capacita.csv", import.meta.url);
const audit = readFileSync(csv, "utf8").trim().split(/\r?\n/).slice(1).map(line => {
  const columns = line.slice(1,-1).split('";"');
  return {lot:columns[0], original:columns[1], group:columns[8], min:Number(columns[6]), featureId:columns.at(-2), spellId:columns.at(-1)};
});
test("F2 · 233 voci distinte, comprese le 68 osservazioni aggiuntive",()=>{
  assert.equal(new Set(audit.map(row=>row.featureId)).size,233);
  const extra=audit.filter(row=>row.original!=="Rinvio");
  assert.equal(extra.length,68);
  assert.equal(extra.filter(r=>r.original==="Testo").length,2);
  for (const [group,n] of Object.entries({Lancio:4,Dati:20,Mappa:8,Evento:16,Seguito:10,Scheda:8}))
    assert.equal(extra.filter(r=>r.original==="Controllo" && r.group===group).length,n,group);
  for (const row of extra) assert.ok(getClassFeatureDefinition(row.featureId),row.featureId);
});

function profile(f, level = 20) {
  return {
    characterBuild:[{classId:f.classId || "mago", subclassId:f.subclassId, level}],
    classFeaturesConfigured:true,
    enabledClassFeatureIds:[f.id, f.grantedByFeatureId, f.parentFeatureId].filter(Boolean),
    abilityModifiers:{int:3, cha:2, con:3, wis:4, dex:2, str:1},
    species:f.speciesId ? {id:f.speciesId, ancestryId:f.ancestryId || getSpecies(f.speciesId)?.ancestries?.[0]?.id} : null,
    speciesSpellAbility:"int"
  };
}
function verify(row, card, resources = {}) {
  const {featureId, spellId} = row;
  const feature = getClassFeatureDefinition(featureId);
  const entry = pcAttackFeatureEntries(card).find(e=>e.featureId===featureId);
  assert.equal(entry?.mode,"activate",featureId);
  const form = pcAttackFeatureForm(feature, {}, {card,sourceId:"pg",resources,grantSpell:spellId});
  assert.equal(form.kind,"feature-spell",featureId);
  assert.deepEqual(pcAttackFeatureRequest(feature,form), {featureSpell:{featureId,spellId}});
  const {request, cast, error} = pcAttackFeatureSpellRequest({sourceId:"pg",featureId,spellId,card,resources});
  assert.equal(error, undefined, error);
  assert.deepEqual(request, speciesSpellOpenRequest(cast.feature,"pg",card));
  assert.equal(request.quickActionId, "species-spell:"+featureId);
  assert.equal(request.spellId, spellId);
  assert.equal(!!form.self, !!request.targetIds);
  const cost = planSpeciesSpellCost({cast,sourceId:"pg",card,resources});
  return {cast, cost, form, request};
}
function blocked(row, card, resources) {
  const {featureId, spellId} = row;
  const result = pcAttackFeatureSpellRequest({sourceId:"pg",featureId,spellId,card,resources});
  assert.ok(result.error && !result.request,featureId);
  return result.error;
}
const traits = audit.filter(row=>["A1","A2"].includes(row.lot));
assert.equal(traits.length,99);
for (const row of traits) test("A2 · "+row.featureId, () => {
  const feature = getClassFeatureDefinition(row.featureId);
  const card = profile(feature, row.min);
  const {cast, request, cost} = verify(row,card);
  assert.deepEqual(request, speciesSpellOpenRequest(feature,"pg",card));
  assert.equal(request.slotSource,"none");
  if (feature.innateSpell.ability==="choice") assert.equal(cast.ability,"int");
  if (row.min>1) blocked(row,profile(feature,row.min-1));
  blocked(row,{...card,species:null});
  if (cost.operation) blocked(row,card,{[cast.uses.pool.id]:{current:0}});
});

const psionicAndRanger = audit.filter(row=>row.lot==="A3");
assert.equal(psionicAndRanger.length,8);
for (const row of psionicAndRanger) test("A3 · "+row.featureId, () => {
  const card = profile(getClassFeatureDefinition(row.featureId));
  const {cast, cost, request, form} = verify(row,card);
  assert.equal(request.slotSource,"none");
  assert.equal(cost.operation.adjustment.delta,-1);
  const resources = {[cast.uses.pool.id]:{current:0}};
  if (row.spellId==="telekinesis") {
    assert.match(form.note,/Uso gratuito/);
    const paid = verify(row,card,resources);
    assert.match(paid.form.note,/1 dado psionico/);
    assert.notEqual(paid.cost.operation.pool.id,cast.uses.pool.id);
    assert.equal(paid.cost.operation.adjustment.delta,-1);
    assert.equal(planSpeciesSpellCost({cast,sourceId:"pg",card,resources}).exhausted,true);
    blocked(row,card,{...resources,[paid.cast.uses.pool.id]:{current:0}});
  } else {
    assert.equal(cast.ability,"wis");
    assert.match(blocked(row,card,resources),/libro/);
    assert.equal(cost.slotOperation,undefined);
  }
  assert.deepEqual(resources,{[cast.uses.pool.id]:{current:0}});
});

const monkRows = audit.filter(row=>row.lot==="A4");
assert.equal(monkRows.length,13);
for (const row of monkRows) test("A4 · "+row.featureId, () => {
  const feature = getClassFeatureDefinition(row.featureId);
  const card = profile(feature);
  const {cast, cost, request, form} = verify(row,card);
  const {ki, levels} = cast.feature.innateSpell;
  assert.ok(form.note.includes(ki+" ki"));
  assert.equal(cost.operation.adjustment.delta,-ki);
  assert.equal(request.slotSource,"none");
  if (feature.id.includes("anima-solare")) assert.match(form.note,/Attacco/);
  if (row.spellId==="fly") assert.deepEqual(request.targetIds,["pg"]);
  const short = {[cast.uses.pool.id]:{current:ki-1}};
  assert.match(blocked(row,card,short),/Ki/);
  const highest = levels.at(-1);
  const atLevel = slotLevel => speciesSpellCast({actionId:request.quickActionId,spellId:row.spellId,slotLevel,card});
  const boosted = atLevel(highest.slotLevel);
  assert.equal(planSpeciesSpellCost({cast:boosted,card}).operation.adjustment.delta,-highest.ki);
  assert.equal(atLevel(highest.slotLevel+1),null);
  assert.equal(planSpeciesSpellCost({cast:boosted,card,resources:short}).exhausted,true);
});

const invocations = audit.filter(row=>row.lot==="A5");
assert.equal(invocations.length,17);
assert.equal(invocations.filter(row=>getClassFeatureDefinition(row.featureId).resourceCosts?.length).length,3);
for (const row of invocations) test("A5 · "+row.featureId, () => {
  const card = profile(getClassFeatureDefinition(row.featureId));
  const {cast, cost, request, form} = verify(row,card);
  assert.equal(request.slotSource,"none");
  assert.equal(cost.slotOperation,undefined);
  if (cost.operation) {
    assert.match(form.note,/1\/1/);
    blocked(row,card,{[cast.uses.pool.id]:{current:0}});
  } else {
    assert.match(form.note,/senza slot/);
    assert.equal(verify(row,card).cost.operation,null);
  }
  blocked(row,{...card,enabledClassFeatureIds:[]});
});

import { planClassFeatureStateMutations } from "../src/classFeatureStateMutationCore.js";

function applyPair(resources, first, second) {
  const item = {id:"pg",metadata:{key:{classFeatureState:{resources}}}};
  return planClassFeatureStateMutations([item],[first,second],{metadataKey:"key"});
}
const pact = audit.filter(row=>row.lot==="A6");
assert.equal(pact.length,7);
for (const row of pact) test("A6 · "+row.featureId, () => {
  const card = profile(getClassFeatureDefinition(row.featureId),17);
  card.characterBuild.push({classId:"mago",level:3});
  const {cast, cost, request, form} = verify(row,card);
  assert.match(form.note,/Patto.*4\/4/);
  assert.equal(request.slotSource,"pact");
  assert.equal(request.slotLevel,5);
  const uses = cast.uses.pool.id;
  const slots = "spell-slot-pact";
  const apply = resources => applyPair(resources,cost.operation,cost.slotOperation);
  const before = {[uses]:{current:1},[slots]:{current:1}};
  const patches = apply(before).patches;
  assert.equal(patches.length,1);
  const change = patches[0].fields.classFeatureState;
  for (const id of [uses,slots]) {
    assert.equal(change.value.resources[id].current,0);
    assert.equal(change.expected.value.resources[id].current,1);
    const empty = {...before,[id]:{current:0}};
    blocked(row,card,empty);
    assert.deepEqual(apply(empty).patches,[]);
  }
  blocked(row,card,{[uses]:{current:0},[slots]:{current:0}});
});

test("A6 · 144 lanci e 21 voci fuori dalla fase A fra i rinvii iniziali", () => {
  const redirects = audit.filter(row=>row.original==="Rinvio");
  assert.equal(redirects.length,165);
  const left = redirects.filter(row=>{
    const f = getClassFeatureDefinition(row.featureId);
    return pcAttackFeatureForm(f,{}, {card:profile(f),sourceId:"pg"}).kind!=="feature-spell";
  });
  assert.equal(left.length,21);
  assert.deepEqual(left.map(r=>r.featureId),redirects.filter(r=>!r.lot.startsWith("A")).map(r=>r.featureId));
});

const alternatives = {
  "barbaro-cammino-del-guardiano-ancestrale-consultare-gli-spiriti": ["augury","clairvoyance"],
  "monaco-via-dell-ombra-arti-dell-ombra": ["darkness","darkvision","pass-without-trace","silence","minor-illusion"],
  "monaco-corpo-vuoto": ["effect","astral-projection"]
};
for (const row of audit.filter(r=>r.lot==="A7")) test("A7 · "+row.featureId, () => {
  const {featureId} = row;
  const feature = getClassFeatureDefinition(featureId);
  const card = profile(feature);
  const options = {sourceId:"pg", card};
  const form = pcAttackFeatureForm(feature, {}, options);
  assert.deepEqual(form.fields[0]?.options.map(o=>o.value),alternatives[featureId]);
  for (const spellId of alternatives[featureId]) {
    if (spellId==="effect") {
      assert.equal(form.kind,"activate");
      assert.equal(pcAttackFeatureRequest(feature,form,{},options).fn,"activateClassFeature");
      const active = {active:{[featureId]:[{instanceId:"active"}]}};
      assert.equal(pcAttackFeatureForm(feature,active,options).kind,"end");
      continue;
    }
    const {cast,cost,request} = verify({...row,spellId},card);
    if (spellId==="minor-illusion") {
      assert.equal(cost.operation,null);
      verify({...row,spellId},card,{"monaco-punti-ki":{current:0}});
    } else {
      const amount = spellId==="astral-projection" ? 8 : feature.classId==="monaco" ? 2 : 1;
      assert.equal(cost.operation.adjustment.delta,-amount);
      if (amount===8) assert.deepEqual(request.targetIds,["pg"]);
      blocked({...row,spellId},card,{[cast.uses.pool.id]:{current:amount-1}});
    }
  }
  blocked({...row,spellId:"fireball"},card);
});

const arcanumRow = audit.find(row=>row.lot==="A8");
const arcanum = getClassFeatureDefinition(arcanumRow.featureId);
const arcana = ["circle-of-death","finger-of-death","demiplane","true-polymorph"];
const learned = level => ({...profile(arcanum,level),spellbook:{
  spellIds:[...arcana,"disintegrate"],pact:{arcana:{6:arcana[0],7:arcana[1],8:arcana[2],9:arcana[3]}}
}});
for (const [index, spellId] of arcana.entries()) test("A8 · "+spellId, () => {
  const card = learned(11+index*2);
  const row = {...arcanumRow,spellId};
  const {cast, cost, request, form} = verify(row,card);
  assert.deepEqual(form.fields[0].options.map(o=>o.value),arcana.slice(0,index+1));
  assert.equal(request.slotSource,"none");
  assert.match(form.note,/1\/1/);
  assert.match(form.note,/totale/i);
  assert.equal(cost.slotOperation,undefined);
  const individual = cast.uses.pool.id;
  const total = cast.total.pool.id;
  const apply = resources => applyPair(resources,cost.operation,cost.counterOperation);
  const before = {[individual]:{current:1},[total]:{current:1},"spell-slot-pact":{current:3}};
  const patches = apply(before).patches;
  assert.equal(patches.length,1);
  const after = patches[0].fields.classFeatureState.value.resources;
  assert.equal(after["spell-slot-pact"].current,3);
  for (const id of [individual,total]) {
    assert.equal(after[id].current,0);
    const empty = {...before,[id]:{current:0}};
    blocked(row,card,empty);
    assert.deepEqual(apply(empty).patches,[]);
  }
  blocked({...row,spellId:"disintegrate"},card);
  blocked(row,learned(10+index*2));
});

test("A8 · una scelta assente o obsoleta non lancia un altro Arcano", () => {
  const card = learned(11);
  delete card.spellbook.pact;
  const options = {sourceId:"pg",card};
  const form = pcAttackFeatureForm(arcanum,{},options);
  assert.equal(form.kind,"sheet");
  assert.equal(form.configureFeatureId,arcanum.id);
  assert.match(form.label,/Configura/);
  const changed = learned(17);
  changed.spellbook.pact.arcana[6]="disintegrate";
  const stale = pcAttackFeatureForm(arcanum,{}, {...options,card:changed,grantSpell:arcana[0]});
  assert.ok(pcAttackFeatureRequest(arcanum,stale).error);
  assert.ok(pcAttackFeatureForm(arcanum,{}, {...options,card:changed,grantSpell:""}).disabledReason);
  blocked({...arcanumRow,spellId:arcana[0]},changed);
});

import { KENSEI, WEAPONS, PARRY, SHARPEN } from "../src/monkOptions.js";
import { SACRED_WEAPON } from "../src/sacredWeapon.js";
import { BOND } from "../src/classProgression.js";
import { pcAttackFeatureState } from "../src/pcAttackFeatureFormCore.js";

const blade = {id:"blade",kind:"attack",label:"Spada lunga",kenseiWeapon:"Spada lunga"};
const weaponRows = audit.filter(r=>r.lot==="B1");
assert.deepEqual(weaponRows.map(r=>r.featureId).sort(),[SACRED_WEAPON,SHARPEN].sort());
for (const {featureId} of weaponRows) test("B1 · "+featureId,()=>{
  const feature=getClassFeatureDefinition(featureId);
  const card=profile(feature);
  const monk=featureId===SHARPEN;
  if (monk) {
    card.enabledClassFeatureIds.push(KENSEI,WEAPONS,"monaco-ki");
    card.monkKensei={weapons:["Spada lunga"]};
  }
  const state=pcAttackFeatureState(card,null,[feature]);
  const form=()=>pcAttackFeatureForm(feature,state,{card});
  const request=values=>pcAttackFeatureRequest(feature,form(),values,{sourceId:"pg"});
  assert.equal(pcAttackFeatureEntries(card).find(e=>e.featureId===featureId).mode,"activate");
  assert.equal(form().kind,"sheet");
  assert.equal(form().configureFeatureId,featureId);
  assert.ok(request({}).error);
  card.quickActions=[blade,{...blade,id:"fist",monkWeapon:"unarmed"},{...blade,id:"magic",kenseiFixed:true}];
  const action=form();
  assert.equal(action.kind,"activate");
  assert.deepEqual(action.fields[0].options.map(o=>o.value).filter(Boolean),monk?["blade"]:["blade","magic"]);
  assert.ok(request({}).error);
  const values=monk?{weaponId:"blade",value:"2"}:{choiceId:"blade"};
  assert.deepEqual(request(values),{fn:"activateClassFeature",
    params:{sourceId:"pg",featureId,requireInactive:true,...(monk?{weaponId:"blade",value:2}:{choiceId:"blade"})}});
  const pool=state.resources[featureId][0];
  if (monk) {
    assert.ok(request({weaponId:"magic",value:1}).error);
    assert.ok(request({weaponId:"blade"}).error);
    for(const n of [1,2,3,7]) {
      pool.current=n;
      assert.deepEqual(form().fields[1].options.map(o=>o.value).filter(Boolean),["1","2","3"].slice(0,n));
      assert.ok(request({weaponId:"blade",value:String(n+1)}).error);
    }
  }
  pool.current=0;
  assert.ok(form().disabledReason);
  assert.ok(request(values).error);
  pool.current=2;
  card.quickActions=[{...blade,id:"other"}];
  assert.ok(request(values).error,"non sostituire l’arma rimossa");
  card.quickActions=[];
  state.active[featureId]=[{instanceId:"active-weapon"}];
  assert.equal(form().label,"Termina");
  assert.deepEqual(request(values),{fn:"deactivateClassFeature",args:["pg","active-weapon"]});
});

test("B1 · Parata Agile si sceglie sul colpo, Arma Vincolata conserva Richiama",()=>{
  for (const id of [PARRY,BOND]) {
    const feature=getClassFeatureDefinition(id);
    const card=profile(feature);
    if(id===PARRY) card.enabledClassFeatureIds.push(KENSEI,WEAPONS);
    const mode=()=>pcAttackFeatureEntries(card).find(e=>e.featureId===id).mode;
    assert.equal(mode(),id===PARRY?"reference":"activate");
    const ref=pcAttackFeatureForm(feature,{}, {card});
    assert.equal(ref.kind,id===PARRY?"reference":"sheet");
    assert.ok(pcAttackFeatureRequest(feature,ref).error);
    if(id===PARRY) continue;
    card.quickActions=[{...blade,bondedWeapon:true}];
    assert.equal(mode(),"activate");
    const form=pcAttackFeatureForm(feature,{}, {card,quickActions:card.quickActions});
    assert.equal(form.label,"Richiama");
    assert.equal(pcAttackFeatureRequest(feature,form).params.weaponId,"blade");
  }
});

function choiceCase(lot,index,options={},state={}) {
  const {featureId}=audit.filter(r=>r.lot===lot)[index];
  const feature=getClassFeatureDefinition(featureId),card=profile(feature);
  const form=pcAttackFeatureForm(feature,state,{sourceId:"pg",card,characterBuild:card.characterBuild,...options});
  const send=(values={},targetIds=["t"])=>pcAttackFeatureRequest(feature,form,values,{sourceId:"pg",targetIds});
  return {feature,card,form,send};
}

test("B2 · esito esplicito, soggetto di turno e doppio TS",()=>{
  const stone=choiceCase("B2",0,{turnState:{order:["orso"],current:0}});
  assert.ok(stone.send().error);
  assert.deepEqual(stone.send({runeSave:"passed"}).params.targetIds,["orso"]);
  assert.equal(stone.send({runeSave:"failed"}).params.runeSave,"failed");
  assert.ok(choiceCase("B2",0,{turnState:{order:["pg"]}}).form.disabledReason);
  const vines=choiceCase("B2",1);
  assert.ok(vines.send().error);
  for(const vineSave of ["failed","passed"]) assert.equal(vines.send({vineSave}).params.vineSave,vineSave);
  const twist=choiceCase("B2",3,{creatures:[{id:"orso"},{id:"t"}]});
  const v={choiceId:"affascinato",passedById:"orso",twistSave:"passed"};
  assert.ok(twist.send({...v,passedById:"t"}).error);
  assert.ok(twist.send({...v,twistSave:""}).error);
  assert.equal(twist.send(v).params.passedById,"orso");
  assert.equal(twist.send({...v,twistSave:"failed",passedById:"pg"}).params.twistSave,"failed");
  assert.ok(choiceCase("B2",3,{reaction:{used:true,inCombat:true}}).form.disabledReason);
});

test("B2 · Abiurare verifica prima di spendere e rifiuta una selezione cambiata",()=>{
  assert.equal(choiceCase("B2",2).send().fn,"inspectAbjuration");
  for(const immune of [true,false]){
    const {send}=choiceCase("B2",2,{inspection:{id:"t",immune,label:"Ghoul"}});
    assert.ok(send({choiceId:"immune"},["altro"]).error);
    assert.ok(send().error);
    assert.equal(send({choiceId:"immune"}).params.choiceId,"immune");
    for(const choiceId of ["failed","succeeded"]) assert.equal(!!send({choiceId}).error,immune);
  }
});

for(const [index,row] of audit.filter(r=>r.lot==="B3").entries()) test("B3 · "+row.featureId,()=>{
  const {feature,card}=choiceCase("B3",index);
  const local=index===1 || index===2;
  if(local && feature.runtimeSupport.adapter!=="turn-creatures")
    assert.equal(choiceCase("B3",index).form.kind,"reference");
  const ready=local?{...feature,runtimeSupport:{...feature.runtimeSupport,adapter:"turn-creatures"}}:feature;
  const form=pcAttackFeatureForm(ready,{},{card});
  const send=(mode,targetIds)=>pcAttackFeatureRequest(ready,form,{mode},{sourceId:"pg",targetIds});
  assert.ok(send("",[]).error);
  assert.ok(send("failed-targets",["pg"]).error);
  assert.deepEqual(send("failed-targets",["pg","a","b","b","c"]).params,
    {sourceId:"pg",featureId:row.featureId,mode:"failed-targets",targetIds:["a","b","c"]});
  assert.deepEqual(send("no-targets",["a"]).params,{sourceId:"pg",featureId:row.featureId,mode:"no-targets"});
  assert.ok(pcAttackFeatureForm(ready,{resources:{[row.featureId]:[{current:0}]}},{card}).disabledReason);
  if(!index) {
    assert.match(form.note,/Saggezza.*vedono o ti sentono/);
    assert.doesNotMatch(form.note,/Escludi quelli distrutti/);
  }
});

test("B4 · Potenza offre Enorme solo con Colosso Runico e termina l’istanza attiva",async()=>{
  const {GIANT,COLOSSUS}=await import("../src/runeKnight.js");
  const base=choiceCase("B4",1);
  assert.ok(base.send({choiceId:"huge"}).error);
  assert.equal(base.send({choiceId:"large"}).params.choiceId,"large");
  assert.equal(choiceCase("B4",1,{}, {enabledIds:[COLOSSUS]}).send({choiceId:"huge"}).params.choiceId,"huge");
  assert.deepEqual(choiceCase("B4",1,{}, {active:{[GIANT]:[{instanceId:"g"}]}}).send().args,["pg","g"]);
});

test("B4 · attivazione, Presagio su sé o un singolo soggetto e reazione consumata",async()=>{
  const {STORM}=await import("../src/runeKnight.js");
  const active={active:{[STORM]:[{instanceId:"r"}]}};
  assert.equal(choiceCase("B4",0).send().fn,"activateClassFeature");
  const {send}=choiceCase("B4",0,{},active);
  assert.ok(send().error);
  assert.ok(send({omen:"vantaggio"},["a","b"]).error);
  assert.deepEqual(send({omen:"vantaggio"},[]).args,["pg","pg","vantaggio"]);
  assert.deepEqual(send({omen:"svantaggio"}).args,["pg","t","svantaggio"]);
  assert.ok(choiceCase("B4",0,{reaction:{used:true,inCombat:true}},active).send({omen:"vantaggio"}).error);
});

test("B4 · luce dello Scudo distinta dal danno di reazione",async()=>{
  const {LIGHT_OFF}=await import("../src/monkOptions.js");
  const reaction={used:true,inCombat:true};
  const {send}=choiceCase("B4",2,{reaction});
  assert.equal(send({shield:"light"}).fn,"toggleSunShield");
  assert.ok(send({shield:"react"}).error);
  assert.deepEqual(choiceCase("B4",2,{reaction:{inCombat:true}}).send({shield:"react"}).args,["pg","t"]);
  const item={metadata:{"com.thebigpicture.initiative/meta":{conditions:[{name:LIGHT_OFF}]}}};
  const off=choiceCase("B4",2,{item});
  assert.ok(off.send({shield:"react"}).error);
  assert.match(off.form.fields[0].options[1].label,/Riaccendi/);
});

for(const [index,row] of audit.filter(r=>r.lot==="B5").entries()) test("B5 · "+row.featureId,()=>{
  const send=(extra={},ids=["t"])=>{
    const values={ki:"2",roll:"18",outcome:"failed",meters:"0",...extra};
    return choiceCase("B5",index,{values}).send(values,ids);
  };
  assert.ok(send({roll:""}).error);
  assert.ok(send({roll:31}).error);
  assert.ok(send({outcome:""}).error);
  assert.ok(send({outcome:"passed",prone:true}).error);
  assert.ok(send({outcome:"passed",meters:"1.5"}).error);
  assert.ok(send({meters:"9"}).error);
  assert.ok(send({},["t","u"]).error);
  assert.ok(choiceCase("B5",index,{resources:{"monaco-punti-ki":{current:1}}}).form.disabledReason);
  const max=index?6:7.5;
  assert.ok(send({meters:max+1.5}).error);
  assert.equal(!!send({meters:max,prone:true}).error,!index);
  const action=send({meters:max});
  assert.equal(action.fn,"applyMonkDiscipline");
  assert.deepEqual(action.params,{featureId:row.featureId,sourceId:"pg",targetId:"t",ki:2,roll:18,outcome:"failed",meters:max,prone:false});
  assert.equal(send({outcome:"passed"}).params.meters,0);
});

for(const [index,row] of audit.filter(r=>r.lot==="B6").entries()) test("B6 · "+row.featureId,async()=>{
  const {ARMS,VISAGE,AWAKENED}=await import("../src/monkOptions.js");
  const run=(params={},ids=[],active={},ki=5)=>{
    const values={aspect:index?"awake":"arms",burstRoll:"none",...params};
    return choiceCase("B6",index,{values,resources:{"monaco-punti-ki":{current:ki}}},
      {enabledIds:[ARMS,VISAGE,AWAKENED],active}).send(values,ids);
  };
  assert.equal(run().params.burst,null);
  assert.ok(run({},[],{},index?4:0).error);
  assert.ok(run({burstRoll:"10"},["pg"]).error);
  assert.ok(run({burstRoll:"21"},["a"]).error);
  assert.deepEqual(run({burstRoll:"10"},["a","b","pg"]).params.burst,{roll:10,failedIds:["a","b"]});
  assert.equal(run({},[],{[row.featureId]:[{instanceId:"on"}]}).fn,"deactivateClassFeature");
  if(!index){
    assert.ok(run({aspect:"both"},[],{},1).error);
    assert.ok(run({aspect:"both"},[],{[VISAGE]:[{instanceId:"face"}]}).error);
    assert.equal(run({aspect:"both"}).params.withVisage,true);
    assert.ok(run({},[],{[AWAKENED]:[{instanceId:"awake"}]}).error);
  }
});

const choiceActor=(id,instances=[])=>({id,name:id,metadata:{"com.thebigpicture.initiative/meta":{conditions:{instances}}}});
test("B7 · Mente Lucida rimuove solo paura o fascino con ID ancora attivo",()=>{
  const item=choiceActor("pg",[{condition:"Spaventato",id:"a"},{condition:"Avvelenato",id:"b"},
    {condition:"Affascinato",id:"c",active:false},{condition:"Affascinato",id:"d"}]);
  const {feature,card,send}=choiceCase("B7",0,{item});
  assert.equal(pcAttackFeatureEntries(card).find(e=>e.featureId===feature.id)?.mode,"activate");
  for(const instanceId of ["a","d"]) assert.deepEqual(send({instanceId}).args,["pg",feature.id,instanceId]);
  for(const instanceId of ["","b","c"]) assert.ok(send({instanceId}).error);
  assert.ok(choiceCase("B7",0,{item:choiceActor("pg")}).form.disabledReason);
});

test("B7 · rianimazione richiede tiro, conferma delle 24 ore e altro bersaglio",()=>{
  const {send}=choiceCase("B7",1);
  assert.ok(send({roll:21}).error);
  assert.ok(send({withinDay:true}).error);
  assert.ok(send({roll:21,withinDay:true},["pg"]).error);
  assert.ok(send({roll:41,withinDay:true}).error);
  const request=send({roll:21,withinDay:true});
  assert.equal(request.fn,"useMercy");
  assert.equal(request.params.withinDay,true);
  assert.equal(request.params.targetId,"t");
});

test("B7 · Mano Guaritrice su sé o a contatto, Tocco del Medico solo collegato",async()=>{
  const {TOUCH}=await import("../src/monkOptions.js");
  const {feature,card,form,send}=choiceCase("B7",3);
  assert.equal(pcAttackFeatureEntries(card).find(e=>e.featureId===feature.id)?.mode,"reference");
  assert.match(form.note,/Mano del Dolore/);
  assert.ok(send().error);
  const target=choiceActor("t",[{id:"dis",condition:"Avvelenato"},{id:"fear",condition:"Spaventato"}]);
  const cure=choiceCase("B7",2,{item:choiceActor("pg"),selectedItems:[target]},{enabledIds:[TOUCH]});
  const v={roll:4,healing:"action",removeId:"dis"};
  assert.equal(cure.send(v).params.removeId,"dis");
  assert.ok(cure.send({...v,removeId:"fear"}).error);
  assert.ok(cure.send(v,["altro"]).error);
  assert.ok(choiceCase("B7",2,{selectedItems:[choiceActor("t")]},{enabledIds:[TOUCH]}).send(v).error);
  assert.equal(choiceCase("B7",2).send({...v,removeId:""},[]).params.targetId,"pg");
});

test("B8 · Consapevolezza usa solo slot da incantatore disponibili, poi scansiona senza spesa",()=>{
  const spellSlots=[{level:1,current:0},{level:2,current:1},{level:3,current:1,pact:true}];
  const {feature,send,form}=choiceCase("B8",0,{spellSlots});
  for(const slotLevel of ["",1,3]) assert.ok(send({slotLevel}).error);
  assert.match(form.fields[0].options[1].label,/2 min/);
  assert.equal(send({slotLevel:"2"}).params.slotLevel,2);
  assert.ok(choiceCase("B8",0,{spellSlots:[]}).form.disabledReason);
  const running=choiceCase("B8",0,{spellSlots:[]},{active:{[feature.id]:[{instanceId:"p"}]}});
  assert.deepEqual(running.send({region:"normal"}),{fn:"primevalReport",args:["pg",""]});
  assert.deepEqual(running.send({region:"end"}).args,["pg","p"]);
  assert.ok(running.send({region:"inesistente"}).error);
});

test("B8 · Instancabile richiede il d8, il modificatore è del motore",()=>{
  const {send}=choiceCase("B8",1);
  for(const value of ["",0,1.2,9]) assert.ok(send({value}).error);
  for(const value of [1,8]) assert.equal(send({value}).params.value,value);
});

test("B8 · Percezione richiede visibilità confermata, passa la protezione e un solo bersaglio",()=>{
  const {send}=choiceCase("B8",2);
  assert.ok(send({visibleTarget:false}).error);
  assert.ok(send({visibleTarget:true},["a","b"]).error);
  for(const protectedTarget of [false,true]) {
    const {params}=send({visibleTarget:true,protectedTarget});
    assert.equal(params.visibleTarget,true);
    assert.equal(params.protectedTarget,protectedTarget);
    assert.deepEqual(params.targetIds,["t"]);
  }
});

test("B9 · riserve distinte per Guerriero e Ladro multiclasse, blocco a riserva piena o recupero esaurito",async()=>{
  const {POWER,DICE,RECOVER}=await import("../src/psiWarrior.js");
  const {SOUL_POWER,SOUL_DICE,SOUL_RECOVER}=await import("../src/soulknife.js");
  const card={characterBuild:[...profile(getClassFeatureDefinition(POWER),10).characterBuild,
    ...profile(getClassFeatureDefinition(SOUL_POWER),10).characterBuild],classFeaturesConfigured:true,enabledClassFeatureIds:[POWER,SOUL_POWER]};
  const entries=pcAttackFeatureEntries(card).filter(e=>[POWER,SOUL_POWER].includes(e.featureId));
  assert.equal(entries.length,2);
  assert.notEqual(entries[0].label,entries[1].label);
  for(const [index,id,dice,recovery] of [[0,POWER,DICE,RECOVER],[1,SOUL_POWER,SOUL_DICE,SOUL_RECOVER]]) {
    assert.equal(entries.find(e=>e.featureId===id).mode,"activate");
    const power=(current,uses)=>choiceCase("B9",index,{card},{resources:{[id]:[
      {poolId:recovery,current:uses,maximum:1},{poolId:dice,current,maximum:12}]}});
    assert.ok(power(12,1).send().error);
    assert.ok(power(1,0).send().error);
    assert.deepEqual(power(0,1).send().args,["pg",id]);
  }
});

test("B9 · Sussurri distingue il primo uso dal successivo, valida durata e destinatari e verifica i legami",async()=>{
  const {SOUL_DICE,PSYCHIC_WHISPERS:id}=await import("../src/soulknife.js");
  const first=choiceCase("B9",2);
  assert.ok(first.send().error);
  assert.ok(first.send({value:13}).error);
  assert.ok(first.send({value:1},["pg"]).error);
  assert.ok(first.send({value:1},["a","b","c","d","e","f","g"]).error);
  assert.match(first.form.label,/gratuito/);
  const repeat=choiceCase("B9",2,{resources:{[id+"-usi"]:{current:0},[SOUL_DICE]:{current:1}}});
  assert.match(repeat.form.label,/dado/);
  assert.equal(repeat.send({value:"8"}).params.value,8);
  assert.ok(choiceCase("B9",2,{resources:{[SOUL_DICE]:{current:0}}}).send({value:4}).error);
  const running=choiceCase("B9",2,{},{active:{[id]:[{instanceId:"live"}]}});
  assert.equal(running.send({linkAction:"check"}).whispers,"live");
  assert.deepEqual(running.send({linkAction:"end"}).args,["pg","live"]);
});

test("B9 · Maestro dell’Occulto richiede il minuto e almeno uno slot del Patto mancante",()=>{
  const master=current=>choiceCase("B9",3,{spellSlots:[{pact:true,current,maximum:4}]});
  assert.ok(master(4).send({minute:true}).error);
  assert.ok(master(1).send().error);
  assert.deepEqual(master(1).send({minute:true}).args,["pg"]);
});

test("B · il registro copre 28 ID distinti e ogni voce eseguibile ha un comando dedicato",()=>{
  const rows=audit.filter(r=>/^B[1-9]$/.test(r.lot));
  assert.equal(new Set(rows.map(r=>r.featureId)).size,28);
  for(const [index,row] of rows.entries()){
    if(index<2) continue;
    const feature=getClassFeatureDefinition(row.featureId),card=profile(feature);
    const form=pcAttackFeatureForm(feature,{}, {card});
    if(form.kind==="reference"){
      assert.match(row.featureId,/tocco-del-medico|scacciare-gli-infedeli|abiurare-creature-extraplanari/);
    } else {
      assert.equal(form.kind,"choice",row.featureId);
      assert.equal(pcAttackFeatureEntries(card).find(e=>e.featureId===row.featureId)?.mode,"activate",row.featureId);
    }
  }
});

test("B2 · le CD seguono la scheda e Scambio si può usare ancora mentre un altro effetto è attivo",()=>{
  for(const index of [1,3]){
    const {card,feature}=choiceCase("B2",index);
    const {form}=choiceCase("B2",index,{card:{...card,spellSaveDC:18}});
    assert.match(form.note,/CD 18/);
    if(index===3){
      const state={active:{[feature.id]:[{instanceId:"old",targetIds:["a"]}]}};
      const next=choiceCase("B2",3,{card,creatures:[{id:"a"},{id:"t"}]},state);
      const request=next.send({effect:"new",passedById:"pg",choiceId:"affascinato",twistSave:"failed"});
      assert.equal(request.fn,"activateClassFeature");
      assert.deepEqual(request.params.targetIds,["t"]);
      const end=choiceCase("B2",3,{card,values:{effect:"old"}},state);
      assert.deepEqual(end.send({effect:"old"}).args,["pg","old"]);
    }
  }
});

test("C · le 19 capacità del registro hanno un comando diretto in console",()=>{
  const rows=audit.filter(r=>/^C[1-6]$/.test(r.lot));
  assert.equal(new Set(rows.map(r=>r.featureId)).size,19);
  const expected={C1:"Attiva",C2:"Cura",C3:"Registra morso",C4:"Resta a 1 PF",C5:"Riduci danni",C6:"Inizia turno extra"};
  for(const {featureId,lot} of rows){
    const feature=getClassFeatureDefinition(featureId),card=profile(feature);
    const form=pcAttackFeatureForm(feature,{}, {card});
    assert.equal(form.kind,"choice",featureId);
    assert.equal(form.label,featureId==="barbaro-ira-implacabile"?"Conferma":expected[lot],featureId);
    assert.equal(pcAttackFeatureEntries(card).find(e=>e.featureId===featureId)?.mode,"activate",featureId);
  }
});

test("D1 · sei destinazioni, conferma delle ombre e passeggero di primavera",()=>{
  assert.equal(audit.filter(r=>r.lot==="D1").length,6);
  for(let i=0;i<6;i++) {
    const {feature,card,form,send}=choiceCase("D1",i);
    assert.equal(pcAttackFeatureEntries(card).find(e=>e.featureId===feature.id)?.mode,"activate",feature.id);
    assert.equal(form.kind,"choice",feature.id);
    if(!i) assert.ok(send().error);
    const request=send({shadow:true});
    assert.equal(request.fn,"applySpeciesTeleport");
    assert.equal(request.cell.ruleId,"boss-action-area:teleport:"+(i?30:60)+"ft");
    assert.equal(request.params.featureId,feature.id);
    if(i===1 || i===2) {
      card.species.ancestryId="primavera";
      const spring=choiceCase("D1",i,{card});
      assert.ok(spring.send({},[]).error);
      assert.ok(spring.send({},["a","b"]).error);
      assert.deepEqual(spring.send({},["pg","a"]).params.targetIds,["a"]);
    }
  }
});

test("D2 · portata del dado e Dispersione già pagata o risolta al tavolo",()=>{
  const psychic=choiceCase("D2",0);
  assert.equal(psychic.form.kind,"choice");
  for(const value of [0,13,1.5]) assert.ok(psychic.send({value}).error);
  assert.equal(psychic.send({value:4}).cell.meters,12);
  const external=choiceCase("D2",1);
  assert.ok(external.send().error);
  assert.equal(external.send({external:true}).params.externalDispersal,true);
  const pending={id:"paid",effectId:external.feature.id};
  const paid=choiceCase("D2",1,{meta:{conditions:{instances:[pending]}},reaction:{used:true,inCombat:true}});
  assert.equal(paid.send().params.expectedDispersal,"paid");
  assert.equal(paid.send().params.externalDispersal,false);
  for(const {card,feature} of [psychic,paid])
    assert.equal(pcAttackFeatureEntries(card).find(e=>e.featureId===feature.id)?.mode,"activate");
});

test("D3 · solo prove fallite, competenza obbligatoria per il dado e nessuna spesa anticipata",()=>{
  const knack=choiceCase("D3",1),luck=choiceCase("D3",0);
  for(const {card,feature,form,send} of [knack,luck]) {
    assert.equal(form.kind,"choice",feature.id);
    assert.ok(send().error);
    assert.ok(send({total:14,dc:14,roll:2,proficient:true}).error);
    assert.equal(pcAttackFeatureEntries(card).find(e=>e.featureId===feature.id)?.mode,"activate");
  }
  const check={total:10,dc:14,roll:5};
  assert.ok(knack.send(check).error);
  assert.match(knack.send({...check,proficient:true,roll:2}).error,/12.*conserva/);
  const success=knack.send({...check,proficient:true});
  assert.equal(success.fn,"activateClassFeature");
  assert.deepEqual(success.params.psiCheck,{...check,proficient:true});
  assert.match(success.done,/15/);
  const change=luck.send(check);
  assert.equal(change.params.featureId,luck.feature.id);
  assert.match(change.done,/25/);
  assert.match(luck.form.note,/Mancato/);
});

test("D4 · le tre suppliche del registro hanno controlli dedicati",()=>{
  assert.equal(audit.filter(r=>r.lot==="D4").length,3);
  for(const [index,label] of ["Castigo","Dono","Investitura"].entries()){
    const {form}=choiceCase("D4",index);
    assert.equal(form.kind,"choice");
    assert.ok(form.label.includes(label));
    assert.ok(form.disabledReason);
  }
});

test("D5 · cinque controlli subordinati all’evento e alla riserva",()=>{
  assert.equal(audit.filter(r=>r.lot==="D5").length,5);
  for(let i=0;i<5;i++) {
    const {card,feature,form,send}=choiceCase("D5",i);
    assert.equal(pcAttackFeatureEntries(card).find(e=>e.featureId===feature.id)?.mode,"activate",feature.id);
    assert.equal(form.kind,"choice");
    assert.equal(form.fields[0].id,i===1?"start":"initiative");
    assert.ok(send().error);
  }
});

test("D6 · pegno identificato, Fine Cammino volontaria e inventario separato",()=>{
  const tokens=[{id:"near",spirit:"Eco",carried:true},{id:"far",spirit:"Eco",carried:false}];
  const info={meta:{phantomTrinkets:tokens}};
  for(let i=0;i<2;i++) {
    const {card,feature,form}=choiceCase("D6",i,info);
    assert.equal(form.kind,"choice");
    assert.equal(pcAttackFeatureEntries(card).find(e=>e.featureId===feature.id)?.mode,"activate",feature.id);
  }
  const {feature,send}=choiceCase("D6",0,info);
  assert.equal(send().params.trinketId,"");
  const spent={resources:{[feature.id]:[{current:0}]}};
  const paid=choiceCase("D6",0,info,spent);
  assert.ok(paid.send().error);
  assert.ok(paid.send({trinketId:"gone"}).error);
  assert.match(paid.form.fields[0].options[2].label,/distante/);
  assert.equal(paid.send({trinketId:"far"}).params.trinketId,"far");
  const end=choiceCase("D6",0,info,{...spent,active:{[feature.id]:[{instanceId:"active"}]}});
  assert.deepEqual(end.send().args,["pg","active",{voluntary:true}]);
  const capture=choiceCase("D6",1,info);
  assert.ok(capture.send({action:"capture"}).error);
  assert.equal(capture.send({action:"capture",death:true}).args[1].targetId,"t");
  const ask=choiceCase("D6",1,{...info,values:{action:"ask:far"}});
  assert.equal(ask.send({action:"ask:far"},[]).args[1].id,"far");
});

test("D · il registro conserva esattamente i venti ID aggiuntivi",()=>{
  const rows=audit.filter(r=>/^D[1-6]$/.test(r.lot));
  assert.equal(new Set(rows.map(r=>r.featureId)).size,20);
  assert.deepEqual([1,2,3,4,5,6].map(i=>rows.filter(r=>r.lot==="D"+i).length),[6,2,2,3,5,2]);
});

function activeCase(lot,index,values,instances=[{instanceId:"a"}],context={}) {
  const {featureId}=audit.filter(r=>r.lot===lot)[index];
  return choiceCase(lot,index,{values,...context},{active:{[featureId]:instances}});
}

test("E1 · Presenza e Sguardo distinguono due istanze, rinnovo e conclusione",()=>{
  for(const index of [0,2]) {
    const instances=[{instanceId:"a"},{instanceId:"b"}];
    const renew={follow:"renew:b",confirm:true};
    const c=activeCase("E1",index,renew,instances);
    assert.equal(c.form.kind,"choice");
    assert.ok(c.send({follow:"renew:b"}).error);
    const r=c.send(renew);
    assert.equal(r.params.renewInstanceId,"b");
    assert.equal(r.params.presenceSave,index===0?"renew":undefined);
    assert.ok(activeCase("E1",index,renew).send(renew).error);
    const end={follow:"end:a"};
    assert.deepEqual(activeCase("E1",index,end,instances).send(end).args,["pg","a"]);
  }
});

test("E1 · rientro volontario e correzione pendente sono distinti",()=>{
  const v={follow:"end:a"};
  const voluntary=activeCase("E1",1,v);
  assert.deepEqual(voluntary.send(v).args,["pg","a",{voluntary:true}]);
  assert.match(voluntary.form.label,/Rientra.*azione/);
  const effectId=choiceCase("E1",1).feature.id+"-rientro";
  const meta={conditions:{instances:[{id:"pending",effectId}]}};
  const check=activeCase("E1",1,{},[],{meta});
  assert.equal(check.send().fn,"etherealReturnPreview");
  const inspection={id:"pending",feet:5};
  const apply=activeCase("E1",1,{},[],{meta,inspection});
  assert.equal(apply.send().fn,"resolveEtherealReturn");
  assert.deepEqual(apply.send().args,["pg","pending",5]);
  assert.equal(activeCase("E1",1,{},[],{inspection}).form.kind,"activate");
});

import {STORM_AURA,STORM_FURY} from "../src/stormHerald.js";
const turnStateE={order:["pg","t"],round:2,current:0};
const previewE=(choice,extra={})=>({id:"a",choice,initial:true,turnKey:"2:0:pg",targets:[{id:"t",name:"Bersaglio"}],...extra});

test("E2 · Aura, bersagli espliciti e costi dell’impulso senza riattivare",()=>{
  for(const choice of ["mare","deserto","tundra"]) {
    const rows=[{instanceId:"a",choiceId:choice}];
    const follow="pulse:a",options={turnState:turnStateE};
    const before=activeCase("E2",0,{follow},rows,options);
    assert.equal(before.send({follow}).fn,"stormPulsePreview");
    const inspection=previewE(choice,{dice:4,amount:6,dc:17,initial:choice!=="tundra"});
    const v={follow,target:"t","take:t":true,roll:"20",save:"passed"};
    const {send,form}=activeCase("E2",0,v,rows,{...options,inspection});
    assert.equal(form.kind,"choice");
    const r=send(v);
    assert.equal(r.fn,"resolveStormPulse");
    assert.equal(r.params.initial,inspection.initial);
    assert.deepEqual(r.params.targetIds,["t"]);
    assert.equal(r.params.save,choice==="mare"?"passed":undefined);
    assert.ok(send({follow}).error);
    assert.equal(activeCase("E2",0,v,rows,{inspection,turnState:{...turnStateE,round:3}}).send(v).fn,"stormPulsePreview");
  }
});

test("E2 · Tempesta Furibonda usa la reazione solo nel Deserto e nel Mare",()=>{
  const entry=choiceCase("E2",1);
  assert.equal(entry.feature.id,STORM_FURY);
  assert.ok(entry.form.disabledReason);
  for(const choice of ["mare","deserto","tundra"]) {
    const state={active:{[STORM_AURA]:[{instanceId:"a",choiceId:choice}]}};
    const blocked=choiceCase("E2",1,{reaction:{inCombat:true,used:true}},state);
    assert.equal(!!blocked.form.disabledReason,choice!=="tundra");
    const {form,send}=choiceCase("E2",1,{},state);
    assert.equal(form.activeId,"a");
    assert.ok(send().error);
    assert.ok(send({save:"failed"},[]).error);
    for(const save of ["failed","passed"]) assert.deepEqual(send({save}).args,["pg","t",choice,save,"a"]);
  }
});

test("E3 · l’esito 4 infonde una sola arma impugnata nell’istanza corrente",()=>{
  const follow="infuse:a",rows=[{instanceId:"a",choiceId:"4",startedTurnKey:"2:0:pg"}];
  const options={turnState:turnStateE,card:{quickActions:[{id:"sword",kind:"attack",label:"Spada",components:[{}]}]}};
  const v={follow,weapon:"sword"};
  const init=activeCase("E3",0,v,rows,options);
  assert.equal(init.form.label,"Infondi");
  assert.ok(init.send({follow}).error);
  assert.deepEqual(init.send(v).params,{sourceId:"pg",instanceId:"a",weaponId:"sword"});
  for(const delta of [{instanceId:"b"},{wildWeaponId:"other"},{wildResolved:true},{startedTurnKey:"1:0:pg"}]) {
    const next=activeCase("E3",0,v,[{...rows[0],...delta}],options);
    assert.notEqual(next.send(v).fn,"infuseWildWeapon");
  }
});

test("E3 · un TS per bersaglio, dado solo su fallimento, nessuna ripetizione dell’Ira",()=>{
  for(const choiceId of ["1","8"]) {
    const follow="save:a",rows=[{instanceId:"a",choiceId,startedTurnKey:"2:0:pg"}];
    const options={turnState:turnStateE};
    assert.equal(activeCase("E3",0,{follow},rows,options).send({follow}).fn,"wildSavePreview");
    const inspection=previewE(choiceId,{dc:17});
    const save=(v,delta={})=>activeCase("E3",0,v,rows,{...options,inspection:{...inspection,...delta}}).send(v);
    const v={follow,"save:t":"failed"};
    assert.ok(save({follow}).error);
    assert.ok(save(v).error);
    assert.ok(save({...v,roll:13}).error);
    const hit=save({...v,roll:6});
    assert.equal(hit.fn,"resolveWildSave");
    assert.deepEqual(hit.params.saves,[{id:"t",save:"failed"}]);
    assert.equal(hit.params.roll,6);
    assert.equal(save({...v,"save:t":"passed"}).fn,"resolveWildSave");
    assert.equal(save(v,{id:"expired"}).fn,"wildSavePreview");
    assert.equal(save(v,{choice:"4"}).fn,"wildSavePreview");
  }
  for(const choiceId of ["2","3","5","6","7"]) {
    const q=activeCase("E3",0,{},[{instanceId:"a",choiceId}]);
    assert.equal(q.form.kind,"end");
  }
});

test("E4 · le quattro voci sono raggiungibili, le scansioni non riattivano né spendono",()=>{
  for(let i=0;i<4;i++) {
    const {card,feature,form}=choiceCase("E4",i);
    assert.equal(pcAttackFeatureEntries(card).find(e=>e.featureId===feature.id)?.mode,"activate",feature.id);
    if(i<2) assert.equal(form.kind,"activate");
  }
  for(const [index,fn] of ["magicSchoolsNearby","divineSenseReport"].entries()) {
    const v={follow:"scan:a"};
    const r=activeCase("E4",index,v);
    assert.equal(r.form.activeId,"a");
    assert.deepEqual(r.send(v),{fn,args:["pg","a"]});
    const end={follow:"end:a"};
    assert.equal(activeCase("E4",index,end).send(end).fn,"deactivateClassFeature");
  }
  const feral=choiceCase("E4",2);
  assert.equal(feral.send().fn,"feralReport");
  assert.match(feral.form.note,/udito/);
  const portal=choiceCase("E4",3);
  assert.ok(portal.send().error);
  const scan=choiceCase("E4",3,{values:{portal:"scan"}});
  assert.ok(scan.send({portal:"scan"},[]).error);
  assert.deepEqual(scan.send({portal:"scan"},["p2","p1"]).portalIds,["p2","p1"]);
  assert.deepEqual(portal.send({portal:"record"}).params,{sourceId:"pg",featureId:portal.feature.id});
});

test("E · dieci ID distinti e nessuna voce caduta in consultazione",()=>{
  const rows=audit.filter(r=>/^E[1-4]$/.test(r.lot));
  assert.equal(new Set(rows.map(r=>r.featureId)).size,10);
  for(const row of rows) {
    const feature=getClassFeatureDefinition(row.featureId);
    assert.equal(pcAttackFeatureEntries(profile(feature)).find(e=>e.featureId===feature.id)?.mode,"activate",feature.id);
  }
});

test("E1 · due effetti sullo stesso bersaglio hanno etichette diverse",()=>{
  const {form}=activeCase("E1",2,{},["a","b"].map(instanceId=>({instanceId,targetIds:["pg"]})));
  const labels=form.fields[0].options.map(o=>o.label);
  assert.equal(new Set(labels).size,labels.length);
});

test("F1 · sei destinazioni esplicite, senza effetto o spesa al clic",()=>{
  const ids=[
    "barbaro-cammino-dell-araldo-della-tempesta-anima-tempestosa",
    "barbaro-cammino-della-bestia-anima-bestiale","barbaro-campione-primordiale",BOND,
    "guerriero-maestro-di-battaglia-conosci-il-tuo-nemico","ladro-pianificatore-manipolatore-intuitivo"
  ];
  assert.deepEqual(audit.filter(r=>r.lot==="F1").map(r=>r.featureId),ids);
  for(const [index,id] of ids.entries()) {
    const {card,form,send}=choiceCase("F1",index);
    assert.equal(pcAttackFeatureEntries(card).find(e=>e.featureId===id)?.mode,"activate",id);
    assert.equal(form.kind,"sheet",id);
    assert.equal(form.configureFeatureId,id);
    assert.match(form.label,/scheda/i);
    assert.ok(send().error);
  }
  const {form}=choiceCase("F1",3,{quickActions:[{...blade,bondedWeapon:true}]});
  assert.equal(form.label,"Richiama");
  assert.equal(form.configureFeatureId,BOND);
});

test("F2 · le due voci senza legame aprono la scheda, mai Attiva",()=>{
  assert.equal(audit.filter(row=>row.lot==="F2").length,2);
  for (const index of [0,1]) {
    const {form,feature,card,send}=choiceCase("F2",index);
    assert.equal(form.kind,"sheet");
    assert.equal(form.configureFeatureId,feature.id);
    assert.equal(pcAttackFeatureEntries(card).find(e=>e.featureId===feature.id).mode,"activate");
    assert.ok(send().error);
  }
});
