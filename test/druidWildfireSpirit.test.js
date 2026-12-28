import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,items,sdk,history,apply} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {activateClassFeature,deactivateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const id="druido-circolo-della-fiamma-evocare-spirito-della-fiamma";
const uses=()=>meta("d").classFeatureState?.resources?.["druido-forma-selvatica-usi"]?.current;
const spirits=()=>meta("d").conditions?.instances?.filter(c=>c.effectId===id && c.active!==false)||[];
const active=()=>meta("d").classFeatureState?.instances?.filter(i=>i.featureId===id)||[];
const action=()=>meta("d").pcAttackState?.monkTurn?.actionFeature;
const summon=(extra={})=>activateClassFeature({sourceId:"d",featureId:id,...extra});
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","b"],round,current}});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function setup() {
  const characterBuild=[{classId:"druido",level:6,subclassId:"druido-circolo-della-fiamma"},{classId:"mago",level:14}];
  await reset([token("d",{attitude:"pc",hp:28,hpMax:36,initiativeCard:{characterBuild,abilityModifiers:{wis:3}}}),
    token("b",{attitude:"ally",hp:10,hpMax:14})]);
  items[1].position={x:100,y:0};
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await turn();
}
const makeImage=(image,grid)=>{
  const item={type:"IMAGE",image,grid};
  const builder={build:()=>item};
  for (const key of ["name","id","plainText","position","layer","visible","metadata"])
    builder[key]=value=>{item[key]=value;return builder};
  return builder;
};
const place=(x=300,extra={})=>summon({position:{x,y:0},makeImage,askWildfire:async()=>false,...extra});
const pets=()=>items.filter(i=>i.metadata[ID+"/meta"]?.wildfireSpirit);
const revival="druido-circolo-della-fiamma-recupero-ardente";
const recover=()=>activateClassFeature({sourceId:"d",featureId:revival});
const daily=()=>meta("d").classFeatureState?.resources?.[revival+"-usi"]?.current;
async function down(level=14) {
  await setup();
  meta("d").initiativeCard.characterBuild[0].level=level;
  meta("d").initiativeCard.characterBuild[1].level=20-level;
  meta("d").hpMax=37;
  await place(600);
  await turn(1,1);
  await apply([{type:"condition:add",targetIds:["d"],conditionName:"Prono",instanceIds:{d:"prone"},options:{manualRemoval:true}},
    {type:"hp:set",updates:[{itemId:"d",hp:0,hpMax:37,hpIntent:{mode:"damage",amount:30,eventId:"attack"}}]}]);
  assert.equal(meta("d").hp,0);
  assert.ok(meta("d").conditions.instances.some(c=>c.type==="hp-zero"));
  return pets()[0].id;
}
test("DR9k · il Druido a terra si rialza a metà dei PF massimi, senza reazione, con un unico Annulla",async()=>{
  const pet=await down();
  const before=await history.getHistoryEntries();
  await recover();
  assert.equal((await history.getHistoryEntries()).length,before.length+1);
  assert.equal(meta("d").hp,18);
  assert.equal(daily(),0);
  assert.equal(uses(),1);
  assert.equal(active().length,0);
  assert.equal(pets().length,0);
  assert.ok(!meta("d").conditions?.instances?.some(c=>["Privo di sensi","Reazione usata","Prono"].includes(c.condition)));
  await assert.rejects(recover());
  await undo();
  assert.equal(meta("d").hp,0);
  assert.equal(pets()[0].id,pet);
  assert.equal(active().length,1);
  assert.equal(daily()??1,1);
  assert.ok(meta("d").conditions.instances.some(c=>c.condition==="Prono"));
  assert.ok(meta("d").conditions.instances.some(c=>c.type==="hp-zero"));
});

test("DR9k · 36 m inclusi, spirito di un altro, uso esaurito, morte e soglia da Druido",async()=>{
  await down(13);
  await assert.rejects(recover());
  await down();
  const pet=pets()[0];
  pet.position.x=2500;
  await assert.rejects(recover());
  pet.position.x=2400;
  const owner=meta(pet.id).wildfireSpirit;
  owner.sourceId="b";
  await assert.rejects(recover());
  owner.sourceId="d";
  meta("d").classFeatureState.resources[revival+"-usi"]={current:0};
  await assert.rejects(recover());
  delete meta("d").classFeatureState.resources[revival+"-usi"];
  const list=meta("d").conditions.instances;
  list.push({id:"dead",condition:"Morto",active:true});
  await assert.rejects(recover());
  list.pop();
  assert.equal(meta("d").hp,0);
  await recover();
  assert.equal(meta("d").hp,18);
});

