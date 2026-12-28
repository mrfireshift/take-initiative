import {BLESSED_STRIKES} from "../src/clericOptions.js";
import {blessedRecipient} from "../src/classCatalogueFacts.js";
import {getAvailableClassFeatures,getEnabledClassFeatures} from "../src/classFeatureCatalog.js";
import {pcAttackAreaPreview,pcAttackPreview} from "../src/pcAttackCore.js";
import test from "node:test";
import assert from "node:assert/strict";
import {ID} from "../src/constants.js";
import {buildPcAttackMutation,buildPcAttackAreaMutation,pcAttackRiderOptions,
  pcAttackResolvedAction,pcAttackSaveDC} from "../src/pcAttackCore.js";
const key=ID+"/meta";
const cantrip={id:"cantrip",label:"Trucchetto",kind:"attack",source:{kind:"cantrip"}};
const weapon={id:"sword",label:"Spada",kind:"attack",range:"melee",components:[{type:"slashing"}]};
const item=(id,initiativeCard)=>({id,name:id,layer:"CHARACTER",type:"IMAGE",metadata:{
  [key]:{initiativeCard,hp:30,hpMax:30,inInitiative:true}}});
const cleric=(domain,level=8,card={})=>item("c",{characterBuild:[
  {classId:"chierico",level,subclassId:"chierico-dominio-"+domain}],abilityModifiers:{wis:3},
  quickActions:[cantrip,weapon],...card});
const turnState={round:1,current:0,order:["c","a","b"]};
const targetItem=item("a");
const options=(sourceItem,spellId="",action=spellId?cantrip:weapon,turn=turnState)=>
  pcAttackRiderOptions({sourceItem,targetItem,action,spellId,turnState:turn});
const potent=(c,spellId="sacred-flame")=>options(c,spellId).find(o=>o.id.endsWith("incantesimi-potenti"));
const base={targetItem,turnState,action:cantrip,spellId:"sacred-flame",outcome:"failed",
  componentAmounts:{c1:6},attackInstanceId:"ch4"};

test("CH4a · Colpo Divino negli otto domini, tipo, dadi e turno",()=>{
  for (const [domain,types] of Object.entries({"della-vita":["radiant"],"del-crepuscolo":["radiant"],
    "della-guerra":["slashing"],"dell-inganno":["poison"],"della-tempesta":["thunder"],
    "della-natura":["cold","fire","lightning"],"della-forgia":["fire"],"dell-ordine":["psychic"]})) {
    const strike=(...args)=>options(...args).find(o=>o.id.endsWith("colpo-divino"));
    assert.equal(strike(cleric(domain,7)),undefined);
    const c=cleric(domain,14);
    assert.deepEqual(strike(c).types,types);
    assert.equal(strike(c).dice,"2d8");
    assert.equal(strike(cleric(domain,13)).dice,"1d8");
    assert.ok(strike(c).available);
    assert.ok(!strike(c,"",weapon,{...turnState,current:1}).available);
    assert.ok(!strike(c,"",{...weapon,spellAttack:true}).available);
    assert.ok(!strike(c,"sacred-flame").available);
    const result=buildPcAttackMutation({...base,sourceItem:c,action:weapon,spellId:"",outcome:"hit",
      riders:[{id:strike(c).id,type:types[0],amount:8}]});
    c.metadata[key].pcAttackState=result.options.metadataPatches[0].fields.pcAttackState.value;
    assert.ok(!strike(c).available);
  }
});

test("CH4a · Incantesimi Potenti, importo fisso solo sui trucchetti da Chierico",()=>{
  for (const domain of ["conoscenza","luce","tomba","pace"]) {
    const c=cleric("della-"+domain);
    const o=potent(c);
    assert.ok(o.available && o.auto);
    assert.equal(o.fixedAmount,3);
    assert.ok(!potent(c,"fire-bolt").available);
    const roll=amount=>buildPcAttackMutation({...base,sourceItem:c,riders:[{id:o.id,type:"radiant",amount}]});
    assert.equal(roll(3).change.afterHP,21);
    assert.throws(()=>roll(4),/Saggezza/);
    const area=amount=>buildPcAttackAreaMutation({...base,sourceItem:c,spellId:"xanathar-parola-radiosa",
      members:[{item:targetItem,outcome:"failed"},{item:item("b"),outcome:"passed"}],expectedDefenses:{},
      riders:[{id:o.id,type:"radiant",amount}]});
    assert.ok(area(3));
    assert.throws(()=>area(2),/Saggezza/);
  }
});

test("CH4a · origine esplicita, condivisa e del Tomo. CD di Saggezza in multiclasse",()=>{
  const id="xanathar-rintocco-dei-morti";
  const c=cleric("della-luce",8,{spellSaveDC:13,spellbook:{spellIds:[id]}});
  const card=c.metadata[key].initiativeCard;
  card.characterBuild.push({classId:"mago",level:12});
  assert.ok(potent(c,id).available && !potent(c,id).auto);
  card.spellbook.classBySpell={[id]:"mago"};
  assert.ok(!potent(c,id).available);
  card.spellbook.classBySpell[id]="chierico";
  assert.ok(potent(c,id).auto);
  assert.equal(pcAttackSaveDC(pcAttackResolvedAction(cantrip,id),card),17);
  card.characterBuild[1]={classId:"warlock",level:12};
  card.classFeaturesConfigured=true;
  card.enabledClassFeatureIds=["chierico-dominio-della-luce-incantesimi-potenti","warlock-dono-del-patto-patto-del-tomo"];
  card.spellbook={spellIds:[],pact:{cantrips:[id]}};
  assert.ok(!potent(c,id).available);
});
const blessed=(domain="della-vita",level=14)=>{
  const c=cleric(domain,level);
  const card=c.metadata[key].initiativeCard;
  card.classFeaturesConfigured=true;
  card.enabledClassFeatureIds=getAvailableClassFeatures(card.characterBuild).filter(f=>
    f.id===BLESSED_STRIKES || f.id.endsWith("-colpo-divino") || f.id.endsWith("-incantesimi-potenti")).map(f=>f.id);
  return c;
};
const roll={id:BLESSED_STRIKES,type:"radiant",amount:5};
const bonus=(c,state=turnState)=>options(c,"",weapon,state).find(o=>o.id===BLESSED_STRIKES);
const strike=(c,state=turnState,overrides={})=>buildPcAttackMutation({...base,sourceItem:c,action:weapon,
  outcome:"hit",spellId:"",riders:[roll],turnState:state,...overrides});
