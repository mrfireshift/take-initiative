import assert from "node:assert/strict";
import test from "node:test";
import { cuttingWordsVisuals } from "../src/partyResults.js";
import { buildBossActionMutation, bossInstanceForItem, isBossActionCreature } from "../src/bossActionExecutionCore.js";
import { scaledQuickHPAmount } from "../src/quickHpCore.js";

const META = "com.thebigpicture.initiative/meta";
const profile = { profileId:"auril-fase2", profileRevision:"a".repeat(64), phaseId:"fase2", bossDefinitionId:"auril" };
const binding = { ...profile };
const source = () => ({ id:"auril-token", name:"Auril", type:"IMAGE", layer:"CHARACTER", metadata:{[META]:{
  initiativeCard:{bossActionBinding:binding}, hp:580,hpMax:580, unrelated:"keep",
}} });
const target = () => ({ id:"dars",name:"Dars", type:"IMAGE",layer:"CHARACTER",position:{x:50,y:20},metadata:{[META]:{hp:60,hpMax:60,inInitiative:true,unrelated:"keep"}} });
const ice = { id:"icekiss-2",name:"Icekiss +2",category:"epic-action",automation:"SUPPORTED",rawText:"original",
execution:{kind:"attack-damage",attack:{bonus:12,modes:["melee","ranged"],reach:10,range:{normal:150,long:600}},
target:{mode:"single",maxTargets:1},damage:[{id:"slashing",formula:"2d10+7",printedAverage:18,type:"slashing"},{id:"cold",formula:"2d6",printedAverage:7,type:"cold"}]} };
const blizzard = { id:"blizzard-strike",name:"Blizzard Strike",category:"epic-action",automation:"PARTIAL",rawText:"original",
manualText:"Il bersaglio viene spinto fino a 20 ft. in una direzione scelta da Auril.",
execution:{kind:"save-damage",save:{ability:"str",dc:15},target:{mode:"single",maxTargets:1,range:60},
damage:[{id:"bludgeoning",formula:"2d8",average:9,type:"bludgeoning"},{id:"cold",formula:"2d8",average:9,type:"cold"}],success:"half"} };
const plan = (overrides={}) => buildBossActionMutation({ profile,action:ice,sourceItem:source(),targetItem:target(),mode:"melee",outcome:"hit",componentAmounts:{slashing:18,cold:7},actionInstanceId:"action-one",...overrides });

const protectedWizard=(resistances=[],current=5)=>({
  initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level:9}],abilityModifiers:{int:4},
    damageDefenses:{immunities:[],resistances,vulnerabilities:[]}},
  classFeatureState:{resources:{"mago-interdizione-arcana-pf":{current,maximum:22}}},
});
const balances=result=>result.operations.filter(op=>op.type==="class-feature:adjust-resource").map(op=>[op.sourceId,op.adjustment.current]);

test("MG4b4 · Interdizione prima della resistenza, nessun consumo se mancato",()=>{
  const item=target();
  Object.assign(item.metadata[META],protectedWizard(["slashing"]));
  const result=plan({targetItem:item,componentAmounts:{slashing:13,cold:0}});
  assert.equal(result.change.afterHP,56);
  assert.deepEqual(balances(result),[["dars",0]]);
  assert.equal(result.options.history.payload.damageReactions[0].amount,5);
  assert.deepEqual(balances(plan({targetItem:item,outcome:"miss",componentAmounts:{}})),[]);
  const shielded=plan({targetItem:item,componentAmounts:{slashing:2,cold:2}});
  assert.deepEqual(balances(shielded),[["dars",1]]);
  assert.ok(!shielded.operations.some(op=>op.type==="hp:set"));
});

test("MG4b12 · Legame Protettivo su due tipi di danno del Boss, prima la riserva e poi le difese",async()=>{
  const {appendGuardianDamage}=await import("../src/ancestralVengeance.js");
  for (const [current,spent,loss] of [[5,5,2],[12,10,0]]) {
    const item=target();
    Object.assign(item.metadata[META],protectedWizard([],7));
    const protector={...target(),id:"warder"};
    Object.assign(protector.metadata[META],protectedWizard(["cold"],current));
    const damageReactions=[{reactionId:"protective-bond",reactorId:"warder",targetId:item.id,
      featureId:"chierico-dominio-della-pace-legame-protettivo",reactorName:"Mago"}];
    const result=plan({targetItem:item,componentAmounts:{slashing:4,cold:6},damageReactions});
    appendGuardianDamage(result,protector,{mechanics:{bondMeters:9}});
    assert.deepEqual(balances(result),[["warder",current-spent]]);
    assert.equal(result.options.history.payload.damageReactions.find(r=>r.reactionId==="protective-bond").transferred,loss);
    assert.deepEqual(result.operations.flatMap(op=>op.type==="hp:set"?op.updates.map(u=>[u.itemId,u.hp]):[]),
      loss?[["warder",60-loss]]:[]);
  }
});

