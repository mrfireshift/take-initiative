import test from "node:test";
import assert from "node:assert/strict";
import {cleanup} from "../test-support/sharedHpHarness.js";
import {FIRE_SPIRIT,enhancedBondSpirit} from "../src/druidOptions.js";
import {ID} from "../src/constants.js";

const {buildSpellUnifiedPanelContract,createSpellPanelSession}=await import("../src/spellUnifiedPanelCore.js");
const {buildUnifiedPanelViewModel}=await import("../src/spellUnifiedPanelViewCore.js");
test.after(cleanup);
const key=ID+"/meta";
function pair(level=6) {
  const conditions={instances:[{id:"f",active:true,effectId:FIRE_SPIRIT,sourceId:"caster",parentEffectId:"cast",mechanics:{wildfireId:"spirit"}}]};
  const characterBuild=[{classId:"druido",subclassId:"druido-circolo-della-fiamma",level},{classId:"mago",level:20-level}];
  const caster={id:"caster",metadata:{[key]:{conditions,initiativeCard:{characterBuild}}}};
  const spirit={id:"spirit",layer:"CHARACTER",metadata:{[key]:{hp:3,wildfireSpirit:{sourceId:"caster",instanceId:"cast"}}}};
  return {caster,spirit};
}
test("DR9h · Legame dal 6° da Druido con il proprio spirito vivo e la stessa evocazione",()=>{
  for (const level of [5,6,14]){
    const {caster,spirit}=pair(level);
    const linked=()=>enhancedBondSpirit(caster,[caster,spirit],key);
    assert.equal(linked()?.id,level>=6?"spirit":undefined);
    spirit.metadata[key].hp=0;
    assert.ok(!linked());
    spirit.metadata[key].hp=3;
    spirit.metadata[key].wildfireSpirit.instanceId="old";
    assert.ok(!linked());
    spirit.metadata[key].wildfireSpirit.instanceId="cast";
    caster.metadata[key].conditions.instances[0].active=false;
    assert.ok(!linked());
  }
});
function fields(spellId,enhancedBond=true,slotLevel=5) {
  const contract=buildSpellUnifiedPanelContract({spellId,phase:"cast",castContext:{slotLevel}});
  const session=createSpellPanelSession({contract,casterId:"caster",slotLevel,targetIds:["a"],hpValues:{damage:15,healing:10},outcomes:{a:"failed"},attackOutcome:"hit"});
  return buildUnifiedPanelViewModel({contract,session,targetCandidates:[
    {key:"caster",label:"Druido",hp:5,hpMax:55,enhancedBond},{key:"a",label:"A",hp:15,hpMax:70}
  ]}).effects.fields;
}
test("DR9h · un solo dado nella formula, nessun campo aggiuntivo su cure e fuoco",()=>{
  for (const id of ["healing-word","burning-hands","flame-strike","meteor-swarm","mass-cure-wounds"]) {
    const before=fields(id,false),after=fields(id);
    assert.equal(after.length,before.length);
    assert.equal(after.filter(f=>f.label.includes("1d8")).length,1,id);
    assert.match(after.find(f=>f.label.includes("1d8")).label,/\+ 1d8/);
    if (after.length>1) assert.match(after.find(f=>f.label.includes("1d8")).label,/Fuoco/);
  }
  for(const id of ["lightning-bolt","cone-of-cold","heal","false-life"])
    assert.deepEqual(fields(id),fields(id,false));
});

const {pcAttackPreview,buildPcAttackMutation,pcAttackRiderOptions}=await import("../src/pcAttackCore.js");
const spellAction={id:"spells",label:"Incantesimi",kind:"attack",source:{kind:"spell"}};
const bond=FIRE_SPIRIT.replace("evocare-spirito-della-fiamma","legame-migliorato");
const extra={id:bond,type:"fire",amount:5};
function attackArgs() {
  const {caster}=pair();
  caster.type="IMAGE";caster.layer="CHARACTER";caster.name="Druido";
  const data=caster.metadata[key];
  data.hp=30;data.hpMax=30;data.inInitiative=true;
  data.initiativeCard.quickActions=[spellAction];
  const targetItem={id:"t",name:"Bersaglio",type:"IMAGE",layer:"CHARACTER",metadata:{[key]:{hp:30,hpMax:30,inInitiative:true}}};
  return {sourceItem:caster,targetItem,action:spellAction,spellId:"scorching-ray",turnState:{round:2,order:["caster","t"],current:0},
    attackInstanceId:"shot",spellCast:{castId:"one",slotLevel:2},outcome:"hit",componentAmounts:{c1:7},amounts:{c1:7}};
}
const offered=args=>pcAttackRiderOptions(args).find(o=>o.id===bond);
test("DR9h2 · un solo raggio a scelta riceve il dado, un nuovo lancio lo riottiene",()=>{
  const args=attackArgs();
  const data=args.sourceItem.metadata[key];
  const fire=riders=>{
    const plan=buildPcAttackMutation({...args,riders});
    data.pcAttackState=plan.options.metadataPatches.find(p=>p.id==="caster").fields.pcAttackState.value;
    return plan.change.requested;
  };
  assert.equal(offered(args).dice,"1d8");
  assert.equal(fire([]),7);
  assert.ok(offered(args));
  assert.equal(fire([extra]),12);
  assert.ok(!offered(args));
  assert.throws(()=>fire([extra]));
  assert.match(pcAttackPreview({...args,riders:[extra]}).blocker,/non disponibile/);
  assert.equal(fire([]),7);
  args.spellCast={castId:"two",slotLevel:2};
  assert.ok(offered(args));
  assert.equal(fire([extra]),12);
});
test("DR9h2 · fuoco confermato, critico e vincolo scaduto",()=>{
  const args=attackArgs();
  const cast=(amount,outcome="hit")=>buildPcAttackMutation({...args,outcome,riders:[{...extra,amount}]});
  assert.throws(()=>cast(9),/Legame/);
  assert.throws(()=>cast(1,"critical"),/Legame/);
  assert.equal(cast(12,"critical").change.requested,19);
  assert.ok(!offered({...args,spellId:"guiding-bolt"}));
  assert.ok(!offered({...args,spellId:"phb2014-globo-cromatico",spellCast:{...args.spellCast,damageType:"acid"}}));
  assert.ok(offered({...args,spellId:"phb2014-globo-cromatico",spellCast:{...args.spellCast,damageType:"fire"}}));
  args.sourceItem.metadata[key].conditions.instances=[];
  assert.ok(!offered(args));
  assert.throws(()=>cast(3));
});
test("DR9h2 · Dardo di Fuoco sì, Raggio di Gelo e spada di fuoco no",()=>{
  const args=attackArgs();
  const action={id:"cantrip",label:"Trucchetto",kind:"attack",source:{kind:"cantrip",spellIds:["fire-bolt","ray-of-frost"]}};
  assert.ok(offered({...args,action,spellId:"fire-bolt",spellCast:null}));
  assert.ok(!offered({...args,action,spellId:"ray-of-frost",spellCast:null}));
  const sword={id:"blade",label:"Spada",kind:"attack",range:"melee",attackBonus:5,components:[{type:"fire",formula:"1d8"}]};
  assert.ok(!offered({...args,action:sword,spellId:"",spellCast:null}));
});
