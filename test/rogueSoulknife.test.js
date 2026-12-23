import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,sdk,apply,items} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {classFeatureResourceStatus} from "../src/classFeatureCatalog.js";
const runtime=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const sub="ladro-lama-spirituale",power=sub+"-potere-psionico",knack=power+"-abilita-psicorinforzata",
  dice=power+"-usi",recover=power+"-recupero";
const turn={round:1,current:0,order:["r","t","u"]};
const start=(current,round=1)=>sdk.scene.setMetadata({[ID+"/state"]:{...turn,current,round}});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function scene(level=3,other=[],resources={}) {
  const initiativeCard={characterBuild:[{classId:"ladro",level,subclassId:sub},...other],abilityModifiers:{dex:3}};
  await reset([token("r",{hp:25,inInitiative:true,initiativeCard,attitude:"pc",classFeatureState:{resources}}),
    token("t",{hp:10,inInitiative:true}),token("u",{hp:9,inInitiative:true})]);
  await start(0);
}
const current=(poolId=dice)=>classFeatureResourceStatus({resourceCosts:[{poolId,amount:1}]},meta("r").initiativeCard,meta("r").classFeatureState).entries[0].current;
const regain=()=>runtime.usePsiPower("r",power);
const boost=(roll,dc=16,total=12)=>runtime.activateClassFeature({sourceId:"r",featureId:knack,psiCheck:{roll,dc,total}});

test("L9g · Abilità Psicorinforzata paga soltanto per la prova recuperata. Dado di classe, riserva sul livello totale",async()=>{
  for (const [level,size] of [[3,6],[5,8],[11,10],[17,12]]) {
    await scene(level,[{classId:"guerriero",level:3,subclassId:"guerriero-guerriero-psionico"}]);
    const maximum=current();
    if (level===3) assert.equal(maximum,6);
    await assert.rejects(boost(size+1),/dado/i);
    await assert.rejects(boost(4,12),/fallita/);
    await boost(3);
    assert.equal(current(),maximum);
    await boost(size);
    assert.equal(current(),maximum-1);
    assert.equal(current("guerriero-guerriero-psionico-potere-psionico-usi"),maximum);
    await undo();
    assert.equal(current(),maximum);
  }
  await scene(3,[],{[dice]:{current:0}});
  await assert.rejects(boost(3));
});

test("L9g · Il recupero del Ladro usa un bonus e si rinnova al riposo breve, i dadi al lungo",async()=>{
  await scene();
  await assert.rejects(regain());
  await boost(4);
  await boost(5);
  await start(1);
  await assert.rejects(regain());
  await start(0);
  await regain();
  assert.equal(current(),3);
  assert.equal(current(recover),0);
  assert.equal(meta("r").pcAttackState.monkTurn.bonus,"recover");
  await undo();
  assert.equal(current(),2);
  assert.equal(current(recover),1);
  await regain();
  await start(0,2);
  await assert.rejects(regain());
  await runtime.shortRestClassFeatureResources("r");
  assert.equal(current(),3);
  assert.equal(current(recover),1);
  await runtime.resetClassFeatureResources("r");
  assert.equal(current(),4);
});

const whispers=power+"-sussurri-psichici",veil=sub+"-velo-psichico";
const link=(targetIds,value)=>runtime.activateClassFeature({sourceId:"r",featureId:whispers,targetIds,value});
const pill=(id,feature)=>meta(id).conditions?.instances?.find(i=>i.effectId===feature && i.active!==false);

test("L9h · Sussurri Psichici, un’azione per collegare più creature per tante ore quanto il dado",async()=>{
  await scene(3);
  await assert.rejects(link(["r"],2));
  await assert.rejects(link(["t"],7),/dado/i);
  await start(1);
  await assert.rejects(link(["t"],3),/turno/);
  await start(0);
  await link(["t","u"],4);
  assert.equal(current(),4);
  assert.equal(current(whispers+"-usi"),0);
  assert.equal(meta("r").pcAttackState.monkTurn.actionFeature,whispers);
  const instance=meta("r").classFeatureState.instances.find(i=>i.featureId===whispers);
  assert.equal(instance.expiresRound,2400);
  assert.ok(pill("t",whispers) && pill("u",whispers));
  await apply([{type:"condition:remove-instances",removals:[{itemId:"t",instanceId:pill("t",whispers).id}]}],
    {kind:"condition",targetIds:["t"]});
  assert.ok(!pill("t",whispers) && pill("u",whispers));
  assert.deepEqual(meta("r").classFeatureState.instances.find(i=>i.featureId===whispers).targetIds,["u"]);
  await undo();
  assert.ok(pill("t",whispers) && pill("u",whispers));
});

