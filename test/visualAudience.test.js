import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { visualAnchors, publicAnchors, publicWall, reservedVisual, visualAudience, wallSurface } from "../src/visualAudience.js";
const token = (id, name) => ({ id, metadata: { [ID+"/meta"]: { assignedPlayer: { id:name } } } });
const c = token("c","bard"), t = token("t","hero");
const pub = { effectId:"contact" }, secret = { effectId:"tracked", privateCaster:true };
const event = { casterId:"c", targetIds:["t"], eventId:"cast", mode:"start", layers:[pub,secret] };

test("a missing or broken panel cannot veto the other nine sections on a player's screen", () => {
  const layers = Array.from({length:10},(_,i)=>({ anchor:"wall",attachedTo:"zone",targetId:"panel-"+i }));
  const event = { spellId:"wall-of-ice", casterId:"concealed",targetIds:["hero"],zoneId:"root",layers };
  const shared = publicWall(event, []);
  assert.equal(wallSurface(shared),true);
  assert.deepEqual(visualAnchors(shared),[]);
  assert.deepEqual(visualAnchors({ ...shared,layers:layers.slice(1) }),[]);
  const direct = { ...shared,layers:[{attachedTo:"target",targetId:"hero"}] };
  assert.deepEqual(visualAnchors(direct),["hero"]);
});

test("the entire placed wall stays visible independently of the caster, only visible occupants can react", () => {
  for (const spellId of ["wall-of-force","wall-of-ice","wall-of-fire","xanathar-muro-di-sabbia",
    "wind-wall","wall-of-stone","wall-of-thorns","prismatic-wall","xanathar-muro-di-luce","xanathar-muro-dacqua"]) {
    for (const mode of ["start","end"]) {
      const e = { ...event, mode, spellId, zoneId:"area", targetIds:["c","t"],
        layers:[{anchor:"wall",struck:["c","t"],attachedTo:"zone"}] };
      assert.equal(wallSurface(e),true);
      const surface = publicWall(e,[{...c,visible:false},t]);
      assert.ok(!("casterId" in surface));
      assert.deepEqual(surface.targetIds,[]);
      assert.deepEqual(surface.layers[0].struck,["t"]);
      assert.equal(surface.zoneId,"area");
      assert.deepEqual(e.layers[0].struck,["c","t"]);
    }
    assert.equal(wallSurface({...event,spellId,layers:[{attachedTo:"target",targetId:"c"}]}),false);
    assert.equal(wallSurface({...event,spellId,layers:[{kind:"target",source:{x:1,y:2}}]}),false);
  }
  const broken = { ...event, spellId:"wall-of-ice", mode:"end", partial:true, targetIds:["panel"],layers:[] };
  assert.deepEqual(publicWall(broken,[]).targetIds,["panel"]);
  assert.equal(wallSurface({...event,spellId:"fireball",layers:[]}),false);
});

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
