import test from "node:test";
import assert from "node:assert/strict";
import {getSpellDefinition} from "../src/spells-srd.js";
import {metamagicOffers,metamagicSpend} from "../src/metamagicCast.js";
import {TWINNED,twinContract} from "../src/metamagicTwinned.js";
import {buildSpellUnifiedPanelContract} from "../src/spellUnifiedPanelCore.js";
import {createSpellPanelSession} from "../src/spellUnifiedPanelCore.js";
import {buildSpellUnifiedAreaCommand} from "../src/spellUnifiedAreaAdapter.js";
import {buildSpellUnifiedLifecycleRequest} from "../src/spellUnifiedLifecycleAdapter.js";
import {ID} from "../src/constants.js";

const card={characterBuild:[{classId:"stregone",level:5}],classFeaturesConfigured:true,
  enabledClassFeatureIds:["stregone-fonte-di-magia","stregone-metamagia",TWINNED]};
const caster={id:"a",metadata:{[ID+"/meta"]:{initiativeCard:card,
  classFeatureState:{resources:{"stregone-punti-stregoneria":{current:4}}}}}};
const context=(spellId,slotLevel)=>[caster,getSpellDefinition(spellId),{},{slotLevel,targetIds:["b","c"]},
  buildSpellUnifiedPanelContract({spellId,slotLevel}).presentation.targeting];
function spend([pc,spell,state,session,targeting],choice) {
  return metamagicSpend(pc,spell,state,session,choice,"test",targeting);
}

test("ST3i11 · due destinatari di Vincolo di Interdizione con un solo costo",()=>{
  const c=context("warding-bond",2);
  const [option]=metamagicOffers(...c);
  assert.equal(option?.amount,2);
  assert.equal(spend(c,option.value).pointCost.adjustment.delta,-2);
  const contract=twinContract(buildSpellUnifiedPanelContract({spellId:"warding-bond",phase:"cast"}));
  const session=createSpellPanelSession({contract,casterId:"a",targetIds:["b","c"],slotLevel:2});
  const request=buildSpellUnifiedLifecycleRequest({contract,session});
  assert.deepEqual(request.targetIds,["b","c"]);
});

test("ST3i7 · Metamorfosi ammette due creature, Metamorfosi Pura consente anche oggetti",()=>{
  for(const [id,level,allowed] of [["polymorph",4,true],["true-polymorph",9,false]]) {
    const c=context(id,level);
    c[0]={id:"a",metadata:{[ID+"/meta"]:{initiativeCard:{...card,characterBuild:[{classId:"stregone",level:20}]}}}};
    assert.equal(metamagicOffers(...c).length,Number(allowed));
  }
});

test("ST3i6 · Parole del Potere e incantesimi con un unico destinatario",()=>{
  for (const id of ["power-word-kill","power-word-stun","xanathar-parola-del-potere-dolore","maze",
    "irresistible-dance","message","sending","xanathar-legame-con-le-bestie","phb2014-telepatia"]) {
    const level=getSpellDefinition(id).level;
    const c=context(id,level);
    c[0]={id:"a",metadata:{[ID+"/meta"]:{initiativeCard:{...card,characterBuild:[{classId:"stregone",level:20}]}}}};
    const [option]=metamagicOffers(...c);
    assert.equal(option?.amount,level||1,id);
    assert.equal(spend(c,option.value).pointCost.adjustment.delta,-(level||1));
  }
});

test("ST3i5 · il lancio registrato include due destinatari senza applicare PF",()=>{
  for(const id of ["inflict-wounds","poison-spray","sacred-flame","shocking-grasp",
    "xanathar-infestazione","xanathar-rintocco-dei-morti","phb2014-frusta-di-spine","phb2014-globo-cromatico"]) {
    const level=getSpellDefinition(id).level;
    const c=context(id,level),[option]=metamagicOffers(...c);
    assert.equal(option?.amount,1,id);
    const contract=twinContract(buildSpellUnifiedPanelContract({spellId:id,phase:"cast"}));
    const session=createSpellPanelSession({contract,casterId:"a",targetIds:["b","c"],slotLevel:level});
    const request=buildSpellUnifiedLifecycleRequest({contract,session});
    assert.equal(request.recordOnly,true,id);
    assert.deepEqual(request.targetIds,["b","c"]);
  }
  for(const id of ["fire-bolt","xanathar-dardo-di-caos","xanathar-ferocia-primordiale","acid-arrow"]) {
    assert.deepEqual(metamagicOffers(...context(id,getSpellDefinition(id).level)),[],id);
  }
});

