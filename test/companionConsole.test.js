import test from "node:test";
import assert from "node:assert/strict";
import {sdk,token,cleanup,setRole} from "../test-support/sharedHpHarness.js";
import {COMPANION,PRIMAL_BEAST} from "../src/rangerCompanionLink.js";
import {ANIMAL} from "../src/revisedBond.js";

const {openActorAttacks,companionPopoverId,PC_ATTACK_POPOVER_ID}=await import("../src/pcAttackLauncher.js");
test.after(cleanup);
test("Il token apre una finestra dedicata per bestia e lascia aperta la console del Ranger",async()=>{
  const opened=[];
  sdk.popover={open:async options=>opened.push(options)};
  sdk.viewport={getWidth:async()=>1200};
  try {
    await openActorAttacks(token("r"));
    for (const effectId of [COMPANION,PRIMAL_BEAST,ANIMAL]) {
      const pet=token(effectId,{conditions:[{effectId,sourceId:"r",mechanics:{uaBeast:{},companion:{}}}]});
      await openActorAttacks(pet,"bite");
      const {id,url,anchorPosition}=opened.at(-1);
      const query=new URL(url,"https://localhost").searchParams;
      assert.equal(query.get("source"),pet.id);
      assert.equal(query.get("action"),"bite");
      assert.equal(query.get("companion"),"1");
      assert.equal(id,companionPopoverId(pet.id));
      assert.notEqual(id,PC_ATTACK_POPOVER_ID);
      assert.notDeepEqual(anchorPosition,opened[0].anchorPosition);
    }
    assert.equal(new Set(opened.map(p=>p.id)).size,4);
    setRole("PLAYER");
    await openActorAttacks(token("b",{conditions:[{effectId:COMPANION}]}));
    assert.equal(opened.length,4);
  } finally {
    setRole("GM");
    delete sdk.popover;
    delete sdk.viewport;
  }
});
