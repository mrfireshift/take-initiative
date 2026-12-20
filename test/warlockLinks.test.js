import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeSpellbook } from "../src/spellbookCore.js";
import { signed, pactIntervention, PROTECT, REBUKE, INVEST } from "../src/warlockLinks.js";

const links = ["writing","protected","familiar","wearer"].map(field => ({field,name:"Ada",id:"a"}));
const data = {writing:["Ada"],protected:["Ada"],familiar:"Ada",wearer:"Ada",links};
const pact = {data,limit:4};
test("Tomo · limiti separati, rimozione dei legami orfani e omonimi", () => {
  const clean = sanitizeSpellbook({pact:{...data,links:[...links,...links],protected:[]}}).pact;
  assert.equal(clean.links.length,3);
  assert.ok(!signed(clean,"protected","a",4));
  assert.ok(signed(clean,"writing","a",4));
  assert.ok(!signed(clean,"writing","b",4));
  assert.ok(!signed({...data,writing:["B","Ada"]},"writing","a",1));
});
test("Dono · serve un firmatario a zero, mai un omonimo", () => {
  const plan = (targetId,hp) => pactIntervention({featureId:PROTECT,pact,targetId,hp});
  assert.deepEqual(plan("a",0),{mode:"heal",amount:1});
  assert.throws(()=>plan("a",1));
  assert.throws(()=>plan("b",0));
});
test("Investitura · un solo danno arrotondato per difetto, solo al famiglio", () => {
  const run = (targetId,damage)=>pactIntervention({featureId:INVEST,pact,targetId,damage});
  assert.equal(run("a",9).amount,4);
  assert.equal(run("a",1).amount,0);
  assert.throws(()=>run("a",0));
  assert.throws(()=>run("b",9));
});
test("Castigo · distanza dal warlock, competenza totale e difese psichiche", () => {
  const run = (distance,defenses)=>pactIntervention({featureId:REBUKE,pact,targetId:"b",distance,defenses});
  assert.equal(run(9).amount,4);
  assert.equal(run(6,{resistances:["psychic"]}).amount,2);
  assert.equal(run(6,{immunities:["psychic"]}).amount,0);
  assert.throws(()=>run(9.1));
  assert.throws(()=>run(null));
});