test("ST3i5 · Deflagrazione Occulta conta anche i livelli delle altre classi",()=>{
  for (const [level,eligible] of [[1,true],[2,false],[8,false]]) {
    const characterBuild=[{classId:"stregone",level:3},{classId:"warlock",level}];
    const c=context("eldritch-blast",0);
    c[0]={id:"a",metadata:{[ID+"/meta"]:{initiativeCard:{...card,characterBuild}}}};
    assert.equal(metamagicOffers(...c).length,Number(eligible));
    c[3].castContext={characterLevel:5};
    assert.equal(metamagicOffers(...c).length,0);
  }
});

test("ST3i3 · cure, stabilizzazione e rimozioni conservano due destinatari",()=>{
  for (const [spellId,level,choices] of [["cure-wounds",1],["healing-word",3],["heal",6],
    ["spare-the-dying",0],["phb2014-parola-del-potere-guarire",9],["regenerate",7],
    ["lesser-restoration",2,["Paralizzato","Accecato"]],["greater-restoration",5,["Affascinato","Pietrificato"]]]) {
    const c=context(spellId,level);
    c[0]={id:"a",metadata:{[ID+"/meta"]:{initiativeCard:{...card,characterBuild:[{classId:"stregone",level:20}]}}}};
    const [option]=metamagicOffers(...c);
    assert.equal(option?.amount,level||1,spellId);
    assert.equal(spend(c,option.value).pointCost.adjustment.delta,-(level||1));
    const contract=twinContract(buildSpellUnifiedPanelContract({spellId,phase:"cast",slotLevel:level}));
    const targetContext=choices ? {b:{cleanseCondition:choices[0]},c:{cleanseCondition:choices[1]}} : {};
    const session=createSpellPanelSession({contract,casterId:"a",slotLevel:level,targetIds:["b","c"],
      hpValues:{healing:6},targetContext});
    if (spellId==="regenerate") {
      const request=buildSpellUnifiedLifecycleRequest({contract,session});
      assert.deepEqual(request.targetIds,["b","c"]);
      continue;
    }
    const result=buildSpellUnifiedAreaCommand({contract,session,candidateTargetIds:["b","c"],
      spatialValidation:{casterDistancesMeters:{b:1,c:1}},source:{sceneEpoch:1,operationId:"test"}});
    assert.equal(result.valid,true,spellId+" "+JSON.stringify(result.errors));
    assert.deepEqual(result.targeting.targetIds,["b","c"]);
    assert.equal(result.targeting.ignoreTargetLimit,false);
    if(choices) assert.deepEqual(result.targeting.targetContexts,targetContext);
    if(["cure-wounds","healing-word"].includes(spellId)) assert.equal(result.hp.amount,6);
  }
  for(const [id,level] of [["mass-healing-word",3],["xanathar-trasferimento-di-vita",3]]) {
    assert.deepEqual(metamagicOffers(...context(id,level)),[],id);
  }
});

test("ST3i2 · il livello base consente due TS indipendenti e conserva la gittata",()=>{
  function command(spellId,twinned,ids=["b","c"]) {
    const base=buildSpellUnifiedPanelContract({spellId,phase:"cast"});
    const contract=twinned ? twinContract(base) : base;
    const session=createSpellPanelSession({contract,casterId:"a",slotLevel:contract.presentation.slot.default,
      targetIds:ids,outcomes:{b:"failed",c:"passed",...(ids.includes("d")?{d:"failed"}:{})}});
    return buildSpellUnifiedAreaCommand({contract,session,candidateTargetIds:ids,
      spatialValidation:{pairwiseDistancesMeters:[{targetIds:["b","c"],distanceMeters:16}],
        casterDistancesMeters:{b:4,c:12,d:6}},source:{sceneEpoch:1,operationId:"test"}});
  }
  const ordinary=command("hold-person",false);
  assert.equal(ordinary.valid,false);
  const c=command("hold-person",true);
  assert.equal(c.valid,true);
  assert.equal(c.targeting.ignoreTargetLimit,false);
  assert.equal(c.targeting.capacity.maximum,2);
  assert.equal(c.outcomes.byTarget.b,"failed");
  assert.equal(c.outcomes.byTarget.c,"passed");
  assert.equal(command("hold-person",true,["b","c","d"]).valid,false);
  assert.equal(command("blindness-deafness",true).valid,false);
  assert.equal(command("dominate-person",true).valid,true);
});

