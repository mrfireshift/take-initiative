import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { getClassFeatureDefinition } from "../src/classFeatureCatalog.js";
import { WILD_SURGE } from "../src/barbarianWild.js";

const source=readFileSync(new URL("../src/initiative-card-modal.js",import.meta.url),"utf8");
const helper=source.slice(source.indexOf("async function directChoiceRoll("),source.indexOf("// A rolled outcome still empty"));

test("BA10b · il d12 di Impeto è richiesto anche dall’azione rapida, mai per una variante ordinaria",async()=>{
  const requests=[];
  const resolve=runInNewContext(helper+"\ndirectChoiceRoll",{
    item:{id:"b"},
    promptAutoChoiceDieValues:async(choices,targets)=>{
      requests.push([Object.entries(choices),Array.from(targets)]);
      return choices[WILD_SURGE]==="1" ? {[WILD_SURGE]:7} : {};
    },
  });
  const surge=getClassFeatureDefinition(WILD_SURGE);
  const variant=getClassFeatureDefinition("ranger-viandante-fatato-scambio-seducente");
  assert.ok(variant);
  assert.deepEqual({...await resolve(variant,"spaventato")},{});
  assert.deepEqual({...await resolve(surge,"")},{});
  assert.equal(requests.length,0);
  assert.deepEqual({...await resolve(surge,"1")},{value:7});
  assert.deepEqual(requests,[[[[WILD_SURGE,"1"]],["b"]]]);
  assert.deepEqual({...await resolve(surge,"6")},{});
  assert.equal(source.match(/await directChoiceRoll\(feature,/g)?.length,2);
});
