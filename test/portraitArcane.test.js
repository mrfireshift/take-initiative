import test from "node:test";
import assert from "node:assert/strict";
import { arcaneMotion } from "../src/platform/vtt/portraitArcane.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";
import { monkScores, STUN, FLURRY } from "../src/monkScores.js";
import * as M from "../src/monkOptions.js";
import { monkStrikes } from "../src/monkVisuals.js";
import { featureDirections } from "../src/spellDirection.js";

const at = (id, x, y = 0) => ({ id, center: { x, y }, diameter: 160 });
const user = at("user", 0), left = at("left", -160), right = at("right", 160);
const place = { type: "circle", start: right.center, origin: user.center, destination: right.center };
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-7, x + " vs " + y);
const key = (track, frame) => track.keys.find(k => k[0] === frame);

function scene(spellId, facts = {}, targets = [left], preview = null, mode = "start", caster = user) {
  const event = buildMatchedVisualEvent({ spellId, casterId: caster.id, caster, targets, targetIds: targets.map(t => t.id),
    eventId: "action", lifecycleId: "active", sceneDpi: 160, facts, preview, mode });
  assert.ok(event, spellId);
  return { event, layers: event.layers, caster, targets, cell: 160,
    actors: new Map([caster, ...targets].map(a => [a.id, a])) };
}

function tracks(input) {
  const saved = structuredClone(input);
  const all = input.layers.flatMap(layer => arcaneMotion({ ...input, layer, clip: layer.effectId,
    target: input.actors.get(layer.targetId) || input.targets[0] }).map(t => ({ ...t, clip: layer.effectId })));
  assert.deepEqual(input, saved);
  for (const t of all) {
    assert.ok(input.actors.has(t.id));
    assert.ok(t.keys.length >= 2 && t.keys.length <= 180);
    let last = -Infinity;
    for (const row of t.keys) {
      assert.ok(row.length >= 3 && row.length <= 6 && row.every(Number.isFinite));
      assert.ok(row[0] > last && row[0] >= (t.clip === "f-monk-dardo-A-shield" ? -4 : 0));
      if (row[3] != null) assert.ok(row[3] >= 0 && row[3] <= 1);
      last = row[0];
    }
  }
  return all;
}

test("Monaco 011 · tutte le 26 regie e 47 clip. Una guardia, una cura o un proiettile non confermano un urto", () => {
  const expected = new Set([FLURRY, STUN, M.EMPTY_BODY, M.SWAY, M.SHADOW_STEP, M.CLOAK, M.HARM, M.ULTIMATE]);
  const clips = new Set();
  for (const score of monkScores) {
    for (const p of score.phases) if (p.clip.startsWith("f-monk-")) clips.add(p.clip);
    const input = scene(score.id, { rotation: 0 }, score.id === M.SWAY ? [left, right] : [left], place);
    assert.equal(tracks(input).length > 0, expected.has(score.id), score.id);
    assert.deepEqual(tracks({ ...input, event: { ...input.event, eventId: "rehydrate:scene" } }), []);
  }
  assert.equal(clips.size, 47);
  assert.equal(monkScores.length, 26);
});

