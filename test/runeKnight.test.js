import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { classChoiceStatus } from "../src/classChoiceCore.js";
import { classFeatureResourceStatus,getClassFeatureDefinition,CLASS_FEATURE_RESOURCE_POOLS } from "../src/classFeatureCatalog.js";
import { concentrationSaveWarningsForItems } from "../src/concentrationSaveReminderCore.js";
const {activateClassFeature,shortRestClassFeatureResources,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
const {buildPcAttackMutation,pcAttackTargetSaveBonus}=await import("../src/pcAttackCore.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);

test("G9b · Nuvole protegge anche il Cavaliere, Scudo Runico solo un’altra creatura",async()=>{
  await scene(15);
  await sdk.scene.setMetadata({[stateKey]:off});
  const {reactionPromptCandidates}=await import("../src/reactionPromptView.js");
  const {useRedirect}=await import("../src/reactionFeatureRuntime.js");
  const candidates=(who,d=9)=>reactionPromptCandidates({event:{trigger:"hit",attackerId:"t",targetIds:[who],
    attackRoll:true,range:"ranged"},items,state:off,distance:()=>d});
  const find=(who,d)=>candidates(who,d).find(c=>c.featureId===cloud);
  const shield=(who,d)=>candidates(who,d).find(c=>c.reactionId==="runic-shield");
  assert.ok(!shield("f"));
  assert.ok(shield("u",18));
  assert.ok(!shield("u",18.1));
  assert.deepEqual(find("f").redirectTargets.map(t=>t.id),["u"]);
  assert.deepEqual(find("u").redirectTargets.map(t=>t.id),["f"]);
  assert.ok(!find("u",9.1));
  const api={...sdk,scene:{...sdk.scene,grid:{getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})}}};
  const candidate={...find("f"),redirectId:"u"};
  items[2].position.x=1400;
  assert.equal((await useRedirect(candidate,api)).ok,false);
  items[2].position.x=150;
  assert.equal((await useRedirect({...candidate,redirectId:"t"},api)).ok,false);
  const result=await useRedirect(candidate,api);
  assert.ok(result.ok,result.message);
  assert.equal(status(cloud).current,1);
  assert.ok(pills("f").some(i=>i.condition==="Reazione usata"));
  assert.equal((await useRedirect(candidate,api)).ok,false);
  await undo();
  assert.equal(status(cloud).current,2);
  assert.ok(!pills("f").length);
});
test("G9d · Colosso solo dal 18°, crescita 3×3, portata, ritorno anche se spostato e spazio ridotto",async()=>{
  const {planTransformationTokenSizes,startingGiants,giantGrowth}=await import("../src/transformationTokenSizeCore.js");
  const {reactorReachMeters}=await import("../src/opportunityAttackCore.js");
  const key="com.thebigpicture.initiative/meta",colossus=knight+"-colosso-runico";
  const request=()=>use(giant,{choiceId:"huge"});
  await scene(17,{initiativeCard:card(17,[colossus])});
  await assert.rejects(request(),/Colosso/);
  await scene(18,{initiativeCard:card(18,[colossus])});
  await request();
  const c=meta("f").classFeatureState.instances[0];
  assert.equal(c.choiceId,"huge");
  const hero={...items[0],type:"IMAGE",layer:"CHARACTER",position:{x:75,y:75},scale:{x:1,y:1},grid:{dpi:150},image:{width:150,height:150}};
  assert.deepEqual(startingGiants([hero],key,c.createdAt),[{id:"f",instanceId:c.instanceId,huge:true}]);
  const grow=giantGrowth(hero,[hero],150,true);
  assert.equal(grow.cells,3);
  assert.deepEqual(grow.position,hero.position);
  assert.equal(reactorReachMeters(hero),1.5);
  const large={...hero,scale:{x:2,y:2},position:{x:150,y:150}};
  assert.equal(giantGrowth(large,[],150,true).cells,3);
  const moved={...hero,scale:{x:3,y:3},position:{x:525,y:225},
    metadata:{[key]:{...meta("f"),transformationTokenBefore:grow.before}}};
  assert.equal(reactorReachMeters(moved),3);
  assert.deepEqual(planTransformationTokenSizes([moved],key).resize,[]);
  moved.metadata[key].classFeatureState.instances=[];
  assert.equal(reactorReachMeters(moved),1.5);
  const [restore]=planTransformationTokenSizes([moved],key).restore;
  assert.deepEqual(restore.scale,hero.scale);
  assert.deepEqual(restore.position,moved.position);
  const at=x=>({...hero,id:"other"+x,position:{x,y:75}});
  assert.equal(giantGrowth(hero,[at(-75),at(375)],150,true).cells,2);
  assert.equal(giantGrowth(hero,[at(-75),at(225)],150,true),null);
  assert.equal(giantGrowth(hero,[at(-75),{...at(225),visible:false}],150,true).cells,3);
});

