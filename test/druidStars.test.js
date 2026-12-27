import test from "node:test";
import assert from "node:assert/strict";
import {druidSpellStatus} from "../src/druidSpells.js";
import {subclassGrantedSpells} from "../src/subclassSpellsCatalog.js";
import {spellbookGroupsForProfile} from "../src/spellbookCatalog.js";
const stars="druido-circolo-delle-stelle";
const mapId=stars+"-carta-celeste";
const ids=["guidance","guiding-bolt"];
const profile=(level,spellIds=[])=>({characterBuild:[{classId:"druido",level,subclassId:stars}],
  abilityModifiers:{wis:3},spellbook:{spellIds}});

test("DR8a · Carta Celeste concede due incantesimi dal 2° livello da Druido",()=>{
  for (let level=1;level<=20;level++) {
    const pc=profile(level);
    if (level<20) pc.characterBuild.push({classId:"guerriero",level:20-level});
    const rows=subclassGrantedSpells(pc).filter(g=>g.classId==="druido");
    assert.deepEqual(rows.map(g=>g.spellId),level<2?[]:ids);
    assert.ok(rows.every(r=>r.classLevel===2 && r.source==="Carta Celeste"));
  }
});

test("DR8a · nessuna duplicazione o preparazione spesa, cambio circolo e disattivazione",()=>{
  for(const manual of [[],ids]) {
    const pc=profile(2,["produce-flame","shillelagh","healing-word",...manual]);
    const spells=()=>spellbookGroupsForProfile(pc).flatMap(g=>g.spells).filter(s=>ids.includes(s.id));
    assert.equal(spells().length,2);
    assert.ok(spells().every(s=>s.granted && s.prepared));
    const status=druidSpellStatus(pc);
    assert.deepEqual([status.cantrips,status.count,status.outside,status.warnings],[2,1,[],[]]);
    assert.ok(!status.choices.includes("guidance"));
    pc.classFeaturesConfigured=true;
    pc.enabledClassFeatureIds=["druido-incantesimi"];
    assert.equal(spells().length,manual.length);
    pc.enabledClassFeatureIds.push(mapId);
    assert.equal(spells().length,2);
    pc.characterBuild[0].subclassId="druido-circolo-della-luna";
    assert.equal(spells().length,manual.length);
  }
});
