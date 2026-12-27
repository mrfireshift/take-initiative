import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,damage,meta,items,sdk,history,META_KEY} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const oath="paladino-giuramento-di-redenzione",peace=oath+"-incanalare-divinita-emissario-di-pace";
const channel="paladino-incanalare-divinita-usi";
const turn={order:["p","a","b"],current:0,round:1};
const card=level=>({characterBuild:[{classId:"paladino",subclassId:oath,level}],abilityModifiers:{cha:3,str:2}});
async function setup(level=3) {
  await reset([token("p",{attitude:"pc",inInitiative:true,initiativeCard:card(level)}),
    token("a",{inInitiative:true,attitude:"ally"}),token("b",{inInitiative:true,attitude:"enemy"})]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
}
const {emissaryProtects}=await import("../src/redemptionEmissary.js");
const {actorStateFromMeta,actorStateRestoreMeta,sameActorState}=await import("../src/actorStateArchiveCore.js");
const {magicalDamageDefensesForItem}=await import("../src/spellDamageDefenseCore.js");
const {buildSpellCausality}=await import("../src/combatLogCausalityCore.js");
const {resetClassFeatureResources,shortRestClassFeatureResources,takeGroupRest}=await import("../src/classFeatureRuntime.js");
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

async function fireArrow(sourceId,targetId,outcome) {
  meta(sourceId).initiativeCard={...meta(sourceId).initiativeCard,quickActions:[{id:"arrow",kind:"attack",targetMode:"selection",
    label:"Freccia",range:"ranged",attackBonus:7,components:[{type:"piercing",formula:"1d8+4"}]}]};
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:turn.order.indexOf(sourceId)}});
  const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
  const attacks=createPcAttackRuntime({postDamage:async()=>[],refreshLabels:async()=>{},emitFeature:async()=>{}});
  const {sceneIdentity}=await attacks.getPcAttackPresentation(sourceId,"arrow");
  return attacks.executePcAttack({sourceId,targetId,actionId:"arrow",sceneIdentity,
    attackInstanceId:"emissary-"+sourceId+outcome,outcome,componentAmounts:outcome==="miss"?{}:{c1:19}});
}

test("MG4b13 · Emissario e Interdizione, su un critico resta un solo danno riflesso",async()=>{
  const pool="mago-interdizione-arcana-pf";
  const mage=current=>({
    initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level:9}],abilityModifiers:{int:4},
      damageDefenses:{resistances:["radiant"]}},
    classFeatureState:{resources:{[pool]:{current,maximum:22}}}});
  await setup(20);
  Object.assign(meta("b"),mage(2));
  const hit=await fireArrow("b","p","critical");
  assert.ok(hit.followUps.some(note=>note.includes("1 danno radioso") && note.includes("Interdizione −2")));
  const state=()=>[meta("p").hp,meta("b").hp,meta("b").classFeatureState.resources[pool].current];
  assert.deepEqual(state(),[291,299,0]);
  await undo();
  assert.deepEqual(state(),[300,300,2]);
});

test("P7i · al colpo dimezza il danno, poi riflette metà del residuo anche con PF temporanei",async()=>{
  await setup(20);
  meta("p").tempHp=3;
  meta("b").initiativeCard={damageDefenses:{resistances:["radiant"]}};
  const hit=await fireArrow("b","p","critical");
  assert.equal(hit.attackDamage,9);
  assert.equal(meta("p").hp,294);
  assert.equal(meta("b").hp,298);
  assert.ok(hit.followUps.some(t=>t.includes("Emissario di Redenzione")));
  assert.ok(emissaryProtects(items[0],items[2]));
  await undo();
  assert.equal(meta("b").hp,300);
  assert.equal(meta("p").tempHp,3);
  assert.equal(meta("p").hp,300);
});