test("DR9k · Recupero Ardente si ricarica al riposo lungo, non al breve",async()=>{
  const {shortRestClassFeatureResources,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
  await down();
  await recover();
  assert.equal(daily(),0);
  await shortRestClassFeatureResources("d");
  assert.equal(daily(),0);
  await resetClassFeatureResources("d",{longRest:true});
  assert.equal(daily()??1,1);
});

test("DR9k · a terra senza perdita di sensi dovuta ai PF o senza lo spirito non basta",async()=>{
  await down();
  const pill=meta("d").conditions.instances.find(c=>c.type==="hp-zero");
  pill.type="manual";
  await assert.rejects(recover());
  pill.type="hp-zero";
  meta(pets()[0].id).hp=0;
  await assert.rejects(recover());
  assert.equal(daily()??1,1);
  assert.equal(meta("d").hp,0);
});

test("DR9b · spirito entro 9 m, statistiche da druido, bonus del multiclasse e Annulla",async()=>{
  await setup();
  const {instance}=await place(600);
  assert.equal(pets().length,1);
  const pet=pets()[0],data=meta(pet.id),card=data.initiativeCard;
  assert.equal(spirits()[0].mechanics.wildfireId,pet.id);
  assert.deepEqual(data.wildfireSpirit,{sourceId:"d",instanceId:instance.instanceId});
  assert.equal(pet.position.x,600);
  assert.equal(data.hp,35);
  assert.equal(data.hpMax,35);
  assert.equal(card.armorClass,13);
  assert.equal(card.speed,9);
  assert.equal(card.monster.speeds.fly,9);
  assert.equal(card.monster.hover,true);
  assert.equal(card.monster.tokenSize,"small");
  assert.equal(card.monster.conditionImmunities.length,5);
  assert.deepEqual(card.damageDefenses.immunities,["fire"]);
  assert.equal(card.quickActions[0].attackBonus,9);
  assert.equal(card.quickActions[0].components[0].formula,"1d6+6");
  assert.equal(card.quickActions[0].components[0].type,"fire");
  assert.equal(card.quickActions[0].rangeFeet.normal,60);
  assert.equal(uses(),1);
  assert.equal(action(),id);
  await undo();
  assert.equal(pets().length,0);
  assert.equal(active().length,0);
  assert.equal(uses()??2,2);
  assert.ok(!action());
});
test("DR9b · punto occupato, fuori gittata o non valido non costa azione né usi",async()=>{
  await setup();
  for (const x of [100,800,NaN]) {
    await assert.rejects(place(x));
    assert.equal(pets().length,0);
    assert.equal(uses()??2,2);
    assert.ok(!action());
  }
});
test("DR9b · sostituzione anche sulla stessa casella, congedo e Annulla insieme alla pedina",async()=>{
  await setup();
  const first=(await place()).instance;
  const old=structuredClone(pets()[0]);
  await turn(2);
  await assert.rejects(place(300,{expectedSpirit:"cambiato"}));
  await place(300,{expectedSpirit:first.instanceId});
  assert.equal(pets().length,1);
  assert.notEqual(pets()[0].id,old.id);
  await undo();
  assert.deepEqual(pets(),[old]);
  assert.equal(uses(),1);
  await deactivateClassFeature("d",first.instanceId);
  assert.equal(pets().length,0);
  await undo();
  assert.deepEqual(pets(),[old]);
  assert.equal(active()[0].instanceId,first.instanceId);
});
test("DR9b · morte del druido rimuove solo la propria evocazione, anche con due spiriti",async()=>{
  await setup();
  await place();
  const other=token("other",{...structuredClone(meta("d")),classFeatureState:{},conditions:{},pcAttackState:{}});
  other.position={x:200,y:300};
  items.push(other);
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["d","other"],round:1,current:1}});
  await activateClassFeature({sourceId:"other",featureId:id,position:{x:400,y:300},makeImage,askWildfire:async()=>false});
  assert.equal(pets().length,2);
  await apply([{type:"condition:add-instances",instancesByTarget:{d:[{id:"death",type:"manual",active:true,condition:"Morto"}]}}]);
  assert.deepEqual(pets().map(i=>meta(i.id).wildfireSpirit.sourceId),["other"]);
  await undo();
  assert.equal(pets().length,2);
});
test("DR9b · la rimozione non tocca una pedina non più collegata",async()=>{
  await setup();
  const {instance}=await place();
  const spirit=pets()[0];
  meta(spirit.id).wildfireSpirit.instanceId="diversa";
  await assert.rejects(deactivateClassFeature("d",instance.instanceId));
  assert.equal(pets().length,1);
  assert.equal(active().length,1);
});
const hit=(itemId,hp=0,before=35)=>({itemId,hp,hpMax:35,expectedHP:{present:true,value:before},
  expectedHPMax:{present:true,value:35},hpIntent:{mode:"damage",amount:before-hp,eventId:"attack"}});
