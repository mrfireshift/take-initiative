import test from "node:test";
import assert from "node:assert/strict";
import {auditClass} from "../scripts/audit-class2014.mjs";
import {CLASS_FEATURE_SUBCLASSES, getAvailableClassFeatures, getClassFeatureResourcePool} from "../src/classFeatureCatalog.js";
import {resolveClassFeatureResourceMaximum} from "../src/classFeatureCore.js";

const sources=["phb2014","xanathar","tasha"];
const schools=CLASS_FEATURE_SUBCLASSES.filter(s=>s.classId==="mago" && sources.includes(s.source));
const build=(subclassId,level)=>[{classId:"mago",subclassId,level},...(level<20?[{classId:"guerriero",level:20-level}]:[])];

test("MG0 · le undici tradizioni del Mago corrispondono alle tre fonti",async()=>{
  const report=await auditClass("mago");
  assert.deepEqual(report.sources.map(r=>[r.source,r.imported,r.subclasses]),[
    ["phb2014",46,8],["xanathar",5,1],["tasha",10,2]]);
  assert.equal(report.profiles,220);
  assert.deepEqual(schools.map(s=>s.id).sort(),[
    "canto-della-lama","magia-della-guerra","ordine-degli-scribi",
    ...["abiurazione","ammaliamento","divinazione","evocazione","illusione","invocazione","negromanzia","trasmutazione"]
      .map(s=>"scuola-di-"+s)
  ].map(s=>"mago-"+s).sort());
  for(const school of schools){
    const records=report.rows.filter(f=>f.subclass===school.id);
    assert.deepEqual(records.map(f=>f.level).sort((a,b)=>a-b),[2,2,6,10,14]);
    for(let level=1;level<=20;level++){
      const offered=getAvailableClassFeatures(build(school.id,level)).filter(f=>f.classId==="mago" && f.subclassId);
      assert.deepEqual(offered.map(f=>f.id).sort(),records.filter(f=>f.level<=level).map(f=>f.id).sort(),school.id+" livello "+level);
    }
  }
});

test("MG10 · fonti, opzioni e valutazioni distinte per tutte le tradizioni del Mago",async()=>{
  const report=await auditClass("mago");
  assert.deepEqual(report.problems,[]);
  assert.equal(report.rows.length,63);
  assert.deepEqual(report.sources.map(source=>[source.source,source.catalog]),[["phb2014",46],["xanathar",5],["tasha",12]]);
  assert.deepEqual(report.sources.flatMap(source=>source.additional).sort(),["mago-formule-per-trucchetti","mago-incantesimi-aggiuntivi"]);
  for (const row of report.rows) {
    assert.ok(["Meccanica","Scelta","Ausilio"].includes(row.coverage),row.id);
    assert.ok(row.files.length>0 && row.notes.trim(),row.id);
  }
  for(const id of ["mago-ordine-degli-scribi-calamo-incantato","mago-canto-della-lama-arte-della-guerra-e-del-canto"])
    assert.equal(report.rows.find(r=>r.id===id).coverage,"Ausilio");
});

test("MG0 · il livello di classe determina Portento, Maestria e Incantesimi Personali",()=>{
  const diviner="mago-scuola-di-divinazione";
  const pool=getClassFeatureResourcePool("mago-portento-dadi");
  for(let level=1;level<=20;level++){
    const profile=build(diviner,level);
    const ids=getAvailableClassFeatures(profile).map(f=>f.id);
    assert.equal(ids.includes("mago-scuola-di-divinazione-portento"),level>=2);
    assert.equal(ids.includes("mago-scuola-di-divinazione-portento-superiore"),level>=14);
    if(level>=2)assert.equal(resolveClassFeatureResourceMaximum(pool,profile).maximum,level>=14?3:2);
    assert.equal(ids.includes("mago-maestria-negli-incantesimi"),level>=18);
    assert.equal(ids.includes("mago-incantesimi-personali"),level===20);
  }
});
