import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,sdk,history } from "../test-support/sharedHpHarness.js";
import { ID } from "../src/constants.js";
import { getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
const {getInitiativeCard}=await import("../src/initiativeCards.js");
import { companionSave,companionStrike,companionChecks,TRAINING } from "../src/rangerCompanion.js";
import { monsterSpeedsMovementInstance } from "../src/monsterProfileCore.js";
import { resolveMovementProfile } from "../src/movementProfileCore.js";
const {buildPcAttackMutation,pcAttackPreview}=await import("../src/pcAttackCore.js");
import { primalBeast,primalLink } from "../src/rangerPrimalBeast.js";

test.after(cleanup);
const subclassId="ranger-signore-delle-bestie";
const primal=subclassId+"-compagno-primordiale",phb=subclassId+"-compagno-del-ranger";
const card=(level=7)=>({characterBuild:[{classId:"ranger",level,subclassId},{classId:"mago",level:2}],
  classFeaturesConfigured:true,enabledClassFeatureIds:[primal,phb,TRAINING],abilityModifiers:{wis:3,int:5},
  spellAttackBonus:9,spellSaveDC:17});
const enabled=profile=>new Set(getEnabledClassFeatures(profile).map(f=>f.id));
const view=(form,profile=card())=>primalBeast(profile,form,enabled(profile));

test("R10a · la scelta sostituisce solo il compagno PHB, al 3° da Signore delle Bestie",()=>{
  assert.equal(enabled(card(2)).has(primal),false);
  assert.equal(enabled({...card(),classFeaturesConfigured:false}).has(primal),false);
  assert.ok(enabled({...card(),classFeaturesConfigured:false}).has(phb));
  assert.equal(enabled(card(3)).has(phb),false);
  assert.ok(enabled(card(3)).has(primal));
  for (const profile of [card(2),{...card(),classFeaturesConfigured:false},
    {...card(),characterBuild:[{classId:"ranger",level:20,subclassId:"ranger-cacciatore"}]}]) {
    assert.throws(()=>view("land",profile));
  }
  assert.throws(()=>view("moon"));
  assert.throws(()=>view("land",{...card(),abilityModifiers:{}}),/Saggezza/);
});
test("R10a · tre forme, livello di classe per i PF e totale per la competenza, anche dopo la lettura della scheda",()=>{
  for(let level=3;level<=20;level++) for(const [form,speed,mode,extra,base,ac,dice] of [
    ["land",12,"climb",12,5,13,"1d8+2"],["sea",1.5,"swim",18,5,13,"1d6+2"],["sky",3,"fly",18,4,13,"1d4+3"]]) {
    const pb=2+Math.floor((Math.min(level+2,20)-1)/4);
    const stats=view(form,card(level));
    const pill={id:"link",effectId:primal,sourceId:"r",parentEffectId:"bond"};
    primalLink(pill,stats,"unique");
    const beast=token("b",{initiativeCard:stats.card,conditions:{instances:[pill]}});
    const profile=getInitiativeCard(beast);
    assert.equal(stats.hpMax,(level+1)*base);
    assert.equal(profile.armorClass,ac+pb);
    assert.equal(profile.senses.darkvision,18);
    assert.equal(profile.speed,speed);
    assert.equal(profile.monster.tokenSize,form==="sky"?"small":"medium");
    assert.equal(profile.monster.hitPoints.value,stats.hpMax);
    const movement=resolveMovementProfile(speed,[monsterSpeedsMovementInstance(profile)],[],mode);
    assert.equal(movement.speedMeters,extra);
    assert.equal(profile.savingThrows.int,pb-1);
    assert.equal(companionSave(beast.metadata[ID+"/meta"],"dex",profile.savingThrows.dex),pb+(form==="sky"?3:2));
    assert.match(companionChecks(null,beast.metadata[ID+"/meta"]),/prove/i);
    assert.equal(stats.dc,8+pb+3);
    assert.equal(profile.quickActions.length,form==="sea"?2:1);
    for(const action of profile.quickActions) {
      const strike=companionStrike(action,beast);
      assert.equal(strike.attackBonus,3+pb);
      assert.equal(strike.companionBonus,pb);
      assert.equal(!!strike.magical,level>=7);
      assert.equal(action.components[0].formula,dice);
      const attack={action,sourceItem:beast,targetItem:token("t",{hp:42,hpMax:42}),attackInstanceId:"bite",
        outcome:"critical",amounts:{c1:10},componentAmounts:{c1:10}};
      assert.equal(pcAttackPreview(attack).total,10+pb);
      assert.equal(buildPcAttackMutation(attack).change.afterHP,32-pb);
    }
  }
});
test("R10a · i valori del Ranger puro rispettano le correzioni esplicite",()=>{
  const profile={...card(),characterBuild:card().characterBuild.slice(0,1)};
  const stats=view("sea",profile);
  assert.equal(stats.dc,17);
  assert.equal(stats.card.quickActions[0].attackBonus,9);
  assert.deepEqual(stats.card.quickActions.map(a=>a.components[0].type),["piercing","bludgeoning"]);
});

const {summonPrimal}=await import("../src/rangerPrimalSummon.js");
const runtime=await import("../src/classFeatureRuntime.js");
const {currentSceneEpoch}=await import("../src/sceneEpoch.js");
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function scene(profile=card()) {
  await reset([token("r",{attitude:"pc",inInitiative:true,initiativeCard:profile}),token("t")]);
  items[1].position={x:100,y:0};
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  await sdk.scene.setMetadata({[ID+"/state"]:{round:2,order:["r","t"],current:0}});
}
const makeImage=(image,grid)=>{
  const item={type:"IMAGE",image,grid};
  const builder={build:()=>item};
  for (const key of ["name","id","plainText","position","layer","visible","metadata"])
    builder[key]=value=>{item[key]=value;return builder};
  return builder;
};
const summon=(form="land")=>summonPrimal({sourceId:"r",form,name:"Luna",makeImage});
const bond=()=>meta("r").classFeatureState?.instances?.find(i=>i.featureId===primal);
const {rangerTrackerCompanions,rangerTrackerChanged}=await import("../src/rangerCompanionTracker.js");
const {companionPanelModel}=await import("../src/companionConsole.js");
const {choiceRequest}=await import("../src/pcAttackChoiceFields.js");
for (const [form,mode,strike] of [["land","climb","Dilaniare"],["sea","swim","Colpo Vincolante"],["sky","fly","Artigli"]]) {
  test("Tracker e console della bestia · "+form,async()=>{
    await scene();
    await summon(form);
    const id=bond().targetIds[0],item=items.find(i=>i.id===id);
    const rows=rangerTrackerCompanions(items,{isGM:true});
    const row=rows.get("r");
    assert.equal(row.itemId,id);
    assert.equal(row.label,"Luna");
    assert.ok(row.actorActions && row.actorCard);
    assert.equal(row.hp,meta(id).hp);
    assert.notEqual(meta(id).inInitiative,true);
    assert.deepEqual(meta(id).initiativeCard.quickActions.map(a=>a.label),
      form==="sea"?[strike+" · perforanti",strike+" · contundenti"]:[strike]);
    const view={item,companionOwner:items.find(i=>i.id==="r"),turnState:{round:2,order:["r","t"],current:0}};
    const values={order:"attack",orderCost:"bonus"};
    const panel=companionPanelModel(view,values);
    assert.deepEqual(panel.modes.map(([key])=>key),["walk",mode]);
    const request=choiceRequest(panel.form,values,"r");
    assert.equal(request.args[1].beastId,id);
    await runtime.commandCompanion(...request.args);
    assert.equal(meta("r").pcAttackState.monkTurn.bonus,primal);
    assert.equal(meta(id).pcAttackState.monkTurn.beastOrder.limit,1);
    const now=items.find(i=>i.id===id);
    const hidden={...now,visible:false};
    assert.equal(rangerTrackerCompanions([view.companionOwner,hidden]).size,0);
    assert.ok(rangerTrackerChanged({changedRecords:[{before:now,after:hidden}]}));
    assert.equal(rangerTrackerChanged({changedRecords:[{before:now,after:{...now,position:{x:200,y:200}}}]}),false);
    assert.equal(rangerTrackerCompanions(items.filter(i=>i.id!==id)).size,0);
  });
}
test("R10a · evoca accanto al Ranger senza sovrapposizioni e annulla insieme il legame e il token",async()=>{
  await scene();
  await summon();
  const id=bond().targetIds[0],pet=items.find(i=>i.id===id);
  assert.ok(pet && pet.layer==="CHARACTER");
  assert.notDeepEqual(pet.position,items[1].position);
  assert.equal(Math.max(Math.abs(pet.position.x),Math.abs(pet.position.y)),100);
  assert.equal(meta(id).hp,40);
  assert.equal(meta(id).hpMax,40);
  assert.equal(meta(id).attitude,"ally");
  assert.equal(meta(id).initiativeCard.armorClass,17);
  assert.equal(meta(id).conditions.instances[0].sourceId,"r");
  assert.equal(meta(id).conditions.instances[1].condition,"Schivata");
  assert.equal(meta("r").rangerCompanion.name,"Luna");
  await assert.rejects(summon("sea"));
  assert.equal(items.length,3);
  await undo();
  assert.ok(!bond());
  assert.equal(items.length,2);
});
test("R10a · interrompere il legame rimuove solo la creatura evocata. Annulla la riporta",async()=>{
  await scene();
  await summon("sky");
  const pet=bond().targetIds[0],instanceId=bond().instanceId;
  items[1].name="Luna";
  await runtime.deactivateClassFeature("r",instanceId);
  assert.deepEqual(items.map(i=>i.id),["r","t"]);
  await undo();
  assert.equal(meta(pet).hp,32);
  assert.equal(bond().targetIds[0],pet);
  delete meta(pet).rangerSummon;
  await assert.rejects(runtime.deactivateClassFeature("r",instanceId));
  assert.equal(meta(pet).hp,32);
  assert.ok(bond());
});
test("R10a · niente evocazione senza spazi liberi o con il legame PHB già in uso",async()=>{
  await scene();
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)items.push({...token(x+"/"+y),position:{x:x*100,y:y*100}});
  await assert.rejects(summon(),/spazio/);
  assert.ok(!bond());
  await scene();
  meta("r").classFeatureState={instances:[{featureId:phb,instanceId:"old",sourceId:"r",targetIds:["t"]}]};
  await assert.rejects(summon());
  assert.equal(items.length,2);
});