function grid() {
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  sdk.scene.items.getItemBounds=async()=>null;
  items[0].position={x:0,y:0};
  items[1].position={x:150,y:0};
}
test("G9c · Pietra al termine del turno, fascino e incapacità insieme, costo anche a TS superato",async t=>{
  const visuals=[];
  t.after(sdk.broadcast.onMessage("com.thebigpicture.initiative/embers-matched-visual",({data})=>{
    if (data.spellId===stone) visuals.push(data.layers.map(layer=>layer.effectId));
  }));
  const {hasEffectiveCondition}=await import("../src/conditionRulesCore.js");
  const {creatureCanReact}=await import("../src/reactionCandidatesCore.js");
  await scene(15);
  grid();
  const cast=(runeSave,target="t")=>use(stone,{targetIds:[target],runeSave});
  await assert.rejects(cast("failed"),/turno/);
  await sdk.scene.setMetadata({[stateKey]:off});
  await assert.rejects(cast("failed","u"),/turno/);
  items[1].position.x=1600;
  await assert.rejects(cast("failed"),/9 m|portata/);
  items[1].position.x=150;
  await cast("passed");
  assert.equal(status(stone).current,1);
  assert.ok(pills("f").some(c=>c.condition==="Reazione usata"));
  assert.equal(pills("t").length,0);
  assert.ok(!meta("f").classFeatureState.instances.some(c=>c.featureId===stone));
  await assert.rejects(cast("failed"),/reazione/);
  await undo();
  await cast("failed");
  assert.ok(hasEffectiveCondition(pills("t"),"Incapacitato"));
  assert.ok(!hasEffectiveCondition([{id:"a",condition:"Affascinato"}],"Incapacitato"));
  assert.equal(creatureCanReact(items[1]),false);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(visuals,[["f-rune-stone-A"],["f-rune-stone-A","f-stone-dream-A","f-stone-dream-held-A"]]);
  assert.equal(status(stone).current,1);
  await undo();
  assert.ok(!hasEffectiveCondition(pills("t"),"Incapacitato"));
  assert.equal(status(stone).current,2);
});
test("G9c · presagio entro 18 m durante lo Stato Profetico, reazione e rimozione",async()=>{
  const {useStormOmen}=await import("../src/classFeatureRuntime.js");
  await scene(15);
  grid();
  const react=()=>useStormOmen("f","t","vantaggio");
  await assert.rejects(react(),/Stato Profetico/);
  await use(storm);
  items[1].position.x=2300;
  await assert.rejects(react(),/18 m/);
  items[1].position.x=300;
  await react();
  assert.ok(pills("f").some(c=>c.condition==="Reazione usata"));
  assert.equal(status(storm).current,1);
  await assert.rejects(react(),/reazione/);
  await undo();
  await apply({operations:[{type:"condition:add",targetIds:["f"],conditionName:"Stordito",options:{expiry:{mode:"manual"}}},
    {type:"condition:automate",subjectIds:["f"]}],options:{commandId:"stun-rune",kind:"condition",targetIds:["f"]}});
  assert.ok(!pills("f").some(c=>c.effectId===storm));
  assert.ok(!meta("f").classFeatureState.instances.some(c=>c.featureId===storm));
  await assert.rejects(react());
  await undo();
  assert.ok(pills("f").some(c=>c.effectId===storm));
});

