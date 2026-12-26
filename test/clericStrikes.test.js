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
