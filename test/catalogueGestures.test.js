import test from "node:test";
import assert from "node:assert/strict";
import { gestures, gestureScores, gestureSample, gestureLayers } from "../src/catalogueGestures.js";
import { gestureFacts, restoredGesture, permanentGestures, gestureChanges, staleGesture, missingGestureLayer,
  invulnerableHit, thrownPebble } from "../src/catalogueGesturesFacts.js";
import { orbitOffset, departingStar } from "../src/catalogueGesturesPlayback.js";
import { ID } from "../src/constants.js";
import { compileDirections } from "../src/spellDirection.js";
import { buildSpellApplicationPlan, buildSpellApplicationIntent } from "../src/spellApplicationPlanCore.js";
import { buildEffectsMutationPlan } from "../src/effectsMutationCore.js";
import { getSpellDefinition } from "../src/spells-srd.js";
import { buildSpellActiveResolutionResourceOperations, getSpellResolutionAction } from "../src/spellActiveResolutionCore.js";
import { buildSpellActiveActionPlan } from "../src/spellActiveActionCore.js";
import { buildBlinkRollStateOperation, buildBlinkReturnOperations } from "../src/blinkRules.js";
import { planEffectSaveReminderNotices } from "../src/effectSaveReminderCore.js";
import { buildReminderResolutionPlan } from "../src/reminderResolutionCore.js";
import { defendedComponents } from "../src/bossActionExecutionCore.js";
import { rehydrationLayers } from "../src/embersVisualRehydrationCore.js";

const { flesh, crown, scatter, ward, blink, wind, stone, shield, pebble } = gestures;
const { effects } = compileDirections(gestureScores);
const target = { id:"t", center:{ x:600,y:0 }, diameter:100 };
const geometry = { casterId:"c", source:{ x:0,y:0 }, diameter:100, targets:[target], dpi:100 };
const play = (id,facts,extra = {}) => gestureLayers({ ...geometry, effects, facts,
  score:gestureScores.find(s => s.id === id), ...extra });
const castInput = spellId => ({ spellId, casterId:"c", instanceId:"i", targetIds:[spellId === flesh ? "t" : "c"] });
const state = id => ({ id, name:id, spells:[], conditions:[], concentrations:{} });
const meta = s => ({ [ID + "/spells"]:s.spells, [ID + "/concentrations"]:s.concentrations,
  conditions:{ instances:s.conditions }, initiativeCard:{ spellSaveDC:17 } });
const token = s => ({ id:s.id, name:s.name, metadata:{ [ID + "/meta"]:meta(s) } });
const item = (plan,id="c") => plan.states.find(s => s.id === id);

function commit(states, operations, commandId="cast") {
  const ops = operations.map((o,i) => {
    const ids = key => Object.fromEntries((o.targetIds || []).map(id => [id, [commandId,i,key,id].join(":")]));
    return { ...o, operationId:commandId+"-"+i,
      ...(o.type === "condition:add" ? { instanceIds:ids("pill"), createdAt:23 } : {}),
      ...(o.type === "spell:upsert" ? { entryIds:ids("spell") } : {}) };
  });
  return { ...buildEffectsMutationPlan(states,ops), status:"applied", commandId };
}

function cast(id,slotLevel) {
  const spell = getSpellDefinition(id), input = castInput(id);
  const intent = buildSpellApplicationIntent({ spell, enteredName:spell.displayName, turns:spell.defaultTurns,
    casterId:"c", targetIds:input.targetIds, castContext:{ slotLevel:slotLevel ?? spell.level },
    ...(id === flesh ? { saveOutcomes:{ t:"failed" } } : {}) });
  const plan = buildSpellApplicationPlan({ intent, instanceId:"i", casterName:"Mago" });
  return commit([state("c"),state("t")],plan.operations);
}

function repeat(plan,outcome,round) {
  const items = plan.states.map(token);
  const order = ["c","t"];
  const notice = planEffectSaveReminderNotices({ items, previousInitiativeState:{ order,current:1,round },
    initiativeState:{ order,current:0,round:round+1 },includeCurrentTurnStart:false }).find(n => n.target?.id === "t");
  const resolution = buildReminderResolutionPlan({ notice, items, outcome, now:200+round });
  assert.equal(resolution.status,"ready");
  const result = commit(plan.states,resolution.operations,"turn"+round);
  const events = gestureChanges(result,{ activationId:resolution.activationId, targetId:"t", outcome });
  return { result, events };
}

