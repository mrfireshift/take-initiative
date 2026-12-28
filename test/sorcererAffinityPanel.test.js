import test from "node:test";
import assert from "node:assert/strict";
import {cleanup} from "../test-support/sharedHpHarness.js";
const {buildSpellUnifiedPanelContract,createSpellPanelSession}=await import("../src/spellUnifiedPanelCore.js");
const {buildUnifiedPanelViewModel}=await import("../src/spellUnifiedPanelViewCore.js");
test.after(cleanup);

function fields(spellId,type="fire",transmutedType="",enhancedBond=false,characterLevel=null,empoweredEvocation=null) {
  const castContext={slotLevel:5,transmutedType};
  const contract=buildSpellUnifiedPanelContract({spellId,phase:"cast",castContext});
  const session=createSpellPanelSession({contract,casterId:"caster",slotLevel:5,targetIds:["a"],
    hpValues:{damage:15,healing:10},outcomes:{a:"failed"},attackOutcome:"hit"});
  return buildUnifiedPanelViewModel({contract,session:{...session,castContext},targetCandidates:[
    {key:"caster",label:"Stregone",hp:5,hpMax:55,empoweredEvocation,enhancedBond,characterLevel,...(type?{draconicAffinity:{type,bonus:3}}:{})},
    {key:"a",label:"A",hp:15,hpMax:70}
  ]}).effects.fields;
}
test("ST4c2 · i trucchetti crescono con il livello complessivo del lanciatore, anche dopo Trasmutato",()=>{
  const damage=(id,level)=>fields(id,"fire","fire",false,level).find(f=>f.id==="damage");
  const frost="xanathar-morsa-del-gelo";
  for(const [level,count] of [[1,1],[4,1],[5,2],[10,2],[11,3],[16,3],[17,4],[20,4]]) {
    const field=damage(frost,level);
    assert.equal(field.label,"Danno · "+count+"d6 (+3 CAR)");
    assert.equal(field.hint,"");
    assert.equal(field.value,15);
  }
  assert.match(damage(frost,null).hint,/17°/);
  assert.match(damage("xanathar-creare-falo",17).label,/4d8/);
  assert.deepEqual(damage("fireball",20),damage("fireball",null));
});
test("ST4c · indicazione facoltativa sul tiro fisico, il totale già inserito resta invariato",()=>{
  for(const id of ["burning-hands","flame-strike","meteor-swarm","fireball"]){
    const before=fields(id,""),after=fields(id);
    assert.deepEqual(after.map(f=>f.value),before.map(f=>f.value));
    const hints=after.filter(f=>f.label.includes("+3 CAR"));
    assert.equal(hints.length,1,id);
    if(after.length>1) assert.match(hints[0].label,/Fuoco/);
    assert.deepEqual(fields(id,"cold"),before);
  }
  for(const id of ["lightning-bolt","cone-of-cold","healing-word","heal","false-life"])
    assert.deepEqual(fields(id),fields(id,""));
});
test("ST4c · tipo finale di Trasmutato, Legame Migliorato e Affinità sullo stesso tiro",()=>{
  assert.match(fields("cone-of-cold","fire","fire",true).find(f=>f.id==="damage").label,/1d8.*\+3 CAR/);
  assert.deepEqual(fields("fireball","fire","cold"),fields("fireball","","cold"));
  assert.match(fields("lightning-bolt","lightning").find(f=>f.id==="damage").label,/\+3 CAR/);
});

test("MG5c · un solo richiamo al modificatore sul tiro fisico, senza alterare il totale",()=>{
  const before=fields("meteor-swarm","fire");
  const after=fields("meteor-swarm","fire","",false,17,{bonus:4});
  assert.equal(after.filter(f=>f.label.includes("+4 INT")).length,1);
  assert.deepEqual(after.map(f=>f.value),before.map(f=>f.value));
  assert.equal(after.filter(f=>f.label.includes("+3 CAR")).length,1);
  assert.equal(fields("fireball","","",false,12,{bonus:3,uncertain:true})[0].label.includes("Mago"),true);
});
