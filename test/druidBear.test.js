import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { SPIRIT_TOTEM } from "../src/druidOptions.js";
import { bindSceneFloors } from "../src/floorHeightCore.js";
import { classSaveNote } from "../src/barbarianCore.js";

const key=ID+"/meta";
function token(id,attitude,x=0,elevation=0) {
  return {id,position:{x,y:0},metadata:{[key]:{attitude,elevation}}};
}
function bearer(element="orso") {
  const pc=token("d","pc");
  const spirit={point:{x:0,y:0},parentId:"parent",featureId:SPIRIT_TOTEM,element,instanceId:"placed",
    geometry:{dpi:100,multiplier:5,radius:30,elevation:0}};
  const pill={id:"id",effectId:SPIRIT_TOTEM,parentEffectId:"parent",active:true,mechanics:{spirit}};
  pc.metadata[key].conditions={instances:[pill]};
  return {pc,pill,spirit};
}

test("DR6c · il vantaggio su Forza segue il punto dello spirito e non i PF temporanei",()=>{
  const {pc,spirit}=bearer();
  const ally=token("a","ally",600);
  const items=[ally,pc];
  assert.match(classSaveNote(pc,"str",items),/Spirito Orso/);
  assert.match(classSaveNote(ally,"str",items.values()),/Spirito Orso/);
  assert.equal(classSaveNote(ally,"dex",items),"");
  ally.metadata[key].tempHp=15;
  ally.position.x=900;
  assert.equal(classSaveNote(ally,"str",items),"");
  spirit.point.x=900;
  assert.match(classSaveNote(ally,"str",items),/Spirito Orso/);
  assert.equal(classSaveNote(pc,"str",items),"");
  ally.metadata[key].elevation=35;
  assert.equal(classSaveNote(ally,"str",items),"");
  assert.equal(ally.metadata[key].tempHp,15);
});
test("DR6c · niente vantaggio per nemici, spiriti diversi, scaduti o scollegati",()=>{
  const {pc,pill,spirit}=bearer();
  const target=token("a","pc");
  assert.equal(classSaveNote(token("e","enemy"),"str",[pc]),"");
  assert.equal(classSaveNote(target,"str",[bearer("falco").pc,bearer("unicorno").pc]),"");
  pill.active=false;
  assert.equal(classSaveNote(target,"str",[pc]),"");
  pill.active=true;
  spirit.parentId="old";
  assert.equal(classSaveNote(target,"str",[pc]),"");
});
test("DR6c · per un alleato su un altro piano si conta la quota assoluta",()=>{
  const {pc}=bearer();
  const target=token("a","ally");
  try {
    bindSceneFloors({baseOf:id=>id==="a"?35:0});
    assert.equal(classSaveNote(target,"str",[pc]),"");
    target.metadata[key].elevation=-10;
    assert.match(classSaveNote(target,"str",[pc]),/Spirito Orso/);
  } finally { bindSceneFloors(null); }
});
test("DR6c · due orsi e Ira danno un solo vantaggio",()=>{
  const target=token("a","pc");
  target.metadata[key].conditions=[{active:true,effectId:"barbaro-ira"}];
  assert.equal(classSaveNote(target,"str",[bearer().pc,bearer().pc]),"vant. (Ira, Spirito Orso)");
  assert.equal(classSaveNote(target,"str"),"vant. (Ira)");
});