test("P7i · un attacco mancato esclude solo il suo bersaglio, anche cambiando mappa, con Annulla",async()=>{
  await setup(20);
  meta("b").actorProfileId="recurring";
  await fireArrow("p","b","miss");
  assert.deepEqual(meta("p").redemptionExcluded,["actor:recurring"]);
  assert.ok(emissaryProtects(items[0],items[1]));
  assert.ok(!emissaryProtects(items[0],token("other",{actorProfileId:"recurring"})));
  await fireArrow("b","p","hit");
  assert.equal(meta("p").hp,281);
  assert.equal(meta("b").hp,300);
  await undo();
  const state=actorStateFromMeta(meta("p"));
  assert.ok(!sameActorState(state,actorStateFromMeta({})));
  assert.deepEqual(actorStateRestoreMeta({},state).redemptionExcluded,["actor:recurring"]);
  await undo();
  assert.ok(emissaryProtects(items[0],items[2]));
});

test("P7i · un incantesimo amico esclude l’alleato, il riposo lungo personale o di gruppo lo ripristina",async()=>{
  await setup(20);
  const causality=buildSpellCausality({eventType:"application/cast",spellId:"bless",casterId:"p",targetIds:["a","p"]});
  await apply([{type:"condition:add",targetIds:["a"],conditionName:"Prono"}],
    {kind:"spell",history:{kind:"spell",label:"Benedizione",payload:{causality}}});
  assert.deepEqual(meta("p").redemptionExcluded,["token:a"]);
  await shortRestClassFeatureResources("p");
  assert.ok(!emissaryProtects(items[0],items[1]));
  await resetClassFeatureResources("p",{longRest:true});
  assert.ok(emissaryProtects(items[0],items[1]));
  await undo();
  assert.deepEqual(meta("p").redemptionExcluded,["token:a"]);
  await takeGroupRest({sourceIds:["p","a"],longRest:true});
  assert.ok(emissaryProtects(items[0],items[1]));
});

test("P7i · danni senza attacco, incantesimi, effetti senza fonte e soglia del 20°",async()=>{
  await setup(19);
  const resist=source=>magicalDamageDefensesForItem(items[0],META_KEY,{source}).resistances.includes("fire");
  assert.ok(!resist(items[1]));
  meta("p").initiativeCard=card(20);
  assert.ok(resist(items[1]) && !resist(items[0]) && !resist(null));
  await apply([damage("a",2)],{sourceId:"p",history:{kind:"test",label:"Danno",payload:{}}});
  assert.ok(!resist(items[1]) && resist(items[2]));
});

test("P7e · Emissario di Pace spende il bonus e l’uso comune, dura dieci minuti e si annulla",async()=>{
  await setup();
  const activate=()=>activateClassFeature({sourceId:"p",featureId:peace});
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}});
  await assert.rejects(activate(),/turno/);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  await activate();
  assert.equal(meta("p").pcAttackState.monkTurn.bonus,"peace");
  assert.equal(meta("p").classFeatureState.resources[channel].current,0);
  const active=meta("p").classFeatureState.instances.find(i=>i.featureId===peace);
  assert.equal(active.expiresRound,100);
  await undo();
  assert.ok(!meta("p").pcAttackState && !meta("p").classFeatureState?.resources?.[channel]);
});

const violent=oath+"-incanalare-divinita-intimorire-i-violenti";
const {useReactionFeature}=await import("../src/reactionFeatureRuntime.js");
const {reactionPromptCandidates}=await import("../src/reactionPromptView.js");
const response=(save,amount=15)=>useReactionFeature({sourceId:"p",featureId:violent,
  visualTargetIds:["b"],violentSave:save,violentDamage:amount});
function bounds(distance) {
  sdk.scene.items.getItemBounds=async([id])=>{
    const x=id==="b"?distance:0;
    return {center:{x,y:0},min:{x:x-50,y:-50},max:{x:x+50,y:50},width:100,height:100};
  };
}

