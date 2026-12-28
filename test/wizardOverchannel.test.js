import test from "node:test";
import assert from "node:assert/strict";
import {cleanup} from "../test-support/sharedHpHarness.js";
const {overchannelOffer,planOverchannel,currentReadiedCast}=await import("../src/wizardOverchannel.js");
const {getSpellDefinition}=await import("../src/spells-srd.js");
const {planClassFeatureStateMutations}=await import("../src/classFeatureStateMutationCore.js");
const {getClassFeatureResourcePool}=await import("../src/classFeatureCatalog.js");
const {surgeDamageDefaults}=await import("../src/wildMagicCast.js");
test.after(cleanup);
const key="com.thebigpicture.initiative/meta",pool="mago-saturazione-magica-usi";
const spell=getSpellDefinition("fireball");
const mage=(uses=0,level=14)=>({id:"a",metadata:{[key]:{hp:60,hpMax:78,tempHp:4,
  initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-invocazione",level}],
    damageDefenses:{immunities:["necrotic"]}},
  classFeatureState:{resources:uses?{[pool]:{current:uses}}:{}}}}});
const cast={phase:"cast",slotLevel:3,targetIds:["b"]};

test("MG5q · l’area vuota conserva la scelta per una creatura che entra più tardi",async()=>{
  const {buildSpellUnifiedPanelContract}=await import("../src/spellUnifiedPanelCore.js");
  const {buildSpellAreaResolutionCommand}=await import("../src/spellAreaResolutionCommandCore.js");
  const {buildSpellAreaResolutionExecutionPlan}=await import("../src/spellAreaResolutionExecutor.js");
  const spellId="cloudkill",slotLevel=5,casterId="a";
  const contract=buildSpellUnifiedPanelContract({spellId,phase:"cast"});
  const actor={...mage(),name:"Maga",type:"IMAGE",layer:"CHARACTER",position:{x:0,y:0}};
  const command=buildSpellAreaResolutionCommand({
    contract,spellId,phase:"cast",source:{kind:"cast",sceneEpoch:3},casterId,slotLevel,
    castContext:{overchannel:true},targetIds:[],candidateTargetIds:[],targetLocked:true,
    placement:{status:"confirmed",confirmed:true,ruleId:"cloudkill:cast",spellId,casterId,targetLocked:true,
      targetIds:[],preview:{type:"circle",start:{x:0,y:0},end:{x:70,y:0},radius:70,
        gridOrigin:{x:0,y:0},dpi:70,targetIds:[],targetLocked:true}},
    sceneEpoch:3,currentSceneEpoch:3,validateSpatial:false,
  });
  assert.equal(command.valid,true,JSON.stringify(command.errors));
  const plan=await buildSpellAreaResolutionExecutionPlan(command,{
    sceneEpoch:3,readItems:async ids=>ids.includes(actor.id)?[actor]:[],readAllItems:async()=>[actor],readSceneMetadata:async()=>({}),isCurrent:()=>true,
    getInitiativeActorId:async()=>null,createSpellInstanceId:()=>"cloud",
    getStaticZoneItems:async()=>[],buildStaticZoneItems:()=>[],
  });
  assert.notEqual(plan.valid,false,JSON.stringify(plan.errors));
  const owner=plan.effectOperations.find(o=>o.type==="spell:upsert"&&o.castContext?.staticZoneOwner);
  assert.equal(owner?.castContext?.overchannel,true);
  assert.equal(owner?.castContext?.slotLevel,5);
});

test("MG5q · le zone con danni ai turni successivi si massimizzano una volta sola",async()=>{
  const {hasActiveSpellDamage}=await import("../src/wizardOverchannel.js");
  for (const id of ["phb2014-nube-di-pugnali","flaming-sphere","black-tentacles","cloudkill","wall-of-fire"]) {
    const s=getSpellDefinition(id);
    assert.equal(hasActiveSpellDamage(id),true,id);
    assert.equal(overchannelOffer(mage(),s,{phase:"prepare",slotLevel:s.level,castContext:{readied:true}})?.level,s.level,id);
    assert.equal(overchannelOffer(mage(),s,{phase:"cast",slotLevel:s.level,triggerRuntime:{instanceId:"cast"}}),null,id);
  }
  for(const id of ["web","gust-of-wind","sleet-storm","fog-cloud"])assert.equal(hasActiveSpellDamage(id),false,id);
});