const knight="guerriero-cavaliere-runico",carver=knight+"-intagliatore-di-rune",giant=knight+"-potenza-del-gigante";
const all=["del-fuoco","del-gelo","della-pietra","delle-nuvole","delle-colline","delle-tempeste"].map(k=>carver+"-runa-"+k);
const [fire,frost,stone,cloud,hill,storm]=all;
const sword={id:"sword",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",
  components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
const card=(level=15,runes=all)=>({characterBuild:[{classId:"guerriero",subclassId:knight,level}],
  abilityModifiers:{str:4,con:2,wis:2},savingThrows:{con:7,str:9,wis:2},classFeaturesConfigured:true,
  enabledClassFeatureIds:[carver,giant,knight+"-scudo-runico",...runes],quickActions:[sword]});
const turn={order:["f","t","u"],current:0,round:2},stateKey="com.thebigpicture.initiative/state",off={...turn,current:1};
const conc="com.thebigpicture.initiative/concentration";
async function scene(level,extras={}) {
  await reset([token("f",{initiativeCard:card(level),hp:18,hpMax:40,inInitiative:true,attitude:"pc",...extras}),
    token("t",{hp:42,hpMax:42,attitude:"enemy",inInitiative:true}),token("u",{attitude:"ally",inInitiative:true})]);
  await sdk.scene.setMetadata({[stateKey]:turn});
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const use=(featureId,extra={})=>activateClassFeature({sourceId:"f",featureId,...extra});
const status=(id,c=meta("f").initiativeCard,state=meta("f").classFeatureState)=>
  classFeatureResourceStatus(getClassFeatureDefinition(id),c,state).entries[0];
const attack=(extra={})=>buildPcAttackMutation({action:sword,sourceItem:items[0],targetItem:items[1],turnState:turn,
  outcome:"hit",componentAmounts:{c1:3},attackInstanceId:"hit",...extra});
const apply=async p=>requireAppliedEffectsMutation(await runEffectsMutation(p.operations,p.options));
const pills=id=>meta(id).conditions?.instances?.filter(c=>c.active!==false)||[];
test("G9a · scelte e sei riserve indipendenti, soglie da Guerriero",()=>{
  for (const [lv,limit] of [[3,2],[6,2],[7,3],[10,4],[14,4],[15,5],[20,5]]) {
    const c=card(lv);
    assert.equal(classChoiceStatus(c).get(carver).limit,limit);
    assert.equal(classChoiceStatus(c).get(carver).count,lv<7?4:6);
    if (lv===14) c.characterBuild.push({classId:"mago",level:5});
    for (const id of all) {
      assert.equal(CLASS_FEATURE_RESOURCE_POOLS.filter(p=>p.id===id+"-usi").length,1,id);
      assert.equal(status(id,c,{}).current,lv<15?1:2,id);
    }
  }
});
test("G9a · Fuoco consuma anche a TS superato, catene soltanto se fallito, riposi e Annulla",async()=>{
  await scene(15);
  const chain=saveOutcome=>attack({activations:[{id:fire,type:"fire",amount:6,saveOutcome}],attackInstanceId:saveOutcome});
  await apply(chain("passed"));
  assert.equal(meta("t").hp,33);
  assert.equal(status(fire).current,1);
  assert.equal(status(frost).current,2);
  assert.equal(pills("t").length,0);
  await apply(chain("failed"));
  assert.equal(status(fire).current,0);
  assert.equal(pills("t")[0].condition,"Trattenuto");
  assert.throws(()=>chain("passed"));
  await undo();
  assert.equal(status(fire).current,1);
  await shortRestClassFeatureResources("f");
  assert.equal(status(fire).current,2);
  await scene(7);
  await apply(chain("passed"));
  await resetClassFeatureResources("f");
  assert.equal(status(fire).current,1);
});
test("G9a · Gelo, +2 a Forza, Costituzione e concentrazione, incompatibilità fra azioni bonus",async()=>{
  await scene(10,{[conc]:{web:{name:"Ragnatela",instanceId:"w",targets:["f"]}}});
  await use(frost);
  assert.equal(status(frost).current,0);
  assert.equal(pcAttackTargetSaveBonus(items[0],"str"),11);
  assert.equal(pcAttackTargetSaveBonus(items[0],"con"),9);
  assert.equal(pcAttackTargetSaveBonus(items[0],"wis"),2);
  assert.equal(meta("f").initiativeCard.savingThrows.str,9);
  const [notice]=concentrationSaveWarningsForItems({items,changes:[{itemId:"f",damage:4}],eventId:"hit"});
  assert.equal(notice.notice.saveHint.bonus,9);
  for (const id of [giant,hill,storm]) await assert.rejects(use(id),/bonus/i);
  await undo();
  assert.equal(pcAttackTargetSaveBonus(items[0],"str"),9);
  await use(giant);
  const extra={riders:[{id:giant,amount:6,type:"slashing"}]};
  assert.throws(()=>attack({...extra,turnState:off}),/turno/);
  assert.ok(attack(extra));
});
