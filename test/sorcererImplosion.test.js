import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const id="stregone-mente-aberrante-implosione-distorcente",points="stregone-punti-stregoneria";
const {placeClassFeatureVisual,takeGroupRest}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn=(round,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["s","a"],round,current}});
const setup=async(level=18,uses=1,left=6)=>{
  const initiativeCard={characterBuild:[{classId:"stregone",level,subclassId:"stregone-mente-aberrante"},{classId:"mago",level:2}],abilityModifiers:{cha:3}};
  const victim=(id,x,y=0)=>({...token(id,{attitude:"ally",hp:40,hpMax:40,inInitiative:true}),name:id,position:{x,y}});
  await reset([token("s",{attitude:"pc",inInitiative:true,initiativeCard,
    classFeatureState:{resources:{[points]:{current:left},[id+"-usi"]:{current:uses}}}}),
    victim("a",200),victim("b",400),victim("c",0,600),victim("d",0,700)]);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.player.getSelection=async()=>[];
  sdk.player.getRole=async()=>"GM";
  sdk.player.getId=async()=>"dm";
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await turn(1);
};
const move=(options={})=>placeClassFeatureVisual({sourceId:"s",featureId:id,position:{x:-2400,y:0},
  ask:async()=>({ids:["a","b"],roll:13}),...options});
const used=()=>meta("s").pcAttackState?.monkTurn?.actionFeature;
const costs=()=>[id+"-usi",points].map(k=>meta("s").classFeatureState?.resources?.[k]?.current);
const wait=async(x)=>{
  for(let n=0;n<100 && items[0].position.x!==x;n++) await new Promise(resolve=>setTimeout(resolve,35));
  assert.equal(items[0].position.x,x);
};
test("MG4b16 · Implosione applica il tiro prima della riserva e conserva l’attrazione",async()=>{
  await setup();
  const ward="mago-interdizione-arcana-pf";
  const equip=(target,current)=>{
    target.initiativeCard={...target.initiativeCard,characterBuild:[{classId:"mago",level:9,subclassId:"mago-scuola-di-abiurazione"}],abilityModifiers:{int:4}};
    target.classFeatureState={resources:{[ward]:{current,maximum:22}}};
  };
  equip(meta("a"),15);
  equip(meta("c"),4);
  await move();
  await wait(-2400);
  assert.deepEqual(["a","c"].map(k=>[meta(k).hp,meta(k).classFeatureState.resources[ward].current]),[[40,2],[38,0]]);
  assert.equal(items[1].position.x,0);
  assert.equal(items[3].position.y,600);
});

test("ST9f · CD, raggio dalla partenza, dimezzamento, attrazione senza sovrapposizioni e Annulla",async()=>{
  await setup();
  await move({ask:async q=>{
    assert.match(q.subject,/CD 17/);
    assert.deepEqual(q.field.checks.map(v=>v.value).sort(),["a","b","c"]);
    return {ids:["a","b"],roll:13};
  }});
  await wait(-2400);
  assert.deepEqual(["a","b","c","d"].map(k=>meta(k).hp),[27,27,34,40]);
  assert.deepEqual(items.slice(1).map(i=>[i.position.x,i.position.y]),[[0,0],[100,0],[0,600],[0,700]]);
  assert.equal(used(),id);
  assert.deepEqual(costs(),[0,6]);
  await assert.rejects(move({position:{x:-2300,y:0}}));
  const channel=ID+"/history-control";
  const off=sdk.broadcast.onMessage(channel,({data})=>{
    if (data.type==="suppress-history-undo" && data.requestId)
      return sdk.broadcast.sendMessage(channel+"-ack",{type:"suppress-history-undo-ack",requestId:data.requestId});
  });
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  off();
  await wait(0);
  assert.deepEqual(items.slice(1).map(i=>i.position.x),[200,400,0,0]);
  assert.ok(!used());
  assert.deepEqual(costs(),[1,6]);
  assert.deepEqual(["a","b","c"].map(k=>meta(k).hp),[40,40,40]);
});
test("ST9f · dopo l’uso gratuito servono cinque punti, tutti possono superare",async()=>{
  await setup(18,0,4);
  await assert.rejects(move());
  assert.deepEqual(costs(),[0,4]);
  await setup(18,0,6);
  await move({ask:async()=>({ids:[],roll:11})});
  await wait(-2400);
  assert.deepEqual(costs(),[0,1]);
  assert.deepEqual(items.slice(1).map(i=>i.position.x),[200,400,0,0]);
  assert.equal(meta("c").hp,35);
  await takeGroupRest({sourceIds:["s"],longRest:false});
  assert.equal(costs()[0],0);
  await takeGroupRest({sourceIds:["s"],longRest:true});
  assert.equal(costs()[0],1);
});
test("ST9f · annullamento, livello 17, casella occupata, turno, cecità, distanza e scelte scadute",async()=>{
  await setup(17);
  await assert.rejects(move());
  await setup();
  for(const x of [200,-2500,0]) await assert.rejects(move({position:{x,y:0}}));
  await assert.rejects(move({targetIds:["a"]}));
  await turn(1,1);
  await assert.rejects(move());
  await turn(2);
  meta("s").conditions={instances:[{id:"blind",condition:"Accecato",active:true}]};
  await assert.rejects(move());
  await setup();
  for (const response of [null,{ids:["d"],roll:12},{ids:["a","a"],roll:11},{ids:[],roll:31}])
    await assert.rejects(move({ask:async()=>response}));
  await assert.rejects(move({ask:async()=>{items[4].position.y=100;return {ids:[],roll:7};}}));
  assert.deepEqual(costs(),[1,6]);
  assert.ok(!used());
  assert.equal(meta("a").hp,40);
  assert.equal(items[0].position.x,0);
});
test("ST9f · la console conferma il costo, resistenza e PF temporanei dopo il TS",async()=>{
  await setup();
  const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
  const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
  const feature=getClassFeatureDefinition(id);
  const form=pcAttackFeatureForm(feature,{},{item:items[0],turnState:{order:["s","a"],round:1,current:0}});
  assert.equal(form.label,"Teletrasportati");
  const req=pcAttackFeatureRequest(feature,form,{},{sourceId:"s"});
  assert.equal(req.cell.meters,36);
  assert.equal(req.params.expectedPoints,0);
  await assert.rejects(move({expectedPoints:5}),/Costo/);
  meta("c").initiativeCard={damageDefenses:{resistances:["force"]}};
  meta("c").tempHp=2;
  await move(req.params);
  await wait(-2400);
  assert.equal(meta("c").hp,39);
  assert.equal(meta("c").tempHp ?? 0,0);
});
test("ST9f · nessuna vittima, niente richiesta di danno e nessun passeggero",async()=>{
  await setup();
  for (const i of items.slice(1)) i.position.x+=1800;
  let asked=false;
  await move({ask:async()=>{asked=true;}});
  await wait(-2400);
  assert.equal(asked,false);
  assert.deepEqual(costs(),[0,6]);
  assert.equal(items[1].position.x,2000);
});
