import test from "node:test";
import assert from "node:assert/strict";
import { openNotebook,prepareSource,search } from "../src/adventure/workspace.js";
import { titleRank } from "../src/adventure/navigation.js";
import { passages } from "../src/adventure/reading.js";

async function setUp() {
  const ws=await openNotebook({
    async readVersioned(){return {rev:0,entries:[]};},
    async compareWrite(rev){return {status:"ok",rev:rev+1};},
  });
  const a=await prepareSource("Directory.md","# Moonrise\nA short list.\n# Forest\nIn the fountain’s cave.");
  const b=await prepareSource("Guide.md","# Appendix B. Moonrise\nThe beginning.\n# S2. Forest\nThe tree.\n# S20. Stair\nNo tree.");
  await ws.installAll([a,b]);
  return ws;
}

test("un capitolo precede l’omonimo del repertorio anche in traduzione. Restano tutti i riscontri",async()=>{
  const ws=await setUp();
  const [list,woods,chapter,forest,stair]=ws.current;
  const index=new Map([[list.id,[{index:-1,text:"Riva d’acqua"}]],
    [chapter.id,[{index:-1,text:"Appendice B · La riva d’acqua"}]]]);
  assert.deepEqual(search(ws,"moonrise").map(s=>s.id),[chapter.id,list.id]);
  assert.deepEqual(search(ws,"riva d'acqua","","",index).map(s=>s.id),[chapter.id,list.id]);
  assert.deepEqual(search(ws,"fountain's"),[woods]);
  assert.deepEqual(search(ws,"S2"),[forest]);
  assert.deepEqual(search(ws,"s20"),[stair]);
  assert.ok(titleRank("capitolo 6 · il paese di aprile","aprile")>titleRank("le feste di aprile","aprile"));
  assert.equal(titleRank("foresta","citta"),0);
  assert.deepEqual(passages("C’è l’acqua", "L'ACQUA"),[{start:4,end:11}]);
  assert.deepEqual(passages("Un po’ d'acqua.", "d’acqua"),[{start:7,end:14}]);
});