test("Monaco 010 · contatto al F18 del palmo, tutti i campioni della vittima 009 B ripresi dalla 010", () => {
  // [local frame of capogiro, x, y, angle] from regia_palmo.reazione(frame - 1).
  // The actual 010 scene has the attacker on the right, the victim on the left.
  const oracle = [
    [0,0,0,0],
    [1,0,0,0],
    [2,-3.328053136,0.747712574,0],
    [3,-4.244513263,1.250945712,1.819582354],
    [4,-6.286617291,2.105519937,7.852338113],
    [5,-7.641859698,1.781194941,12.49030734],
    [6,-6.888520666,0.361637895,12.615881466],
    [7,-5.590205151,-1.07155412,11.135765969],
    [8,-4.021035377,-1.963915535,8.395489248],
    [9,-2.293782214,-2.001425224,4.865598635],
    [10,-0.504374491,-1.208498298,1.069885283],
    [11,1.171983527,0.077293393,-2.486025664],
    [12,2.534747528,1.331562334,-5.37673718],
    [13,3.442786349,2.042777008,-7.302880133],
    [14,3.826337211,1.920881027,-8.116472872],
    [15,3.688766816,1.015587521,-7.824656883],
    [16,3.098922814,-0.303895484,-6.573472636],
    [17,2.125291013,-1.464516967,-4.508193058],
    [18,0.976176822,-1.901885233,-2.070678108],
    [19,-0.051473503,-1.485912452,0.109186219],
    [20,-0.752295338,-0.56710077,1.59577799],
    [21,-1.052048938,0.299292872,2.23161896],
    [22,-1.001511787,0.712686103,2.124418941],
    [23,-0.734945066,0.631011441,1.558974382],
    [24,-0.411029193,0.309153307,0.871880107],
    [25,-0.156180433,0.051977751,0.331291827],
    [26,-0.026825449,-0.017323138,0.056902467],
    [27,0,0,0],
  ];
  const input = scene(STUN);
  const [pose] = tracks(input);
  assert.equal(tracks(input).length, 1);
  assert.equal(pose.clip, "f-monk-capogiro-A");
  assert.equal(pose.id, left.id);
  assert.deepEqual(input.layers.map(l => Math.round(l.delay * .03)), [0, 17, 34]);
  const [other] = tracks(scene(STUN, {}, [right]));
  assert.equal(pose.keys.length, oracle.length);
  for (const [f, x, y, angle] of oracle) {
    const actual = key(pose, f), mirrored = key(other, f);
    near(actual[1], x); near(actual[2], y); near(actual[5], angle);
    near(mirrored[1], -x); near(mirrored[2], y); near(mirrored[5], -angle);
  }
  assert.deepEqual(tracks(scene(STUN, {}, [left], null, "end")), []);
  assert.deepEqual(tracks(scene(M.HARM, { element: "accent" })), []);
  assert.deepEqual(monkStrikes({ actionId: M.ARMS, outcome: "miss", mode: "flurry" }), []);
  assert.equal(monkStrikes({ outcome: "hit", activations: [
    { featureId: STUN, effect: { applied: true } }, { featureId: M.HARM },
  ] })[0].element, "accent");
});

test("Monaco 004/007 · diretto, incrocio, Braccia, Zanne, Pugno, Dolore. Un colpo, una vittima", () => {
  for (const [id, facts, frame, angle] of [
    [FLURRY, { element: "first" }, 9, .221], [FLURRY, { element: "second" }, 10, -.415],
    [M.ARMS, { cue: "hit" }, 9, .221], [M.FANGS, { cue: "hit" }, 9, .221],
    [M.AIR_FIST, { outcomes: { right: "failed" } }, 18, .221], [M.HARM, {}, 18, .221],
  ]) {
    const input = scene(id, facts, [right]);
    const poses = tracks(input);
    assert.equal(poses.length, 1);
    const [pose] = poses;
    assert.equal(pose.id, right.id);
    near(key(pose, frame)[1], 0);
    near(key(pose, frame + 1)[1], 3.41101331 * Math.cos(angle));
    near(key(pose, frame + 1)[2], 3.41101331 * Math.sin(angle));
    near(key(pose, frame + 8)[1], 0);
    assert.deepEqual(tracks({ ...input, layers: [...input.layers, { effectId: "other", slide: { id: right.id } }] }), []);
    assert.deepEqual(tracks({ ...input, actors: new Map([[user.id, user]]) }), []);
  }
  assert.deepEqual(tracks(scene(M.AIR_FIST, { outcomes: { right: "passed" } }, [right])), []);
});

test("Monaco 006 · Andatura inclina il monaco e il colpo raggiunge solo la seconda creatura", () => {
  const [dodge, punch, settle] = tracks(scene(M.SWAY, { from: left.id }, [left, right]));
  assert.equal(dodge.id, user.id);
  near(key(dodge, 9)[2], 61);
  near(key(dodge, 9)[5], 17);
  assert.equal(punch.id, right.id);
  assert.ok(key(punch, 11)[1] > 0);
  assert.equal(settle.id, user.id);
  assert.ok(dodge.keys.at(-1)[0] < settle.keys[0][0] + 7);
  near(key(settle, 25)[2], 0);
});

test("Monaco 005 · Scudo Solare reagisce al colpo quattro frame prima del dardo di risposta", () => {
  assert.deepEqual(tracks(scene(M.SHIELD)), []);
  const [pose] = tracks(scene(M.SHIELD, { cue: "hit" }, [right]));
  assert.equal(pose.id, user.id);
  assert.equal(pose.clip, "f-monk-dardo-A-shield");
  assert.equal(pose.keys[0][0], -4);
  near(key(pose, -3)[1], -3.32805314);
  near(key(pose, 4)[1], 0);
});