test("P7f · solo danni da un attacco a un altro entro 9 m dall’attaccante, con CD del Paladino",async()=>{
  await setup();
  const offer=(attackRoll=true,amount=15,id="a",meters=9)=>reactionPromptCandidates({
    event:{trigger:"damage",attackerId:"b",targetIds:[id],attackRoll},items,state:turn,distance:()=>meters,
    violentDamage:amount},"after").find(c=>c.reactionId==="rebuke-the-violent");
  assert.ok(!offer(false));
  assert.ok(!offer(true,0));
  assert.ok(!offer(true,15,"p"));
  assert.ok(!offer(true,15,"a",12));
  assert.equal(offer()?.violentDamage,15);
  assert.match(offer().short,/CD 13/);
});

test("P7f · TS e resistenza si applicano in ordine, costo e PF si annullano insieme",async()=>{
  await setup();
  bounds(1400);
  assert.equal((await response("failed")).ok,false);
  bounds(300);
  assert.equal((await response("failed",0)).ok,false);
  assert.equal((await response("")).ok,false);
  meta("b").initiativeCard={damageDefenses:{resistances:["radiant"]}};
  const used=await response("passed");
  assert.ok(used.ok,used.message);
  assert.equal(meta("b").hp,297);
  assert.equal(meta("p").classFeatureState.resources[channel].current,0);
  assert.equal((await response("failed")).ok,false);
  await undo();
  assert.equal(meta("b").hp,300);
  assert.ok(!meta("p").classFeatureState?.resources?.[channel]);
  assert.ok((await response("failed")).ok);
  assert.equal(meta("b").hp,293);
});

const aura=oath+"-aura-del-guardiano";
const guardian={reactionId:"aura-of-guardian",reactorId:"p",featureId:aura,targetId:"a",reactorName:"Paladino"};
test("P7g · Aura del Guardiano protegge un’altra creatura entro 3 m, poi 9, anche senza tiro per colpire",async()=>{
  for (const [level,meters] of [[6,0],[7,3],[17,3],[18,9]]) {
    await setup(level);
    const offer=(distance,id="a")=>reactionPromptCandidates({event:{trigger:"damage",attackerId:"b",targetIds:[id]},
      items,state:turn,distance:()=>distance},"before").find(c=>c.reactionId===guardian.reactionId);
    if (meters) assert.equal(offer(meters).protectedId,"a");
    assert.ok(!offer(meters+1));
    assert.ok(!offer(0,"p"));
  }
});

test("MG4b12 · Aura del Guardiano riceve solo l’eccedenza del protetto senza ridurla di nuovo",async()=>{
  await setup(7);
  const pool="mago-interdizione-arcana-pf";
  for (const item of items) item.position={x:item.id==="p"?0:100,y:0};
  for (const [id,current] of [["p",8],["a",3]]) {
    meta(id).initiativeCard={characterBuild:[...(id==="p"?card(7).characterBuild:[]),
      {classId:"mago",subclassId:"mago-scuola-di-abiurazione",level:9}],abilityModifiers:{int:4},
      damageDefenses:{resistances:["piercing"]}};
    meta(id).classFeatureState={resources:{[pool]:{current,maximum:22}}};
  }
  meta("b").initiativeCard={quickActions:[{id:"arrow",kind:"attack",targetMode:"selection",label:"Freccia",range:"ranged",
    attackBonus:7,components:[{type:"piercing",formula:"1d8+4"}]}]};
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:2}});
  const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
  const runtime=createPcAttackRuntime({postDamage:async()=>[],refreshLabels:async()=>{},emitFeature:async()=>{}});
  const {sceneIdentity}=await runtime.getPcAttackPresentation("b","arrow");
  await runtime.executePcAttack({sourceId:"b",targetId:"a",actionId:"arrow",sceneIdentity,
    attackInstanceId:"guardian-ward",outcome:"hit",componentAmounts:{c1:9},damageReactions:[guardian]});
  const state=id=>[meta(id).hp,meta(id).classFeatureState.resources[pool].current];
  assert.deepEqual(state("a"),[300,0]);
  assert.deepEqual(state("p"),[297,8]);
  await undo();
  assert.deepEqual(state("a"),[300,3]);
  assert.deepEqual(state("p"),[300,8]);
});