test("ST9h2 · il Bastione riduce un solo totale quando il mostro infligge due tipi di danno",()=>{
  const damageReactions=[{reactionId:"bastion-law",reactorId:"dars",targetId:"dars",amount:9,wardSource:"mage",wardParent:"law"}];
  const p=plan({damageReactions});
  assert.equal(p.change.afterHP,44);
  const records=p.options.history.payload.damageReactions;
  assert.equal(records.length,1);
  assert.equal(records[0].amount,9);
  const [event]=damageReactionVisuals(records,"attacker","hit");
  assert.equal(event.casterId,"mage");
  assert.equal(event.lifecycleId,"law");
  assert.equal(event.facts.cue,"hit");
});

test("DR7c · Corpo Fungino protegge dai critici del mostro salvo incapacità",()=>{
  const targetItem=target();
  const meta=targetItem.metadata[META];
  meta.initiativeCard={characterBuild:[{classId:"druido",level:14,subclassId:"druido-circolo-delle-spore"}]};
  assert.throws(()=>plan({targetItem,critical:true}),/Corpo Fungino/);
  const normal=plan({targetItem});
  assert.equal(normal.change.afterHP,35);
  assert.equal(normal.options.history.payload.causality.attack.outcome,"hit");
  meta.conditions={instances:[{condition:"Stordito",active:true}]};
  assert.equal(plan({targetItem,critical:true}).options.history.payload.causality.attack.outcome,"critical");
});

