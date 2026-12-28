import test from "node:test";
import assert from "node:assert/strict";
import {prepareSceneClone} from "../src/sceneActorClone.js";
import {ACTOR_META_KEY as K,isActorIdentityCandidate} from "../src/actorIdentityCore.js";
import {initiativeCardRegistryKeys,findInitiativeCardRegistryEntry} from "../src/initiativeCardRegistryCore.js";
import {playerMemoryKeysOfItem,adoptedOwnerForItem} from "../src/playerAssignmentMemoryCore.js";
import {copyRefused} from "../src/vttCopyRuleCore.js";

test("SC-14 · ferire il clone non tocca Lia",()=>{
  const lia={campaignActor:true,actorProfileId:"actor_lia",hp:12,hpMax:18,attitude:"pc",inInitiative:true,
    assignedPlayer:{id:"p"},conditions:[{condition:"poisoned"}],initiativeCard:{level:4,actorProfileId:"actor_lia",spells:["A"]},
    classFeatureState:{resources:{slot:{spent:2}},instances:{rage:{}}}};
  const source={id:"main",name:"Lia",layer:"CHARACTER",metadata:{[K]:lia}};
  for (const attitude of ["ally","enemy"]) {
    const clone=prepareSceneClone(source,"new","room",attitude);
    const meta=clone.metadata[K];
    assert.notEqual(meta.actorProfileId,lia.actorProfileId);
    assert.equal(meta.initiativeCard.actorProfileId,meta.actorProfileId);
    meta.hp-=5;
    meta.initiativeCard.spells.push("B");
    meta.classFeatureState.resources.slot.spent=0;
    assert.deepEqual([lia.hp,meta.hp,lia.initiativeCard.spells,lia.classFeatureState.resources.slot.spent],[12,7,["A"],2]);
    assert.deepEqual([meta.conditions,meta.assignedPlayer,meta.campaignActor,meta.inInitiative],[undefined,undefined,undefined,false]);
    assert.equal(isActorIdentityCandidate(clone),false);
    assert.equal(copyRefused(clone),true);
    assert.deepEqual(playerMemoryKeysOfItem(clone),[]);
    assert.equal(adoptedOwnerForItem({...clone,createdUserId:"p"},[{id:"p",role:"PLAYER"}]),null);
    assert.deepEqual(initiativeCardRegistryKeys(clone),[]);
    assert.equal(findInitiativeCardRegistryEntry({"name:lia":{profile:{level:7}}},clone),null);
    assert.throws(()=>prepareSceneClone(clone,"again","room"));
  }
});