test("DR9c · ferita, zero PF e un solo Annulla ripristina la pedina ferita e la stessa evocazione",async()=>{
  await setup();await place();
  const pet=pets()[0].id,instance=active()[0].instanceId;
  await apply([{type:"hp:set",updates:[hit(pet,7)]}]);
  assert.equal(meta(pet).hp,7);
  const old=structuredClone(pets()[0]);
  await apply([{type:"hp:set",updates:[hit(pet,0,7)]}]);
  assert.equal(pets().length,0);
  assert.equal(active().length,0);
  assert.equal(spirits().length,0);
  assert.equal(uses(),1);
  assert.equal(meta("d").hp,28);
  await undo();
  assert.deepEqual(pets(),[old]);
  assert.equal(spirits()[0].mechanics.wildfireId,pet);
  assert.equal(active()[0].instanceId,instance);
});
test("DR9c · Interdizione alla morte precede la scomparsa dello spirito",async()=>{
  await setup();await place();
  const pet=pets()[0].id;
  meta(pet).conditions={version:2,instances:[{id:"ward",condition:"Interdizione alla morte",active:true,
    mechanics:{deathWard:true},expiry:{mode:"manual"},endsParentOnRemoval:true,targetId:pet}]};
  await apply([{type:"hp:set",updates:[hit(pet)]}]);
  assert.equal(meta(pet).hp,1);
  assert.ok(!meta(pet).conditions?.instances?.some(c=>c.id==="ward"));
  assert.equal(active().length,1);
  await apply([{type:"hp:set",updates:[hit(pet,0,1)]}]);
  assert.equal(pets().length,0);
});
test("DR9c · la scrittura diretta rifiuta PF obsoleti, poi rimuove la pedina e il legame",async()=>{
  await setup();await place();
  const pet=pets()[0].id;
  const drop=value=>apply([],{metadataPatches:[{id:pet,fields:{hp:{expected:{present:true,value},value:0}},hpIntent:hit(pet).hpIntent}]});
  await drop(22);
  assert.equal(meta(pet).hp,35);
  assert.equal(active().length,1);
  await drop(35);
  assert.equal(pets().length,0);
  assert.equal(active().length,0);
  await undo();
  assert.equal(meta(pet).hp,35);
  assert.equal(active().length,1);
});
test("DR9c · i danni contemporanei al Druido e allo spirito si annullano insieme",async()=>{
  await setup();await place();
  const pet=pets()[0].id;
  await apply([{type:"hp:set",updates:[hit(pet),{itemId:"d",hp:11,hpMax:36}]}]);
  assert.equal(meta("d").hp,11);
  assert.equal(pets().length,0);
  assert.equal(active().length,0);
  await undo();
  assert.equal(meta(pet).hp,35);
  assert.equal(meta("d").hp,28);
  assert.equal(active().length,1);
});
test("DR9c · uno spirito con un collegamento obsoleto non congeda quello nuovo",async()=>{
  await setup();await place();
  const pet=pets()[0].id;
  const other=token("old",{...structuredClone(meta(pet))});
  items.push(other);
  await apply([{type:"hp:set",updates:[hit(other.id)]}]);
  assert.equal(meta(other.id).hp,0);
  assert.equal(meta(pet).hp,35);
  assert.equal(active().length,1);
});

