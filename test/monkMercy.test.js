import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, items, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { HEALING, HARM, TOUCH, MERCY_FLURRY, ULTIMATE, FUELED } from "../src/monkOptions.js";
const { buildPcAttackMutation, pcAttackActivationOptions } = await import("../src/pcAttackCore.js");
const { useMercy } = await import("../src/classFeatureRuntime.js");
const { runEffectsMutation, requireAppliedEffectsMutation } = await import("../src/effectsMutations.js");
test.after(cleanup);
const ki="monaco-punti-ki", flurry="monaco-ki-raffica-di-colpi";
const fist={id:"x",kind:"attack",label:"Pugno",targetMode:"selection",range:"melee",monkWeapon:"unarmed",
  components:[{id:"c1",type:"bludgeoning",formula:"1+1"}]};
const turn={order:["m","t","a"],current:0,round:2};
let serial=0;
async function scene(level=17,dead=false,resources={}) {
  const card={characterBuild:[{classId:"monaco",subclassId:"monaco-via-della-misericordia",level}],
    abilityModifiers:{wis:3},classFeaturesConfigured:true,enabledClassFeatureIds:["monaco-ki","monaco-arti-marziali",
      flurry,FUELED,HARM,HEALING,TOUCH,MERCY_FLURRY,ULTIMATE],quickActions:[fist]};
  const conditions={instances:[...(dead?["Morto"]:[]),"Accecato","Avvelenato","Spaventato"].map(condition=>({condition,id:condition,active:true}))};
  await reset([token("m",{initiativeCard:card,classFeatureState:{version:1,resources},attitude:"pc",hp:8,hpMax:18,inInitiative:true}),
    token("t",{hp:40,hpMax:40,inInitiative:true,attitude:"enemy"}),
    token("a",{hp:dead?0:4,hpMax:36,attitude:"pc",conditions})]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
}
const balance=()=>meta("m").classFeatureState?.resources[ki]?.current ?? meta("m").initiativeCard.characterBuild[0].level;
const args=monkMode=>({sourceItem:items[0],targetItem:items[1],turnState:turn,attackInstanceId:"monk-"+(++serial),
  action:fist,monkMode,outcome:"hit",componentAmounts:{c1:2}});
const attack=(mode,harm=false)=>buildPcAttackMutation({...args(mode),activations:harm?[{id:HARM,amount:6,type:"necrotic",choice:"poison"}]:[]});
const apply=async plan=>requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,plan.options));
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const heal=extra=>useMercy({sourceId:"m",targetId:"a",featureId:HEALING,roll:4,...extra});
const conditions=()=>meta("a").conditions.instances.map(c=>c.id);

test("R03 · la sola purificazione resta silenziosa e la cura raggiunge il beneficiario",async t=>{
  await scene(6);
  const visuals=[];
  t.after(sdk.broadcast.onMessage("com.thebigpicture.initiative/embers-matched-visual",({data})=>{
    if(data.spellId===HEALING) visuals.push(data.layers.map(layer=>[layer.effect.asset,layer.targetId]));
  }));
  meta("a").hp=36;
  await heal({removeId:"Accecato"});
  assert.ok(!conditions().includes("Accecato"));
  await undo();
  await assert.rejects(heal({}),/Nessuna cura/);
  await sdk.scene.items.updateItems(["a"],([item])=>{ item.metadata["com.thebigpicture.initiative/meta"].hp=32; });
  await heal({removeId:"Accecato"});
  assert.equal(meta("a").hp,36);
  await undo();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(visuals,[[["/vfx/f-monk-carezza-A.webm","a"],["/vfx/f-monk-cura-A.webm","a"]]]);
});

test("M9e · azione di cura, una condizione dal 6°, Annulla e Attacco alimentato dal ki",async()=>{
  await scene(5);
  await assert.rejects(heal({removeId:"Accecato"}),/Tocco/);
  await scene(6);
  await assert.rejects(heal({removeId:"Spaventato"}),/Tocco/);
  await assert.rejects(heal({roll:7}),/1d6/);
  await heal({removeId:"Accecato"});
  assert.equal(balance(),5);
  assert.equal(meta("a").hp,11);
  assert.equal(meta("m").pcAttackState.monkTurn.kiAction,true);
  assert.deepEqual(conditions(),["Avvelenato","Spaventato"]);
  await undo();
  assert.equal(meta("a").hp,4);
  assert.equal(balance(),6);
  assert.ok(conditions().includes("Accecato"));
});

test("M9e · una o due sostituzioni nella Raffica, un solo ki anche con due cure",async()=>{
  for (const level of [10,11]) {
    await scene(level);
    await assert.rejects(heal({flurry:true}),/Attacco/);
    await apply(attack("attack"));
    await heal({flurry:true});
    assert.equal(balance(),level-1);
    if (level===10) {
      await assert.rejects(heal({flurry:true}),/una cura/);
      await apply(attack("flurry",true));
      assert.equal(balance(),8);
    } else {
      await heal({flurry:true,targetId:"m"});
      assert.equal(balance(),10);
      assert.equal(meta("m").hp,15);
    }
    assert.throws(()=>attack("flurry"),/conclus/);
    await undo();
    assert.equal(meta("m").pcAttackState.monkTurn.flurryHits,1);
  }
});