test("L9h · Sussurri richiedono un dado disponibile. Il primo uso è gratuito e si rinnova solo al riposo lungo",async()=>{
  await scene(3,[],{[dice]:{current:0}});
  await assert.rejects(link(["t"],4),/dado/i);
  await scene(3);
  await link(["t"],2);
  await assert.rejects(link(["u"],2),/azione/i);
  await start(0,2);
  await runtime.shortRestClassFeatureResources("r");
  await link(["u"],5);
  assert.equal(current(),3);
  await undo();
  assert.equal(current(),4);
  assert.ok(pill("t",whispers) && !pill("u",whispers));
  await runtime.resetClassFeatureResources("r");
  assert.equal(current(whispers+"-usi"),1);
});

test("L9h · Velo Psichico usa l’azione, poi un dado al riuso. Non occorre il bonus per interromperlo",async()=>{
  const hide=()=>runtime.activateClassFeature({sourceId:"r",featureId:veil});
  await scene(13);
  await hide();
  assert.equal(meta("r").pcAttackState.monkTurn.actionFeature,veil);
  assert.equal(current(),10);
  await runtime.deactivateClassFeature("r",pill("r",veil).parentEffectId);
  await start(0,2);
  await hide();
  assert.equal(current(),9);
  assert.equal(current(veil+"-usi"),0);
  await undo();
  assert.equal(current(),10);
  assert.ok(!pill("r",veil));
});

test("L9h · La distanza dei Sussurri sospende la comunicazione senza cancellare il collegamento",async()=>{
  const {whisperPartners}=await import("../src/soulknife.js");
  const instance={sourceId:"r",targetIds:["t","u","v"]};
  const items=[token("r"),token("t"),token("u")];
  const result=whisperPartners(instance,items,(_,b)=>b.id==="t"?1500:1501);
  assert.deepEqual(result,["t · in portata","u · oltre 1,5 km","Creatura · distanza da verificare"]);
  assert.equal(instance.targetIds.length,3);
});

const {psychicBlades}=await import("../src/monkTurn.js");
const {buildPcAttackMutation,pcAttackActivationOptions,pcAttackPreview}=await import("../src/pcAttackCore.js");
const rend=sub+"-squarciare-la-mente";
function strike({level=17,resources={},other={},manual=false}={}) {
  const initiativeCard={characterBuild:[{classId:"ladro",level,subclassId:sub}],abilityModifiers:{dex:4}};
  const sourceItem=token("r",{initiativeCard,attitude:"pc",classFeatureState:{resources}});
  const targetItem=token("t",{...(manual?{}:{initiativeCard:{armorClass:15}}),...other});
  const action=psychicBlades(sourceItem,turn)[0];
  return {sourceItem,targetItem,action,monkMode:"attack",outcome:"hit",turnState:turn,componentAmounts:{c1:6},
    amounts:{c1:6},attackInstanceId:"blade-use",expectedDefenses:{},riders:[{id:"ladro-attacco-furtivo",type:"psychic",amount:16}]};
}
const spent=plan=>plan.options.metadataPatches[0].fields.classFeatureState?.value?.resources;
const guided={total:10,bladeRoll:5};

test("L9j · Colpi Guidati corregge solo le lame e spende solo quando il colpo va a segno",()=>{
  const base=strike();
  assert.throws(()=>buildPcAttackMutation({...strike({level:8}),focus:guided}),/Guidati/);
  assert.throws(()=>buildPcAttackMutation({...base,action:{...base.action,id:"knife"},focus:guided}),/Lama/);
  assert.throws(()=>buildPcAttackMutation({...base,focus:{...guided,bladeRoll:13}}),/dado/);
  assert.throws(()=>buildPcAttackMutation({...base,focus:{...guided,total:16}}),/CA/);
  assert.throws(()=>buildPcAttackMutation({...base,focus:{...guided,bladeRoll:4}}),/esito/);
  assert.equal(spent(buildPcAttackMutation({...base,focus:guided}))[dice].current,11);
  const miss={...base,focus:{...guided,bladeRoll:4},outcome:"miss",componentAmounts:{},riders:[]};
  assert.ok(!spent(buildPcAttackMutation(miss)));
  assert.equal(spent(buildPcAttackMutation({...strike({manual:true}),focus:guided}))[dice].current,11);
  assert.throws(()=>buildPcAttackMutation({...strike({resources:{[dice]:{current:0}}}),focus:guided}),/dado/);
});

