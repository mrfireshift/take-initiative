import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { encounterScores } from "../src/encounterScores.js";
import { spellDirections } from "../src/spellDirection.js";
import { committedStrike, reminderVisual, confirmedVisual } from "../src/partySecondary.js";
import { matchedVisualAssetUrls, buildMatchedVisualEvent, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { activeMatchedVisualLifecycles, rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { catalog, limit, rehearsal } from "../src/studioDirection.js";
import { zoneEffectsOf } from "../src/zoneEnvironmentCore.js";
import { ID } from "../src/constants.js";

const actors = ["c","t","u"].map((id,i) => ({ id, center: { x: 150 * i, y: 0 }, diameter: 150 }));
const id = key => encounterScores.find(s => s.encounter === key).id;
const run = (k,facts = {},placementChoice = "",args = {}) => buildMatchedVisualEvent({
  spellId: id(k), casterId: "c", caster: actors[0], targets: actors.slice(1), targetIds: ["t","u"], sceneDpi: 150,
  zoneId: "zone", preview: { start: actors[0].center, end: actors[1].center, type: "circle" },
  lifecycleId: "L", facts, placementChoice, ...args,
})?.layers || [];
const names = layers => layers.map(l => l.effectId.split("-").slice(2,-1).join("-"));
test("all approved clips are reachable, unique and local, previous scores keep their order", () => {
  assert.equal(encounterScores.length,26);
  assert.equal(new Set(spellDirections.map(s=>s.id)).size,126);
  assert.equal(spellDirections[53].id,"tasha-fortezza-della-mente");
  assert.ok(!matchedVisualAssetUrls().some(s => /HuntersMark|Moonbeam|SpiritualWeapon|Darkness_01_Black/.test(s)));
  for (const s of encounterScores) {
    const seen = new Set();
    for (const {value:option,label} of catalog.find(c=>c.id===s.id).options) {
      assert.ok(label);
      const event = rehearsal({id:s.id,actors,selected:["t"],dpi:150,option});
      for (const layer of event?.layers || []) {
        const plan = matchedVisualLayerPlan(layer,150);
        assert.ok(plan.url.startsWith("/vfx/v-") && plan.scale > 0 && plan.duration > 0);
        seen.add(layer.effectId);
      }
    }
    for (const p of s.phases) {
      assert.ok(seen.has(p.id),p.id);
      assert.equal(readFileSync(new URL("../public/vfx/"+p.clip+".webm",import.meta.url)).subarray(0,4).toString("hex"),"1a45dfa3");
    }
  }
});
test("mark, hit, healing and sensory gates are authoritative", () => {
  const mark = run("mark");
  assert.deepEqual(names(mark),["write","sign"]);
  assert.equal(mark[1].delay,800);
  assert.equal(matchedVisualLayerPlan(mark[1],150).duration,2800);
  assert.equal(matchedVisualLayerPlan(mark[0],150).scale,.917);
  assert.deepEqual(run("mark",{cue:"hit"}),[]);
  assert.deepEqual(names(run("mark",{cue:"hit",weaponHit:true})),["strike"]);
  for (const k of ["inflict","lesser","revivify","glyph","zephyr"]) assert.deepEqual(run(k),[]);
  assert.deepEqual(names(run("inflict",{outcomes:{t:"critical"}})),["rend"]);
  assert.deepEqual(names(run("lesser",{cleansed:["t"]})),["absolve"]);
  assert.deepEqual(names(run("revivify",{revived:["t"]})),["homecoming"]);
  assert.deepEqual(names(run("ward")),["aegis"]);
  assert.deepEqual(names(run("ward",{cleansed:["t"]})),["filter","aegis"]);
  assert.deepEqual(names(run("blind",{outcomes:{u:"passed"}},"assordato")),["still","deafened"]);
  assert.equal(limit(id("blind"),4),3);
  assert.equal(limit(id("bane"),4),6);
  assert.deepEqual(names(run("rebuke",{outcomes:{t:"passed"}})),["retort"]);
  assert.deepEqual(names(run("hope")),["kindle","kindle","vigil","vigil"]);
});
test("selection, independent saves and movement never synthesize extra attacks", () => {
  const split = { outcomes:{t:"passed",u:"failed"} };
  for (const k of ["faerie","bane","pattern","calm"]) {
    assert.ok(run(k,split).every(l=>!l.targetId || l.targetId==="u"));
  }
  assert.deepEqual(names(run("pattern",{outcomes:{t:"passed",u:"immune"}})),["pattern"]);
  assert.deepEqual(names(run("calm",split,"indifferent")),["ebb","hush"]);
  assert.deepEqual(run("duel",split),[]);
  assert.deepEqual(run("duel").map(l=>l.attachedTo),["target","caster"]);
  assert.deepEqual(names(run("sanctuary")),["haven"]);
  assert.deepEqual(names(run("moonbeam")),["luna"]);
  assert.deepEqual(names(run("moonbeam",{cue:"pulse"})),["ghost"]);
  assert.deepEqual(names(run("day")),["rise","zenith"]);
  assert.deepEqual(names(run("dark")),["umbra"]);
  assert.deepEqual(names(run("curse",{cue:"thorn"},"wasted-action")),[]);
  for (const cue of ["fire","ice","shock","acid","peal","stored"]) {
    assert.deepEqual(names(run("glyph",{cue})),["seal",cue==="stored"?"release":cue]);
  }
});
test("rigid strikes preserve one contact and a separate conditional residue", () => {
  const melee = { cue:"hit",range:"melee",outcomes:{t:"failed"} };
  const ranged = { ...melee,range:"ranged" };
  assert.deepEqual(names(run("smite")),["ready"]);
  const hit = run("smite",melee);
  assert.deepEqual(names(hit),["swing","ignite","ember","burn"]);
  for (const layer of hit.slice(0,3)) assert.equal(Math.round(layer.delay+layer.effect.accentMs),400);
  assert.deepEqual(hit.slice(1,3).map(l=>Math.round(l.offsetMs*30/1000)),[5,4]);
  assert.deepEqual(names(run("wrath",{...melee,outcomes:{t:"passed"}})),["wrath-cut","wrath-hit"]);
  assert.deepEqual(names(run("thunder",{cue:"miss"})),["evade"]);
  assert.deepEqual(names(run("brand",ranged)),["brand-hit","beacon"]);
  assert.deepEqual(names(run("magic")),["magic"]);
  assert.deepEqual(run("magic",ranged),[]);
  assert.deepEqual(names(run("zephyr",{cue:"miss",range:"melee"})),["miss"]);
  assert.deepEqual(run("zephyr",ranged),[]);
  assert.deepEqual(names(run("spirit",{cue:"miss"})),["spirit-miss"]);
  assert.deepEqual(names(run("spirit",melee)),["spirit-cut","spirit-hit"]);
  assert.deepEqual(names(rehydrationLayers(hit)),["burn"]);
  const c={phase:"resolve",cause:{spellId:id("smite"),instanceId:"L"},actor:{id:"c"},action:{attackOutcome:"miss"},targets:[{id:"t"}]};
  assert.equal(committedStrike({causality:c}),undefined);
  c.action.attackOutcome="hit";
  assert.equal(committedStrike({causality:c}).persistent,false);
  assert.equal(committedStrike({causality:c},[{id:"t",after:{spells:[c.cause]}}]).persistent,true);
});
test("individual reminders, linked modes and covered sources", () => {
  const spellId = id("smite"), effect = {spellId,instanceId:"a",casterId:"c",castContext:{phase:"resolve"}};
  const item = {id:"t",type:"IMAGE",layer:"CHARACTER",metadata:{[ID+"/meta"]:{[ID+"/spells"]:[effect]}}};
  const notice = {spellId,timing:"turn-start",resolution:{effect:{parentEffectId:"a"}}};
  const plan = {targetId:"t",activationId:"A",outcome:"failed"};
  assert.equal(reminderVisual(notice,plan,[item]).facts.cue,"flare");
  assert.equal(reminderVisual(notice,{...plan,outcome:"passed"},[item]),undefined);
  effect.spellId=id("curse");
  effect.castContext.choice="wasted-action";
  assert.equal(reminderVisual({...notice,spellId:effect.spellId},plan,[item]).facts.cue,"stifle");
  effect.castContext.choice="extra-necrotic-damage";
  assert.equal(confirmedVisual(item,"a",item,"K").facts.cue,"thorn");
  delete effect.castContext.choice;
  const linked = {spellId:effect.spellId,parentEffectId:"a",effectId:"curse-extra-necrotic-damage"};
  item.metadata[ID+"/meta"].conditions = {instances:[linked]};
  assert.equal(confirmedVisual(item,"a",item,"K").facts.cue,"thorn");
  linked.effectId="curse-wasted-action";
  assert.equal(reminderVisual({...notice,spellId:effect.spellId},plan,[item]).facts.cue,"stifle");
  linked.parentEffectId="b";
  assert.equal(reminderVisual({...notice,spellId:effect.spellId},plan,[item]),undefined);
  item.metadata[ID+"/meta"][ID+"/concentration"]={light:{instanceId:"L",spellId:"faerie-fire"}};
  const prop={id:"object",type:"IMAGE",layer:"PROP"};
  assert.equal(confirmedVisual(item,"L",prop,"K").lifecycleId,"L");
  assert.equal(confirmedVisual(item,"L",{...prop,visible:false},"K"),undefined);
  const z = {id:"z",metadata:{[ID+"/spellStaticZone"]:{instanceId:"l",role:"root",spellId:"daylight"}}};
  assert.equal(zoneEffectsOf(z)[0].bright,18);
  z.metadata[ID+"/spellSource"]={covered:true};
  assert.deepEqual(zoneEffectsOf(z),[]);
  const board={id:"p",position:{x:1,y:2},metadata:{[ID+"/spellBoardToken"]:{...effect,spellId:id("spirit")}}};
  assert.equal(activeMatchedVisualLifecycles([board],{isSpellVisual:()=>true})[0].zoneId,"p");
});