test("Monaco 005/006/007 · il passo già eseguito, le uscite e i rientri, il ritorno alla vita", () => {
  const jump = scene(M.SHADOW_STEP, {}, [], place);
  const arrived = at(user.id, right.center.x);
  const [body] = tracks({ ...jump, caster: arrived, actors: new Map([[user.id, arrived]]) });
  assert.deepEqual(key(body, 23), [23, -160, 0, 1]);
  assert.deepEqual(key(body, 39), [39, 0, 0, 0]);
  assert.deepEqual(key(body, 42), [42, 0, 0, 1]);
  assert.deepEqual(tracks({ ...jump, caster: at(user.id, 600) }), []);
  for (const [id, start, end] of [[M.CLOAK, 26, 8], [M.EMPTY_BODY, 32, 25]]) {
    const [gone] = tracks(scene(id)), [back] = tracks(scene(id, {}, [left], null, "end"));
    assert.equal(key(gone, start)[3], 0);
    assert.equal(gone.keys.at(-1)[3], 0);
    assert.equal(key(back, end)[3], 1);
  }
  const [revived] = tracks(scene(M.ULTIMATE));
  assert.equal(revived.id, left.id);
  assert.deepEqual(key(revived, 56).slice(3), [.45, 1, 90]);
  assert.deepEqual(key(revived, 64).slice(3), [1, 1, 0]);
});

const idFor = clip => featureDirections.find(s => s.phases.some(p => p.id === "f-" + clip))?.id;

test("Ladro 008/012/013 · una reazione per colpo, indipendente da incisione e impulso", () => {
  for (const [clip, element, hit] of [
    ["rogue-stocco-A", "", 16], ["rogue-lama-lancio-A", "ranged", 50],
    ["rogue-lama-mischia-A", "", 40], ["rogue-lama-seconda-A", "second", 61],
  ]) {
    const input = scene(idFor(clip), { element });
    assert.equal(input.layers.length, 2);
    const all = tracks(input);
    assert.equal(all.length, 1);
    const [recoil] = all;
    assert.equal(recoil.clip, "f-" + clip);
    assert.equal(recoil.id, left.id);
    near(key(recoil, hit)[1], 0);
    near(key(recoil, hit + 2)[1], -.069 * 160);
    near(key(recoil, hit + 9)[1], 0);
    assert.deepEqual(tracks({ ...input, layers: input.layers.filter(l => l.effectId !== recoil.clip) }), []);
    assert.deepEqual(tracks({ ...input, layers: input.layers.concat(structuredClone(input.layers)) }), all);
  }
  for (const [clip, hit, dy] of [["rogue-agguato-A", 13, -.021], ["rogue-mortale-A", 16, .086]]) {
    const [strike] = tracks(scene(idFor(clip)));
    near(key(strike, hit + 2)[1], -.06 * 160);
    near(key(strike, hit + 3)[2], dy * 160);
    near(key(strike, hit + 8)[2], 0);
  }
});

test("Dopo il ripristino rimangono soltanto i tre stati continui, sempre sul soggetto ammesso", () => {
  for (const [clip, actor, strength, at, back] of [
    ["rogue-mente-entra-A", left, .58, 13, 18], ["rogue-cammino-entra-A", user, .51, 22, 18],
    ["hurl-A", left, 0, 13, 14],
  ]) {
    const id = idFor(clip);
    const input = scene(id);
    const [entry, loop] = tracks(input);
    assert.equal(entry.id, actor.id);
    near(key(entry, at)[3], strength);
    assert.equal(loop.id, actor.id);
    assert.equal(loop.sustain, true);
    for (const k of loop.keys) near(k[3], strength);
    for (const eventId of ["rehydrate:scene", "player:rehydrate:one", "personal:actor"]) {
      assert.deepEqual(tracks({ ...input, event: { ...input.event, eventId } }), [loop]);
    }
    assert.deepEqual(tracks({ ...input, layers: input.layers.map(l => ({ ...l, restored: true })) }), [loop]);
    const actors = new Map(input.actors);
    actors.delete(actor.id);
    assert.deepEqual(tracks({ ...input, actors }), []);
    const [exit] = tracks(scene(id, {}, [left], null, "end"));
    assert.equal(exit.id, actor.id);
    near(key(exit, 0)[3], strength);
    near(key(exit, back)[3], 1);
  }
});

