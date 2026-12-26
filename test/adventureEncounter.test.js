import test from "node:test";
import assert from "node:assert/strict";
import { offerGroups, matchesFor, propose, validatePlan, placement, planStatus, publicModels, chooseModel } from "../src/adventure/encounterCore.js";
import { knownPieces, reapplyTable } from "../src/adventure/roster.js";
const models=[
  {name:"Sentry",key:"sentry|a",book:"A",names:["Vedetta"],stamp:"1"},
  {name:"Sentry",key:"sentry|b",book:"B",stamp:"2"},
  {name:"Giant Crab",key:"crab",book:"C",stamp:"3"},
];
const block={kind:"combat",text:"Wave",groups:[
  {name:"Sentries",counts:{3:0,4:2}}, {name:"Giant Crabs",counts:{3:1,4:2}}, {name:"Spirit",counts:{4:1}},
]};
const prose={text:"Three sentries, 2 giant crabs, 2d6 spirits.",creatures:[
  {label:"sentries",name:"Sentry",book:"A"},{label:"giant crabs",name:"Giant Crab"},{label:"spirits",name:"Spirit"},
]};
const section={blocks:[block,prose],id:"t",digest:"edition"};

test("selezione nel testo · riempi una sola riga compatibile senza sommare gruppi o cambiare edizione",()=>{
  const rows=[{name:"Sentries",book:"",count:3,key:"",stamp:"",reserve:true}];
  assert.equal(chooseModel(rows,models[0]),"resolved");
  assert.deepEqual(rows,[{name:"Sentries",book:"",count:3,key:"sentry|a",stamp:"1",reserve:true}]);
  assert.equal(chooseModel(rows,models[0]),"known");
  assert.equal(rows.length,1);
  assert.equal(chooseModel(rows,models[2]),"added");
  assert.deepEqual(rows[1],{name:"Giant Crab",book:"C",count:1,key:"crab",stamp:"3",reserve:false});
  const unresolved=()=>({name:"Vedetta",count:null,key:"",stamp:"",book:"A",reserve:false});
  const two=[unresolved(),{...unresolved(),reserve:true}];
  const saved=structuredClone(two);
  assert.equal(chooseModel(two,models[0]),"ambiguous");
  assert.deepEqual(two,saved);
  assert.equal(chooseModel(two,models[1]),"added");
  assert.equal(two[0].key,"");
  assert.equal(two[1].key,"");
  assert.equal(two[2].key,"sentry|b");
});

test("tabelle, citazioni e rinforzi restano separati, senza sommare varianti o generare quantità da dadi",()=>{
  const waves=offerGroups(section,4);
  assert.equal(waves.length,2);
  assert.deepEqual(waves[0].members.map(m=>m.count),[2,2,1]);
  assert.deepEqual(waves[1].members.map(m=>m.count),[3,2,null]);
  assert.deepEqual(offerGroups(section,3)[0].members.map(m=>m.name),["Giant Crabs"]);
  assert.equal(offerGroups(section,8).some(w=>w.index===0),false);
  assert.equal(offerGroups({blocks:[{text:"twenty-four foxes.",creatures:[{label:"foxes",name:"Fox"}]}]},4)[0].members[0].count,24);
  const pair=offerGroups({blocks:[{text:"twenty-four foxes and one wolf.",creatures:[{label:"foxes",name:"Fox"},{label:"wolf",name:"Wolf"}]}]},4);
  assert.deepEqual(pair[0].members.map(m=>m.count),[24,1]);
  for (const prefix of ["1–","1-","3 o ","DC ","1d4 + ","between 1 and "]) {
    const wave=offerGroups({blocks:[{text:prefix+"2 sentries",creatures:[prose.creatures[0]]}]},4);
    assert.equal(wave[0].members[0].count,null,prefix);
  }
});

test("la disposizione considera anche l’ingombro e i limiti del piano, senza spostare pedine esistenti",()=>{
  const existing=[{x:0,y:0,cells:1}];
  const area={fits:(x,y,cells)=>x>=100 && x+cells*50<=400 && y>=-100 && y<=100};
  const spots=placement({x:0,y:0},100,[1,2],existing,area);
  assert.equal(area.fits(spots[0].x,spots[0].y,1),true);
  assert.equal(area.fits(spots[1].x,spots[1].y,2),true);
  assert.deepEqual(existing,[{x:0,y:0,cells:1}]);
  assert.throws(()=>placement({x:0,y:0},100,[1,1],[],{fits:(x,y)=>x===0&&y===0}),/Spazio insufficiente/);
});