test("Nine scores, exactly 21 chosen films. No animation on a rejected or duplicate action", () => {
  assert.equal(gestureScores.length,9);
  assert.equal(new Set(Object.values(effects).map(e => e.asset)).size,21);
  for (const { id } of gestureScores) {
    const input = castInput(id), plan = cast(id);
    assert.ok(play(id,gestureSample(id,"t")).length,id);
    for (const rejected of [{ ...plan,duplicate:true },{ ...plan,status:"conflict" }]) {
      assert.deepEqual(play(id,gestureFacts(input,rejected)),[],id);
      assert.deepEqual(gestureChanges(rejected),[]);
    }
    assert.deepEqual(play(id,gestureSample(id,"t"),{ mode:"end" }),[]);
  }
});

test("Carne in pietra — actual saves replace restraint, keep both films, then pass to a permanent condition", () => {
  const first = cast(flesh), input = castInput(flesh);
  const facts = gestureFacts(input,first);
  assert.deepEqual(facts,{ bound:["t"] });
  assert.deepEqual(gestureFacts({ ...input,outcomes:{ t:"passed" } },first),{});
  const [bind] = play(flesh,facts);
  assert.ok(bind.persistent && bind.hold && bind.gesture === "bound");
  const a = repeat(first,"failed",1), b = repeat(a.result,"passed",2), c = repeat(b.result,"failed",3);
  assert.deepEqual([...a.events,...b.events],[]);
  assert.equal(c.events.length,1);
  assert.deepEqual(c.events[0].facts,{ statue:["t"] });
  const t = item(c.result,"t");
  const restored = { ...restoredGesture(t.spells[0],meta(t),"t"),restoring:true };
  const still = play(flesh,restored);
  assert.equal(still.length,2);
  assert.ok(still.every(l => l.restored && l.hold && l.targetId === "t"));
  assert.equal(missingGestureLayer({ spellId:flesh,facts:restored },[bind]),true);
  assert.deepEqual(rehydrationLayers(still,{ shown:[bind] }).map(l => l.gesture),["statue"]);
  const expiry = commit(c.result.states,[{ type:"spell:adjust",targetIds:["t"],delta:-10 }],"expiry");
  const permanent = permanentGestures(item(expiry,"t"),"t");
  assert.equal(permanent.length,1);
  assert.equal(gestureChanges(expiry)[0].lifecycleId,permanent[0].lifecycleId);
  assert.equal(play(flesh,permanent[0].facts).length,2);
  const lifted = commit(expiry.states,[{ type:"condition:remove-instances",
    removals:[{ itemId:"t", instanceId:item(expiry,"t").conditions[0].id }] }],"lift");
  assert.equal(gestureChanges(lifted)[0].mode,"end");
  const broken = commit(c.result.states,[{ type:"concentration:break",casterIds:["c"],reference:"i" }],"break");
  assert.deepEqual(gestureChanges(broken),[]);
});

test("Carne in pietra — third successful save reverses the binding exactly once, ordinary removal never does", () => {
  const a = repeat(cast(flesh),"passed",1);
  const b = repeat(a.result,"passed",2);
  const c = repeat(b.result,"passed",3);
  assert.deepEqual([...a.events,...b.events],[]);
  assert.equal(c.events.length,1);
  const [reverse] = play(flesh,c.events[0].facts);
  assert.ok(reverse.reverse && reverse.oneShot && !reverse.persistent);
  assert.deepEqual(gestureChanges(c.result),[]);
});

test("Corona di Stelle — stable orbit slots, real charges, hit/crit/miss and final independent launch", () => {
  for (const slot of [7,8,9]) {
    const first = cast(crown,slot);
    const start = play(crown,gestureFacts(castInput(crown),first));
    const total = 7+2*(slot-7);
    assert.equal(start.length,total);
    assert.equal(new Set(start.map(l => l.ember)).size,total);
    assert.equal(start[1].offsetMs,300);
    const delta = orbitOffset(start[0].orbit,4000/3);
    assert.ok(Math.abs(delta.x-84.6)<1e-8 && Math.abs(delta.y)<1e-8);
    let latest = first;
    for (let i=0; i<total; i++) {
      const outcome = ["hit","miss","critical"][i%3];
      const history = { ...castInput(crown),targetIds:["t"], actionId:"crown-of-stars-launch",
        attacks:[{ targetId:"t",attackOutcome:outcome }] };
      const next = buildSpellActiveResolutionResourceOperations({ action:getSpellResolutionAction(crown,history.actionId),
        payload:history,spellEntry:item(latest).spells[0] });
      assert.ok(next.valid);
      const old = latest;
      latest = commit(old.states,next.operations,"spend"+i);
      assert.deepEqual(gestureChanges(latest,{ ...history,actionId:"cancelled" }),[]);
      const [cue] = gestureChanges(latest,history);
      assert.notEqual(cue.lifecycleId,"i");
      const [ray,nova] = play(crown,cue.facts);
      assert.equal(ray.spend.slot,i);
      const shot = departingStar(ray,start.map(l => ({ ...l,playAt:0 })),4000/3);
      assert.equal(shot.entry.ember,i);
      assert.equal(!!nova,outcome !== "miss");
      if (nova) {
        assert.equal(nova.delay,7000/30);
        assert.equal(nova.offsetMs,4000/30);
        assert.equal(nova.duration,1000);
      } else assert.equal(ray.destination.y,78);
      const rem = restoredGesture(item(latest).spells[0],meta(item(latest)),"c");
      const shown = play(crown,{ ...rem,restoring:true });
      assert.deepEqual(shown.map(l=>l.ember),start.slice(i+1).map(l=>l.ember));
      assert.equal(missingGestureLayer({ spellId:crown,facts:{ total,stars:total-i } },shown),true);
      if (i<total-1) assert.equal(staleGesture("i",shot.entry,token(item(latest))),true);
    }
    assert.equal(item(latest).spells.length,0);
  }
});

