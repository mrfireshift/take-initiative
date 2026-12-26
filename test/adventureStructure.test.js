import test from "node:test";
import assert from "node:assert/strict";
import {parseAdventure,sourceFragment} from "../src/adventure/import.js";
import {openNotebook,prepareSource,restoreNotebook} from "../src/adventure/workspace.js";
import {preferences} from "../src/adventure/translationRecords.js";
import {segment} from "../src/adventure/translationCore.js";

const raw=JSON.stringify({data:[
  {type:"section",name:"Volta",page:3,entries:[
    "Eco.",
    {type:"wrapper",wrappeds:[
      {type:"insetReadaloud",entries:["Eco."]},
      "Se aprono il portone, {@area P2|pozzo}.",
      {type:"wrapper",wrappeds:[{type:"insetReadaloud",entries:["Piove."]}]}
    ]},
    {type:"insetReadaloud",entries:["Eco."]},
    {type:"quote",entries:["Sale."],by:"Il marinaio"},
    {type:"gallery",images:[{title:"Il {@b mare}"},{title:"Alba",page:4}]},
    {type:"statblock",tag:"creature",source:"HB",name:"Granchio"}
  ]},
  {type:"section",name:"P2. Pozzo",id:"pozzo",entries:["Sorgente."]}
]});

test("involucri, didascalie, firme e modelli restano nella giusta sezione",()=>{
  const [a,b]=parseAdventure(raw,"json");
  assert.deepEqual(a.blocks.map(b=>b.kind),["story","read","story","read","read","quote","reference","figure","figure","stats"]);
  assert.deepEqual(a.blocks.map(b=>b.text),["Eco.","Eco.","Se aprono il portone, P2.","Piove.","Eco.","Sale.","— Il marinaio","Il mare","Alba","Granchio"]);
  assert.equal(a.blocks[2].refs[0].to,b.native);
  assert.equal(a.blocks[8].page,4);
  assert.deepEqual(a.blocks[9].creatures,[{name:"Granchio",label:"Granchio",book:"HB"}]);
  assert.deepEqual(JSON.parse(sourceFragment(raw,a)),JSON.parse(raw).data[0]);
});

test("la migrazione sposta gli indici anche da altre schede, una sola volta, senza dedurli dal testo",async()=>{
  const data=new Map();
  const memory={async readVersioned(){return {rev:0,entries:[...data]};},async compareWrite(rev,changes){
    for (const {key,value} of changes) data.set(key,structuredClone(value));
    return {status:"ok",rev:rev+1};
  }};
  const ws=await openNotebook(memory);
  const doc=await prepareSource("Porto.json",raw);
  await ws.install(doc);
  const [a,b]=ws.current;
  const digest=a.digest;
  const backup=ws.export();
  const d=backup.state;
  delete d.books[0].editions[0].structure;
  const old={...a,blocks:parseAdventure(raw,"json",{legacy:true})[0].blocks};
  d.cards[a.id]={readings:{[digest+":1"]:{text:"Onde."}}};
  d.cards[b.id]={
    marks:[{base:digest,id:a.id,digest,index:2,label:"Voce"}],
    inserts:[{base:digest,story:b.id,edition:digest,after:0,id:a.id,digest,index:1,cue:"Risuona"}],
    plan:{source:a.id,base:digest,digest,index:3,rows:[],party:3}
  };
  d.translation={prefs:preferences,entries:[{...segment(old,1,preferences).ref,edited:true,text:"Rombo."}]};
  data.clear();
  const next=await openNotebook(memory);
  await restoreNotebook(next,backup);
  for(const actual of [next,await openNotebook(memory)]){
    assert.equal(actual.state.books[0].editions[0].structure,2);
    assert.deepEqual(actual.state.cards[a.id].readings,{[digest+":4"]:{text:"Onde."}});
    assert.equal(actual.state.translation.entries[0].index,4);
    const c=actual.state.cards[b.id];
    assert.equal(c.marks[0].index,5);
    assert.equal(c.inserts[0].index,4);
    assert.equal(c.inserts[0].after,0);
    assert.equal(c.plan.index,9);
    assert.equal(actual.original(digest),raw);
  }
  assert.equal(d.books[0].editions[0].structure,undefined);
  d.cards[b.id].marks[0].index=8;
  data.clear();
  await assert.rejects(restoreNotebook(await openNotebook(memory),backup),/brano mancante/);
  assert.equal(data.size,0);
});

test("un riquadro incompleto non trascina istruzioni riservate nella voce",()=>{
  const md=['# Rada','<div class="description">','<p>Acqua.</p>','','Solo GM. Ronda.','',
    '<div class="description">','<p>Vento.</p>','</div>','> [!info] Appunti','> > [!lore]+ I fari','> > Due.',
    '<div class="statblock">','<table><tr>','<th>FOR</th>','<th>DES</th>','</tr><tr>',
    '<td>12 (+1)</td>','<td>16 (+3)</td></tr></table>','</div>'].join("\n");
  const [a]=parseAdventure(md,"md");
  assert.deepEqual(a.blocks.filter(b=>b.kind==="read").map(b=>b.text),["Acqua.","Vento."]);
  assert.equal(a.blocks[1].kind,"secret");
  assert.match(a.blocks[3].text,/• I fari\nDue/);
  assert.match(a.blocks[4].text,/\| FOR \| DES \|\n\| 12 \(\+1\) \| 16 \(\+3\) \|/);
  assert.doesNotMatch(a.blocks[4].text,/<\/?t[adrh]/);
  const [old]=parseAdventure(md,"md",{legacy:true});
  assert.equal(old.blocks[0].kind,"aside");
  const [letter]=parseAdventure('<div class="description">\nUna lettera\n<div style="height:3px"></div>\n<strong>Firmata</strong>\n</div>',"md");
  assert.deepEqual(letter.blocks.map(b=>[b.kind,b.text]),[["read","Una lettera\n\nFirmata"]]);
});
