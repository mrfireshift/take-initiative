import test from "node:test";
import assert from "node:assert/strict";
import {termsOf, validTopics, authoredTopics, mentions, occurrencesOf} from "../src/adventure/topicCore.js";
import {openNotebook,prepareSource} from "../src/adventure/workspace.js";
import {agendaMatches,placeStar,setStar} from "../src/adventure/markers.js";

test("filtro della scaletta · titolo, richiamo, codice esatto prima della citazione, ordine stabile",()=>{
  const state={cards:{}};
  const rows=new Map([["a","B12"],["b","B3"],["c","B1"]].map(([id,code])=>
    [id,{id,code,title:code+". Torre",body:id==="b"?"vai a b1":"",book:{enabled:true}}]));
  for(const id of rows.keys()) setStar(state,id,true);
  state.cards.b.marks=[{label:"Accendi le torce"}];
  const by=term=>agendaMatches({state,rows},term).map(r=>r.id);
  assert.deepEqual(by("b1"),["c","b"]);
  assert.deepEqual(by("torre torce"),["b"]);
  assert.deepEqual(by("torre"),["a","b","c"]);
  assert.deepEqual(by(""),state.order);
});

test("inserimento diretto nella scaletta prima e dopo una voce, anche con una fonte nascosta",()=>{
  const d={cards:{}};
  for (const id of ["a","b","c","d","e"]) setStar(d,id,true);
  placeStar(d,"e","a");
  assert.deepEqual(d.order,["e","a","b","c","d"]);
  placeStar(d,"a","d",true);
  assert.deepEqual(d.order,["e","b","c","d","a"]);
  placeStar(d,"e","e");
  placeStar(d,"e","assente");
  assert.deepEqual(d.order,["e","b","c","d","a"]);
});

const topic={name:"Anna",kind:"person",aliases:["Colibrì","ANNA"],links:[],note:"Questa è soltanto una pista."};

function memory(){
  let rev=0;
  const data=new Map();
  return {
    readVersioned:async()=>structuredClone({rev,entries:[...data]}),
    async compareWrite(expected,changes){
      assert.equal(expected,rev);
      for(const {key,value} of changes) data.set(key,structuredClone(value));
      return {status:"ok",rev:++rev};
    },
  };
}

test("un alias accostato al nome non fonde resoconti diversi o le parole simili",async()=>{
  const ws=await openNotebook(memory());
  await ws.install(await prepareSource("Notte.md","# A1. Capanna\nLa capanna è vuota.\n## Guardiano\n> [!profile] Colibrì\n> Arriva domani."));
  await ws.install(await prepareSource("Alba.md","# A2. Bottega\nAnna è già partita. Anna è stata vista.\n\n> [!lore] Storia\n> La chiave."));
  const [a,b,c]=ws.current;
  assert.deepEqual(termsOf(topic),["colibri","anna"]);
  assert.deepEqual(authoredTopics(ws).map(hit=>hit.kind),["profile","lore"]);
  assert.deepEqual(occurrencesOf(ws,topic).map(hit=>[hit.row.id,hit.index]),[[b.id,0],[c.id,0]]);
  assert.equal(mentions(ws,a,topic),false);
  assert.equal(mentions(ws,c,topic),true);
  await ws.edit(d=>{d.books[1].enabled=false;d.cards[a.id]={note:"Alleata di ANNA."};});
  assert.deepEqual(occurrencesOf(ws,topic).map(hit=>[hit.row.id,hit.kind]),[[b.id,"profile"],[a.id,"note"]]);
  assert.equal(mentions(ws,ws.current[0],topic),true);
  assert.equal(mentions(ws,ws.current[2],topic),false);
});

test("l’indice dei personaggi accetta soltanto collegamenti e nomi validi",()=>{
  const owned=new Set(["a"]);
  assert.ok(validTopics([topic],owned));
  for (const bad of [{kind:"toString"},{aliases:[2]},{aliases:Array(13).fill("a")},{name:"  "},{links:["b"]},
    {links:["a","a"]},{note:"x".repeat(30001)}]) assert.equal(validTopics([{...topic,...bad}],owned),false);
});

test("il suggerimento manuale può indicare una stanza che non menziona il personaggio",async()=>{
  const ws=await openNotebook(memory());
  await ws.install(await prepareSource("Città.txt","A1. Cantina\nUna botte. \n\nA2. Piazza\nUna torre."));
  const linked={...topic,links:[ws.current[1].id]};
  assert.equal(mentions(ws,ws.current[1],linked),true);
  const hits=occurrencesOf(ws,linked);
  assert.deepEqual(hits.map(hit=>[hit.row.id,hit.index,hit.linked]),[[ws.current[1].id,-1,true]]);
});
