import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { nature,revNatureLayers,revNatureScores,vineReel } from "../src/revNature.js";
import { revNatureAction,revNatureObserver,revNatureLifecycles,natureKey } from "../src/revNatureFacts.js";
import { revNatureMotion } from "../src/platform/vtt/revNaturePortrait.js";
import { reelFrame } from "../src/catalogueThornGuide.js";
import { confirmNature } from "../src/revNatureControls.js";
import { EMBERS_ZONE_VISUAL_KEY } from "../src/embersVisualRehydrationCore.js";
import { visualAudience } from "../src/visualAudience.js";

const {spike,guardian,vine,wrath,plant}=nature;
const meta=ID+"/meta", zone=ID+"/spellStaticZone", piece=ID+"/spellBoardToken";
const origin={x:100,y:100},target={id:"hero",center:{x:600,y:100},diameter:100};
const entry=(spellId)=>({spellId,casterId:"mage",zoneId:"root",lifecycleId:"now",
  preview:{start:origin,type:"circle"},targetIds:[]});
function layers(id,facts={},extra={}){
  const score=revNatureScores.find(s=>s.id===id);
  const effects=Object.fromEntries(score.phases.map(p=>[p.id,{asset:p.clip}]));
  return revNatureLayers({score,effects,dpi:100,gridScale:{multiplier:1.5,unit:"m"},
    source:{x:0,y:0},placement:origin,casterId:"mage",targets:[target],zoneId:"root",facts,...extra});
}
const clips=(...args)=>layers(...args).map(l=>l.effect.asset);
const revive=(s,items)=>revNatureLifecycles([entry(s)],items,zone,()=>true);
const root=s=>({id:"root",metadata:{[zone]:{spellId:s,instanceId:"now",casterId:"mage"}}});
test("la crescita richiede la zona sul terreno, le spine hanno una vista privata",()=>{
  assert.deepEqual(clips(plant,{}, {zoneId:""}),[]);
  assert.deepEqual(clips(plant),["s-rev-thicket-A"]);
  const [leaves,spines]=layers(spike);
  assert.equal(leaves.privateCaster,undefined);
  assert.equal(spines.privateCaster,true);
  assert.equal(spines.opacity,.78);
  assert.equal(spines.delay,29*1000/30);
  assert.ok(leaves.hold && spines.hold);
  const field=root(spike);
  const user={id:"hero",metadata:{[meta]:{assignedPlayer:{id:"alice"}}}};
  assert.equal(revive(spike,[field,user]).length,1);
  field.metadata[natureKey]={instanceId:"now",known:["hero","mage"]};
  const known=revive(spike,[field,user]);
  assert.equal(known.length,2);
  assert.deepEqual(known[1].targetIds,["hero"]);
  const [reveal]=layers(spike,known[1].facts);
  assert.ok(reveal.privateTarget && reveal.restored);
  assert.equal(reveal.targetId,"hero");
  assert.deepEqual(clips(spike,{cue:"step"}),["s-rev-step-A"]);
  assert.deepEqual(clips(spike,{cue:"step",restoring:true}),[]);
  assert.equal(revive(spike,[user]).length,0);
});
test("Guardiano separa le due forme e toglie le radici durante il volo",()=>{
  const actor={id:"mage",metadata:{[meta]:{[ID+"/spells"]:[{spellId:guardian,instanceId:"now",
    castContext:{choice:"great-tree"}}]}}};
  assert.deepEqual(clips(guardian,{form:"primal-beast"}),["s-rev-beast-B"]);
  assert.deepEqual(clips(guardian),[]);
  const observer=revNatureObserver();
  observer.observe([],1);
  assert.equal(observer.observe([actor],1),"cast");
  assert.equal(observer.observe([actor],1),false);
  assert.deepEqual(clips(guardian,revive(guardian,[actor])[0].facts),["s-rev-crown-A","s-rev-roots-A"]);
  actor.metadata[meta].elevation=3;
  assert.ok(observer.observe([actor],1));
  const live=revive(guardian,[actor]);
  assert.deepEqual(clips(guardian,live[0].facts),["s-rev-crown-A"]);
  assert.deepEqual(observer.reconcile(live,new Map([["now",[]]])),[{id:"now",refresh:true,quiet:true}]);
  assert.equal(observer.observe([actor],1),false);
});
test("Collera non inventa un albero, un attacco o una presa",()=>{
  const field=root(wrath);
  assert.deepEqual(revive(wrath,[field]),[]);
  field.metadata[natureKey]={instanceId:"now",tree:origin};
  const held={id:"hero",metadata:{[meta]:{conditions:[{effectId:"wrath-of-nature-vines-restrained",parentEffectId:"now",sourceId:"mage"}]}}};
  const live=revive(wrath,[field,held]);
  assert.deepEqual(clips(wrath,live[0].facts),["s-rev-scrub-A","s-rev-oak-A"]);
  assert.deepEqual(clips(wrath,live[1].facts),["s-rev-snare-A"]);
  held.metadata[meta].conditions[0].active=false;
  assert.equal(revive(wrath,[field,held]).length,1);
  assert.deepEqual(clips(wrath,{cue:"rock",origin}),["s-rev-shale-A"]);
  assert.deepEqual(clips(wrath,{cue:"branch",origin}),["s-rev-bough-A"]);
  assert.deepEqual(clips(wrath,{cue:"branch"}),[]);
});
test("Crescita di spine, rivelazione per giocatore e scatto su conferma GM senza modificare i PF",async()=>{
  const field=root(spike);
  field.metadata[EMBERS_ZONE_VISUAL_KEY]={preview:{start:origin,type:"circle",dpi:100}};
  const actor={id:"mage",metadata:{[meta]:{assignedPlayer:{id:"owner"},[ID+"/spells"]:[{spellId:spike,casterId:"mage",instanceId:"now"}]}}};
  const t={id:"hero",position:{x:400,y:100},layer:"CHARACTER",metadata:{[meta]:{assignedPlayer:{id:"friend"},hp:19}}};
  const items=[actor,field,t];
  const split=visualAudience(revNatureScores.find(s=>s.id===spike),{...entry(spike),mode:"start",layers:layers(spike)},items);
  assert.deepEqual(split.remote.layers.map(l=>l.effect.asset),["s-rev-scrub-A"]);
  assert.deepEqual(split.personal.layers.map(l=>l.effect.asset),["s-rev-spines-A"]);
  assert.deepEqual(split.players,["owner"]);
  field.visible=false;
  assert.equal(visualAudience({}, {...entry(spike),mode:"start",layers:layers(spike)},items).remote,null);
  field.visible=true;
  const sent=[];
  let role="PLAYER";
  const api={player:{getRole:()=>role,getSelection:()=>[t.id]},scene:{grid:{getScale:()=>({unit:"m",multiplier:1.5})},
    items:{getItems:()=>items,updateItems:(_,f)=>f([field])}}};
  const confirm=action=>confirmNature({api,current:()=>true,send:e=>{sent.push(e);return {sent:true};},
    casterId:"mage",instanceId:"now",spellId:spike,action});
  await confirm("know");
  assert.equal(field.metadata[natureKey],undefined);
  role="GM";
  await confirm("know");
  assert.deepEqual(field.metadata[natureKey].known,["hero"]);
  await confirm("forget");
  assert.deepEqual(field.metadata[natureKey].known,[]);
  assert.equal(sent.length,0);
  await confirm("step");
  assert.equal(sent.length,1);
  assert.deepEqual(sent[0].targetIds,["hero"]);
  assert.equal(t.metadata[meta].hp,19);
});
test("Rampicante, posa confermata e trazione da F18 a F35 solo sul fallimento",()=>{
  const stock={id:"root",position:origin,metadata:{[piece]:{kind:"spell-board-token",spellId:vine,casterId:"mage",instanceId:"now"}}};
  assert.deepEqual(revive(vine,[]),[]);
  assert.deepEqual(clips(vine,revive(vine,[stock])[0].facts),["s-rev-stock-A"]);
  const action={payload:{...stock.metadata[piece],zoneItemId:"root",actionId:"grasping-vine-lash"},
    mutation:{status:"applied",commandId:"event"},items:[stock],targetId:"hero",outcome:"failed"};
  assert.equal(revNatureAction({...action,items:[]}),undefined);
  assert.equal(revNatureAction({...action,mutation:{...action.mutation,duplicate:true}}),undefined);
  assert.equal(revNatureAction({...action,outcome:"immune"}),undefined);
  const miss=revNatureAction({...action,outcome:"passed"});
  const [glance]=layers(vine,miss.facts);
  assert.equal(glance.effect.asset,"s-rev-glance-A");
  assert.equal(glance.vinePull,undefined);
  const event=revNatureAction(action);
  const [layer]=layers(vine,event.facts);
  assert.equal(layer.effect.asset,"s-rev-tendril-A");
  const input={event,target,layer,clip:layer.effect.asset};
  const [{keys}]=revNatureMotion(input);
  assert.deepEqual(keys[18],[18,0,0]);
  assert.deepEqual(keys[35],[35,-400,0]);
  assert.deepEqual(keys[46],[46,0,0]);
  assert.deepEqual(revNatureMotion({...input,target:{...target,center:{x:500,y:100}}}),[]);
  assert.deepEqual(revNatureMotion({...input,layers:[{slide:{id:"hero"}}]}),[]);
  assert.deepEqual(target.center,{x:600,y:100});
});
test("le guide della liana non richiedono mai un fotogramma futuro o precedente",()=>{
  for(const distance of [.5,1,1.5,2,3,4,4.4,5])for(const hit of [true,false]){
    if(!hit && distance>Math.sqrt(20))continue;
    const guide=vineReel(hit,distance,hit?Math.max(0,distance-1):0);
    for(const moving of [false,true]){
      let last=0;
      for(let f=0;f<guide.frames.length;f++){
        const [i,trim]=reelFrame(guide,f,moving);
        assert.ok(i>=last && i<=f && trim>=0 && trim<=.75);
        last=i;
      }
    }
  }
});