const {commandWildfire}=await import("../src/classFeatureRuntime.js");
const startPet=async(round=1)=>{
  const pet=pets()[0].id,order=["d",pet,"b"];
  const state={order,round,current:1};
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  const event={phase:"start",turnKey:round+":1:"+pet,actorId:pet};
  const result=await apply([{type:"effects:tick-boundaries",targetIds:order,boundaries:[event]}],
    {kind:"effects:tick-boundaries",targetIds:order,commandId:"start-"+round});
  assert.equal(result.status,"applied",result.reason);
  return state;
};
const dodges=()=>!!meta(pets()[0].id).conditions?.instances?.some(c=>c.condition==="Schivata");
test("DR9e · senza ordine Schivata, nessun altro attacco o azione nel turno, reazione libera",async()=>{
  await setup();await place();
  const state=await startPet(),pet=pets()[0];
  const {monkAttackPlan}=await import("../src/monkTurn.js");
  const {pcTurnActionBlocker}=await import("../src/pcAttackTurnActionCore.js");
  const {dodgeSaveAdvantage}=await import("../src/attackAdvantagePillsCore.js");
  const attack=meta(pet.id).initiativeCard.quickActions[0];
  assert.ok(dodges());
  assert.ok(dodgeSaveAdvantage(pet,"dex"));
  assert.match(monkAttackPlan(pet,state,attack,"").reason,/Schivata/);
  assert.match(pcTurnActionBlocker({kind:"dash",sourceItem:pet,turnState:state}),/Schivata/);
  assert.ok(!monkAttackPlan(pet,state,attack,"",true)?.reason);
  await turn(2);
  await commandWildfire("d",active()[0].instanceId,"2:0:d");
  const next=await startPet(2);
  assert.ok(!dodges());
  assert.ok(!monkAttackPlan(pets()[0],next,attack,"")?.reason);
  await startPet(3);
  assert.ok(dodges());
});
test("DR9e · ordine solo nel proprio turno, una sola azione bonus e Annulla",async()=>{
  await setup();await place();
  const key=active()[0].instanceId;
  await assert.rejects(commandWildfire("d",key,"2:0:d"));
  await assert.rejects(commandWildfire("d","diversa","1:0:d"));
  await commandWildfire("d",key,"1:0:d");
  assert.equal(meta("d").pcAttackState.monkTurn.bonus,"wildfire");
  assert.equal(action(),id);
  await assert.rejects(commandWildfire("d",key,"1:0:d"));
  await undo();
  assert.ok(!meta("d").pcAttackState.monkTurn.bonus);
  assert.equal(action(),id);
  await turn(1,1);
  await assert.rejects(commandWildfire("d",key,"1:1:b"));
});
test("DR9e · Druido stordito, spirito libero di agire senza ordine",async()=>{
  await setup();await place();
  await apply([{type:"condition:add",targetIds:["d"],conditionName:"Stordito"}]);
  await assert.rejects(commandWildfire("d",active()[0].instanceId,"1:0:d"));
  await startPet();
  assert.ok(!dodges());
});
test("DR9e · un ordine non passa allo spirito sostitutivo",async()=>{
  await setup();await place();
  const first=active()[0].instanceId;
  await turn(2);
  await commandWildfire("d",first,"2:0:d");
  await place(300,{expectedSpirit:first});
  await startPet(2);
  assert.ok(dodges());
});

