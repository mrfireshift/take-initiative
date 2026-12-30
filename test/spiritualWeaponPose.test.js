import test,{mock} from "node:test";
import assert from "node:assert/strict";
import { publicAnchors,visualAnchors } from "../src/visualAudience.js";
import { SPELL_BOARD_TOKEN_META_KEY, SPELL_BOARD_TOKEN_RULES } from "../src/spellBoardTokenCore.js";

let host=true,enabled=true;
mock.module("#platform",{exports:{hostAnimation:()=>host ? {} : null}});
mock.module("../src/options/optionsRuntime.js",{exports:{runtimeOptionsService:{get:()=>enabled}}});
mock.module("../src/options/optionsSelectors.js",{exports:{selectEmbersAnimationsEnabled:()=>enabled}});
mock.module("@owlbear-rodeo/sdk",{exports:{
  default:{},buildImage:(image,grid)=>{
    const data={image,grid};
    const builder=new Proxy({}, {get:(_,name)=>name==="build" ? ()=>data : value=>{data[name]=value;return builder;}});
    return builder;
  },
}});
const {buildSpellBoardTokenItem}=await import("../src/spellBoardToken.js");
const piece=(instanceId="cast",spellId="spiritual-weapon")=>buildSpellBoardTokenItem({
  instanceId,spellId,casterId:"mage",position:{x:150,y:300},casterHpMax:25,
  ...(spellId==="animate-objects" ? {objectSize:"medium",number:1} : {}),
});

test("Le nove pedine appaiono subito e restano selezionabili con e senza VFX",()=>{
  assert.equal(Object.keys(SPELL_BOARD_TOKEN_RULES).length,9);
  for (const spellId of Object.keys(SPELL_BOARD_TOKEN_RULES)) {
    const expected=piece("cast",spellId);
    for (const [hasHost,animations] of [[true,true],[true,false],[false,true]]) {
      host=hasHost;enabled=animations;
      const token=piece("cast",spellId);
      assert.deepEqual(token.metadata,expected.metadata);
      assert.equal(token.metadata[SPELL_BOARD_TOKEN_META_KEY].awaitPose,undefined);
      assert.deepEqual(token.position,{x:150,y:300});
      assert.equal(token.visible,true);
      assert.equal(token.disableHit,false);
      assert.equal(piece("preview:abc",spellId).metadata[SPELL_BOARD_TOKEN_META_KEY].awaitPose,undefined);
    }
  }
});

test("Arma spirituale · nascondere la pedina esclude anche il colpo, la rimozione non blocca il termine",()=>{
  const event={spellId:"spiritual-weapon",mode:"start",casterId:"mage",zoneId:"prop",targetIds:["target"]};
  const items=[{id:"mage"},{id:"prop",visible:false},{id:"target"}];
  assert.deepEqual(visualAnchors(event),["mage","prop","target"]);
  assert(!publicAnchors(items,visualAnchors(event)));
  assert(!publicAnchors(items,visualAnchors({...event,targetIds:[]})));
  assert(publicAnchors(items,visualAnchors({...event,mode:"end"})));
  items[1].visible=true;
  assert(publicAnchors(items,visualAnchors(event)));
});