test("R10a · ricalcolo senza cura, senza accumulare Aiuto, con riposo di gruppo e stacco dall’opzione",async()=>{
  await scene();
  await summon("land");
  const pet=bond().targetIds[0],m=meta(pet);
  m.conditions.instances.push({id:"aid",type:"spell",condition:"Aiuto",mechanics:{maxHp:{amount:5,raisesCurrent:true,stack:"aid"}}});
  m.hp=12;m.hpMax=45;
  m.initiativeCard.notes="Promemoria del GM";
  assert.equal(await runtime.syncRangerCompanion("r"),false);
  meta("r").initiativeCard.characterBuild[0].level=15;
  meta("r").initiativeCard.abilityModifiers.wis=4;
  assert.equal(await runtime.syncRangerCompanion("r"),true);
  assert.equal(meta(pet).hpMax,85);
  assert.equal(meta(pet).hp,12);
  assert.equal(meta(pet).initiativeCard.armorClass,19);
  assert.equal(meta(pet).initiativeCard.quickActions[0].attackBonus,10);
  assert.equal(meta(pet).initiativeCard.notes,"Promemoria del GM");
  assert.equal(await runtime.syncRangerCompanion("r"),false);
  await runtime.takeGroupRest({sourceIds:["r",pet],longRest:true});
  assert.equal(meta(pet).hp,85);
  await undo();
  assert.equal(meta(pet).hp,12);
  meta("r").initiativeCard.enabledClassFeatureIds=[phb];
  assert.equal(await runtime.syncRangerCompanion("r"),true);
  assert.ok(!items.some(i=>i.id===pet));
  assert.ok(!bond());
});