test("MG5p · il pannello prepara Tocco del Vampiro al massimo anche se i tocchi si risolvono in Attacchi",async()=>{
  const {hasActiveSpellDamage}=await import("../src/wizardOverchannel.js");
  const s=getSpellDefinition("vampiric-touch");
  assert.equal(hasActiveSpellDamage(s.id),true);
  assert.equal(overchannelOffer(mage(1),s,{phase:"prepare",slotLevel:4,castContext:{readied:true}}).dice,8);
  assert.equal(overchannelOffer(mage(1),s,{phase:"cast",slotLevel:4,readiedRelease:{instanceId:"a"}}),null);
});

test("MG5o · la scelta di un incantesimo con effetti successivi è disponibile anche senza tiro iniziale",async()=>{
  for (const id of ["arcane-hand","faithful-hound","xanathar-muro-di-luce","xanathar-debilitazione",
    "phb2014-dardo-stregato","xanathar-minuscole-meteore-di-melf","xanathar-sfera-della-tempesta","xanathar-stretta-della-terra-di-maximilian"]) {
    const s=getSpellDefinition(id),actor=mage();
    const held={phase:"prepare",slotLevel:s.level,castContext:{readied:true}};
    assert.equal(overchannelOffer(actor,s,held)?.level,s.level,id);
    assert.equal(overchannelOffer(actor,s,{...held,slotLevel:6}),null,id);
    assert.equal(overchannelOffer(actor,s,{...cast,slotLevel:s.level,activeActionId:"repeat"}),null,id);
  }
  for(const id of ["telekinesis","heat-metal","arcane-sword","sunbeam","web"])
    assert.equal(overchannelOffer(mage(),getSpellDefinition(id),{phase:"prepare",castContext:{readied:true}}),null,id);
});

test("MG5o · i danni successivi rispettano i dadi dell’azione, il critico e il modificatore",async()=>{
  const {activeDamageMaximum}=await import("../src/wizardActiveDamage.js");
  const {getSpellResolutionAction}=await import("../src/spellActiveResolutionCore.js");
  const amount=(id,act,slotLevel,outcome,overchannel=true,card={abilityModifiers:{int:4}})=>
    activeDamageMaximum({action:getSpellResolutionAction(id,act),slotLevel,castContext:{overchannel}},outcome,card);
  assert.equal(amount("arcane-hand","arcane-hand-clenched",5,"hit"),32);
  assert.equal(amount("arcane-hand","arcane-hand-clenched",5,"critical"),64);
  assert.equal(amount("arcane-hand","arcane-hand-clenched",5,"miss"),null);
  assert.equal(amount("arcane-hand","arcane-hand-clenched",5,"hit",false),null);
  assert.equal(amount("arcane-hand","arcane-hand-clenched",6,"hit"),null);
  assert.equal(amount("arcane-hand","arcane-hand-crush",5,"passed"),16);
  assert.equal(amount("arcane-hand","arcane-hand-crush",5,"passed",true,{}),null);
  assert.equal(amount("phb2014-dardo-stregato","witch-bolt-repeat",5,"failed"),12);
  assert.equal(amount("xanathar-minuscole-meteore-di-melf","melf-meteor",3),12);
  assert.equal(amount("xanathar-sfera-della-tempesta","storm-sphere-lightning",5,"hit"),30);
  assert.equal(amount("arcane-hand","arcane-hand-grasping",5),null);
});

test("MG5n · si sceglie il massimo preparando il danno, senza anticipare i tiri o offrirlo al rilascio",()=>{
  const actor=mage(1);
  const hold={phase:"prepare",castContext:{readied:true,phase:"prepare"}};
  for (const id of ["magic-missile","fireball","blight","scorching-ray","burning-hands","lightning-bolt"]) {
    const s=getSpellDefinition(id),session={...hold,slotLevel:s.level};
    const offer=overchannelOffer(actor,s,session);
    assert.equal(offer?.dice,2*s.level,id);
    assert.deepEqual(surgeDamageDefaults(offer,session).defaults,{});
    assert.equal(overchannelOffer(actor,s,{...session,slotLevel:6}),null,id);
    assert.equal(overchannelOffer(actor,s,{...session,readiedRelease:{instanceId:"p"}}),null,id);
    assert.equal(overchannelOffer(actor,s,{...session,phase:"cast"}),null,id);
  }
  for(const id of ["shield","web","hold-person","fire-bolt","dispel-magic","haste","animate-dead"])
    assert.equal(overchannelOffer(actor,getSpellDefinition(id),hold),null,id);
});

