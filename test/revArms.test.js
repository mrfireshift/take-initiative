import test from "node:test";
import assert from "node:assert/strict";
import {ID} from "../src/constants.js";
import {revArmsLayers,revArmsScores} from "../src/revArms.js";
import {ELEMENT,WOOD,BLIND,HOLY,MOIL,BLADE,HAIL,armChoice,armStrikes,holyVeils,revArmsCommitted,canRetaliate} from "../src/revArmsFacts.js";
import {heldBlade,bladeState,recallAllowed,throwBlade} from "../src/revArmsBlade.js";
import {spellGrantedActionForItem,spellGrantedActionsForItem} from "../src/spellGrantedActionsCore.js";
import {pcAttackAction,pcAttackRiderOptions} from "../src/pcAttackCore.js";
import {getSpellDefinition,getSpellEffects} from "../src/spells-srd.js";
const meta=ID+"/meta",spells=ID+"/spells";
const token=(spellId,slotLevel=3,conditions=[])=>({id:"mage",position:{x:0,y:0},metadata:{[meta]:{
  [spells]:[{spellId,casterId:"mage",instanceId:"cast",castContext:{slotLevel}}],conditions}}});
const layers=(id,facts={},choice="")=>revArmsLayers({score:revArmsScores.find(s=>s.id===id),effects:{},mode:"start",
  source:{x:0,y:0},casterId:"mage",targets:[{id:"g",center:{x:200,y:0}}],dpi:100,facts,choice});