const order=(kind="attack",cost="bonus",options={})=>runtime.commandCompanion("r",{
  kind,bonus:cost==="bonus",sacrifice:cost==="attack",...options
});
const progress=id=>meta(id).pcAttackState?.monkTurn;
const {monkAttackChoices}=await import("../src/monkTurn.js");
const turn={round:2,order:["r","t"],current:0};
const choices=id=>monkAttackChoices(items.find(i=>i.id===id),turn,
  {id:"test",kind:"attack",range:"melee",components:[{formula:"1d6",type:"slashing"}]}).map(a=>a.id);

test("R10b · l’ordine bonus lascia l’intera azione Attacco e non dà un colpo PHB",async()=>{
  for (const level of [3,5,11]) {
    const profile=card(level);
    await scene({...profile,enabledClassFeatureIds:[primal,"ranger-attacco-extra",subclassId+"-furia-bestiale"]});
    await summon();
    const id=bond().targetIds[0];
    await order();
    assert.equal(progress("r").bonus,primal);
    assert.equal(progress("r").attacks,0);
    assert.equal(progress(id).beastOrder.limit,level>=11?2:1);
    assert.ok(choices(id).includes("companion"));
    assert.ok(choices("r").includes("attack"));
    assert.ok(!choices("r").includes("with-companion"));
    await assert.rejects(order("attack","attack"),/già/);
    await undo();
    assert.ok(!progress("r") && !progress(id));
  }
});

test("R10b · cede un solo attacco, anche dopo un colpo o con Azione Impetuosa",async()=>{
  for(const [level,attacks,surge] of [[3,0,false],[5,0,false],[5,1,false],[5,2,true]]) {
    await scene(card(level));
    await summon();
    meta("r").pcAttackState={version:1,monkTurn:{turnKey:"2:0:r",attacks,bonus:"altro",surge,surgeAttacks:0}};
    await assert.rejects(order(),/bonus/);
    await assert.rejects(order("dash","attack"),/Attacco/);
    await order("attack","attack");
    assert.equal(progress("r").bonus,"altro");
    assert.equal(progress("r").attacks,surge?2:attacks+1);
    assert.equal(progress("r").surgeAttacks,surge?1:0);
    assert.equal(choices("r").includes("attack"),level===5 && !attacks);
    await undo();
    meta("r").pcAttackState.monkTurn={turnKey:"2:0:r",attacks:0,actionFeature:"altro"};
    await assert.rejects(order("attack","attack"),/Attacco/);
  }
});

