import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { createSheetSearch } from "../src/sheetSearch.js";
import { linkedRecord } from "../src/linkedMonsterModel.js";
mock.module("@owlbear-rodeo/sdk", { exports: {
  default: { onReady() {} }, buildLabel() {}, buildText() {}, buildImage() {}, buildPath() {}, buildShape() {}, Command: class {},
} });
const guard = {name:"Città",source:"MM",ac:[16],hp:{average:23},size:["M"],type:"humanoid"};
test("SC-05 · ultima voce, libro derivato e fonte duplicata",async()=>{
  let reads = 0, modern = false;
  const custom = linkedRecord({name:"Città",key:"città|mm",originRef:"Città|MM",card:{armorClass:18,monster:{source:"5etools"}}});
  const pool = [guard,{...guard,source:"XMM"},{name:"Derivato",source:"HB",_copy:{name:"Città",source:"MM"}},
    {name:"Orfano",source:"HB",_copy:{name:"Assente",source:"SC"}},
    ...Array.from({length:4996},(_,i)=>({...guard,name:"Voce "+String(i).padStart(4,"0")})),{...guard,name:"ZZ Ultima"}];
  const api = createSheetSearch({loadModels:async()=>[custom],loadBooks:async()=>{reads++;return [pool];},
    allow2024:()=>modern, resolveModel:async()=>({...custom,version:custom.sheetVersion})});
  const first = await api.searchSheets("",null,80);
  assert.equal(first.total,5001);
  assert.equal(first.rows.length,80);
  assert.equal(first.rows[0].card,undefined);
  assert.notEqual((await api.searchSheets("",first.next,80)).rows[0].key,first.rows[79].key);
  assert.equal((await api.searchSheets("ultima",null,80)).total,1);
  const matches = (await api.searchSheets("citta mm")).rows;
  assert.equal(new Set(matches.map(x=>x.key)).size,2);
  assert.equal((await api.resolveHit(matches.find(hit=>hit.source==="model"))).card.armorClass,18);
  const derived = (await api.searchSheets("Derivato")).rows[0];
  const row = await api.resolveHit(derived);
  assert.equal(row.card.armorClass,16);
  assert.equal(row.text.data.name,"Derivato");
  await assert.rejects(api.resolveHit((await api.searchSheets("Orfano")).rows[0]),/SC/);
  assert.equal(reads,1);
  modern = true;
  assert.equal((await api.searchSheets("Città")).total,3);
  assert.equal(await api.resolveHit(derived),null);
  api.invalidate();
  assert.equal(await api.resolveHit(matches[0]),null);
  await assert.rejects(api.searchSheets("",first.next),/scadut/i);
});
test("SC-05 · la risposta tardiva non ripristina il vecchio indice",async()=>{
  const delayed = Promise.withResolvers();
  let first = true;
  const api = createSheetSearch({loadModels:async()=>[],loadBooks:()=>{
    if (!first) return Promise.resolve([]);
    first = false;
    return delayed.promise;
  }});
  const loading = api.searchSheets("");
  api.invalidate();
  delayed.resolve([[guard]]);
  assert.equal((await loading).total,0);
  assert.equal((await api.searchSheets("")).total,0);
});