test("M9e · Dolore solo senz’armi, una volta per turno, gratuito nella Raffica dall’11°",async()=>{
  await scene(11);
  const sword={...fist,monkWeapon:"weapon"};
  assert.equal(pcAttackActivationOptions({...args("attack"),action:sword}).find(a=>a.id===HARM).available,false);
  await apply(attack("attack"));
  await apply(attack("flurry",true));
  assert.equal(balance(),10);
  assert.equal(meta("t").hp,30);
  const poison=meta("t").conditions.instances.find(c=>c.condition==="Avvelenato");
  assert.equal(poison.expiry.actorId,"m");
  assert.equal(poison.expiry.mode,"turn-end");
  assert.throws(()=>attack("flurry",true));
  await undo();
  assert.equal(balance(),11);
  assert.equal(meta("t").hp,38);
  await apply(attack("attack",true));
  assert.equal(balance(),10);
});

test("M9e · fallimento atomico quando manca una delle due risorse",async()=>{
  for (const resources of [{[ki]:{current:4}},{[ULTIMATE+"-usi"]:{current:0}}]) {
    await scene(17,true,resources);
    await assert.rejects(heal({featureId:ULTIMATE,roll:22,withinDay:true}));
    assert.equal(balance(),resources[ki]?.current ?? 17);
    assert.equal(meta("m").classFeatureState.resources[ULTIMATE+"-usi"]?.current,resources[ULTIMATE+"-usi"]?.current);
    assert.equal(meta("a").hp,0);
    assert.ok(conditions().includes("Morto"));
  }
});

test("M9e · Misericordia Suprema, solo morti entro 24 ore, risorse congiunte e ripristino",async()=>{
  const revive=()=>heal({featureId:ULTIMATE,roll:22,withinDay:true});
  await scene(17);
  await assert.rejects(revive(),/mort/);
  await scene(17,true);
  await assert.rejects(heal({featureId:ULTIMATE,roll:22}),/24/);
  await assert.rejects(heal({}),/mort/);
  const films=[];
  const stop=sdk.broadcast.onMessage("com.thebigpicture.initiative/embers-matched-visual",({data})=>{
    if (data.spellId===ULTIMATE) films.push(data.layers.map(l=>[l.effectId,l.targetId]));
  });
  try {
    sdk.scene.items.getItemBounds=async ([key])=>({center:items.find(t=>t.id===key).position,width:100,height:100});
    await revive();
    for (let i=0;i<50 && !films.length;i++) await new Promise(resolve=>setTimeout(resolve,5));
    assert.deepEqual(films,[[["f-monk-ritorno-A","a"],["f-monk-rianima-A","a"],["f-monk-cura-A-return","a"]]]);
  } finally { stop(); }
  assert.equal(balance(),12);
  assert.equal(meta("m").classFeatureState.resources[ULTIMATE+"-usi"].current,0);
  assert.equal(meta("a").hp,25);
  assert.deepEqual(conditions(),["Spaventato"]);
  await undo();
  assert.equal(balance(),17);
  assert.equal(meta("a").hp,0);
  assert.ok(conditions().includes("Morto"));
});

test("B7 · cura da console, bersaglio allontanato e sostituzione di Raffica già pagata",async()=>{
  const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
  const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
  await scene();
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  sdk.scene.items.getItemBounds=async()=>null;
  items[0].position={x:0,y:0};
  items[2].position={x:800,y:0};
  await assert.rejects(heal({requireTouch:true}),/portata|distanza|contatto|fuori/i);
  assert.equal(balance(),17);
  assert.equal(meta("a").hp,4);
  items[2].position={x:100,y:0};
  await apply(attack("attack"));
  await apply(attack("flurry"));
  const feature=getClassFeatureDefinition(HEALING);
  const values={healing:"flurry",roll:"4"};
  const form=pcAttackFeatureForm(feature,{},{item:items[0],turnState:turn,values,card:meta("m").initiativeCard,selectedItems:[items[2]]});
  const request=pcAttackFeatureRequest(feature,form,values,{sourceId:"m",targetIds:["a"]});
  assert.equal(request.fn,"useMercy",request.error);
  assert.match(form.note,/0 ki/);
  await useMercy(request.params);
  assert.equal(balance(),16);
  assert.equal(meta("a").hp,11);
  await undo();
  assert.equal(meta("a").hp,4);
  assert.equal(balance(),16);
});

test("B7 · la conferma di una Raffica già pagata non può iniziarne una nuova a pagamento",async()=>{
  await scene();
  await apply(attack("attack"));
  await assert.rejects(heal({flurry:true,expectedKi:0}),/costo/i);
  assert.equal(balance(),17);
  assert.equal(meta("a").hp,4);
});
