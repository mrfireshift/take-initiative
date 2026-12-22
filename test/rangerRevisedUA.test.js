import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getAvailableClassFeatures } from "../src/classFeatureCatalog.js";
import { subclassGrantedSpells } from "../src/subclassSpellsCatalog.js";
import { spellSlotMaximums } from "../src/spellSlotCore.js";

const ua=JSON.parse(readFileSync(new URL("../data/class-features/ranger_revised_database_finale.json",import.meta.url),"utf8"));
const build=(level,name)=>[{classId:"ranger-revised",level,subclassId:"ranger-revised-conclave-"+name}];

test("RR0 · tabella UA p. 2, inclusi livelli senza nuovi incantesimi",()=>{
  const rows=ua.classi[0].progressione_livelli;
  assert.deepEqual(rows.map(r=>r.incantesimi_conosciuti),[0,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11]);
  assert.deepEqual(rows.filter(r=>r.privilegio_sottoclasse).map(r=>r.livello),[3,5,7,11,15]);
  assert.deepEqual(rows.map(r=>Object.values(spellSlotMaximums(build(r.livello,"della-bestia")).slots).join("")),
    ["","2","3","3","42","42","43","43","432","432","433","433","4331","4331","4332","4332","43331","43331","43332","43332"]);
});

test("RR0 · al 5° il catalogo concede il privilegio del conclave, senza Attacco Extra di classe",()=>{
  for (const name of ["della-bestia","del-cacciatore","del-cacciatore-delle-profondita"]) {
    const features=getAvailableClassFeatures(build(5,name)).filter(f=>f.minimumLevel===5);
    assert.deepEqual(features.map(f=>f.id),[build(5,name)[0].subclassId+(name==="della-bestia"?"-attacco-coordinato":"-attacco-extra")]);
  }
});

test("RR0 · Profondità segue la tabella di p. 8, senza sostituire Glifo con Paura",()=>{
  for(const level of [3,5,9,13,15,17]) {
    const spells=subclassGrantedSpells({characterBuild:build(level,"del-cacciatore-delle-profondita")});
    assert.deepEqual(spells.map(s=>s.spellId),["disguise-self","rope-trick","glyph-of-warding","greater-invisibility","seeming"]
      .filter((_,i)=>level>=[3,5,9,13,17][i]));
  }
});
