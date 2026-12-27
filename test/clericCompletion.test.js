import test from "node:test";
import assert from "node:assert/strict";
import {cleanup} from "../test-support/sharedHpHarness.js";
import {auditClass} from "../scripts/audit-class2014.mjs";
import {getEnabledClassFeatures,CLASS_FEATURES,CLASS_FEATURE_SUBCLASSES} from "../src/classFeatureCatalog.js";
import {optionalClericFeatures,TABLE_SANCTUARY,SANCTUARY} from "../src/clericOptions.js";
const {sanitizeInitiativeCard,mergeInitiativeCardFields}=await import("../src/initiativeCards.js");
test.after(cleanup);

test("CH10 · i domini di Xanathar e Tasha hanno una descrizione anche senza i pacchetti",()=>{
  const rows=CLASS_FEATURES.filter(f=>f.classId==="chierico" && ["xanathar","tasha"].includes(f.source));
  assert.deepEqual(rows.filter(f=>!f.description?.trim()).map(f=>f.id),[]);
  assert.match(rows.find(f=>f.id==="chierico-dominio-del-crepuscolo-colpo-divino").description,/radiosi/);
});

test("CH10 · i dodici domini e le quattro opzioni hanno riscontri nei 240 profili, senza la variante privata",async()=>{
  const report=await auditClass("chierico");
  assert.deepEqual(report.problems,[]);
  assert.equal(report.profiles,240);
  assert.deepEqual(report.sources.map(s=>[s.imported,s.catalog,s.subclasses,s.additional.length]),[
    [47,47,7,0],[12,12,2,0],[19,23,3,4]]);
  assert.deepEqual(report.sources.map(s=>s.coverage),[
    {Meccanica:39,Scelta:2,Ausilio:6},{Meccanica:11,Ausilio:1},{Meccanica:18,Scelta:2,Ausilio:3}]);
  assert.deepEqual([...report.sources[2].additional].sort(),optionalClericFeatures.map(f=>f.id).sort());
  assert.ok(!report.rows.some(f=>f.id===TABLE_SANCTUARY));
});

test("CH10 · importazione, cambi di dominio, riduzione di livello e multiclasse",()=>{
  const domains=CLASS_FEATURE_SUBCLASSES.filter(s=>s.classId==="chierico" && ["phb2014","xanathar","tasha"].includes(s.source));
  const build=(subclassId,level=17)=>[{classId:"chierico",subclassId,level},{classId:"guerriero",level:20-level}];
  const features=card=>getEnabledClassFeatures(card).filter(f=>f.classId==="chierico");
  const imported=sanitizeInitiativeCard(JSON.parse(JSON.stringify({characterBuild:build(domains[0].id),abilityModifiers:{wis:3}})));
  let card=imported;
  for (const domain of [...domains.slice(1),domains[0]]) {
    card=mergeInitiativeCardFields(card,{characterBuild:build(domain.id)});
    const enabled=features(card);
    assert.ok(enabled.some(f=>f.subclassId===domain.id && f.minimumLevel===17));
    assert.ok(enabled.every(f=>!f.subclassId || f.subclassId===domain.id));
    assert.ok(!enabled.some(f=>f.id===TABLE_SANCTUARY || optionalClericFeatures.some(o=>o.id===f.id)));
    assert.equal(enabled.some(f=>f.id===SANCTUARY),domain.id==="chierico-dominio-del-crepuscolo");
    const low=mergeInitiativeCardFields(card,{characterBuild:build(domain.id,1)});
    assert.ok(features(low).every(f=>f.minimumLevel===1));
  }
  assert.deepEqual(features(card).map(f=>f.id),features(imported).map(f=>f.id));
});
