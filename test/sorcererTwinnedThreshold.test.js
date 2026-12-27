import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {getSpellDefinition} from "../src/spells-srd.js";
const {executeSpellApplication}=await import("../src/spellApplicationExecutor.js");
test.after(cleanup);
test("ST3i6 · la soglia di ogni Parola del Potere riguarda il singolo bersaglio",async()=>{
  for (const [id,max] of [["power-word-stun",150],["xanathar-parola-del-potere-dolore",100]]) {
    await reset(["a","b","c"].map(name=>token(name,{attitude:name==="a"?"pc":"enemy",hp:name==="c"?max+1:max,
      hpMax:max+10,inInitiative:true})));
    await sdk.scene.setMetadata({[ID+"/state"]:{order:["a","b","c"],round:1,current:0}});
    const spell=getSpellDefinition(id);
    await executeSpellApplication({spell,casterId:"a",targetIds:["c","b"],castContext:{slotLevel:spell.level}});
    const affected=name=>meta(name)[ID+"/spells"]?.some(s=>s.spellId===id)===true;
    assert.ok(affected("b"),id+" alla soglia");
    assert.ok(!affected("c"),id+" oltre soglia");
    const marker=id==="power-word-stun"?"Stordito":"Parola del Potere Dolore";
    assert.ok(JSON.stringify(meta("b").conditions||{}).includes(marker));
    assert.ok(!JSON.stringify(meta("c").conditions||{}).includes(marker));
    assert.equal(meta("c").hp,max+1);
    assert.equal(meta("b").hp,max);
  }
});