test("R10b · azione autonoma con Ranger incapacitato e azioni non di attacco",async()=>{
  await scene(card(3));
  await summon();
  const id=bond().targetIds[0];
  await assert.rejects(order("attack","free"));
  meta("r").hp=0;
  await order("attack","free");
  assert.ok(!progress("r")?.bonus && !progress("r")?.attacks);
  assert.ok(choices(id).includes("companion"));
  await undo();
  meta("r").hp=8;
  await order("hide","bonus",{stealth:17});
  assert.ok(meta(id).conditions.instances.some(c=>c.displayLabel?.includes("17")));
  await undo();
  await order("ready");
  assert.ok(meta(id).conditions.instances.some(c=>c.expiry?.actorId==="r"));
  await undo();
  await order("dash");
  assert.ok(progress("r").bonus);
  assert.equal(progress(id).beastOrder.kind,"dash");
});

test("R10b · stabilizzare il Ranger morente non spende il suo turno e annulla anche il conteggio",async()=>{
  await scene(card(3));
  await summon();
  meta("r").hp=0;
  meta("r").deathSaves={successes:1,failures:2};
  await order("stabilize","free",{mode:"success",targetId:"r"});
  assert.ok(meta("r").conditions.instances.some(c=>c.condition==="Stabile"));
  assert.ok(!meta("r").deathSaves && !progress("r")?.bonus);
  await undo();
  assert.equal(meta("r").deathSaves.failures,2);
  assert.ok(!meta("r").conditions?.instances?.some(c=>c.condition==="Stabile"));
});

const {runEffectsMutation}=await import("../src/effectsMutations.js");
function beastRoll(id,targetItem,index=0,outcome="hit") {
  const sourceItem=items.find(i=>i.id===id);
  return {sourceItem,targetItem,action:meta(id).initiativeCard.quickActions[index],outcome,turnState:turn,
    attackInstanceId:crypto.randomUUID(),monkMode:"companion",amounts:{c1:3},componentAmounts:{c1:3},linkItems:items};
}
async function hitBeast(request) {
  const plan=buildPcAttackMutation(request);
  const result=await runEffectsMutation(plan.operations,{...plan.options,sceneEpoch:currentSceneEpoch()});
  assert.equal(result.status,"applied",JSON.stringify(result.conflicts));
}
const grabs=()=>meta("t").conditions?.instances?.filter(c=>c.condition==="Afferrato") || [];
test("R10c · la Bestia del Mare lega con entrambi i tipi di danno e conserva la CD nella condizione",async()=>{
  for(const first of [0,1]) {
    await scene({...card(11),enabledClassFeatureIds:[primal,subclassId+"-furia-bestiale"]});
    await summon("sea");
    const id=bond().targetIds[0],hp=meta("t").hp;
    await order();
    const target=()=>items.find(i=>i.id==="t");
    await hitBeast(beastRoll(id,target(),first));
    assert.equal(grabs().length,1);
    assert.equal(grabs()[0].escapeDC,16);
    assert.equal(grabs()[0].sourceId,id);
    const other=beastRoll(id,token("other"),1-first);
    assert.match(pcAttackPreview(other).blocker,/Colpo Vincolante/);
    assert.throws(()=>buildPcAttackMutation(other),/Colpo Vincolante/);
    await hitBeast(beastRoll(id,target(),1-first));
    assert.equal(grabs().length,1);
    await undo();
    assert.equal(grabs().length,1);
    await undo();
    assert.equal(meta("t").hp,hp);
    assert.equal(grabs().length,0);
    assert.ok(pcAttackPreview(beastRoll(id,token("other"))).ready);
  }
});
test("R10c · mancato, immunità e presa già terminata non vincolano il bersaglio",async()=>{
  await scene();
  await summon("sea");
  const id=bond().targetIds[0];
  await order();
  for(const outcome of ["miss","hit"]) {
    if (outcome==="hit") meta("t").initiativeCard={monster:{conditionImmunities:["Afferrato"]}};
    const request=beastRoll(id,items.find(i=>i.id==="t"),0,outcome);
    assert.ok(!buildPcAttackMutation(request).operations.some(op=>op.conditionName==="Afferrato"));
  }
  meta("t").conditions={instances:[{condition:"Afferrato",active:false,sourceId:id,mechanics:{bindingStrike:true}},
    {condition:"Afferrato",active:true,sourceId:"altra",mechanics:{bindingStrike:true}}]};
  assert.ok(pcAttackPreview(beastRoll(id,token("other"))).ready);
});