test("ST3i2 · escluse aree, oggetti, bersagli variabili e lanci già multipli",()=>{
  for (const [id,level] of [["hold-person",2],["banishment",4],["phb2014-sussurri-dissonanti",1],
    ["vicious-mockery",0],["xanathar-morsa-del-gelo",0],["tasha-scheggia-della-mente",0]]) {
    assert.equal(metamagicOffers(...context(id,level))[0]?.amount,level||1,id);
  }
  for(const [id,level] of [["hold-person",3],["charm-person",2],["command",2],["disintegrate",6],
    ["xanathar-catapulta",1],["eyebite",6],["telekinesis",5],["burning-hands",1]]) {
    assert.deepEqual(metamagicOffers(...context(id,level)),[],id);
  }
});

test("ST3i · Adepto usa la propria riserva e non finanzia tre punti",()=>{
  const feat={id:"adepto-di-metamagia",choice:{optionIds:["incantesimo-raddoppiato","incantesimo-celato"]}};
  const pc={id:"m",metadata:{[ID+"/meta"]:{initiativeCard:{characterBuild:[{classId:"mago",level:8}],feats:[feat]}}}};
  const c=context("invisibility",2);
  c[0]=pc;
  const [offer]=metamagicOffers(...c).filter(o=>o.id===TWINNED);
  assert.equal(offer?.amount,2);
  assert.equal(spend(c,offer.value).pointCost.pool.id,"talento-adepto-di-metamagia-punti-usi");
  const high=context("haste",3);
  high[0]=pc;
  assert.equal(metamagicOffers(...high).some(o=>o.id===TWINNED),false);
});

test("ST3i · il secondo bersaglio vale solo per il lancio pagato",()=>{
  const contract=buildSpellUnifiedPanelContract({spellId:"heroism"});
  const paired=twinContract(contract);
  assert.equal(contract.presentation.targeting.limit.maximum,1);
  assert.equal(paired.presentation.targeting.limit.maximum,2);
  assert.equal(paired.presentation.inputs.targets.maximum,2);
  const c=context("heroism",1),[offer]=metamagicOffers(...c);
  assert.equal(spend(c,offer.value).twinned,true);
  for (const ids of [[],["a"],["a","a"],["a"," "],["a","b","c"]]) {
    c[3].targetIds=ids;
    assert.throws(()=>spend(c,offer.value),/due creature/);
  }
});

test("ST3i · costo effettivo, trucchetto, punti disponibili e cambio slot",()=>{
  for (const [id,level,expected] of [["heroism",1,1],["haste",3,3],["haste",4,4],["guidance",0,1],
    ["invisibility",2,2],["greater-invisibility",4,4],["barkskin",2,2],["fly",3,3]]) {
    const c=context(id,level),[o]=metamagicOffers(...c);
    assert.equal(o?.amount,expected,id);
    assert.equal(spend(c,o.value).pointCost.adjustment.delta,-expected);
  }
  for(const [id,level] of [["invisibility",3],["heroism",2],["fly",4],["haste",2],["haste",5],
    ["enlarge-reduce",2],["xanathar-soffio-del-drago",2],["magic-weapon",2],["fireball",3]]) {
    assert.deepEqual(metamagicOffers(...context(id,level)),[],id);
  }
  const c=context("haste",3),[offer]=metamagicOffers(...c);
  c[3].slotLevel=4;
  assert.throws(()=>spend(c,offer.value),/non più disponibile/);
});

test("Beffa crudele raddoppiata ammette due TS indipendenti",()=>{
  const contract=twinContract(buildSpellUnifiedPanelContract({spellId:"vicious-mockery",phase:"cast"}));
  const outcomes={b:"failed",c:"passed"};
  const session=createSpellPanelSession({contract,casterId:"a",targetIds:["b","c"],slotLevel:0,outcomes,hpValues:{damage:6}});
  const result=buildSpellUnifiedAreaCommand({contract,session,candidateTargetIds:["b","c"],
    spatialValidation:{casterDistancesMeters:{b:4,c:12}},source:{sceneEpoch:1,operationId:"test"}});
  assert.equal(result.valid,true,JSON.stringify(result.errors));
  assert.deepEqual(result.targeting.targetIds,["b","c"]);
  assert.deepEqual(result.outcomes.byTarget,outcomes);
});