test("DR9e2 · Seme di Fiamma spende l’attacco anche se manca e si rinnova al turno seguente",async()=>{
  await setup();await place();
  await commandWildfire("d",active()[0].instanceId,"1:0:d");
  const turnState=await startPet();
  const {pcAttackPreview,buildPcAttackMutation}=await import("../src/pcAttackCore.js");
  const {monkAttackPlan}=await import("../src/monkTurn.js");
  const sourceItem=pets()[0],targetItem=items.find(i=>i.id==="b");
  const action=meta(sourceItem.id).initiativeCard.quickActions[0];
  const args={sourceItem,targetItem,action,turnState,attackInstanceId:"seme",outcome:"miss"};
  assert.doesNotThrow(()=>buildPcAttackMutation(args));
  const plan=monkAttackPlan(sourceItem,turnState,action,"");
  assert.equal(plan.next?.attacks,1);
  meta(sourceItem.id).pcAttackState={monkTurn:plan.next};
  assert.match(pcAttackPreview(args).blocker,/Seme di Fiamma/);
  assert.throws(()=>buildPcAttackMutation(args),/Seme di Fiamma/);
  assert.equal(monkAttackPlan(sourceItem,{...turnState,round:2},action,"").next?.attacks,1);
  assert.ok(!monkAttackPlan(sourceItem,{...turnState,current:2},action,"",true)?.next);
});
test("DR9e2 · Schivata impedisce anche l’anteprima di Seme di Fiamma e le manovre",async()=>{
  await setup();await place();
  const turnState=await startPet();
  const {pcAttackPreview,buildPcAttackMutation}=await import("../src/pcAttackCore.js");
  const {pcManeuverBlocker}=await import("../src/pcAttackManeuverCore.js");
  const sourceItem=pets()[0],targetItem=items.find(i=>i.id==="b");
  const action=meta(sourceItem.id).initiativeCard.quickActions[0];
  const args={sourceItem,targetItem,action,turnState,attackInstanceId:"seme",outcome:"miss"};
  assert.match(pcAttackPreview(args).blocker,/Schivata/);
  assert.throws(()=>buildPcAttackMutation(args),/Schivata/);
  assert.match(pcManeuverBlocker({...args,kind:"shove"}),/Schivata/);
});

test("DR9f · l’arrivo colpisce anche gli alleati, rispetta difese, TS e distanza, unico Annulla",async()=>{
  await setup();
  const add=(id,x,defenses={})=>{
    const actor=token(id,{hp:20,hpMax:20,initiativeCard:{damageDefenses:defenses}});
    actor.position={x,y:100};
    items.push(actor);
  };
  add("res",200,{resistances:["fire"]});
  add("imm",300,{immunities:["fire"]});
  add("passed",400);
  add("far",800);
  let asked=false;
  await place(300,{askWildfire:async request=>{
    asked=true;
    assert.match(request.subject,/17/);
    assert.deepEqual(request.field.checks.map(o=>o.value).sort(),["b","imm","passed","res"]);
    return {ids:["b","imm","res"],roll:7};
  }});
  assert.ok(asked);
  assert.deepEqual(["d","b","res","imm","passed","far"].map(id=>meta(id).hp),[28,3,17,20,20,20]);
  assert.equal(uses(),1);
  assert.equal(pets().length,1);
  await undo();
  assert.equal(meta("b").hp,10);
  assert.equal(meta("res").hp,20);
  assert.equal(pets().length,0);
  assert.equal(uses()??2,2);
  assert.ok(!action());
});
test("DR9f · annullamento, bersagli errati e dadi fuori limite non spendono nulla",async()=>{
  await setup();
  for (const result of [null,{ids:["b"],roll:1},{ids:["b"],roll:13},{ids:["d"],roll:5},{ids:["b","b"],roll:8}]) {
    await assert.rejects(place(300,{askWildfire:async()=>result}));
    assert.equal(meta("b").hp,10);
    assert.equal(uses()??2,2);
    assert.equal(pets().length,0);
    assert.ok(!action());
  }
});
test("DR9f · uno spostamento durante la domanda invalida tutta l’evocazione",async()=>{
  await setup();
  await assert.rejects(place(300,{askWildfire:async()=>{
    items.find(i=>i.id==="b").position.x=900;
    return {ids:["b"],roll:6};
  }}));
  assert.equal(meta("b").hp,10);
  assert.equal(pets().length,0);
  assert.equal(uses()??2,2);
});
test("DR9f · nessuna domanda senza bersagli, nemmeno sulla casella della vecchia evocazione",async()=>{
  await setup();
  const askWildfire=async()=>assert.fail("Nessuna creatura da colpire");
  const {instance}=await place(600,{askWildfire});
  await turn(2);
  await place(600,{expectedSpirit:instance.instanceId,askWildfire});
  assert.equal(pets().length,1);
});