for(const mode of ["melee","ranged"]) test(`Icekiss ${mode}: separate typed components and one coordinated command`,()=>{
  const result = plan({mode});
  assert.equal(result.change.afterHP,35);
  assert.deepEqual(result.damageComponents.map(c=>[c.id,c.formula,c.type,c.amount]),[
    ["slashing","2d10+7","slashing",18],["cold","2d6","cold",7],
  ]);
  assert.equal(result.operations.length,1);
  assert.equal(result.operations[0].type,"hp:set");
  assert.deepEqual(result.operations[0].updates[0].expectedHP,{present:true,value:60});
  const cause=result.options.history.payload.causality;
  assert.deepEqual(cause.actor,{id:"auril-token",tokenId:"auril-token",name:"Auril",bossInstanceId:bossInstanceForItem(source(),profile)});
  assert.equal(cause.cause.kind,"monster-action");
  assert.equal(cause.cause.profileRevision,profile.profileRevision);
  assert.equal(cause.cause.actionInstanceId,"action-one");
  assert.equal(cause.attack.mode,mode);
  assert.equal(result.options.metadataPatches.length,2);
  assert.ok(result.options.metadataPatches[0].fields.bossActionState);
  assert.equal(result.options.metadataPatches[1].fields.initiativeCard.mode,"assert","target defenses are a commit precondition");
  assert.equal(result.options.history.kind,"monster-action");
});
test("a critical hit on a PC at 0 HP carries two death save failures; on a standing creature it is a plain hit",()=>{
  const dying = () => ({ ...target(), metadata:{[META]:{attitude:"pc",hp:0,hpMax:60,inInitiative:true}} });
  const critical = plan({targetItem:dying(),critical:true});
  assert.equal(critical.operations[0].updates[0].hpIntent.critical,true);
  assert.match(critical.options.history.label,/\(critico\)$/);
  assert.equal(plan({targetItem:dying()}).operations[0].updates[0].hpIntent.critical,undefined);
  assert.equal(plan({critical:true}).operations[0].updates[0].hpIntent.critical,undefined,"HP above 0: the doubled dice are the whole critical");
  assert.deepEqual(plan({outcome:"miss",componentAmounts:{},critical:true}).operations,[]);
  // The History and the Combat Log record «Critico» as the PC console does, not a plain hit with "(critico)" in the title.
  const recorded = (result) => {
    const causality = result.options.history.payload.causality;
    return [causality.action?.attackOutcome, causality.attack.outcome, causality.targets[0].outcome];
  };
  assert.deepEqual(recorded(plan({critical:true})), ["critical","critical","critical"]);
  assert.deepEqual(recorded(plan()), ["hit","hit","hit"]);
  assert.equal(plan({critical:true}).options.history.payload.causality.action.label, "Icekiss +2");
});
test("miss records execution without HP mutation or invented damage",()=>{
  const result=plan({outcome:"miss",componentAmounts:{}});
  assert.deepEqual(result.operations,[]);
  assert.equal(result.change,null);
  assert.equal(result.damageComponents.every(c=>c.amount===0),true);
  assert.equal(result.options.history.payload.causality.attack.outcome,"miss");
  assert.equal(result.options.metadataPatches[0].fields.bossActionState.value.lastAction.outcome,"miss");
});
for(const outcome of ["failed","passed"]) test(`Blizzard ${outcome}: shared rounding, no movement command and manual remainder`,()=>{
  const result=plan({profile:{...profile,phaseId:"fase3"},action:blizzard,mode:"",outcome,componentAmounts:{bludgeoning:9,cold:9}});
  const factor=outcome==="passed"?"half":"full";
  assert.equal(result.change.requested,2*scaledQuickHPAmount(9,factor));
  assert.equal(result.damageComponents[0].amount,scaledQuickHPAmount(9,factor));
  assert.equal(result.operations.every(op=>op.type==="hp:set"),true);
  assert.equal(result.options.history.payload.causality.save.dc,15);
  assert.equal(result.manualText,outcome==="failed"?blizzard.manualText:"");
  assert.equal(Object.hasOwn(result,"position"),false);
});
test("unknown mechanics, missing decisions, wrong mode and missing HP fail before mutation",()=>{
  assert.throws(()=>plan({mode:"magic"}));
  assert.throws(()=>plan({outcome:""}));
  assert.throws(()=>plan({componentAmounts:{slashing:18}}));
  assert.throws(()=>plan({componentAmounts:{slashing:"",cold:7}}));
  assert.throws(()=>plan({action:{...ice,automation:"UNSUPPORTED",execution:undefined}}));
  const noHP=target(); delete noHP.metadata[META].hp;
  assert.throws(()=>plan({targetItem:noHP}));
  assert.throws(()=>plan({sourceItem:{...source(),id:"__EPIC__::auril-token::after::dars"}}));
});
test("duplicate token preserves definition but gets independent boss instance; rename does not change instance",()=>{
  const item=source();
  item.metadata[META].bossActionState={version:1,boundTokenId:item.id,bossDefinitionId:"auril",bossInstanceId:"instance-a"};
  assert.equal(bossInstanceForItem(item,profile),"instance-a");
  assert.equal(bossInstanceForItem({...item,name:"Renamed"},profile),"instance-a");
  assert.notEqual(bossInstanceForItem({...item,id:"duplicate"},profile),"instance-a");
  assert.equal(isBossActionCreature({...target(),attachedTo:"auril-token"}),false);
});

// The clips of Cutting Words land on the monster that rolled: its History must name it.
test("Cutting Words against a monster's attack: the History names the monster that rolled, for the clips", () => {
  const words = { reactionId: "cutting-words", reactorId: "bard", reactorName: "Piumazzo", featureId: "bardo-collegio-della-sapienza-parole-taglienti",
    targetId: target().id, amount: 4 };
  const { payload } = plan({ damageReactions: [words] }).options.history;
  const roller = payload.causality.actor;
  assert.deepEqual(cuttingWordsVisuals(payload.damageReactions, roller?.tokenId || roller?.id, "action-one").map((event) => [event.casterId, event.targetIds]),
    [["bard", [source().id]]]);
});

test("BA7a2 · il boss sotto Protettori Ancestrali dimezza i danni di attacco a un altro bersaglio, mai quelli da TS",()=>{
  const actor=source();
  const pill={sourceId:"b",effectId:"barbaro-cammino-del-guardiano-ancestrale-protettori-ancestrali",active:true};
  actor.metadata[META].conditions={instances:[pill]};
  assert.equal(plan({sourceItem:actor}).change.afterHP,48);
  assert.equal(plan({sourceItem:actor,action:blizzard,outcome:"failed",componentAmounts:{bludgeoning:9,cold:9},manualConfirmed:true}).change.afterHP,42);
  pill.sourceId="dars";
  assert.equal(plan({sourceItem:actor}).change.afterHP,35);
});