test("Disperdere — five subjects, one resisted, one unmoved, only committed transfers have two fixed anchors", () => {
  const targetIds = ["a","b","d","e","f"], targets = targetIds.map((id,i)=>({ ...target,id,center:{ x:i*100,y:0 } }));
  const transfers = targets.slice(0,4).map(({ id,center }) => ({ id,type:"token:teleport", beforePosition:center,
    afterPosition:{ ...center,y:id === "e" ? 0 : 200 } }));
  const input = { ...castInput(scatter),targetIds,outcomes:{ b:"failed",d:"passed" } };
  const facts = gestureFacts(input,{ status:"applied",commitResult:{ sideEffectChanges:transfers } });
  const result = play(scatter,facts,{ targets });
  assert.equal(result.length,9);
  assert.deepEqual(result.map(l => Math.round(l.delay*30/1000)),[2,2,2,2,2,12,12,16,16]);
  assert.deepEqual(result.slice(5).map(l => [l.targetId,l.center.y]),[["a",0],["b",0],["a",200],["b",200]]);
  assert.ok(result.every(l=>l.oneShot && !l.attachedTo && !l.slide));
  assert.equal(play(scatter,gestureFacts(input,null,[]),{ targets }).length,5);
});

test("Interdizione Primordiale — replace five only on reaction, fire only for fire, restored after Undo", () => {
  const first = cast(ward), caster = item(first);
  const [base] = play(ward,gestureFacts(castInput(ward),first));
  assert.equal(base.gesture,"resistance");
  assert.ok(!staleGesture("i",base,token(caster)));
  const group = { instanceId:"i",casterId:"c",name:getSpellDefinition(ward).displayName,castContext:{},
    effectInstances:caster.conditions.map(pill => ({ itemId:"c",instanceId:pill.id,effectId:pill.effectId,active:true })) };
  for (const kind of ["fire","cold","acid","lightning","thunder"]) {
    const plan = buildSpellActiveActionPlan({ spell:getSpellDefinition(ward),group,actionId:"primordial-ward-immunity-"+kind,
      appliedAt:{ actorId:"t",round:1,turnKey:"1:1:t" } });
    assert.ok(plan.valid);
    const reaction = commit(first.states,plan.operations,"react");
    const updates = gestureChanges(reaction);
    const next = item(reaction);
    assert.ok(staleGesture("i",base,token(next)));
    const resumed = play(ward,{ ...restoredGesture(next.spells[0],meta(next),"c"),restoring:true });
    assert.equal(updates.length,kind === "fire" ? 1 : 0);
    assert.equal(resumed.length,updates.length);
    if (kind === "fire") {
      const [fire] = play(ward,updates[0].facts);
      assert.equal(fire.gesture,"fire");
      assert.ok(staleGesture("i",fire,token(caster)));
      assert.ok(missingGestureLayer({ spellId:ward,facts:updates[0].facts },[base]));
    }
  }
});

test("Intermittenza — no visual on cast/low d20, only plane transitions, no trail or token motion", () => {
  const first = cast(blink);
  assert.deepEqual(play(blink,gestureFacts(castInput(blink),first)),[]);
  const args = { targetId:"c",spellEntry:item(first).spells[0],currentPosition:{ x:0,y:0 } };
  assert.equal(buildBlinkRollStateOperation({ ...args,outcome:"passed" }),null);
  const gone = commit(first.states,[buildBlinkRollStateOperation({ ...args,outcome:"failed" })],"gone");
  const [depart] = gestureChanges(gone);
  assert.equal(depart.facts.cue,"phase");
  assert.equal(play(blink,depart.facts)[0].delay,400);
  const destination = { x:200,y:0 };
  const plan = buildBlinkReturnOperations({ targetId:"c",spellEntry:item(gone).spells[0],
    chosenPosition:destination,dpi:100,scale:{ unit:"m",multiplier:1.5 } });
  assert.ok(plan.valid);
  const back = commit(gone.states,plan.operations,"back");
  const [resume] = gestureChanges(back);
  assert.equal(resume.facts.cue,"resume");
  const [arrival] = play(blink,resume.facts,{ source:destination });
  assert.deepEqual(arrival.center,destination);
  assert.ok(!arrival.slide && !arrival.attachedTo);
  const ended = { status:"applied",changes:[{ id:"c", before:item(gone),after:state("c") }],
    sideEffectChanges:[{ id:"c",type:"token:teleport",afterPosition:destination }] };
  assert.equal(gestureChanges(ended)[0].facts.cue,"resume");
  assert.deepEqual(gestureChanges({ ...ended,sideEffectChanges:[] }),[]);
});

