import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { publicAnchors, reservedVisual, visualAudience } from "../src/visualAudience.js";
const token = (id, name) => ({ id, metadata: { [ID+"/meta"]: { assignedPlayer: { id:name } } } });
const c = token("c","bard"), t = token("t","hero");
const pub = { effectId:"contact" }, secret = { effectId:"tracked", privateCaster:true };
const event = { casterId:"c", targetIds:["t"], eventId:"cast", mode:"start", layers:[pub,secret] };

test("the public receives only the hit, the caster alone receives the private trace", () => {
  const result = visualAudience({},event,[c,t]);
  assert.deepEqual(result.remote.layers,[pub]);
  assert.deepEqual(result.personal.layers,[secret]);
  assert.notEqual(result.remote.eventId,result.personal.eventId);
  assert.deepEqual(result.players,["bard"]);
  for (const [score, player] of [[{ private:true },"hero"],[{casterOnly:true},"bard"],[{gmOnly:true},null]]) {
    const plan = visualAudience(score,event,[c,t]);
    assert.equal(plan.remote,null);
    assert.deepEqual(plan.personal ? plan.players : [],player?[player]:[]);
    assert.ok(reservedVisual(score,{...event,layers:[],mode:"end"}));
  }
});

test("invisible, missing or hidden anchors withhold also the end and the owner's message", () => {
  const hidden = token("t","hero");
  hidden.metadata[ID+"/meta"].conditions = { instances:[{ condition:"Invisibile" }] };
  for (const items of [[t],[c],[c,hidden],[{...c,visible:false},t]]) {
    assert.equal(publicAnchors(items,["c","t"]),false);
    assert.deepEqual(visualAudience({private:true},{...event,mode:"end"},items),{players:[],remote:null,personal:null});
  }
  hidden.metadata[ID+"/meta"].conditions.instances[0].active = false;
  assert.ok(publicAnchors([c,hidden],["c","t"]));
});