test("CH9i · Ira dell’Ordine sul primo colpo di un mostro alleato, anche critico, con difese e identità",()=>{
  const actor=source(),victim=target();
  actor.metadata[META].attitude="ally";
  victim.metadata[META].initiativeCard={damageDefenses:{resistances:["psychic"],immunities:[],vulnerabilities:[]}};
  victim.metadata[META].conditions={instances:[{id:"curse",active:true,sourceId:"priest",mechanics:{orderSide:"party"},
    effectId:"chierico-dominio-dell-ordine-ira-dell-ordine"}]};
  const hit=options=>plan({sourceItem:actor,targetItem:victim,...options});
  assert.throws(()=>hit(),/psichici/);
  assert.throws(()=>hit({orderRoll:{id:"old",amount:5}}),/psichici/);
  assert.throws(()=>hit({orderRoll:{id:"curse",amount:18}}),/psichici/);
  const result=hit({orderRoll:{id:"curse",amount:19},critical:true});
  assert.equal(result.change.afterHP,26);
  assert.equal(result.damageComponents.at(-1).type,"psychic");
  assert.deepEqual(result.operations.find(op=>op.type==="condition:remove-instances").removals,[{itemId:"dars",instanceId:"curse"}]);
  assert.ok(!hit({outcome:"miss"}).operations.some(op=>op.type==="condition:remove-instances"));
  actor.metadata[META].attitude="enemy";
  assert.equal(hit().change.afterHP,35);
  assert.throws(()=>hit({orderRoll:{id:"curse",amount:6}}),/disponibile/);
});

test("CH8g · il mostro alleato sfrutta Verso la Tomba su entrambi i tipi di danno",()=>{
  const actor=source(),victim=target();
  actor.metadata[META].attitude="enemy";
  victim.metadata[META].conditions={instances:[{id:"curse",active:true,sourceId:"priest",mechanics:{graveSide:"enemy"},
    effectId:"chierico-dominio-della-tomba-incanalare-divinita-verso-la-tomba"}]};
  const result=plan({sourceItem:actor,targetItem:victim});
  assert.equal(result.change.afterHP,10);
  assert.deepEqual(result.operations.find(op=>op.type==="condition:remove-instances").removals,[{itemId:"dars",instanceId:"curse"}]);
  const save=plan({sourceItem:actor,targetItem:victim,action:blizzard,outcome:"failed",componentAmounts:{bludgeoning:9,cold:9},manualConfirmed:true});
  assert.equal(save.change.afterHP,42);
  assert.ok(!save.operations.some(op=>op.type==="condition:remove-instances"));
});

import { appendVengeance } from "../src/ancestralVengeance.js";
import { damageReactionVisuals } from "../src/partyResults.js";

test("BA7a4 · il risucchio del mostro e il contraccolpo sono due intenti ordinati su un’unica scrittura",()=>{
  const actor=source(),path="barbaro-cammino-del-guardiano-ancestrale";
  actor.metadata[META].hp=400;
  const guard={id:"brok",metadata:{[META]:{initiativeCard:{characterBuild:[{classId:"barbaro",level:14,subclassId:path}]}}}};
  const damageReactions=[{reactionId:"spirit-shield",reactorId:guard.id,targetId:"dars",amount:5}];
  const action={...ice,execution:{...ice.execution,drain:{component:"cold"}}};
  const p=plan({sourceItem:actor,action,damageReactions});
  appendVengeance(p,actor,[guard],!!p.causality.attack);
  const own=p.operations.flatMap(op=>op.updates||[]).filter(row=>row.itemId===actor.id);
  assert.equal(own.length,1);
  assert.equal(own[0].hp,400+p.drain.healed-5);
  assert.deepEqual(own[0].hpIntents.map(r=>r.mode),["heal","damage"]);
  assert.ok(p.options.targetIds.includes(actor.id));
  const events=damageReactionVisuals(p.options.history.payload.damageReactions,actor.id,"av");
  assert.equal(events.length,2);
  const save=plan({sourceItem:actor,action:blizzard,outcome:"failed",componentAmounts:{bludgeoning:9,cold:9},damageReactions,manualConfirmed:true});
  appendVengeance(save,actor,[guard],!!save.causality.attack);
  assert.equal(save.vengeance,undefined);
  assert.equal(damageReactionVisuals(save.options.history.payload.damageReactions,actor.id,"shield").length,1);
});