test("Investiture — mantle follows the caster, an independent blast remains fixed at grid scale", () => {
  for (const id of [wind,stone]) {
    const applied = cast(id);
    const facts = gestureFacts(castInput(id),applied);
    const [mantle] = play(id,facts);
    assert.ok(mantle.persistent && mantle.attachedTo === "caster");
    assert.equal(!!mantle.hold,id === stone);
    assert.deepEqual(play(id,{ active:true }),[]);
    const placement = { x:450,y:200 }, preview = { type:"square",start:{ x:300,y:50 },end:{ x:600,y:350 } };
    const cue = id === wind ? "gust" : "quake";
    for (const scale of [{ unit:"ft",multiplier:10 },{ unit:"m",multiplier:3 }]) {
      const [area] = play(id,{ ...facts,cue },{ preview,placement,gridScale:scale,targets:[] });
      assert.deepEqual(area.center,id === wind ? placement : geometry.source);
      assert.ok(area.oneShot && !area.attachedTo);
      assert.equal(area.layer,"DRAWING");
      assert.equal(area.radius,25);
    }
    const restored = play(id,{ ...restoredGesture(item(applied).spells[0],meta(item(applied)),"c"),restoring:true });
    assert.equal(restored.length,1);
    assert.equal(restored[0].delay,0);
  }
  assert.deepEqual(play(wind,{ cue:"gust" }),[]);
});

test("Invulnerabilità — a real defended hit only, excluding conditions, misses, profile immunity and ignored defenses", () => {
  const first = cast(shield), holder = token(item(first));
  assert.equal(play(shield,gestureFacts(castInput(shield),first))[0].gesture,"adamant");
  const incoming = [{ id:"damage",type:"fire" }];
  const damageComponents = defendedComponents(incoming,{ damage:18 },"full",holder);
  assert.equal(damageComponents[0].defense,"immunity");
  const visual = (extra={}) => invulnerableHit("orc",holder,{ id:"c",outcome:"hit",damageComponents,...extra },"sword");
  for (const outcome of ["hit","critical"]) {
    const event = visual({ outcome });
    assert.equal(event.casterId,"c");
    assert.deepEqual(event.targetIds,["orc"]);
    const [quench] = play(shield,event.facts,{ targets:[{ id:"orc",center:{ x:-100,y:0 } }] });
    assert.equal(quench.rotation,0);
    assert.ok(quench.oneShot);
  }
  assert.equal(visual({ outcome:"miss" }),undefined);
  assert.equal(visual({ damageComponents:[] }),undefined);
  for (const fields of [{ amount:18 },{ defenseSource:"actor-profile" },{ inputAmount:0 },{ reactionInput:0 }])
    assert.equal(visual({ damageComponents:[{ ...damageComponents[0], ...fields }] }),undefined);
});

test("Pietra Magica — never infer a throw or spend from the charge. Use the actual shooter and hit", () => {
  const first = cast(pebble), facts = gestureFacts(castInput(pebble),first);
  const [charge] = play(pebble,facts);
  assert.deepEqual(charge.shift,{ x:39,y:0 });
  assert.deepEqual(play(pebble,{ ...facts,restoring:true }),[]);
  const args = { shooterId:"bearer",targetId:"t",actionId:"throw" };
  assert.equal(thrownPebble({ ...args,outcome:"hit" }),undefined);
  for (const outcome of ["critical","hit","miss"]) {
    const visual = thrownPebble({ ...args,outcome,spent:true });
    assert.equal(visual.casterId,"bearer");
    const [shot,chip] = play(pebble,visual.facts,{ casterId:visual.casterId });
    assert.deepEqual(shot.flight.from,charge.shift);
    assert.equal(shot.flight.ms,11000/30);
    assert.equal(shot.flight.lift,0);
    if (outcome === "miss") {
      assert.deepEqual(shot.flight.to,{ x:662,y:-69 });
      assert.equal(chip,undefined);
    } else {
      assert.deepEqual(shot.flight.to,target.center);
      assert.equal(chip.delay,8000/30);
      assert.equal(chip.effect.accentMs,100);
    }
  }
});