test("R10c · congedo e annullamento comprendono la presa ma rispettano quelle altrui",async()=>{
  await scene();
  await summon("sea");
  const id=bond().targetIds[0],instanceId=bond().instanceId;
  await order();
  meta("t").conditions={version:2,instances:[{id:"else",sourceId:"x",targetId:"t",condition:"Afferrato",active:true}]};
  await hitBeast(beastRoll(id,items.find(i=>i.id==="t")));
  assert.equal(grabs().length,2);
  await runtime.deactivateClassFeature("r",instanceId);
  assert.deepEqual(grabs().map(g=>g.id),["else"]);
  await undo();
  assert.ok(items.some(i=>i.id===id));
  assert.equal(grabs().find(g=>g.sourceId===id).escapeDC,15);
});

const {landRunAfter,primalChargeView}=await import("../src/rangerPrimalCharge.js");
const pt=(x,y=0)=>({x,y});
test("R10c · la Carica misura metri percorsi, curve, direzione e turno della bestia",async()=>{
  await scene();
  await summon();
  const id=bond().targetIds[0],source=items.find(i=>i.id===id),target=items.find(i=>i.id==="t");
  source.position=pt(400);
  target.position=pt(500);
  const movement=meta(id).speedCheckMovement={turnKey:"2:0:r"};
  const view=()=>primalChargeView(source,target,turn,meta(id).initiativeCard.quickActions[0]);
  const start=landRunAfter(null,pt(0),pt(200),3,100);
  movement.landRun=start;
  movement.totalMeters=12;
  assert.ok(!view().measured);
  const straight=landRunAfter(start,pt(200),pt(400),3,100);
  movement.landRun=straight;
  assert.ok(view().measured);
  movement.landRun=landRunAfter(start,pt(200),pt(200,200),3,100);
  assert.equal(movement.landRun.meters,3);
  assert.equal(landRunAfter(start,pt(200),pt(0),3,100).meters,3);
  movement.landRun=straight;
  target.position=pt(400,100);
  assert.ok(!view().measured);
  target.position=pt(500);
  movement.turnKey="1:0:r";
  assert.ok(!view().measured);
  assert.equal(primalChargeView(source,target,{...turn,current:1},meta(id).initiativeCard.quickActions[0]),null);
});
test("R10c · Carica dopo Dilaniare, il TS evita solo Prono e il critico raddoppia il dado",async()=>{
  await scene();
  await summon();
  await order();
  const id=bond().targetIds[0],hp=meta("t").hp;
  for (const [outcome,saveOutcome,extra] of [["hit","passed",4],["critical","failed",11]]) {
    const request=beastRoll(id,items.find(i=>i.id==="t"),0,outcome);
    const charge=primalChargeView(request.sourceItem,request.targetItem,turn,request.action);
    request.primalCharge=charge;
    request.amounts=request.componentAmounts={c1:3,charge:extra};
    assert.match(pcAttackPreview(request).blocker,/salvezza/);
    request.hitEffect={saveOutcome};
    const view=pcAttackPreview(request);
    assert.ok(view.ready,view.blocker);
    assert.equal(view.total,7+extra);
    assert.equal(view.hitEffect.save.dc,15);
    assert.equal(view.hitEffect.save.ability,"str");
    assert.throws(()=>buildPcAttackMutation({...request,targetItem:token("other")}),/Carica/);
    assert.throws(()=>buildPcAttackMutation({...request,componentAmounts:{c1:3,charge:outcome==="hit"?7:13}}),/Carica/);
    await hitBeast(request);
    assert.equal(meta("t").hp,Math.max(0,hp-7-extra));
    assert.equal(!!meta("t").conditions?.instances?.some(c=>c.condition==="Prono"),saveOutcome==="failed");
    await undo();
  }
});

