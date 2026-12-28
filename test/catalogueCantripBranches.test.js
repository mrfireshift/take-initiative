import test from "node:test";
import assert from "node:assert/strict";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";
import { rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { visualAudience } from "../src/visualAudience.js";
import { buildSpellUnifiedPanelContract } from "../src/spellUnifiedPanelCore.js";
import { getPcAttackCantrip, pcAttackWeaponCantripDice } from "../src/pcAttackCantripCatalog.js";
import { thunderBlade, bladeContact, cantripPanel, recordedCantrip } from "../src/catalogueCantripBranches.js";
import { elementsMotion } from "../src/platform/vtt/portraitElements.js";

const lure="tasha-lenza-elettrizzante",splash="acid-splash";
const caster={id:"z",diameter:100,center:{x:50,y:50}};
const a={id:"a",diameter:100,center:{x:350,y:50}};
const b={id:"b",diameter:100,center:{x:350,y:150}};
const cast=(spellId,facts,targets=[a])=>buildMatchedVisualEvent({ spellId,casterId:caster.id,caster,
  targets,targetIds:targets.map(t=>t.id),sceneDpi:100,eventId:"lancio",lifecycleId:"lancio",facts });
const clips=e=>(e?.layers || []).map(l=>l.effect.asset.replace(/^.*\/e-/,"").slice(0,-7));
const compose=(spellId,ids,picks,automatic)=>recordedCantrip(spellId,caster.id,ids,
  {spellId,casterId:caster.id,ids,picks},automatic);

test("Lama roboante · taglio e guaina a basso livello, tuono dal quinto",()=>{
  for (const level of [1,4,5,11,17]) {
    const hit=pcAttackWeaponCantripDice(getPcAttackCantrip(thunderBlade),level).hit;
    const woven={spellId:thunderBlade,...(hit?{dice:hit}:{})};
    const bladeHit=bladeContact(woven);
    assert.equal(bladeHit,level>=5);
    assert.equal(bladeContact(null,{characterBuild:[{classId:"mago",level}]}),bladeHit);
    const event=cast(thunderBlade,{bladeHit});
    assert.deepEqual(clips(event),bladeHit ? ["boom-cut","boom-hit","boom-shell"] : ["boom-cut","boom-shell"]);
    const shell=event.layers.at(-1);
    assert.equal(shell.delay,400);
    assert.equal(shell.fadeOutMs,(bladeHit?5:7)*1000/30);
    assert.equal(shell.targetId,"a");
    assert.deepEqual(rehydrationLayers(event.layers).map(l=>l.effect.asset),["/vfx/e-boom-shell-A.webm"]);
  }
  assert.equal(bladeContact(null,{characterBuild:[{level:3},{level:2}]}),true);
  assert.equal(bladeContact({spellId:thunderBlade},{characterBuild:[{level:8}]}),false);
  assert.deepEqual(clips(cast(thunderBlade,{})),["boom-cut","boom-shell"]);
  assert.deepEqual(clips(cast(thunderBlade,{cue:"boom"})),["boom-move"]);
});

test("Fiotto acido · singolo e coppia con TS indipendenti e centro comune",()=>{
  const one=cast(splash,compose(splash,["a"],{a:"failed"}));
  assert.deepEqual(clips(one),["acid-globule","acid-splash"]);
  assert.deepEqual(one.layers[1].center,a.center);
  for(const [picks,expected] of [[{},[]],[{a:"passed",b:"passed"},[]],[{a:"passed",b:"failed"},["b"]],
    [{a:"failed",b:"failed"},["a","b"]],[{a:"failed"},["a"]]]) {
    const event=cast(splash,compose(splash,["a","b"],picks),[a,b]);
    assert.deepEqual(clips(event),["acid-globule","acid-splash",...expected.map(()=>"acid-etch")]);
    assert.deepEqual(event.layers[0].destination,{x:350,y:100});
    assert.deepEqual(event.layers[1].center,event.layers[0].destination);
    assert.deepEqual(event.layers[1].struck || [],expected);
    assert.deepEqual(event.layers.slice(2).map(l=>l.targetId),expected);
    assert.deepEqual(rehydrationLayers(event.layers),[]);
  }
  assert.deepEqual(clips(cast(splash,{},[a,b])),["acid-globule","acid-splash"]);
});

test("Lenza · esito e danno distinti, trazione del ritratto verso chi ha lanciato",()=>{
  for(const [choice,expected] of [["",[]],["passed",["lure-release"]],["failed",["lure-lash"]],["damage",["lure-lash","lure-snap"]]]) {
    const event=cast(lure,compose(lure,["a"],{a:choice}));
    assert.deepEqual(clips(event),expected);
    if (!event)continue;
    const before=structuredClone([caster,a]);
    const tracks=event.layers.flatMap(layer=>elementsMotion({event,layer,clip:layer.effectId,layers:event.layers,caster,targets:[a],cell:100}));
    if (choice==="passed") assert.deepEqual(tracks,[]);
    else {
      assert.equal(tracks.length,1);
      const [{id,keys}]=tracks;
      assert.equal(id,a.id);
      assert.deepEqual(keys.at(-2),[27,-200,0]);
      assert.deepEqual(keys.at(-1),[27.5,0,0]);
      assert(keys.every(([,x,y])=>x<=0 && x>=-200 && y===0));
    }
    assert.deepEqual([caster,a],before);
    if (choice==="damage")assert.equal(event.layers[1].followPortrait,"a");
    assert.equal(visualAudience({},event,[caster,{...a,visible:false}]).remote,null);
  }
  assert.deepEqual(clips(cast(lure,{outcomes:{a:"failed"},damaged:["a"]})),["lure-lash","lure-snap"]);
  assert.deepEqual(clips(cast(lure,{outcomes:{a:"failed"},damaged:[]})),["lure-lash"]);
  assert.deepEqual(clips(cast(lure,{outcomes:{a:"passed"}})),["lure-release"]);
  assert.deepEqual(clips(cast(lure,{outcomes:{a:"immune"}})),[]);
});

test("Gli esiti automatici prevalgono e un esito di un altro lancio viene scartato",()=>{
  const both=compose(splash,["a","b"],{a:"failed",b:"failed"},{a:"passed",b:"immune"});
  assert.deepEqual(both.outcomes,{a:"passed",b:"immune"});
  for(const outcome of ["passed","failed","immune"]) {
    const facts=compose(lure,["a"],{a:"damage"},{a:outcome});
    assert.deepEqual(facts,{outcomes:{a:outcome},damaged:[]});
  }
  for(const change of [{casterId:"altro"},{ids:["b"]},{spellId:splash}]) {
    const facts=recordedCantrip(lure,"z",["a"],{casterId:"z",ids:["a"],spellId:lure,picks:{a:"damage"},...change});
    assert.equal(cast(lure,facts),null);
  }
  assert.equal(recordedCantrip(lure,"z",["a","b"]),undefined);
  assert.equal(recordedCantrip(splash,"z",["a","b","c"]),undefined);
});

test("I controlli facoltativi si azzerano a un nuovo lancio, a cambio bersaglio e quando il pannello automatizza il tiro",()=>{
  const doc={createElement(tag){
    return {tag,children:[],dataset:{},setAttribute(name,value){this[name]=value},
      append(...nodes){this.children.push(...nodes)},addEventListener(name,fn){this[name]=fn}};
  }};
  let controls=[];
  const root={querySelector(){return {after(...fields){controls=fields.map(f=>f.children[1])}}}};
  const ui=cantripPanel(doc,root);
  for(const [spellId,targetIds,choice] of [[splash,["a","b"],"failed"],[lure,["a"],"damage"]]) {
    const contract=buildSpellUnifiedPanelContract({spellId});
    assert.equal(contract.execution.recordOnly,true);
    const state={contract,session:{casterId:"z",phase:"cast",targetIds,outcomes:{}}};
    const render=()=>{controls=[];ui.render(state)};
    render();
    assert.equal(controls.length,targetIds.length);
    assert.ok(controls.every(c=>c.value===""));
    const choose=()=>{controls[0].value=choice;controls[0].change()};
    choose();render();
    assert.equal(controls[0].value,choice);
    assert.deepEqual(ui.consume(state).picks,{a:choice});
    render();
    assert.equal(ui.consume(state),null);
    assert.ok(controls.every(c=>c.value===""));
    choose();
    state.session.targetIds=["b"];
    render();
    assert.equal(controls[0].value,"");
    assert.equal(ui.consume(state),null);
    choose();state.session.outcomes={b:"passed"};
    render();
    assert.deepEqual(controls,[]);
    assert.equal(ui.consume(state),null);
    state.session.outcomes={};
    render();choose();
    state.contract={...contract,execution:{recordOnly:false}};
    render();assert.deepEqual(controls,[]);assert.equal(ui.consume(state),null);
  }
});