test("MG4b13 · Ritorsione della Forza e Intimorire Sprezzante condividono la riserva dell’attaccante",async()=>{
  const {appendWildRetribution,appendHitRetaliations}=await import("../src/ancestralVengeance.js");
  const actor=source();
  const meta=actor.metadata[META],binding=meta.initiativeCard.bossActionBinding;
  Object.assign(meta,protectedWizard(["psychic"],6));
  meta.initiativeCard.bossActionBinding=binding;
  const p=plan({sourceItem:actor});
  const victim={id:"dars",metadata:{[META]:{classFeatureState:{instances:[
    {instanceId:"ira",featureId:"barbaro-ira"},{instanceId:"impeto",parentInstanceId:"ira",
      featureId:"barbaro-cammino-della-magia-selvaggia-impeto-selvaggio",choiceId:"5"}]}}}};
  appendWildRetribution(p,actor,[{item:victim,outcome:"hit"}],1,()=>5);
  assert.deepEqual(balances(p),[[actor.id,1]]);
  const paladin={id:"other",metadata:{[META]:{initiativeCard:{characterBuild:[{classId:"paladino",level:15,
    subclassId:"paladino-giuramento-di-conquista"}],abilityModifiers:{cha:5}}}}};
  appendHitRetaliations(p,actor,[{item:paladin,outcome:"hit"}],1);
  assert.deepEqual(balances(p),[[actor.id,0]]);
  assert.equal(p.options.history.payload.wildRetribution[0].damage,0);
  assert.equal(p.options.history.payload.hitRetaliations[0].damage,2);
  assert.deepEqual(p.operations.flatMap(op=>op.updates || []).filter(u=>u.itemId===actor.id).map(u=>u.hp),[578]);
});

test("BA9b7 · dopo il risucchio si applica il d6 di forza con le difese del mostro",async()=>{
  const {appendWildRetribution}=await import("../src/ancestralVengeance.js");
  const actor=source();
  actor.metadata[META].hp=400;
  actor.metadata[META].initiativeCard={damageDefenses:{resistances:["force"]}};
  const action={...ice,execution:{...ice.execution,drain:{component:"cold"}}};
  const p=plan({sourceItem:actor,action});
  const victim={id:"dars",metadata:{[META]:{classFeatureState:{instances:[
    {instanceId:"ira",featureId:"barbaro-ira"},{instanceId:"impeto",parentInstanceId:"ira",
      featureId:"barbaro-cammino-della-magia-selvaggia-impeto-selvaggio",choiceId:"5"}]}}}};
  appendWildRetribution(p,actor,[{item:victim,outcome:"hit"}],1,()=>5);
  const own=p.operations.flatMap(op=>op.updates||[]).filter(row=>row.itemId===actor.id);
  assert.equal(own.length,1);
  assert.equal(own[0].hp,400+p.drain.healed-2);
  assert.deepEqual(own[0].hpIntents.map(r=>r.mode),["heal","damage"]);
  assert.equal(p.options.history.payload.wildRetribution[0].roll,5);
});

test("P7c · ritorsione su un mostro dopo il risucchio, minimo 1 e controllo dell’incapacità",async()=>{
  const {appendHitRetaliations}=await import("../src/ancestralVengeance.js");
  const actor=source();
  actor.metadata[META].hp=400;
  const action={...ice,execution:{...ice.execution,drain:{component:"cold"}}};
  const subclassId="paladino-giuramento-di-conquista";
  const card={characterBuild:[{classId:"paladino",subclassId,level:15}],abilityModifiers:{cha:-1}};
  const victim={id:"dars",metadata:{[META]:{initiativeCard:card}}};
  const attack=()=>{
    const p=plan({sourceItem:actor,action});
    appendHitRetaliations(p,actor,[{item:victim,outcome:"hit"}],1);
    return p;
  };
  const p=attack();
  const own=p.operations.flatMap(op=>op.updates||[]).filter(row=>row.itemId===actor.id);
  assert.equal(own.length,1);
  assert.equal(own[0].hp,400+p.drain.healed-1);
  assert.deepEqual(own[0].hpIntents.map(r=>r.mode),["heal","damage"]);
  victim.metadata[META].conditions=[{name:"Paralizzato"}];
  assert.ok(!attack().vengeance);
  victim.metadata[META].conditions=[];
  card.characterBuild[0].level=14;
  assert.ok(!attack().vengeance);
  card.characterBuild[0].level=15;
  card.classFeaturesConfigured=true;
  card.enabledClassFeatureIds=[];
  assert.ok(!attack().vengeance);
  card.classFeaturesConfigured=false;
  delete card.abilityModifiers;
  const manual=attack();
  assert.ok(!manual.vengeance);
  assert.match(manual.options.history.payload.hitRetaliations[0].text,/Carisma/);
});
