import test from "node:test";
import assert from "node:assert/strict";
import { subclassGrantedSpells } from "../src/subclassSpellsCatalog.js";
import { spellbookGroupsForProfile, spellbookPreparation } from "../src/spellbookCatalog.js";
import { getSpellDefinition } from "../src/spells-srd.js";

const subclassId = "druido-circolo-della-terra";
const prefix = subclassId + "-incantesimi-del-circolo";
const make = (name, level) => ({
  characterBuild: [{classId: "druido", subclassId, level}],
  classFeaturesConfigured: true, enabledClassFeatureIds: [prefix, prefix + "-" + name],
  abilityModifiers: {wis: 3},
});
const spells = p => subclassGrantedSpells(p).map(x => x.spellId);
test("C2: gli otto terreni danno due incantesimi per soglia, anche dopo la nona", () => {
  for (const [region, first] of Object.entries({
    artico: "hold-person", costa: "mirror-image", foresta: "barkskin", deserto: "blur",
    montagna: "spider-climb", palude: "darkness", prateria: "invisibility", underdark: "spider-climb",
  })) {
    for (const [level, count] of [[2,0],[3,2],[4,2],[5,4],[7,6],[9,8],[20,8]]) {
      const ids = spells(make(region, level));
      assert.equal(new Set(ids).size, count, region + " " + level);
      if (count) assert.ok(ids.includes(first));
      ids.forEach((id, i) => assert.equal(getSpellDefinition(id).level, 2 + Math.floor(i / 2), id));
    }
  }
});
test("C2: cambiare terreno preserva le preparazioni manuali e non duplica il libro", () => {
  const spellbook = {spellIds:["hold-person", "cure-wounds"], unpreparedIds:["hold-person"]};
  const arctic = {...make("artico",3), spellbook};
  const coast = {...make("costa",3), spellbook};
  const hold = p => spellbookGroupsForProfile(p).flatMap(g => g.spells).filter(s=>s.id==="hold-person");
  assert.deepEqual(hold(arctic).map(s=>s.prepared),[true]);
  assert.equal(spellbookPreparation(arctic).prepared,1);
  assert.deepEqual(hold(coast).map(s=>s.prepared),[false]);
  assert.deepEqual(spells(coast), ["mirror-image","misty-step"]);
  assert.deepEqual(spellbook.unpreparedIds,["hold-person"]);
  assert.deepEqual(spells({...arctic, enabledClassFeatureIds:[]}),[]);
  assert.deepEqual(spells({...arctic,characterBuild:[{classId:"druido",subclassId:"druido-circolo-della-luna",level:9}]}),[]);
});