test("P7g · il Paladino prende il danno effettivo senza ridurlo di nuovo, Annulla restituisce PF e reazione",async()=>{
  await setup(7);
  for (const item of items) item.position={x:item.id==="p"?0:100,y:0};
  meta("a").initiativeCard={damageDefenses:{resistances:["piercing"]}};
  meta("p").initiativeCard.damageDefenses={immunities:["piercing"]};
  meta("p").tempHp=1;
  meta("b").initiativeCard={quickActions:[{id:"arrow",kind:"attack",targetMode:"selection",label:"Freccia",range:"ranged",
    attackBonus:7,components:[{type:"piercing",formula:"1d8+4"}]}]};
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:2}});
  const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
  const damaged=[];
  const attacks=createPcAttackRuntime({postDamage:async({item})=>{damaged.push(item.id);return [];},refreshLabels:async()=>{},emitFeature:async()=>{}});
  const {sceneIdentity}=await attacks.getPcAttackPresentation("b","arrow");
  const strike=(id,amount=9)=>attacks.executePcAttack({sourceId:"b",targetId:"a",actionId:"arrow",sceneIdentity,
    attackInstanceId:id,outcome:"hit",componentAmounts:{c1:amount},damageReactions:[guardian]});
  await assert.rejects(strike("immune",1),/danno/);
  items[0].position.x=1900;
  await assert.rejects(strike("far"),/entro/);
  items[0].position.x=0;
  await strike("first");
  assert.equal(meta("a").hp,300);
  assert.equal(meta("p").tempHp ?? 0,0);
  assert.equal(meta("p").hp,297);
  assert.deepEqual(damaged,["p"]);
  await assert.rejects(strike("second"),/reazione/);
  await undo();
  assert.equal(meta("p").hp,300);
  assert.equal(meta("p").tempHp,1);
  await strike("third");
  assert.equal(meta("p").hp,297);
});

const end=(n=1)=>({phase:"end",turnKey:n+":0:p",actorId:"p"});
test("P7h · Spirito Protettivo richiede meno di metà PF e un fine turno senza incapacità",async()=>{
  const {protectiveSpiritUpdates}=await import("../src/protectiveSpirit.js");
  const gain=(level,hp,extra={},boundaries=[end()])=>protectiveSpiritUpdates(
    [token("p",{hp,hpMax:40,inInitiative:true,initiativeCard:card(level),...extra})],
    boundaries,["p"],sides=>{assert.equal(sides,6);return 4;})[0]?.hp;
  assert.equal(gain(15,19),30);
  assert.equal(gain(15,20),undefined);
  assert.equal(gain(15,20,{hpMax:41}),31);
  assert.equal(gain(14,10),undefined);
  assert.equal(gain(15,0),undefined);
  assert.equal(gain(15,10,{conditions:[{condition:"Stordito"}]}),undefined);
  assert.equal(gain(15,10,{conditions:[{summaryParts:[{id:"no-healing"}]}]}),undefined);
  assert.equal(gain(15,10,{initiativeCard:{...card(15),classFeaturesConfigured:true,enabledClassFeatureIds:[]}}),undefined);
  assert.equal(gain(15,10,{},[{...end(),phase:"start"}]),undefined);
  assert.equal(gain(16,3,{},[end(),end(),end(2),end(3)]),27);
});

test("P7h · il d6 è applicato una sola volta con il cambio turno e Annulla ripristina i PF",async()=>{
  await setup(15);
  Object.assign(meta("p"),{hp:90,tempHp:8});
  const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
  const tick=()=>runEffectsMutation([{type:"effects:tick-boundaries",targetIds:["p"],boundaries:[end()]}],
    {kind:"effects:tick-boundaries",targetIds:["p"],commandId:"spirit-p7h"});
  requireAppliedEffectsMutation(await tick());
  const after=meta("p").hp;
  assert.ok(after>=98 && after<=103);
  await tick();
  assert.equal(meta("p").hp,after);
  assert.equal(meta("p").tempHp,8);
  await undo();
  assert.equal(meta("p").hp,90);
});
