import test from "node:test";
import assert from "node:assert/strict";
import { FakeNode } from "../test-support/fakeBossActionsDom.js";
import { gustPanel } from "../src/catalogueTerrainPanel.js";
import { recordedGust } from "../src/catalogueTerrainFacts.js";
import { terrain } from "../src/catalogueTerrain.js";
import { buildSpellUnifiedPanelContract,createSpellPanelSession } from "../src/spellUnifiedPanelCore.js";
import { buildSpellUnifiedLifecycleRequest } from "../src/spellUnifiedLifecycleAdapter.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";

const { gust } = terrain;
function table() {
  // The boss-console fixture keeps attributes and properties separate.
  // A real option reflects its value attribute in the value property.
  class Node extends FakeNode {
    setAttribute(name,value) {
      super.setAttribute(name,value);
      if (this.tagName === "OPTION" && name === "value") this.value=value;
    }
  }
  const doc = { createElement:tag=>new Node(doc,tag) };
  const filter = { after:field=>{ doc.field = field; } };
  const control = gustPanel(doc,{ querySelector:sel=>sel === ".unified-target-filters" ? filter : null });
  const contract=buildSpellUnifiedPanelContract({ spellId:gust });
  const state={ contract,session:createSpellPanelSession({ contract,casterId:"caster",targetIds:["a"] }) };
  function render() {
    doc.field = null;
    control.render(state);
    return doc.field?.querySelector("#gust-visual-save");
  }
  async function pick(value) {
    const select=render();
    assert.ok(select);
    select.value=value;
    await select.emit("change");
  }
  return { control,state,render,pick };
}

test("Folata registrata – esito facoltativo del tavolo, nessun intervento sulle regole", async () => {
  const { control,state,render,pick }=table();
  const { contract,session }=state;
  assert.equal(contract.execution.recordOnly,true);
  assert.equal(contract.presentation.inputs.outcomes.visible,false);
  assert.equal(contract.presentation.outcomes.save.ability,"str");
  assert.equal(render().value,"");
  assert.equal(control.consume(state),null);
  for (const outcome of ["passed","failed"]) {
    const before=JSON.stringify(session);
    await pick(outcome);
    assert.equal(render().value,outcome);
    const gustVisual=control.consume(state);
    assert.equal(control.consume(state),null);
    assert.equal(JSON.stringify(session),before);
    const req=buildSpellUnifiedLifecycleRequest({ contract,session,castContext:{ gustVisual } });
    assert.equal(req.recordOnly,true);
    const facts=recordedGust(req.spell.id,req.casterId,req.targetIds,req.castContext.gustVisual);
    assert.deepEqual(facts,{ outcomes:{ a:outcome } });
    const ev=buildMatchedVisualEvent({ spellId:gust,casterId:req.casterId,caster:{x:0,y:0},
      targets:[{ id:"a",center:{ x:300,y:0 },diameter:100 }],targetIds:req.targetIds,sceneDpi:100,facts });
    assert.equal(ev.layers.length,1);
    assert.equal(ev.layers[0].effect.asset,"/vfx/s-wind-puff-A.webm");
    assert.equal(!!ev.layers[0].shiftIds,outcome==="failed");
    assert.equal(ev.layers[0].slide,undefined);
  }
});

test("Il riscontro non sopravvive a cambio di bersaglio, lanciatore o scena", async () => {
  const { control,state,render,pick }=table();
  await pick("failed");
  state.session={ ...state.session,targetIds:["b"] };
  assert.equal(render().value,"");
  assert.equal(control.consume(state),null);
  await pick("failed");
  state.session={ ...state.session,casterId:"other" };
  assert.equal(control.consume(state),null);
  await pick("failed");
  control.reset();
  assert.equal(control.consume(state),null);
  for (const targetIds of [[],["a","b"],["other"]]) {
    state.session={ ...state.session,targetIds };
    assert.equal(render(),undefined);
  }
  const visual = { casterId:"caster",targetId:"a",outcome:"failed" };
  for (const targets of [[],["other"],["a","b"]]) assert.equal(recordedGust(gust,"caster",targets,visual),undefined);
  assert.equal(recordedGust(gust,"caster",["a"],{ ...visual,outcome:"unknown" }),undefined);
  assert.equal(recordedGust(gust,"other",["a"],visual),undefined);
  assert.equal(recordedGust("gust-of-wind","caster",["a"],visual),undefined);
});