const names=ls=>ls.map(x=>x.effectId.split("--")[0].slice(6));
test("Arma Elementale · tutti i tipi, nessun altro elemento sul contatto",()=>{
 for(const [it,key] of Object.entries({fuoco:"fire",acido:"acid",freddo:"cold",fulmine:"volt",tuono:"sound"})) {
  const item=token(ELEMENT,5,[{parentEffectId:"cast",effectId:"elemental-weapon-"+it}]);
  assert.equal(armChoice(item.metadata[meta][spells][0],item.metadata[meta].conditions),key);
  assert.deepEqual(names(layers(ELEMENT,{active:true},it)),[key+"-A"]);
  const riders=[{id:"incantesimo-arma-elementale"}];
  const [cut]=armStrikes(item,"g","axe","hit",riders,"op");
  assert.deepEqual(names(layers(ELEMENT,cut.facts,cut.placementChoice)),[key+"-cut-A"]);
  assert.deepEqual(armStrikes(item,"g","axe","miss",riders,"op"),[]);
 }
 assert.deepEqual(layers(ELEMENT,{active:true},""),[]);
});
test("Arma Sacra · 2d8 radiosi, nova e velatura separate dalla concentrazione",()=>{
 const [effect]=getSpellEffects(getSpellDefinition(HOLY),"",{slotLevel:5});
 assert.equal(effect.mechanics.damageBonus.dice,"2d8");
 const item=token(HOLY,5,[{...effect,id:"p",parentEffectId:"cast",sourceId:"mage"}]);
 const options=pcAttackRiderOptions({sourceItem:item,targetItem:{id:"g"},action:{kind:"attack",id:"axe",label:"Ascia",range:"melee",components:[{type:"slashing"}]}});
 assert.deepEqual(options.find(s=>s.id==="incantesimo-arma-sacra")?.types,["radiant"]);
 const condition={id:"p",effectId:"holy-weapon-blinded",sourceId:"mage"};
 const [burst,veil]=revArmsCommitted({spellId:HOLY,casterId:"mage",instanceId:"cast",actionId:"holy-weapon-dismiss",
  targetIds:["g"],outcomes:{g:"failed"},armOrigin:{x:100,y:0}},[{id:"g",after:{conditions:[condition]}}]);
 assert.deepEqual(names(layers(HOLY,burst.facts)),["nova-A","grace-A"]);
 assert.equal(layers(HOLY,burst.facts)[0].center.x,100);
 assert.deepEqual(names(layers(HOLY,veil.facts)),["veil-A"]);
 assert.equal(holyVeils([condition],"g")[0].lifecycleId,veil.lifecycleId);
 assert.deepEqual(holyVeils([{...condition,active:false}],"g"),[]);
});
test("Punizione Accecante · il colpo non basta per la cecità",()=>{
 const history={causality:{cause:{spellId:BLIND,instanceId:"cast"},phase:"resolve",action:{attackOutcome:"hit"},actor:{id:"mage"},targets:[{id:"g",outcome:"failed"}]}};
 const [hit]=revArmsCommitted(history,[{id:"g",after:{spells:[{instanceId:"cast",spellId:BLIND}]}}]);
 assert.deepEqual(names(layers(BLIND,hit.facts)),["blind-cut-A","blind-hit-A","veil-A"]);
 assert.deepEqual(names(layers(BLIND,revArmsCommitted(history,[])[0].facts)),["blind-cut-A","blind-hit-A"]);
 history.causality.action.attackOutcome="miss";
 assert.deepEqual(revArmsCommitted(history,[]),[]);
});
test("Raffica · solo sul punto confermato. Moil · entro 3 metri",()=>{
 const [area]=revArmsCommitted({spellId:HAIL,instanceId:"cast",casterId:"mage",actionId:"hail-of-thorns-area",armOrigin:{x:200,y:0}});
 assert.deepEqual(names(layers(HAIL,area.facts)),["hail-A"]);
 assert.deepEqual(names(layers(HAIL,{active:true})),["bud-A"]);
 const item=token(MOIL,4,[{id:"p",effectId:"shadow-of-moil"}]);
 assert.ok(canRetaliate(item,"p",3));assert.ok(!canRetaliate(item,"p",3.1));
 assert.ok(!canRetaliate(item,"stale",1));assert.ok(!canRetaliate(item,"p",null));
 assert.deepEqual(names(layers(MOIL,{cue:"hit"})),["lash-A","wound-A"]);
});
test("Armi temporanee nella Console, fendente mancato senza danno e lancio fino al cambio del turno",async()=>{
 for(const [slot,dice] of [[2,"2d8"],[3,"3d8"],[5,"4d8"],[7,"5d8"],[9,"5d8"]]) {
  const [a,b]=spellGrantedActionsForItem(token(BLADE,slot)).map(pcAttackAction);
  assert.equal(a.components[0].formula,dice);assert.equal(b.range,"ranged");
  // The console normalizes quick action IDs before the executor resolves the grant again.
  assert.equal(spellGrantedActionForItem(token(BLADE,slot),b.id)?.range,"ranged");
  assert.equal(bladeState(token(BLADE,slot),b.id)?.thrown,true);
 }
 const wood=token(WOOD),[club]=spellGrantedActionsForItem(wood).map(pcAttackAction);
 assert.equal(club.components[0].formula,"1d8");assert.equal(club.magical,true);
 assert.deepEqual(names(layers(WOOD,armStrikes(wood,"g",club.id,"hit",[],"a")[0].facts)),["wood-cut-A"]);
 const item=token(BLADE),turnState={order:["mage","g"],current:0,round:1};
 const id="spell-grant:cast:throw",patches=[];
 await throwBlade({scene:{grid:{getDpi:()=>100,getScale:()=>({})}}},{item,turnState,isCurrent:()=>true},
   {position:{x:200,y:0}},id,"atk","hit",patches,()=>null,()=>()=>3);
 item.metadata[meta].shadowBladeAway=patches[0].fields.shadowBladeAway.value;
 const cast=bladeState(item,id).cast;
 assert.ok(heldBlade(item.metadata[meta],"cast",turnState));assert.ok(!recallAllowed(cast,turnState,"mage"));
 assert.ok(recallAllowed(cast,{...turnState,round:2},"mage"));
 assert.deepEqual(names(layers(BLADE,{cue:"hit",outcomes:{g:"miss"}})),["cut-A"]);
 assert.deepEqual(names(layers(BLADE,{cue:"throw",bladeTurn:cast.turn,outcomes:{g:"hit"}})),["hurl-A","hurl-A","sting-A"]);
 assert.deepEqual(names(layers(BLADE,{cue:"throw",blade:cast,restoring:true})),["hurl-A"]);
});