const travel=async(opts={})=>{
  const {teleportWildfire}=await import("../src/druidWildfireTravel.js");
  return teleportWildfire({sourceId:pets()[0].id,expectedTurn:"1:1:"+pets()[0].id,
    choose:async actor=>actor==="b"?{x:200,y:300}:{x:500,y:0},
    ask:async request=>request.field.integer?{ids:["c"],roll:4}:["b"],...opts});
};
test("R06 · solo chi ha perso PF alla partenza, mai chi è protetto o non era nel gruppo",async()=>{
  const {wildfireBurns}=await import("../src/druidWildfireTravel.js");
  const change=(id,hp)=>({id,beforeMetadata:{hp:{present:true,value:20}},afterMetadata:{hp:{present:true,value:hp}}});
  const result={status:"applied",changes:[change("a",18),change("b",20),change("c",4),change("d",null)]};
  const updates=["a","a","b","d","e"].map(itemId=>({itemId}));
  assert.deepEqual(wildfireBurns(result,updates),["a"]);
  for (const other of [{status:"rejected"},{duplicate:true},{commitResult:{sideEffectsPending:[{}]}}])
    assert.deepEqual(wildfireBurns({...result,...other},updates),[]);
});
async function readyToTravel(){
  await setup();
  items.find(i=>i.id==="b").position.x=200;
  const c=token("c",{hp:20,hpMax:20});
  c.position={x:300,y:100};
  items.push(c);
  await place();
  await commandWildfire("d",active()[0].instanceId,"1:0:d");
  return startPet();
}
test("R06 · l'azione dello spirito invia una sola risposta sulla vittima presso la partenza",async()=>{
  await readyToTravel();
  const before=sdk.scene.items.getItemBounds, events=[];
  const stop=sdk.broadcast.onMessage(ID+"/embers-matched-visual",event=>{
    if (event.data?.spellId===id && event.data.lifecycleId?.endsWith(":burns")) events.push(event.data);
  });
  try {
    sdk.scene.items.getItemBounds=async ([key])=>({center:items.find(i=>i.id===key).position,width:100,height:100});
    await travel();
    for(let i=0;i<60 && !events.length;i++) await new Promise(resolve=>setTimeout(resolve,5));
    assert.deepEqual(events.map(e=>[e.targetIds,e.layers.map(l=>l.effectId)]),[[["c"],["f-wildfire-burns-A-spirit"]]]);
  } finally { stop(); sdk.scene.items.getItemBounds=before; }
});
test("MG4b18 · se nasce una protezione durante la domanda si rivaluta l’arrivo dello Spirito",async()=>{
  await setup();
  const ward="mago-interdizione-arcana-pf";
  const equip=(target,current)=>{
    target.initiativeCard={...target.initiativeCard,characterBuild:[{classId:"mago",level:9,subclassId:"mago-scuola-di-abiurazione"}],abilityModifiers:{int:4}};
    target.classFeatureState={resources:{[ward]:{current,maximum:22}}};
  };
  await assert.rejects(place(300,{askWildfire:async()=>{
    equip(meta("b"),7);
    return {ids:["b"],roll:10};
  }}));
  assert.equal(meta("b").hp,10);
  assert.equal(meta("b").classFeatureState.resources[ward].current,7);
  assert.equal(pets().length,0);
  assert.equal(uses()??2,2);
  assert.ok(!action());
});

test("MG4b18 · l’arrivo dello Spirito consuma la protezione con la stessa evocazione",async()=>{
  await setup();
  const ward="mago-interdizione-arcana-pf";
  const equip=(target,current)=>{
    target.initiativeCard={...target.initiativeCard,characterBuild:[{classId:"mago",level:9,subclassId:"mago-scuola-di-abiurazione"}],abilityModifiers:{int:4}};
    target.classFeatureState={resources:{[ward]:{current,maximum:22}}};
  };
  equip(meta("b"),4);
  meta("b").initiativeCard.damageDefenses={resistances:["fire"]};
  await place(300,{askWildfire:async()=>({ids:["b"],roll:10})});
  assert.equal(meta("b").hp,7);
  assert.equal(meta("b").classFeatureState.resources[ward].current,0);
  assert.equal(pets().length,1);
  await undo();
  assert.equal(meta("b").hp,10);
  assert.equal(meta("b").classFeatureState.resources[ward].current,4);
  assert.equal(pets().length,0);
});