test("R10c · Sorvolo esclude l’uscita in volo, non il passo, l’ingresso o il turno sbagliato",async()=>{
  const {movementReactionEvents,movementOnTurn}=await import("../src/opportunityAttackCore.js");
  const {setPrimalMovement}=await import("../src/rangerPrimalSummon.js");
  await scene();
  await summon("sky");
  const {instanceId,targetIds:[id]}=bond();
  const pet=()=>items.find(i=>i.id===id);
  const reaction=(x,y)=>movementReactionEvents({mover:pet(),others:[token("nemico")],
    path:[pt(x),pt(y)],distance:(_,m)=>m.position.x}).map(e=>e.trigger);
  assert.ok(movementOnTurn(pet(),turn));
  assert.ok(!movementOnTurn(pet(),{...turn,current:1}));
  assert.ok(!movementOnTurn(token("altro"),turn));
  assert.deepEqual(reaction(1.5,4.5),["move-leave"]);
  const change=mode=>setPrimalMovement("r",instanceId,mode);
  await assert.rejects(change("swim"));
  meta(id).speedCheckMovement={turnKey:"2:0:r",version:2,totalMeters:1.5,activeMode:"walk"};
  await change("fly");
  assert.equal(meta(id).speedCheckMovement.totalMeters,1.5);
  assert.deepEqual(reaction(1.5,4.5),[]);
  assert.deepEqual(reaction(4.5,1.5),["move-enter"]);
  await undo();
  assert.deepEqual(reaction(1.5,4.5),["move-leave"]);
  await assert.rejects(setPrimalMovement("r","vecchio","fly"));
});
test("R10c · nuoto e scalata sono indipendenti dal movimento del Ranger",async()=>{
  const {setPrimalMovement}=await import("../src/rangerPrimalSummon.js");
  for(const [form,mode] of [["land","climb"],["sea","swim"]]) {
    await scene();
    await summon(form);
    const {instanceId,targetIds:[id]}=bond();
    await setPrimalMovement("r",instanceId,mode);
    assert.equal(meta(id).speedCheckMovement.activeMode,mode);
    assert.ok(!meta("r").speedCheckMovement);
    await setPrimalMovement("r",instanceId,"walk");
    assert.equal(meta(id).speedCheckMovement.activeMode,"walk");
  }
});

const {advanceTurnBoundaryEffects}=await import("../src/effectsMutations.js");
const back=async(opts={})=>(await import("../src/rangerPrimalRevival.js")).revivePrimal({
  sourceId:"r",instanceId:bond().instanceId,poolId:"spell-slot-1",withinHour:true,...opts
});
const waits=id=>meta(id).conditions.instances.find(c=>c.effectId==="ranger-primal-revival");
const passes=(actorId,round)=>advanceTurnBoundaryEffects(["r","t"],[{phase:"start",turnKey:round+":0:"+actorId,actorId}]);
test("R10d · servono contatto, azione, morte da meno di un’ora e uno slot disponibile",async()=>{
  await scene();
  await summon();
  const id=bond().targetIds[0],pet=items.find(i=>i.id===id);
  await assert.rejects(back(),/morta/);
  meta(id).hp=0;
  await assert.rejects(back({withinHour:false}),/ora/);
  await assert.rejects(back({poolId:"spell-slot-9"}),/slot/);
  const position=pet.position;
  pet.position=pt(900);
  await assert.rejects(back(),/1,5 m|contatto/);
  pet.position=position;
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}});
  await assert.rejects(back(),/turno/);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  assert.ok(!progress("r") && !waits(id));
  await back();
  assert.ok(progress("r").actionFeature);
  assert.equal(meta("r").classFeatureState.resources["spell-slot-1"].current,3);
  assert.equal(waits(id).expiry.remaining,10);
  assert.equal(meta(id).hp,0);
  await assert.rejects(back());
  await undo();
  assert.ok(!progress("r") && !waits(id));
  assert.equal(meta("r").classFeatureState.resources?.["spell-slot-1"]?.current ?? 4,4);
});
test("R10d · il decimo turno del Ranger ripristina i PF massimi correnti una sola volta",async()=>{
  await scene();
  await summon();
  const id=bond().targetIds[0];
  meta(id).hp=0;
  meta(id).conditions.instances.push({id:"dead",condition:"Morto",targetId:id,active:true,expiry:{mode:"manual"}});
  await back();
  await passes("t",3);
  await passes("r",2);
  assert.equal(waits(id).expiry.remaining,10);
  for (let round=3;round<=11;round++) await passes("r",round);
  assert.equal(waits(id).expiry.remaining,1);
  assert.equal(meta(id).hp,0);
  await passes("r",12);
  assert.equal(meta(id).hp,meta(id).hpMax);
  assert.ok(!waits(id) && !meta(id).conditions.instances.some(c=>c.condition==="Morto"));
  meta(id).hp=1;
  await passes("r",13);
  assert.equal(meta(id).hp,1);
});
test("R10d · a fine combattimento il GM conferma il minuto, con annullamento distinto",async()=>{
  await scene();
  await summon("sky");
  const id=bond().targetIds[0];
  meta(id).hp=0;
  await back();
  await assert.rejects(back({elapsed:true}));
  await sdk.scene.setMetadata({[ID+"/state"]:{order:[],current:0,round:1}});
  await back({elapsed:true});
  assert.equal(meta(id).hp,32);
  assert.ok(!waits(id));
  await undo();
  assert.equal(meta(id).hp,0);
  assert.ok(waits(id));
});

