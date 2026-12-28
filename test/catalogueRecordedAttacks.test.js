import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";
import { rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { visualAudience } from "../src/visualAudience.js";
import { buildSpellUnifiedPanelContract } from "../src/spellUnifiedPanelCore.js";
import { attackPlan,recordedAttacks,shotOptions } from "../src/catalogueRecordedAttacks.js";
import { recordedAttackPanel } from "../src/catalogueRecordedAttacksPanel.js";

const fire="fire-bolt",eldritch="eldritch-blast",rays="scorching-ray";
const claws="xanathar-ferocia-primordiale",blade="tasha-lama-verdefiamma";
const caster={id:"z",diameter:100,center:{x:50,y:50}};
const a={id:"a",diameter:100,center:{x:150,y:50}}, b={id:"b",diameter:100,center:{x:150,y:150}};
const card={characterBuild:[{classId:"warlock",level:11}]};
const input=(spellId,ids=["a"],slotLevel=2)=>({spellId,ids,slotLevel,casterId:"z",card});
const event=(spellId,targetIds,facts)=>buildMatchedVisualEvent({spellId,casterId:"z",caster,
  targets:[a,b].filter(t=>targetIds.includes(t.id)),targetIds,sceneDpi:100,eventId:"lancio",lifecycleId:"lancio",facts});
function cast(spellId,picks={},extra={},ids=["a"]) {
  const request=input(spellId,ids);
  const {shots,targetIds}=recordedAttacks({...request,choice:{...attackPlan(request),picks},...extra});
  return shots.length?event(spellId,targetIds,{recordedShots:shots}):null;
}
const staged=e=>(e?.layers||[]).map(l=>[l.effect.asset.slice(5,-7),Math.round(l.delay*.03),l.targetId||""]);

test("Le cinque registrazioni richiedono un esito. Nessuna animazione su scelta estranea o assente",()=>{
  for (const id of [fire,eldritch,rays,claws,blade]) {
    const plan=attackPlan(input(id));
    for (const bad of [{n:9},{casterId:"a"},{ids:["b"]},{spellId:"altro"}]) {
      assert.equal(cast(id,{},{choice:{...plan,...bad,picks:{0:"hit-0"}}}),null);
    }
    assert.equal(cast(id),null);
    assert.equal(cast(id,{0:"hit-4"}),null);
    const drawn=cast(id,{0:"hit-0"});
    assert.ok(drawn?.layers.length,id);
    assert.deepEqual(rehydrationLayers(drawn.layers),[]);
    assert.equal(visualAudience({},drawn,[caster,{...a,visible:false}]).remote,null);
  }
  assert.equal(recordedAttacks(input("bless")),undefined);
});

test("Dardo e Ferocia. Un mancato nativo prevale sul colpo selezionato e il percorso della console resta indipendente",()=>{
  assert.deepEqual(staged(cast(fire,{0:"hit-0"})),[["fire-dardo-volo",0,"a"],["fire-dardo-colpo",8,"a"]]);
  assert.deepEqual(staged(cast(fire,{0:"hit-0"},{attackOutcome:"miss"})),[["fire-dardo-volo",0,"a"]]);
  const miss=cast(fire,{0:"miss-0"});
  assert.notDeepEqual(miss.layers[0].flight.to,a.center);
  assert.deepEqual(miss.layers[0].struck,[]);
  assert.equal(cast(claws,{0:"miss-0"}),null);
  assert.equal(cast(claws,{0:"hit-0"},{outcomes:{a:"miss"}}),null);
  assert.deepEqual(staged(cast(claws,{0:"miss-0"},{outcomes:{a:"critical"}})),[["e-primal-claws",0,"a"]]);
  for (const id of [fire,rays,eldritch]){
    for (const outcome of ["hit","miss"]) {
      const viaConsole=event(id,["a"],{outcomes:{a:outcome},...(id===rays?{ray:0}:{})});
      assert.deepEqual(staged(viaConsole),staged(cast(id,{0:outcome+"-0"})));
    }
  }
});

test("Deflagrazione occulta. Ogni raggio è indipendente, con un mancato tra due colpi a sei fotogrammi di distanza",()=>{
  const plan=input(eldritch);
  for(const [level,n] of [[1,1],[5,2],[11,3],[17,4]])
    assert.equal(attackPlan({...plan,card:{characterBuild:[{classId:"warlock",level}]}}).n,n);
  const e=cast(eldritch,{0:"hit-0",1:"miss-1",2:"hit-1"},{},["a","b"]);
  assert.deepEqual(staged(e),[["e-eldritch-blast",0,"a"],["e-eldritch-strike",5,"a"],
    ["e-eldritch-blast",6,"b"],["e-eldritch-blast",12,"b"],["e-eldritch-strike",17,"b"]]);
  assert.notDeepEqual(e.layers[2].destination,b.center);
  assert.deepEqual(e.layers[3].destination,b.center);
  assert.deepEqual(staged(cast(eldritch,{},{attackOutcome:"hit"})),[["e-eldritch-blast",0,"a"],["e-eldritch-strike",5,"a"]]);
});

test("Raggio rovente. Destinatari indipendenti, supporto 2°–9° e nessun colpo presunto quando manca una conferma",()=>{
  for (const slot of [2,3,7,9]) assert.equal(attackPlan(input(rays,["a"],slot)).n,slot+1);
  const e=cast(rays,{0:"miss-0",1:"hit-1",2:"hit-0"},{},["a","b"]);
  assert.deepEqual(staged(e),[["fire-rovente-1",0,"a"],["fire-rovente-2",4,"b"],["fire-dardo-colpo",7,"b"],
    ["fire-rovente-3",8,"a"],["fire-dardo-colpo",11,"a"]]);
  assert.deepEqual(staged(cast(rays,{2:"miss-0"})),[["fire-rovente-3",8,"a"]]);
  const unknown=cast(rays,{0:"hit-0"},{slotLevel:4});
  assert.equal(unknown,null,"un altro livello azzera il gruppo");
});

test("Lama Verdefiamma. Il salto richiede due destinatari selezionati e conferma esplicita, anche invertendo l’ordine",()=>{
  const ids=["a","b"], pair=attackPlan(input(blade,ids));
  assert.equal(shotOptions(pair,0).filter(o=>o.jump).length,2);
  assert.equal(cast(blade,{0:"jump-0"}),null);
  assert.equal(cast(blade,{0:"jump-0"},{attackOutcome:"miss"},ids),null);
  assert.deepEqual(staged(cast(blade,{0:"hit-1"},{},ids)),[["fire-verde-taglio",0,"b"]]);
  const e=cast(blade,{0:"jump-1"},{},ids);
  assert.deepEqual(staged(e),[["fire-verde-taglio",0,"b"],["fire-verde-salto",9,"a"],["fire-verde-colpo",18,"a"]]);
  assert.deepEqual(e.layers[1].source,b.center);
  assert.deepEqual(e.layers[1].destination,a.center);
});

test("Un nuovo lancio, un altro livello o un cambio di bersaglio non ereditano gli esiti del selettore",()=>{
  const doc={createElement(tag){
    return {tag,children:[],dataset:{},setAttribute(name,value){this[name]=value},
      append(...nodes){this.children.push(...nodes)},addEventListener(name,fn){this[name]=fn}};
  }};
  let controls=[];
  const root={querySelector(){return {after(block){controls=block.children.filter(c=>c.tag==="div").map(f=>f.children[1])}}}};
  const ui=recordedAttackPanel(doc,root);
  for (const spellId of [fire,eldritch,rays,claws,blade]) {
    const contract=buildSpellUnifiedPanelContract({spellId});
    assert.equal(contract.execution.recordOnly,true);
    const casters=[{id:"z",metadata:{[ID+"/meta"]:{initiativeCard:card}}}];
    const state={contract,casters,session:{casterId:"z",phase:"cast",targetIds:["a"],outcomes:{}}};
    const render=()=>{controls=[];ui.render(state)};
    render();
    assert.equal(controls.length,attackPlan(input(spellId)).n);
    const choose=()=>{controls[0].value="hit-0";controls[0].change()};
    choose();render();
    assert.deepEqual(ui.consume(state).picks,{0:"hit-0"});
    render();assert.equal(controls[0].value,"");
    choose();state.session.targetIds=["b"];render();
    assert.equal(ui.consume(state),null);
    render();choose();
    if(spellId===rays)state.session.slotLevel=3;
    else state.session.phase="prepare";
    render();assert.equal(ui.consume(state),null);
  }
});