test("MG4b18 · lo Spirito si sposta anche se l’Interdizione assorbe tutto il fuoco",async()=>{
  await readyToTravel();
  await history.mountMovementHistoryWatcher();
  const ward="mago-interdizione-arcana-pf";
  const equip=(target,current)=>{
    target.initiativeCard={...target.initiativeCard,characterBuild:[{classId:"mago",level:9,subclassId:"mago-scuola-di-abiurazione"}],abilityModifiers:{int:4}};
    target.classFeatureState={resources:{[ward]:{current,maximum:22}}};
  };
  equip(meta("c"),12);
  await travel();
  assert.equal(meta("c").hp,20);
  assert.equal(meta("c").classFeatureState.resources[ward].current,2);
  assert.equal(pets()[0].position.x,500);
  assert.equal(meta(pets()[0].id).pcAttackState.monkTurn.actionFeature,"wildfire");
  await undo();
  assert.equal(pets()[0].position.x,300);
  assert.equal(meta("c").classFeatureState.resources[ward].current,12);
  assert.ok(!meta(pets()[0].id).pcAttackState?.monkTurn?.actionFeature);
});

test("DR9g · viaggio con un alleato, TS sull’origine dopo il movimento e Annulla di gruppo",async()=>{
  const state=await readyToTravel();
  await history.mountMovementHistoryWatcher();
  items.find(i=>i.id==="b").visible=false;
  const pet=pets()[0].id;
  const {pcAttackTurnActionEntries,pcTurnActionBlocker}=await import("../src/pcAttackTurnActionCore.js");
  assert.ok(pcAttackTurnActionEntries(pets()[0]).some(e=>e.turnAction==="wildfire"));
  assert.ok(!pcAttackTurnActionEntries(items[0]).some(e=>e.turnAction==="wildfire"));
  await travel({ask:async q=>{
    const ids=q.field.checks.map(o=>o.value).sort();
    if (!q.field.integer) {
      assert.deepEqual(ids,["b","c"]);
      return ["b"];
    }
    assert.deepEqual(ids,["c"]);
    assert.match(q.subject,/17/);
    return {ids:["c"],roll:4};
  }});
  assert.equal(meta("c").hp,10);
  assert.equal(meta("b").hp,10);
  assert.deepEqual(items.find(i=>i.id==="b").position,{x:200,y:300});
  assert.deepEqual(pets()[0].position,{x:500,y:0});
  assert.equal(items.find(i=>i.id==="b").visible,false);
  assert.match(pcTurnActionBlocker({sourceItem:pets()[0],turnState:state,kind:"wildfire"}),/usata/);
  const {monkAttackPlan}=await import("../src/monkTurn.js");
  assert.match(monkAttackPlan(pets()[0],state,meta(pet).initiativeCard.quickActions[0],"").reason,/usato|usata/);
  await undo();
  assert.equal(meta("c").hp,20);
  assert.deepEqual(items.find(i=>i.id==="b").position,{x:200,y:0});
  assert.equal(items.find(i=>i.id==="b").visible,false);
  assert.deepEqual(pets()[0].position,{x:300,y:0});
  assert.ok(!meta(pet).pcAttackState?.monkTurn?.actionFeature);
});
test("DR9g · senza ordine o dopo Seme di Fiamma il teletrasporto non è disponibile",async()=>{
  await setup();await place();await startPet();
  await assert.rejects(travel(),/Schivata/);
  await readyToTravel();
  const pet=pets()[0].id;
  meta(pet).pcAttackState={monkTurn:{turnKey:"1:1:"+pet,attacks:1}};
  await assert.rejects(travel(),/usata/);
});
test("DR9g · casella occupata, distanza, sovrapposizione, rinuncia e turno scaduto",async()=>{
  await readyToTravel();
  for(const opts of [{choose:async()=>({x:0,y:0})},{choose:async()=>({x:700,y:0})},
    {choose:async()=>({x:400,y:0})},{choose:async()=>null},{ask:async()=>null},
    {ask:async()=>["d"]},{expectedTurn:"2:1:z"},{choose:async()=>{await turn(2);return {x:400,y:0}}}]) {
    await assert.rejects(travel(opts));
    assert.deepEqual(pets()[0].position,{x:300,y:0});
    assert.equal(meta("c").hp,20);
  }
});
test("DR9g · chi si sposta ma resta vicino al punto lasciato è ancora esposto",async()=>{
  await readyToTravel();
  await travel({choose:async actor=>actor==="b"?{x:300,y:-100}:{x:500,y:0},ask:async q=>{
    if(!q.field.integer) return ["b"];
    assert.deepEqual(q.field.checks.map(o=>o.value).sort(),["b","c"]);
    return {ids:["b"],roll:1};
  }});
  assert.equal(meta("b").hp,3);
  assert.equal(meta("c").hp,20);
});
