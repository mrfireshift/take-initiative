import test from "node:test";
import assert from "node:assert/strict";
import {getClassFeatureResourcePool} from "../src/classFeatureCatalog.js";
import {resolveClassFeatureResourceMaximum,planClassFeatureResourceReset} from "../src/classFeatureCore.js";
import {TRANCE,CAVALCADE,IMPLOSION,WIND_SOUL} from "../src/sorcererOptions.js";
import {UNBREAKABLE} from "../src/bardSongs.js";
import {WHISPER_MANTLE} from "../src/bardWhispers.js";

for (const [id,minimum] of [[TRANCE,14],[CAVALCADE,18],[IMPLOSION,18],[WIND_SOUL,18],[UNBREAKABLE,14],[WHISPER_MANTLE,6]]) {
  test("Riserva a uso singolo fino al 20° · "+id,()=>{
    const pool=getClassFeatureResourcePool(id+"-usi");
    assert.ok(pool);
    const build=level=>[{classId:pool.capacity.class_id,level}];
    assert.equal(resolveClassFeatureResourceMaximum(pool,build(minimum-1)).maximum,null);
    for(let level=minimum;level<=20;level++){
      const cap=resolveClassFeatureResourceMaximum(pool,build(level));
      assert.equal(cap.maximum,1,"livello "+level);
      const reset=planClassFeatureResourceReset({resources:{[pool.id]:{current:0}}},new Map([[pool.id,pool]]),build(level),[pool.id]);
      assert.equal(reset.state.resources[pool.id].current,1);
    }
  });
}
