import test from "node:test";
import assert from "node:assert/strict";
import {buildPcAttackMutation,pcAttackPreview,pcAttackBookOptions} from "../src/pcAttackCore.js";
import {damageDefensesForItem} from "../src/damageDefensesCore.js";

const META="com.thebigpicture.initiative/meta";
const action={id:"spells",label:"Incantesimi",kind:"attack",source:{kind:"spell"}};
const turnState={round:1,order:["wizard","orc"],current:0};
const creature=(id,initiativeCard={})=>({id,name:id,type:"IMAGE",layer:"CHARACTER",metadata:{[META]:{
  hp:40,hpMax:40,inInitiative:true,initiativeCard,
}}});
const wizard=()=>creature("wizard",{
  characterBuild:[{classId:"mago",subclassId:"mago-ordine-degli-scribi",level:7}],quickActions:[action],
  spellbook:{spellIds:["scorching-ray","shatter","lightning-bolt","magic-missile","burning-hands","phb2014-globo-cromatico"]},
});
const target=(type,id="orc")=>creature(id,{damageDefenses:{resistances:[type]}});
const ray="scorching-ray",dart="magic-missile",orb="phb2014-globo-cromatico";
const choice=(pc,id,level,type)=>pcAttackBookOptions(pc,id,level).find(o=>o.transmutedType.bookTo===type).value;
function shot(sourceItem,spellId,spellCast,targetItem=target("fire"),outcome="hit",index=1) {
  return buildPcAttackMutation({action,spellId,sourceItem,targetItem,outcome,turnState,spellCast:{castId:"one",...spellCast},
    componentAmounts:outcome==="miss"?{}:{c1:spellId===dart?4:8},attackInstanceId:"shot"+index,
    expectedDefenses:damageDefensesForItem(targetItem,META)});
}
function advance(pc,plan) {
  pc.metadata[META].pcAttackState=plan.options.metadataPatches.find(p=>p.id===pc.id).fields.pcAttackState.value;
}

test("MG9c · il primo raggio decide anche se manca. La scelta resta sul secondo bersaglio a slot esauriti",()=>{
  const pc=wizard();
  const bookChoice=choice(pc,ray,3,"lightning");
  const first=shot(pc,ray,{slotLevel:3,bookChoice},target("fire"),"miss");
  assert.equal(first.causality.spell.total,4);
  advance(pc,first);
  pc.metadata[META].classFeatureState={resources:{"spell-slot-3":{current:0}}};
  assert.deepEqual(pcAttackBookOptions(pc,ray,3),[]);
  const next=shot(pc,ray,{},target("lightning","troll"),"hit",2);
  assert.equal(next.change.requested,4);
  assert.equal(next.causality.spell.firstOfCast,false);
  assert.equal(next.damageComponents[0].type,"lightning");
  advance(pc,next);
  assert.throws(()=>shot(pc,ray,{bookChoice:"invalid"}),/Libro risvegliato/);
  const fresh=shot(pc,ray,{slotLevel:2,castId:"two"},target("lightning"),"hit",3);
  assert.equal(fresh.change.requested,8);
  assert.equal(fresh.causality.spell.type,"fire");
});

test("MG9c · i dardi mantengono il tipo del primo e Scudo continua a fermarli",()=>{
  const pc=wizard(),bookChoice=choice(pc,dart,1,"fire");
  const first=shot(pc,dart,{slotLevel:1,bookChoice});
  assert.equal(first.change.requested,2);
  advance(pc,first);
  const second=shot(pc,dart,{},target("force"),"hit",2);
  assert.equal(second.change.requested,4);
  assert.equal(second.causality.spell.type,"fire");
  advance(pc,second);
  const guard=target("force");
  guard.metadata[META].conditions=[{id:"shield",condition:"Scudo",active:true,mechanics:{immunities:[dart]}}];
  assert.throws(()=>shot(pc,dart,{},guard,"hit",3),/Scudo/);
});

test("MG9c · il Globo riceve solo tipi aggiuntivi. La scelta è verificata al lancio",()=>{
  const pc=wizard(),bookChoice=choice(pc,orb,1,"force");
  assert.deepEqual(pcAttackBookOptions(pc,orb,1).map(o=>o.transmutedType.bookTo),["force"]);
  assert.equal(shot(pc,orb,{slotLevel:1,bookChoice}).causality.spell.type,"force");
  assert.throws(()=>shot(pc,orb,{slotLevel:2,bookChoice}),/Libro risvegliato/);
  pc.metadata[META].initiativeCard.spellbook.spellIds=[orb];
  const preview=pcAttackPreview({action,spellId:orb,sourceItem:pc,targetItem:target("fire"),turnState,outcome:"hit",
    amounts:{c1:"8"},spellCast:{slotLevel:1,castId:"one",bookChoice}});
  assert.match(preview.blocker,/Libro risvegliato/);
  assert.throws(()=>shot(pc,orb,{slotLevel:1,bookChoice}),/Libro risvegliato/);
});

test("MG9c · nessuna proposta con Maestria, senza slot o fuori tradizione",()=>{
  const pc=wizard(),card=pc.metadata[META].initiativeCard;
  const bookChoice=choice(pc,ray,2,"thunder");
  card.characterBuild[0].level=18;
  card.spellbook.mastery={2:ray};
  assert.deepEqual(pcAttackBookOptions(pc,ray,2),[]);
  assert.throws(()=>shot(pc,ray,{slotLevel:2,bookChoice}),/Libro risvegliato/);
  assert.equal(pcAttackBookOptions(pc,ray,3).length,1);
  card.characterBuild[0].subclassId="mago-scuola-di-invocazione";
  assert.deepEqual(pcAttackBookOptions(pc,ray,3),[]);
});