const applyStrike=(c,plan)=>{c.metadata[key].pcAttackState=plan.options.metadataPatches[0].fields.pcAttackState.value;};

test("CH4b · l’alternativa di Tasha sostituisce entrambi i privilegi, solo dall’8°",()=>{
  assert.ok(!bonus(blessed("della-luce",7)));
  assert.ok(!bonus(cleric("della-vita")));
  for (const domain of ["della-vita","della-luce","dell-ordine","della-pace"]) {
    const c=blessed(domain,8);
    const features=getEnabledClassFeatures(c.metadata[key].initiativeCard);
    assert.deepEqual(features.map(f=>f.id),[BLESSED_STRIKES]);
    assert.match(features[0].description,/Sostituisce/);
    const b=bonus(c);
    assert.ok(b.available);
    assert.deepEqual([b.dice,b.types],["1d8",["radiant"]]);
    assert.ok(options(c,"fire-bolt").some(o=>o.id===BLESSED_STRIKES && o.available));
    assert.ok(!options(c,"",{...weapon,spellAttack:true}).find(o=>o.id===BLESSED_STRIKES).available);
  }
});

test("CH4b · uso fuori turno, altra azione intermedia e inizio del prossimo turno",()=>{
  const c=blessed();
  const order=["a","c","b"];
  const state=(current,round=1)=>({order,current,round});
  const result=strike(c,state(0));
  assert.equal(result.change.afterHP,19);
  applyStrike(c,result);
  assert.ok(!bonus(c,state(0)).available);
  assert.ok(bonus(c,state(1)).available);
  applyStrike(c,strike(c,state(1)));
  assert.ok(!bonus(c,state(2)).available);
  applyStrike(c,strike(c,state(2),{riders:[]}));
  assert.ok(!bonus(c,state(0,2)).available);
  assert.throws(()=>strike(c,state(0,2)),/prossimo turno/);
  assert.ok(bonus(c,state(1,2)).available);
  assert.ok(bonus(c,{order:["c","b"],round:2,current:0}).available);
});

test("CH4b · dado sul colpo, critico, danno necessario e anteprima",()=>{
  const c=blessed();
  assert.throws(()=>strike(c,turnState,{componentAmounts:{c1:0}}),/richiede danni/);
  assert.throws(()=>strike(c,turnState,{riders:[{...roll,amount:9}]}),/1d8/);
  const crit=strike(c,turnState,{outcome:"critical",riders:[{...roll,amount:16}]});
  assert.equal(blessedRecipient(crit.causality),"a");
  assert.equal(crit.change.afterHP,8);
  const view=pcAttackPreview({...base,sourceItem:c,amounts:{c1:6},riders:[roll]});
  assert.ok(view.ready,view.blocker);
  assert.equal(view.total,11);
  const result=buildPcAttackMutation({...base,sourceItem:c,riders:[roll]});
  assert.equal(blessedRecipient(result.causality),"a");
  assert.equal(result.change.afterHP,19);
  applyStrike(c,result);
  assert.ok(!bonus(c).available);
});

test("R02 · il danno dell'arma resta distinto dal bonus radioso assorbito",()=>{
  const c=blessed();
  const immune=item("a",{damageDefenses:{immunities:["radiant"]}});
  const blocked=strike(c,turnState,{targetItem:immune});
  assert.equal(blocked.change.afterHP,24);
  assert.equal(blessedRecipient(blocked.causality),"");
  assert.equal(blessedRecipient(strike(c,turnState,{riders:[]}).causality),"");
});

test("CH4b · un solo bersaglio dell’area, esiti diversi, verifica prima di applicare",()=>{
  const c=blessed("della-luce");
  const area={...base,sourceItem:c,spellId:"xanathar-parola-radiosa",amounts:{c1:6},
    members:[{item:targetItem,outcome:"failed"},{item:item("b"),outcome:"failed"},{item:item("other"),outcome:"passed"}],
    expectedDefenses:{}};
  const plan=targetId=>({...area,riders:[{...roll,targetId}]});
  assert.throws(()=>buildPcAttackAreaMutation(plan("")),/Scegli/);
  assert.throws(()=>buildPcAttackAreaMutation(plan("other")),/richiede danni/);
  const view=pcAttackAreaPreview(plan("b"));
  assert.ok(view.ready,view.blocker);
  assert.deepEqual(view.rows.map(r=>r.total),[6,11,0]);
  const result=buildPcAttackAreaMutation(plan("b"));
  assert.equal(blessedRecipient(result.causality),"b");
  const hp=Object.fromEntries(result.operations.filter(o=>o.type==="hp:set").flatMap(o=>o.updates.map(u=>[u.itemId,u.hp])));
  assert.deepEqual(hp,{a:24,b:19});
  applyStrike(c,result);
  assert.ok(!bonus(c,{...turnState,current:1}).available);
});
