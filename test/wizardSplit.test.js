import test from "node:test";
import assert from "node:assert/strict";
import {getSpellDefinition} from "../src/spells-srd.js";
import {metamagicOffers} from "../src/metamagicCast.js";
import {TWINNED} from "../src/metamagicTwinned.js";
import {buildSpellUnifiedPanelContract,createSpellPanelSession} from "../src/spellUnifiedPanelCore.js";
import {buildSpellUnifiedAreaCommand} from "../src/spellUnifiedAreaAdapter.js";
import {buildSpellUnifiedLifecycleRequest} from "../src/spellUnifiedLifecycleAdapter.js";
import {ID} from "../src/constants.js";
import {splitEnchantmentContract} from "../src/wizardSplit.js";
const feature="mago-scuola-di-ammaliamento-ammaliamento-condiviso";
const school="mago-scuola-di-ammaliamento";
const profile=(level=10,subclassId=school)=>({characterBuild:[{classId:"mago",subclassId,level}]});
const actor=(card=profile())=>({id:"a",metadata:{[ID+"/meta"]:{initiativeCard:card}}});
const cast=(spellId,card,extra={},ids=["b","c"])=>{
  const base=buildSpellUnifiedPanelContract({spellId,phase:"cast"});
  const session={...createSpellPanelSession({contract:base,casterId:"a",slotLevel:getSpellDefinition(spellId).level,targetIds:ids,
    outcomes:Object.fromEntries(ids.map(id=>[id,id==="b"?"failed":"passed"])),hpValues:{damage:7}}),...extra};
  const contract=splitEnchantmentContract(base,actor(card),session);
  return {contract,base,session};
};
const command=({contract,session})=>buildSpellUnifiedAreaCommand({contract,session,candidateTargetIds:session.targetIds,
  spatialValidation:{pairwiseDistancesMeters:[{targetIds:["b","c"],distanceMeters:16}],casterDistancesMeters:{b:1,c:1,d:1}},
  source:{sceneEpoch:1,operationId:"test"}});
test("MG6e · dal 10° da Ammaliatore, anche multiclasse. Niente trucchetti, aree, effetti già attivi o terzi bersagli",()=>{
  for (const [id,card,extra] of [
    ["hold-person",profile(9)],["hold-person",profile(20,"mago-scuola-di-illusione")],
    ["hold-person",{...profile(),classFeaturesConfigured:true,enabledClassFeatureIds:[]}],
    ["hold-person",undefined,{slotLevel:3}],["hold-person",undefined,{phase:"resolve"}],
    ["hold-person",undefined,{activeActionId:"repeat"}],["hold-person",undefined,{triggerRuntime:{}}],
    ["bless"],["sleep"],["mass-suggestion"],["vicious-mockery"],["tasha-scheggia-della-mente"],["polymorph"]
  ]) {
    const {base,contract}=cast(id,card,extra);
    assert.equal(contract,base,id);
  }
  const twin=cast("hold-person");
  assert.equal(twin.base.presentation.targeting.limit.maximum,1);
  assert.equal(twin.contract.presentation.targeting.limit.maximum,2);
  assert.ok(command(cast("hold-person",undefined,{},["b"])).valid);
  assert.equal(command(cast("hold-person",undefined,{},["b","c","d"])).valid,false);
  const c=command(twin);
  assert.equal(c.outcomes.byTarget.b,"failed");
  assert.equal(c.outcomes.byTarget.c,"passed");
  assert.equal(c.targeting.ignoreTargetLimit,false);
});
test("MG6e · i 25 incantesimi singoli del catalogo, compresi TS, danni e magie senza TS iniziale",()=>{
  const direct=["heroism","irresistible-dance","power-word-stun","xanathar-parola-del-potere-dolore","phb2014-sortilegio"];
  for(const id of direct) {
    const input=cast(id);
    assert.equal(input.contract.presentation.targeting.limit.maximum,2,id);
    assert.doesNotThrow(()=>buildSpellUnifiedLifecycleRequest(input),id);
  }
  for(const id of ["animal-friendship","charm-person","command","dominate-beast","dominate-monster","dominate-person","feeblemind",
    "geas","hideous-laughter","hold-monster","hold-person","modify-memory","power-word-kill","suggestion","legacy-tashas-mind-whip",
    "xanathar-charme-sui-mostri","xanathar-nemici-in-abbondanza","phb2014-duello-obbligato","phb2014-sussurri-dissonanti","phb2014-corona-di-follia"]) {
    const c=command(cast(id));
    assert.ok(c.valid,id+" "+JSON.stringify(c.errors));
    assert.equal(c.targeting.capacity.maximum,2,id);
  }
});
test("MG6e · evita l’offerta a pagamento quando il secondo bersaglio è già disponibile",()=>{
  const card={characterBuild:[...profile().characterBuild,{classId:"stregone",level:5}],
    classFeaturesConfigured:true,enabledClassFeatureIds:["stregone-fonte-di-magia","stregone-metamagia",TWINNED,feature]};
  const {base,session,contract}=cast("hold-person",card);
  assert.equal(contract.presentation.targeting.limit.maximum,2);
  const options=()=>metamagicOffers(actor(card),getSpellDefinition("hold-person"),{},session,base.presentation.targeting);
  assert.ok(!options().some(o=>o.id===TWINNED));
  card.enabledClassFeatureIds.pop();
  assert.ok(options().some(o=>o.id===TWINNED));
});
