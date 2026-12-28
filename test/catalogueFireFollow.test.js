import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { turnVisuals,elementAction } from "../src/partySecondary.js";
import { activeMatchedVisualLifecycles,rehydrationLayers,zoneVisualMetadata } from "../src/embersVisualRehydrationCore.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";

const spellId="storm-of-vengeance",owner="caster",instanceId="cast",zoneMetaKey=ID+"/spellStaticZone";
const preview={type:"circle",start:{x:375,y:225},end:{x:11175,y:225},dpi:150};
const position={x:375,y:225};
const actor=appliedAt=>({id:owner,metadata:{[ID+"/meta"]:{[ID+"/concentration"]:{
  active:{spellId,instanceId,casterId:owner,appliedAt,targets:[]},
}}}});
const root={id:"zone",position,metadata:{[zoneMetaKey]:{spellId,casterId:owner,instanceId,role:"root"},
  [ID+"/embersZoneVisual"]:zoneVisualMetadata({preview,zonePosition:position})}};
const cast={round:1,turnKey:"1:1:caster"};
function read(round,current,appliedAt=cast) {
  const turn={order:["ogre",owner,"goblin"],round,current};
  return activeMatchedVisualLifecycles([actor(appliedAt),root],{currentRound:round,turn,isSpellVisual:()=>true,zoneMetaKey})
    .find(entry=>entry.spellId===spellId);
}

test("Tempesta. L’ordine conta al rientro, il vento è del quinto turno del lanciatore",()=>{
  assert.equal(read(5,0).facts?.cue,undefined);
  assert.equal(read(5,1).facts?.cue,"gale");
  assert.equal(read(5,2).facts?.cue,"gale");
  assert.equal(read(10,0).facts?.cue,"gale");
  assert.equal(read(11,0).facts?.cue,"gale");
  assert.equal(read(11,1).facts?.cue,undefined);
  assert.equal(read(5,1,{turnKey:cast.turnKey}).facts?.cue,"gale");
  assert.deepEqual([4,5,10,11].map(n=>read(n,undefined).facts?.cue),[undefined,"gale","gale",undefined]);
});

test("Tempesta. Solo il quarto turno chiama la grandine e solo il quinto avvia il ciclo",()=>{
  const row=actor(cast),start=(round,actorId=owner)=>({phase:"start",turnKey:round+":1:"+actorId,actorId});
  for(let n=1;n<12;n++){
    const events=turnVisuals([start(n),start(n),start(n,"ogre"),{...start(n),phase:"end"}],[row]);
    assert.deepEqual(events.map(e=>e.facts.cue),n===4?["hail"]:n===5?["gale"]:[]);
    if(events.length){
      assert.equal(events[0].facts.zoneOf,instanceId);
      assert.equal(events[0].casterId,owner);
    }
    const e=buildMatchedVisualEvent({...read(n,1),eventId:"load",sceneDpi:150,caster:{id:owner,center:position,diameter:150}});
    const clips=rehydrationLayers(e?.layers||[],{hasPreview:true});
    assert.equal(clips.length,n>=5&&n<=10?1:0);
    if(clips.length){
      assert.equal(clips[0].attachedTo,"zone");
      assert.deepEqual(clips[0].center,position);
      assert.equal(clips[0].effect.asset,"/vfx/e-vengeance-gale-A.webm");
    }
  }
});

test("Tempesta senza zona. Al rientro la posizione del lanciatore non sostituisce la radice",()=>{
  const [entry]=activeMatchedVisualLifecycles([actor(cast)],{currentRound:5,isSpellVisual:()=>true,zoneMetaKey});
  assert.equal(entry.spellId,spellId);
  assert.equal(entry.facts.cue,"gale");
  assert(!entry.preview);
  const event=buildMatchedVisualEvent({...entry,eventId:"load",sceneDpi:150,caster:{id:owner,center:position,diameter:150}});
  assert.deepEqual(event?.layers||[],[]);
});

test("Investitura e Metallo. Solo un punto di emissione valido o un portatore già selezionato",()=>{
  const caster={id:owner,center:{x:75,y:75},diameter:150},hero={id:"ogre",center:{x:225,y:75},diameter:150};
  function event(spellId,actionId,placement,targetIds=[hero.id]){
    const follow=elementAction({actionId,instanceId,placement,targetIds});
    if(!follow)return [];
    return buildMatchedVisualEvent({...follow,spellId,eventId:"action",sceneDpi:150,caster,casterId:owner,targets:[hero]})?.layers||[];
  }
  const fire="xanathar-investitura-della-fiamma",line="flame-investiture-line";
  const placement={type:"line",start:hero.center,end:{x:675,y:75},dpi:150};
  const [jet]=event(fire,line,placement);
  assert.equal(jet.effect.asset,"/vfx/fire-investitura-linea-A.webm");
  assert.deepEqual(jet.center,hero.center);
  assert.equal(jet.rotation,0);assert(!jet.persistent);
  assert.deepEqual(event(fire,line,null),[]);
  const [pulse]=event("heat-metal","heat-metal-repeat");
  assert.equal(pulse.effect.asset,"/vfx/fire-metallo-impulso-A.webm");
  assert.equal(pulse.targetId,hero.id);assert(!pulse.persistent);
  assert.deepEqual(event("heat-metal","heat-metal-repeat",null,[]),[]);
});