test("Warlock 002 e Ladro 012 · ogni partecipante segue il proprio film fino all'uscita", () => {
  const dive = scene(idFor("plunge-leaves-A"), {}, [left, right]);
  const poses = tracks(dive);
  assert.deepEqual(poses.map(t => t.id), ["user", "left", "right"]);
  assert.deepEqual(dive.layers.map(l => Math.round(l.delay * .03)), [0, 4, 8]);
  for (const t of poses) {
    near(key(t, 15.999)[3], 1);
    near(key(t, 16)[3], 0);
    near(key(t, 48)[3], 0);
  }
  for (const [clip, at, back] of [
    ["shadows-close-A", 26, 7], ["misty-puff-A", 9, 7], ["vessel-A", 14, 22], ["rogue-velo-entra-A", 50, 5],
  ]) {
    const id = idFor(clip);
    const [leave] = tracks(scene(id));
    const reveal = clip === "shadows-close-A" || clip === "vessel-A";
    const [returning] = tracks(reveal ? scene(id, { cue: "reveal" }) : scene(id, {}, [left], null, "end"));
    assert.equal(leave.id, user.id);
    near(key(leave, at)[3], 0);
    near(key(returning, back)[3], 1);
  }
  const [spirit] = tracks(scene(idFor("specter-A")));
  const [raised] = tracks(scene(idFor("searing-A")));
  assert.equal(spirit.id, left.id);
  assert.equal(raised.id, user.id);
  near(key(spirit, 34)[3], .45);
  near(key(spirit, 42)[3], 0);
  near(key(raised, 18)[3], .45);
  near(key(raised, 24)[3], 1);
});

test("Warlock 003 · spinta solo con esito manuale confermato, senza duplicare uno spostamento", () => {
  const id = idFor("repelling-A");
  assert.deepEqual(tracks(scene(id)), []);
  assert.deepEqual(tracks(scene(id, { manualPush: right.id })), []);
  const input = scene(id, { manualPush: left.id });
  const [manual] = input.layers;
  assert.equal(manual.manualPush, true);
  const [push] = tracks(input);
  assert.equal(push.id, left.id);
  near(key(push, 8)[1], 0);
  near(key(push, 13)[1], -160);
  near(key(push, 18)[1], -320);
  near(key(push, 40)[1], 0);
  assert.deepEqual(tracks({ ...input, layers: [manual, { effectId: "travel", slide: { id: left.id } }] }), []);
  assert.deepEqual(tracks({ ...input, layers: [manual], actors: new Map([[user.id, user]]) }), []);
});

test("Passi e scambio · nessuna scia tra le caselle, nessun richiamo se il token è già andato oltre", () => {
  for (const [clip, gone, back] of [
    ["shadow-walk-leaves-A", 29, 44], ["implosion-A", 11, 14], ["relentless-leaves-A", 12, 30],
    ["rogue-passo-A", 16, 34], ["wizard-scambio-parte-A-jump", 10, 23],
  ]) {
    const input = scene(idFor(clip), {}, [], place);
    const arrived = at(user.id, right.center.x);
    const [pose] = tracks({ ...input, caster: arrived, actors: new Map([[user.id, arrived]]) });
    assert.equal(pose.id, user.id);
    near(key(pose, 0)[1], -160);
    near(key(pose, gone)[3], 0);
    near(key(pose, back)[3], 1);
    near(key(pose, back)[1], 0);
    const i = pose.keys.findIndex(k => !k[1]);
    near(pose.keys[i][3], 0);
    near(pose.keys[i - 1][3], 0);
    assert.deepEqual(tracks({ ...input, caster: at(user.id, 600) }), []);
  }
  const swap = scene(idFor("wizard-scambio-parte-A-jump"), { element: "swap" });
  const shifted = tracks(swap);
  assert.deepEqual(shifted.map(t => t.id), [user.id, left.id]);
  assert.deepEqual(tracks({ ...swap, actors: new Map([[user.id, user]]) }).map(t => t.id), [user.id]);
  const slide = scene(idFor("gale-leaves-A"), {}, [], place);
  assert.equal(slide.layers[0].slide.id, user.id);
  assert.deepEqual(tracks(slide), []);
});

test("Tutte le regie delle cinque classi · ogni posa appartiene al proprio film ed è solo locale", () => {
  const scores = featureDirections.filter(s => /^(mago|monaco|ladro|stregone|warlock)-/.test(s.id));
  assert.ok(scores.length >= 101);
  for (const score of scores) {
    for (const phase of score.phases) {
      const layer = { effectId: phase.id, targetId: left.id, persistent: phase.frames === 120 };
      const input = { event: { eventId: "test" }, layers: [layer], caster: user, targets: [left],
        actors: new Map([[user.id, user], [left.id, left]]), cell: 160 };
      for (const t of tracks(input)) {
        assert.ok(t.keys.at(-1)[0] <= phase.frames, t.clip);
        if (t.sustain) assert.equal(layer.persistent, true);
      }
    }
  }
  assert.deepEqual(arcaneMotion(), []);
});
