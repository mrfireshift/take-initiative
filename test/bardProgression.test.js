import test from "node:test";
import assert from "node:assert/strict";
import {getAvailableClassFeatures, CLASS_FEATURE_CATALOG} from "../src/classFeatureCatalog.js";

// The imported rows include parent entries and the options one chooses among them.
// New local options must not be used to fill a missing imported level.
const colleges=[
  ["della-sapienza","phb2014",2,1,1],
  ["del-valore","phb2014",2,1,1],
  ["dell-incanto","xanathar",2,1,1],
  ["delle-spade","xanathar",8,1,1],
  ["dei-sussurri","xanathar",2,1,1],
  ["dell-eloquenza","tasha",2,2,1],
  ["della-creazione","tasha",2,1,1],
];

for(const [college,source,third,sixth,last] of colleges) {
  const subclassId="bardo-collegio-"+college;
  const rows=CLASS_FEATURE_CATALOG.features.filter(f=>f.classId==="bardo" && f.subclassId===subclassId);
  test("BD0 · accesso al Collegio "+college+" in venti profili multiclasse",()=>{
    assert.ok(rows.every(f=>f.source===source));
    assert.deepEqual([3,6,14].map(l=>rows.filter(f=>f.minimumLevel===l).length),[third,sixth,last]);
    for(let level=1;level<=20;level++){
      const build=[{classId:"bardo",subclassId,level}];
      if(level<20) build.push({classId:"guerriero",level:20-level});
      const available=getAvailableClassFeatures(build).filter(f=>f.classId==="bardo" && f.subclassId);
      assert.ok(available.every(f=>f.subclassId===subclassId && f.minimumLevel<=level));
      assert.deepEqual(available.filter(f=>rows.some(row=>row.id===f.id)).map(f=>f.id).sort(),
        rows.filter(f=>f.minimumLevel<=level).map(f=>f.id).sort(),"livello da Bardo "+level);
    }
  });
}