test("omonimi e fonti discordanti richiedono una scelta. Gli alias e i plurali semplici trovano la variante pertinente",()=>{
  assert.equal(matchesFor({name:"Sentries"},models).length,2);
  assert.equal(matchesFor({name:"Vedetta"},models)[0].key,"sentry|a");
  assert.equal(matchesFor({name:"Giant Crabs"},models)[0].key,"crab");
  assert.equal(matchesFor({name:"Crab"},models).length,0);
  assert.equal(propose({name:"Sentries",count:2},models).key,"");
  assert.equal(propose({name:"Sentry",book:"B",count:2},models).key,"sentry|b");
  assert.equal(propose({name:"Giant Crab",book:"A",count:1},models).key,"");
  assert.equal(propose({name:"Giant Crab",count:null},models).count,null);
});

test("piano privato per edizione, modifiche del modello, quantità e riserve",()=>{
  const plan={party:4,source:section.id,digest:section.digest,base:"base",index:0,rows:[
    propose({name:"Giant Crabs",count:2},models),{...propose({name:"Sentry",book:"B",count:1},models),reserve:true},
  ]};
  assert.ok(validatePlan(plan));
  assert.equal(planStatus(plan,"base",section,models).length,0);
  assert.equal(planStatus(plan,"old",section,models).length,1);
  assert.ok(planStatus(plan,"base",{...section,digest:"changed"},models).length);
  assert.ok(planStatus(plan,"base",section,models.slice(0,2)).length);
  assert.ok(planStatus(plan,"base",section,models.map(m=>({...m,stamp:"new"}))).length);
  for(const count of [NaN,0,-1,1.5,65,"2"]) assert.ok(!validatePlan({...plan,rows:[{...plan.rows[0],count}]}));
  const privateCard={key:"k",card:{armorClass:15,notes:"NOTA_PRIVATA"},story:"segreto",portrait:"foto"};
  const snapshot=publicModels([privateCard]);
  assert.deepEqual(snapshot,[{version:1,key:"k",card:{armorClass:15,notes:""},text:null}]);
  assert.equal(privateCard.card.notes,"NOTA_PRIVATA");
});

test("gruppi grandi, taglie pari e dispari rispettano la griglia e gli ingombri, senza sovrapposizioni",()=>{
  const occupied=[{x:0,y:0,cells:3}];
  const sizes=[1,2,4,3,...Array(40).fill(1)];
  const out=placement({x:0,y:0},100,sizes,occupied);
  assert.equal(out.length,sizes.length);
  for (const [i,p] of out.entries()){
    const cells=sizes[i];
    assert.equal(Math.abs(p.x)%100,cells%2===0?50:0);
    assert.equal(Math.abs(p.y)%100,cells%2===0?50:0);
    for(const o of occupied) assert.ok(Math.max(Math.abs(p.x-o.x),Math.abs(p.y-o.y))>=(cells+o.cells)*50);
    occupied.push({...p,cells});
  }
  assert.throws(()=>placement({x:0,y:0},0,[1],[]));
  assert.throws(()=>placement({x:0,y:0},150,Array(65).fill(1),[]));
});

test("pedine già presenti con nomi locali, edizioni o alias differenti danno avvisi senza fondere identità",()=>{
  const m={name:"Watchman",names:["Vedetta"],ref:"Watchman|A"};
  const seen=knownPieces([m],[
    {id:"a",name:"Guardia 1",ref:"watchman|A",visible:false},
    {id:"b",name:"Vedetta",ref:"Watchman|B",visible:true},
    {id:"c",name:"Watchman",ref:"Watchman|A",attitude:"pc"},
    {id:"d",name:"Guardia 3",ref:"Watchman|B",visible:true},
    {id:"e",name:"Vedetta",ref:"",visible:true},
    {id:"f",name:"Vedetta",attitude:"ally",visible:true},
  ]);
  assert.deepEqual(seen.map(p=>[p.id,p.exact]),[["a",true],["b",false],["d",false],["e",false]]);
  const variant={name:"Custode",ref:"sc-1",originRef:"Watchman|A"};
  const [old]=knownPieces([variant],[{id:"g",name:"Guardia 2",ref:"Watchman|B"}]);
  assert.ok(old && !old.exact);
});

test("cambiare colonna mantiene solo modelli e riserve non ambigui e ricalcola il numero",()=>{
  const previous=[{...propose({name:"Giant Crab",count:2},models),reserve:true,size:"medium"},
    {...propose({name:"Sentry",book:"A",count:5},models),book:"",reserve:true},{...propose({name:"Sentry",book:"B",count:2},models),book:""}];
  const rows=reapplyTable(previous,[propose({name:"Giant Crab",count:4},models),propose({name:"Sentry",count:3},models)]);
  assert.equal(rows[0].count,4);
  assert.equal(rows[0].size,"medium");
  assert.equal(rows[0].reserve,true);
  assert.equal(rows[1].key,"");
  assert.equal(rows[1].reserve,false);
  assert.equal(previous[0].count,2);
});