test("R10d · la bestia scompare alla morte del Ranger, non quando cade a zero, e torna con Annulla",async()=>{
  const {affectsCompanion}=await import("../src/rangerCompanionSync.js");
  await scene();
  await summon("sky");
  const id=bond().targetIds[0],r=items.find(i=>i.id==="r");
  meta("r").hp=0;
  assert.equal(await runtime.syncRangerCompanion("r"),false);
  const before={item:structuredClone(r),metadataSignatures:{conditions:"before"}};
  const result=await runEffectsMutation([{type:"condition:add",targetIds:["r"],conditionName:"Morto",
    instanceIds:{r:"dead"},options:{manualRemoval:true}}],{sceneEpoch:currentSceneEpoch(),kind:"class-feature",targetIds:["r"],label:"Morte"});
  assert.equal(result.status,"applied");
  const after={item:items.find(i=>i.id==="r"),metadataSignatures:{conditions:"dead"}};
  assert.ok(affectsCompanion({before,after}));
  assert.equal(await runtime.syncRangerCompanion("r"),true);
  assert.ok(!items.some(i=>i.id===id) && !bond());
  await assert.rejects(summon(),/morto/);
  await undo();
  assert.ok(items.some(i=>i.id===id) && bond());
  assert.ok(!meta("r").conditions?.instances?.some(c=>c.condition==="Morto"));
});
test("R10d · una bestia morta non si cura con il riposo breve, una ricorrente attende i TS",async()=>{
  const {groupRestMembers}=await import("../src/groupRestCore.js");
  const {FOLLOWS_CHARACTER_FIELD}=await import("../src/actorIdentityCore.js");
  await scene();
  await summon();
  const id=bond().targetIds[0];
  meta(id).hp=0;
  assert.ok(groupRestMembers(items,{companions:true}).find(i=>i.id===id).dead);
  meta(id).initiativeCard[FOLLOWS_CHARACTER_FIELD]=true;
  await assert.rejects(back(),/non è morta/);
});

test("R10e · archivio e trasferimento ritrovano la forma e il token giusto, senza evocare né curare",async()=>{
  const {actorStateFromMeta,actorStateRestoreMeta}=await import("../src/actorStateArchiveCore.js");
  await scene();
  await summon("sea");
  const {instanceId:key,targetIds:[id]}=bond();
  meta(id).hp=4;
  const saved=actorStateFromMeta(meta("r"));
  assert.deepEqual(saved.rangerCompanion,{key,name:"Luna",form:"sea",actorProfileId:""});
  const pet=structuredClone(meta(id)),owner=structuredClone(meta("r"));
  const archived=actorStateRestoreMeta({attitude:"pc",hp:10,hpMax:10,initiativeCard:card()},saved,{appeared:true});
  for(const ranger of [archived,owner]) {
    await reset([token("r2",structuredClone(ranger))]);
    assert.equal(await runtime.syncRangerCompanion("r2"),false);
    assert.equal(items.length,1);
    await reset([token("r2",structuredClone(ranger)),token("b2",structuredClone(pet)),token("other",structuredClone(pet))]);
    assert.equal(await runtime.syncRangerCompanion("r2"),false);
    await reset([token("r2",structuredClone(ranger)),token("b2",structuredClone(pet))]);
    assert.equal(await runtime.syncRangerCompanion("r2"),true);
    assert.deepEqual(meta("r2").classFeatureState.instances.find(i=>i.featureId===primal).targetIds,["b2"]);
    assert.equal(meta("b2").hp,4);
    assert.equal(meta("b2").rangerSummon.sourceId,"r2");
    assert.ok(meta("b2").conditions.instances.every(c=>c.sourceId==="r2" && c.targetId==="b2"));
    assert.equal(meta("b2").conditions.instances.find(c=>c.activation).activation.actorId,"r2");
    assert.equal(await runtime.syncRangerCompanion("r2"),false);
    await runtime.deactivateClassFeature("r2",key);
    assert.ok(!items.some(i=>i.id==="b2"));
  }
});