test("L9j · Squarciare la Mente richiede i danni del Furtivo, TS Saggezza e riuso a tre dadi",()=>{
  const base=strike();
  const option=pcAttackActivationOptions(base).find(o=>o.id===rend);
  assert.equal(option.save.dc,18);
  const failed=[{id:rend,saveOutcome:"failed"}],passed=[{id:rend,saveOutcome:"passed"}];
  assert.throws(()=>buildPcAttackMutation({...base,activations:failed,riders:[]}),/Furtivo/);
  const plan=buildPcAttackMutation({...base,activations:failed});
  const pills=plan.operations.find(o=>o.type==="condition:add-instances").instancesByTarget.t;
  assert.equal(pills[0].condition,"Stordito");
  assert.equal(pills[0].saveReminder.timing,"turn-end");
  assert.equal(spent(plan)[rend+"-usi"].current,0);
  const repeat=strike({resources:spent(plan)});
  const saved=buildPcAttackMutation({...repeat,activations:passed,focus:guided});
  assert.equal(spent(saved)[dice].current,8);
  assert.ok(!saved.operations.some(o=>o.type==="condition:add-instances"));
  const last=strike({resources:{[rend+"-usi"]:{current:0},[dice]:{current:3}}});
  assert.equal(spent(buildPcAttackMutation({...last,activations:failed}))[dice].current,0);
  assert.equal(pcAttackPreview({...last,activations:failed,focus:guided}).ready,false);
  assert.throws(()=>buildPcAttackMutation({...last,activations:failed,focus:guided}),/dadi/);
});

const teleport=sub+"-lame-dell-anima-teletrasporto-psichico";
sdk.broadcast.onMessage(ID+"/history-control",async ({data})=>{
  if (data.type==="suppress-history-undo" && data.requestId)
    await sdk.broadcast.sendMessage(ID+"/history-control-ack",{type:"suppress-history-undo-ack",requestId:data.requestId});
});
test("L9k · Teletrasporto Psichico entro 3 m per punto, spazio libero, bonus e dado in un comando",async()=>{
  await scene(9);
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  const move=(x,value=4)=>runtime.activateClassFeature({sourceId:"r",featureId:teleport,position:{x,y:0},value});
  await assert.rejects(move(800,9),/dado/i);
  await assert.rejects(move(900),/12 m/);
  items[1].position.x=800;
  await assert.rejects(move(800),/occupat/);
  assert.equal(current(),8);
  assert.ok(!meta("r").pcAttackState);
  items[1].position.x=900;
  await move(800);
  for (let n=0;n<80 && items[0].position.x!==800;n++) await new Promise(resolve=>setTimeout(resolve,50));
  assert.equal(items[0].position.x,800);
  assert.equal(current(),7);
  assert.equal(meta("r").pcAttackState.monkTurn.bonus,"psiTeleport");
  await assert.rejects(move(700),/bonus/);
  await undo();
  assert.equal(current(),8);
  assert.equal(items[0].position.x,0);
  assert.ok(!meta("r").pcAttackState);
});

test("L10 · dopo Colpi Guidati falliti, Colpo di Fortuna conserva il dado anche senza CA registrata",()=>{
  for (const manual of [false,true]) {
    const base=strike({level:20,manual,resources:{[dice]:{current:3},[rend+"-usi"]:{current:0}}});
    const stroke={targetId:base.targetItem.id,actionId:base.action.id,spellId:""};
    const request={...base,focus:{total:10,bladeRoll:4},stroke};
    assert.equal(pcAttackPreview(request).ready,true);
    const resources=spent(buildPcAttackMutation(request));
    assert.equal(resources["ladro-colpo-di-fortuna-usi"].current,0);
    assert.equal(resources[dice].current,3);
    const combined={...request,activations:[{id:rend,saveOutcome:"passed"}]};
    assert.equal(pcAttackPreview(combined).ready,true);
    assert.equal(spent(buildPcAttackMutation(combined))[dice].current,0);
    if (!manual) {
      assert.equal(pcAttackPreview({...request,focus:guided}).ready,false);
      assert.throws(()=>buildPcAttackMutation({...request,focus:guided}),/esito/);
    }
  }
});

test("B9 · niente addebito se un destinatario è sparito o il primo uso risulta già speso",async()=>{
  await scene(3);
  await assert.rejects(link(["t","uscito"],3),/bersagl|destinatar/i);
  assert.equal(current(whispers+"-usi"),1);
  await scene(3,[],{[whispers+"-usi"]:{current:0}});
  await assert.rejects(runtime.activateClassFeature({sourceId:"r",featureId:whispers,targetIds:["t"],value:3,
    expectedWhisperCost:0}),/costo/i);
  assert.equal(current(),4);
});

test("D3 · una prova senza competenza o già riuscita non consuma dadi o Colpo di Fortuna",async()=>{
  await scene(20);
  const bad={total:13,dc:15,roll:4,proficient:false};
  const before=current();
  await assert.rejects(runtime.activateClassFeature({sourceId:"r",featureId:knack,psiCheck:bad}),/competenza/);
  assert.equal(current(),before);
  const recover=luckCheck=>runtime.activateClassFeature({sourceId:"r",featureId:"ladro-colpo-di-fortuna",luckCheck});
  await assert.rejects(recover({...bad,dc:11}),/fallita/);
  await recover(bad);
  await assert.rejects(recover(bad));
  await undo();
  await recover(bad);
});
