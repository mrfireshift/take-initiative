import test from "node:test";
import assert from "node:assert/strict";
import {getSpellDefinition as spell,getSpellCatalog} from "../src/spells-srd.js";
import {magicSchool} from "../src/barbarianWild.js";
import {planSpellCastCost} from "../src/spellSlotSpendCore.js";
import {planClassFeatureStateMutations} from "../src/classFeatureStateMutationCore.js";
import {divinationCost,resolveDivination} from "../src/wizardDivination.js";

const mage=(level=6)=>({classId:"mago",subclassId:"mago-scuola-di-divinazione",level});
const spent=(...levels)=>Object.fromEntries(levels.map(l=>["spell-slot-"+l,{current:0}]));
const setup=(resources=spent(1,2),build=[mage()])=>({initiativeCard:{characterBuild:build},classFeatureState:{resources}});
function cost(meta,id="xanathar-aculeo-mentale",slotLevel=3,source="",phase="cast"){
  return planSpellCastCost({card:meta.initiativeCard,characterBuild:meta.initiativeCard.characterBuild,
    resources:meta.classFeatureState.resources,spellId:id,spellLevel:spell(id).level,slotLevel,source,sourceId:"m",phase});
}
function execute(meta,plan){
  return planClassFeatureStateMutations([{id:"m",metadata:{meta}}],[plan.operation,plan.recovery],{metadataKey:"meta"});
}
const spike=spell("xanathar-aculeo-mentale");
test("MG3b · la scuola proviene anche dal riferimento italiano, tutte le 477 magie hanno una scuola",()=>{
  assert.equal(getSpellCatalog().filter(s=>magicSchool(s)==="scuola da verificare").length,0);
  assert.equal(magicSchool(spike),"Divinazione");
  assert.equal(magicSchool(spell("see-invisibility")),"Divinazione");
});

test("MG3b · unico livello speso, nessuna domanda, un solo slot recuperato e spesa effettiva",async()=>{
  const meta=setup(spent(1));
  const result=await resolveDivination(meta,spike,cost(meta,spike.id,2),()=>assert.fail("unica opzione"));
  assert.equal(result.recovery.pool.id,"spell-slot-1");
  const {patches}=execute(meta,result);
  assert.equal(patches.length,1);
  const resources=patches[0].fields.classFeatureState.value.resources;
  assert.equal(resources["spell-slot-1"].current,1);
  assert.equal(resources["spell-slot-2"].current,2);
  assert.match(result.spent,/recuperato.*1°/);
});

test("MG3b · due livelli spesi, scelta, rinuncia e modifica concorrente senza addebiti parziali",async()=>{
  const meta=setup(),payment=cost(meta);
  assert.equal(await resolveDivination(meta,spike,payment,()=>null),null);
  const result=await resolveDivination(meta,spike,payment,question=>{
    assert.deepEqual(question.field.options.map(c=>c.value).sort(),["spell-slot-1","spell-slot-2"]);
    return "spell-slot-2";
  });
  assert.equal(result.recovery.pool.id,"spell-slot-2");
  assert.throws(()=>divinationCost(meta,spike,payment,"spell-slot-3"),/recuper/i);
  for(const stale of [setup(spent(1)),setup(spent(1,2,3))]){
    const response=execute(stale,result);
    assert.equal(response.status,"conflict");
    assert.deepEqual(response.patches,[]);
  }
});

test("MG3b · livello del lancio, multiclasse, Patto e tetto al quinto",()=>{
  const card=setup(spent(1,2,3,4,5,6),[mage(16)]);
  const high=spell("true-seeing");
  const offer=divinationCost(card,high,cost(card,high.id,7));
  assert.deepEqual(offer.question.field.options.map(o=>o.value).sort(),[1,2,3,4,5].map(i=>"spell-slot-"+i));
  const pact=setup(spent("pact"),[mage(),{classId:"warlock",level:1}]);
  assert.equal(divinationCost(pact,spike,cost(pact)).recovery.pool.id,"spell-slot-pact");
  const pactCast=setup(spent(1),[mage(),{classId:"warlock",level:3}]);
  assert.equal(divinationCost(pactCast,spike,cost(pactCast,spike.id,2,"pact")).recovery.pool.id,"spell-slot-1");
  const cross=setup(spent(1),[mage(),{classId:"druido",level:1}]);
  const bond=spell("xanathar-legame-con-le-bestie");
  assert.equal(divinationCost(cross,bond,cost(cross,bond.id,2)).recovery.pool.id,"spell-slot-1");
});

test("MG3b · niente recupero per scuola diversa, magia gratuita, lancio esaurito, livello o origine non idonei",()=>{
  const check=(meta,id=spike.id,lv=3,source="",phase="cast")=>{
    const planned=cost(meta,id,lv,source,phase);
    assert.equal(divinationCost(meta,spell(id),planned),planned);
  };
  check(setup(spent(1),[mage(5),{classId:"stregone",level:15}]));
  check(setup(spent(1),[{...mage(),subclassId:"mago-scuola-di-abiurazione"}]));
  check(setup(),"fireball");
  check(setup(),spike.id,3,"none");
  check(setup(),spike.id,3,"","release");
  check(setup(spent(1,2,3)));
  check(setup({}));
  const pc=setup(spent(1),[mage(20)]);
  pc.initiativeCard.spellbook={spellIds:[spike.id],mastery:{2:spike.id}};
  check(pc,spike.id,2);
  pc.initiativeCard.classFeaturesConfigured=true;
  pc.initiativeCard.enabledClassFeatureIds=["mago-incantesimi"];
  check(pc);
});
