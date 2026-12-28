import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { directionFor } from "../src/spellDirection.js";
import { catalogueFacts, prisonBreach, withPrisonOrigin } from "../src/catalogueFacts.js";
import { buildMatchedVisualEvent, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { activeMatchedVisualLifecycles, rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { receiverViews, reservedVisual } from "../src/visualAudience.js";
import { reminderVisual } from "../src/partySecondary.js";
import { seesThrough } from "../src/portraitSight.js";

const caster = { id:"caster", center:{x:50,y:50},diameter:100 };
const a = { id:"a",center:{x:350,y:50},diameter:100 };
const b = { id:"b",center:{x:450,y:150},diameter:100 };
const prison = "xanathar-prigione-mentale";
const event = (spellId, facts, more = {}) => buildMatchedVisualEvent({
  spellId, casterId:caster.id, caster, targets:[a,b], targetIds:[a.id,b.id], eventId:"cast", lifecycleId:"live",
  facts, sceneDpi:100, preview:{type:"circle", start:a.center, end:b.center,dpi:100}, ...more,
});
const both = { outcomes:{a:"failed",b:"failed"}, applied:["a","b"] };
const actors = [caster,a,b].map(({id}) => ({ id, metadata:{ [ID+"/meta"]:{ assignedPlayer:{ id:"owner-"+id } } } }));
const pill = spellId => ({spellId, casterId:"caster",instanceId:"live"});
const hp = value => ({hp:{present:true,value}});

test("the optical veil uses the current observer's senses at the current distance", () => {
  const subject = { id:"x", layer:"CHARACTER", position:{x:0,y:0} };
  const view = { player:"p", casterId:subject.id, cell:150 };
  const observer = (senses, x) => ({ id:"o", layer:"CHARACTER", position:{x,y:0},
    metadata:{ [ID+"/meta"]:{ assignedPlayer:{id:"p"}, initiativeCard:{ senses } } } });
  assert.equal(seesThrough([subject,observer({truesight:3},300)],view),true);
  assert.equal(seesThrough([subject,observer({blindsight:3},301)],view),false);
  assert.equal(seesThrough([subject,observer({blindsight:3},150)],view),true);
  assert.equal(seesThrough([subject,observer({darkvision:18},150)],view),false);
  assert.equal(seesThrough([subject,observer({truesight:18},150)],{...view,player:"other"}),false);
});
const clips = ev => ev.layers.map(l => l.effect.asset.slice(7,-5));

test("Fatale · GM field and isolated victims, no area or neighbour on either private wire", () => {
  const score = directionFor("weird");
  const cast = event("weird",both);
  assert.deepEqual(clips(cast),["psychic-abyss-A","psychic-haunt-A","psychic-haunt-A"]);
  assert.ok(cast.layers[0].gmOnly);
  assert.ok(cast.layers[2].offsetMs > 0);
  assert.equal(reservedVisual(score,cast),true);
  const views = receiverViews(score,cast,actors);
  assert.equal(views.length,2);
  for (const [i,v] of views.entries()) {
    const id = i === 0 ? "a" : "b";
    assert.equal(v.remote,null);
    assert.deepEqual(v.players,["owner-"+id]);
    assert.deepEqual(v.personal.targetIds,[id]);
    assert.deepEqual(clips(v.personal),["psychic-haunt-A"]);
    assert.equal(v.personal.layers[0].targetId,id);
  }
  const resisted = event("weird",{outcomes:{a:"passed",b:"passed"}, applied:[]});
  assert.ok(receiverViews(score,resisted,actors).every(v=>!v.personal&&!v.remote));
  const alone = event("weird",both,{targetIds:["a"]});
  assert.deepEqual(clips(receiverViews(score,alone,actors)[0].personal),["psychic-haunt-A"]);
});

test("Fatale · only the actual repeat failure with committed damage brings back the nightmare", () => {
  const items = [{id:"a",metadata:{[ID+"/meta"]:{[ID+"/spells"]:[pill("weird")]}}}];
  const notice = {spellId:"weird",timing:"turn-end",resolution:{effect:{parentEffectId:"live"}}};
  const plan = {targetId:"a",outcome:"failed",activationId:"again",damage:{amount:11}};
  const mutation = { status:"applied",changes:[{id:"a",beforeMetadata:hp(20),afterMetadata:hp(9)}] };
  const again = reminderVisual(notice,plan,items,mutation);
  assert.deepEqual(clips(event("weird",again.facts)),["psychic-nightfall-A"]);
  for (const [n,p,m] of [[notice,{...plan,outcome:"passed"},mutation],[notice,plan,{...mutation,duplicate:true}],
    [{...notice,timing:"turn-start"},plan,mutation],[notice,plan,{...mutation,changes:[]}],[notice,plan,{...mutation,status:"rejected"}]]) {
    assert.equal(reminderVisual(n,p,items,m),undefined);
  }
});

test("Prigione · public initial damage, subjective cell, fixed to its original location through move and reload", () => {
  const origins = new Map([[a.id,{position:a.center}],[b.id,{position:b.center}]]);
  const op = { type:"spell:upsert", ...pill(prison),targetIds:["a","b"],castContext:{slotLevel:6} };
  const [first,other] = withPrisonOrigin([op],origins);
  assert.deepEqual(first.castContext,{slotLevel:6,prisonOrigin:a.center});
  assert.deepEqual(other.castContext,{slotLevel:6,prisonOrigin:b.center});
  assert.deepEqual(op.castContext,{slotLevel:6});
  const spell = { ...pill(prison),castContext:first.castContext };
  const facts = catalogueFacts({ ...pill(prison),targetIds:["a","b"],outcomes:{a:"failed",b:"passed"} },
    {status:"applied",changes:[{id:"a",after:{spells:[spell]}}]});
  const e = event(prison,facts);
  assert.deepEqual(clips(e),["psychic-bind-B","psychic-bind-B","psychic-snare-B"]);
  const views = receiverViews(directionFor(prison), e,actors);
  assert.deepEqual(views.map(view=>clips(view.remote)),[["psychic-bind-B"],["psychic-bind-B"]]);
  assert.deepEqual(views[0].players,["owner-a"]);
  assert.deepEqual(clips(views[0].personal),["psychic-snare-B"]);
  assert.equal(views[1].personal,null);
  const [state] = activeMatchedVisualLifecycles([{id:"a",metadata:{[ID+"/meta"]:{[ID+"/spells"]:[spell]}}}],{isSpellVisual:()=>true});
  const next = event(prison,state.facts,{ targets:[{...a,center:b.center}], targetIds:["a"] });
  const loops = rehydrationLayers(next.layers);
  assert.equal(loops.length,1);
  assert.deepEqual(loops[0].center,a.center);
  assert.equal(loops[0].attachedTo,"");
  const ended = {status:"applied",changes:[{id:"a",before:{spells:[spell]},after:{spells:[]}}]};
  assert.equal(prisonBreach(spell,{...ended,duplicate:true},["a"]),null);
  assert.equal(prisonBreach(spell,ended,["b"]),null);
  const breach = prisonBreach(spell,ended,["a"]);
  assert.deepEqual(clips(event(prison,breach.facts)),["psychic-escape-B"]);
  assert.equal(event(prison,{}, {mode:"end"}).layers.length,0);
});

test("Spruzzo colorato riconosce le condizioni indipendenti nuove del suo lanciatore", () => {
  const spellId = "color-spray", prev = {condition:"Accecato", id:"old", parentEffectId:"", spellId, sourceId:"caster"};
  const facts = catalogueFacts({spellId, casterId:"caster", targetIds:["a","b","c","d","e"]}, {status:"applied",changes:[
    { id:"a", after:{conditions:{instances:[{...prev,id:"new"}]}} },
    { id:"b", before:{conditions:[prev]}, after:{conditions:[prev]} },
    { id:"c", after:{conditions:[{...prev,spellId:"other"}]} },
    { id:"d", after:{conditions:[{...prev,sourceId:"other"}]} },
    { id:"e", after:{conditions:[{...prev,active:false}]} },
  ]});
  assert.deepEqual(facts.blinded, ["a"]);
});

test("Cono dal bordo della pedina e residuo soltanto con Accecato collegato al lancio", () => {
  const spellId = "color-spray";
  const facts = catalogueFacts({...pill(spellId),targetIds:["a","b"]},{status:"applied",changes:[
    {id:"a",after:{conditions:[{condition:"Accecato",parentEffectId:"live"}]}},
    {id:"b",after:{conditions:[{condition:"Accecato",parentEffectId:"old"}]}},
  ]});
  const e = event(spellId,facts,{preview:{type:"cone",start:caster.center,end:a.center}});
  assert.deepEqual(clips(e),["illusion-spray-A","illusion-after-A"]);
  assert.deepEqual(e.layers[0].center,{x:100,y:50});
  assert.equal(e.layers[0].rotation,0);
  assert.equal(matchedVisualLayerPlan(e.layers[0],100).offset.x,.2);
  assert.equal(e.layers[1].targetId,"a");
  assert.equal(e.layers[1].opacity,.77);
  assert.equal(event(spellId,{}, {preview:null}),null);
});

test("Esilio, paura e frusta distinguono ricomparsa, resistenza e singola vittima", () => {
  assert.deepEqual(clips(event("maze",{applied:["a"]})),["spatial-labyrinth-A"]);
  assert.equal(event("maze",{},{mode:"end"}).layers.length,0);
  assert.deepEqual(clips(event("maze",{returned:["b"]},{mode:"end"})),["spatial-egress-A"]);
  const f = {outcomes:{a:"failed",b:"passed"},applied:["a"]};
  assert.deepEqual(clips(event("xanathar-incuti-paura",f)),["spatial-mortality-A","spatial-dread-A"]);
  assert.deepEqual(clips(event("legacy-tashas-mind-whip",f)),["psychic-lash-A","psychic-lash-A","psychic-fray-A"]);
  assert.equal(event("xanathar-incuti-paura",{outcomes:{a:"failed"}}),null);
  assert.deepEqual(clips(event("blur",{active:true})),["illusion-blur-A"]);
});