test("R10e · cambio dopo riposo lungo, annullamento con vecchi PF e blocco del doppio uso",async()=>{
  for (const group of [false,true]) {
    await scene();
    await summon("land");
    const {instanceId:replaceId,targetIds:[id]}=bond();
    const swap=()=>summonPrimal({sourceId:"r",form:"sky",name:"Nube",makeImage,replaceId});
    meta(id).hp=3;
    await runtime.resetClassFeatureResources("r");
    await assert.rejects(swap());
    await runtime.shortRestClassFeatureResources("r");
    await assert.rejects(swap());
    if (group) await runtime.takeGroupRest({sourceIds:["r"],longRest:true});
    else await runtime.resetClassFeatureResources("r",{longRest:true});
    assert.ok(meta("r").rangerCompanion.replacementReady);
    await swap();
    const next=bond().targetIds[0];
    assert.notEqual(next,id);
    assert.ok(!items.some(i=>i.id===id));
    assert.equal(meta(next).hp,32);
    assert.equal(meta(next).rangerSummon.form,"sky");
    await assert.rejects(swap());
    await assert.rejects(summonPrimal({sourceId:"r",form:"land",makeImage,replaceId:bond().instanceId}));
    await undo();
    assert.equal(bond().targetIds[0],id);
    assert.equal(meta(id).hp,3);
    assert.ok(!items.some(i=>i.id===next));
    assert.ok(meta("r").rangerCompanion.replacementReady);
    await undo();
    assert.ok(!meta("r").rangerCompanion.replacementReady);
  }
});
test("R10e · mantenere il compagno o impartire un ordine chiude la scelta di fine riposo",async()=>{
  const {keepPrimal}=await import("../src/rangerPrimalSummon.js");
  await scene();
  await summon("land");
  const {instanceId}=bond();
  await runtime.resetClassFeatureResources("r",{longRest:true});
  await keepPrimal("r",instanceId);
  assert.ok(!meta("r").rangerCompanion.replacementReady);
  await undo();
  assert.ok(meta("r").rangerCompanion.replacementReady);
  await order();
  assert.ok(!meta("r").rangerCompanion.replacementReady);
});

async function consoleChoice(id,values={},targetIds=[]) {
  const {getEnabledClassFeatures}=await import("../src/classFeatureCatalog.js");
  const {pcAttackFeatureForm,pcAttackFeatureState,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
  const item=items.find(i=>i.id==="r"),owner=meta("r"),card=owner.initiativeCard;
  const enabled=getEnabledClassFeatures(card);
  const state=pcAttackFeatureState(card,owner.classFeatureState,enabled,turn.round);
  const feature=enabled.find(f=>f.id===id);
  const form=pcAttackFeatureForm(feature,state,{item,meta:owner,card,values,turnState:turn,companionItems:items});
  return {form,request:pcAttackFeatureRequest(feature,form,values,{sourceId:"r",targetIds})};
}

test("F2 · scelta in console, ricambio dopo riposo, vecchia conferma e rianimazione",async()=>{
  await scene();
  assert.equal((await consoleChoice(primal)).form.kind,"sheet");
  await summon();
  const values={order:"attack",orderCost:"attack"};
  const {request}=await consoleChoice(primal,values);
  assert.equal(request.args[1].sacrifice,true);
  await runtime.resetClassFeatureResources("r",{longRest:true});
  assert.match((await consoleChoice(primal,values)).form.note,/sostituirla/);
  await assert.rejects(runtime[request.fn](...request.args),/riposo/);
  assert.ok(meta("r").rangerCompanion.replacementReady);
  await summonPrimal({sourceId:"r",form:"sky",name:"Nube",makeImage,replaceId:bond().instanceId});
  await assert.rejects(runtime[request.fn](...request.args),/legame/);
  const pet=bond().targetIds[0];
  assert.ok(!progress(pet));
  meta(pet).hp=0;
  const down=await consoleChoice(primal,values);
  assert.equal(down.form.configureFeatureId,primal);
  assert.match(down.form.disabledReason,/a terra/);
  assert.ok(down.request.error);
  meta(pet).hp=10;
  meta("r").hp=0;
  const free=await consoleChoice(primal,{order:"hide",stealth:17});
  assert.equal(free.form.label,"Registra azione");
  await runtime[free.request.fn](...free.request.args);
  assert.ok(!progress("r").bonus);
  assert.equal(progress(pet).beastOrder.kind,"hide");
});

test("F2 · richiama solo la bestia identificata sulla scena, senza duplicarla o curarla",async()=>{
  await scene();await summon("sea");
  const id=bond().targetIds[0];
  meta(id).hp=3;
  meta("r").classFeatureState.instances=[];
  const {form,request}=await consoleChoice(primal);
  assert.equal(form.label,"Richiama");
  assert.equal(request.fn,"recallCompanion");
  const duplicate=token("other",structuredClone(meta(id)));
  items.push(duplicate);
  assert.equal((await consoleChoice(primal)).form.kind,"sheet");
  await assert.rejects(runtime[request.fn](...request.args),/Legame/);
  items.pop();
  await runtime[request.fn](...request.args);
  assert.equal(bond().targetIds[0],id);
  assert.equal(meta(id).hp,3);
  assert.equal(items.length,3);
  await assert.rejects(runtime[request.fn](...request.args),/Legame/);
});

test("F2 · Nascondersi accetta anche Furtività omessa, zero è un risultato",async()=>{
  await scene();await summon();
  for(const [stealth,want] of [["",null],["0",0],["60",60]]) {
    const {request}=await consoleChoice(primal,{order:"hide",stealth});
    assert.equal(request.args[1].stealth,want);
  }
  assert.ok((await consoleChoice(primal,{order:"hide",stealth:"61"})).request.error);
});
