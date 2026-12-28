import test from "node:test";
import assert from "node:assert/strict";
import {campaignSheetActors} from "../src/campaignSheetActor.js";
const actor=(id,card,roomId="room")=>({id,roomId,kind:"actor",name:"Lia",sections:{card:{value:card,at:1}}});
const entry=(id,extra={})=>({entry:{name:"Lia",profile:{actorProfileId:id},sheetKind:"pc",...extra},keys:[]});
test("SC-11 · due Lia e una catena di unioni",async()=>{
  const records=[actor("A",{mergedInto:"B"}),actor("B",{mergedInto:"C"}),actor("C",entry("C")),actor("D",entry("D")),
    actor("E",{mergedInto:"F"}),actor("F",{mergedInto:"E"}),actor("G",{mergedInto:"missing"}),
    actor("Technical",{entry:{profile:{}}}),actor("old",{entry:{profile:{actorProfileId:"old"}}}),
    actor("clone",entry("clone",{sceneClone:true})),actor("enemy",entry("enemy",{assetMonster:true})),
    actor("X",entry("X"),"other")];
  const before=structuredClone(records);
  const api=campaignSheetActors({list:async()=>records});
  assert.deepEqual((await api.listActors("room")).map(r=>r.id),["C","D"]);
  assert.equal((await api.resolveActor("room","A")).id,"C");
  assert.equal(await api.resolveActor("room","F"),null);
  assert.equal(await api.resolveActor("room","G"),null);
  assert.equal(await api.resolveActor("room","X"),null);
  assert.equal((await api.listActors("other")).length,1);
  assert.equal("profile" in (await api.listActors("room"))[0],false);
  assert.deepEqual(records,before);
});


test("SC-11 · togliere il ritratto non cancella la scheda persistente",async()=>{
  const {initiativeCardArchiveWrites}=await import("../src/initiativeCardArchiveCore.js");
  const current={...entry("C"),keys:["asset:portrait"]};
  const removed=initiativeCardArchiveWrites({"asset:portrait":current.entry},{});
  assert.deepEqual(removed.find(w=>w.id==="C").update(current).keys,["campaign-actor:C"]);
  const updated=initiativeCardArchiveWrites({},{"campaign-actor:C":{profile:{actorProfileId:"C"},name:"Alia"}});
  assert.equal(updated.find(w=>w.id==="C").update(current).entry.sheetKind,"pc");
});