test("MG5n · il massimo dipende dall’istanza in concentrazione, dall’incantesimo e dal suo slot",()=>{
  const actor=mage();
  const context={readied:true,phase:"prepare",slotLevel:4,overchannel:true};
  const held={spellId:"fireball",instanceId:"abc",castContext:context};
  const release={...cast,slotLevel:4,readiedRelease:{instanceId:"abc"}};
  actor.metadata[key]["com.thebigpicture.initiative/spells"]=[held];
  const current=(s=spell,t=release)=>currentReadiedCast(actor,s,t);
  assert.equal(current()?.overchannel,true);
  assert.equal(current(spell,cast),null);
  assert.equal(current(spell,{...release,slotLevel:3}),null);
  assert.equal(current(getSpellDefinition("blight")),null);
  assert.equal(current(spell,{...release,readiedRelease:{instanceId:"old"}}),null);
  delete context.overchannel;
  assert.equal(current()?.readied,true);
  context.phase="cast";
  assert.equal(current(),null);
});
const run=(item,...ops)=>planClassFeatureStateMutations([item],ops,{metadataKey:key});

test("MG5e · Saturazione Magica richiede un incantesimo da Mago lanciato tra 1° e 5°, anche fuori da Invocazione",()=>{
  const item=mage(),offer=(id,slotLevel)=>overchannelOffer(item,getSpellDefinition(id),{...cast,slotLevel});
  assert.equal(offer("fireball",3).dice,0);
  assert.equal(offer("blight",5).level,5);
  assert.equal(offer("fireball",6),null);
  assert.equal(offer("fire-bolt",1),null);
  assert.equal(offer("flame-strike",5),null);
  assert.equal(overchannelOffer(mage(0,13),spell,cast),null);
  for(const other of [{phase:"prepare"},{activeActionId:"x"},{triggerRuntime:{}},{readiedRelease:{instanceId:"e"}}])
    assert.equal(overchannelOffer(item,spell,{...cast,...other}),null);
  const card=item.metadata[key].initiativeCard;
  card.characterBuild.push({classId:"stregone",level:5});
  assert.equal(offer("fireball",3).uncertain,true);
  card.spellbook={spellIds:["fireball"],classBySpell:{"fireball":"stregone"}};
  assert.equal(offer("fireball",3),null);
});

test("MG5e · il massimo cresce con lo slot, il primo uso è gratuito, il riposo lungo cancella gli usi",()=>{
  const item=mage(),first=overchannelOffer(item,spell,cast);
  const defaults=surgeDamageDefaults(first,cast);
  assert.equal(defaults.hpValues.damage,48);
  const higher={...cast,slotLevel:5,hpValues:defaults.hpValues};
  assert.equal(surgeDamageDefaults(overchannelOffer(item,spell,higher),higher,defaults.defaults).hpValues.damage,60);
  const ops=planOverchannel(item,spell,cast,first,null,"first");
  assert.equal(ops.length,1);
  const state=run(item,...ops).results[0].state;
  assert.equal(state.resources[pool].current,1);
  item.metadata[key].classFeatureState=state;
  assert.equal(run(item,...ops).status,"conflict");
  assert.throws(()=>planOverchannel(item,spell,cast,first,null,"wrong"),/Saturazione/);
  const long=run(item,{type:"class-feature:reset-resources",operationId:"rest",sourceId:"a",
    pools:[getClassFeatureResourcePool(pool)],characterBuild:item.metadata[key].initiativeCard.characterBuild,poolIds:[pool]});
  assert.equal(long.results[0].state.resources[pool],undefined);
});

test("MG5e · contraccolpo 2d12 poi 3d12 per livello, PF temporanei prima dei PF e immunità ignorata",()=>{
  for(const [uses,dice] of [[1,6],[2,9],[3,12]]) {
    const item=mage(uses),offer=overchannelOffer(item,spell,cast);
    assert.equal(offer.dice,dice);
    const plan=n=>planOverchannel(item,spell,cast,offer,n,"repeat");
    for(const n of [null,dice-1,15.2,dice*12+1])assert.throws(()=>plan(n),/d12/);
    const ops=plan(15);
    const [update]=ops.find(o=>o.type==="hp:set").updates;
    assert.deepEqual([update.itemId,update.hp,update.tempHp,update.hpIntent.amount],["a",49,0,15]);
    const use=ops.find(o=>o.type==="class-feature:adjust-resource");
    assert.equal(run(item,use).results[0].state.resources[pool].current,uses+1);
    item.metadata[key].initiativeCard.characterBuild[0].level=13;
    assert.equal(run(item,use).status,"conflict");
  }
});
