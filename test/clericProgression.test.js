import test from "node:test";
import assert from "node:assert/strict";
import {getAvailableClassFeatures,CLASS_FEATURE_SUBCLASSES} from "../src/classFeatureCatalog.js";
import {subclassGrantedSpells} from "../src/subclassSpellsCatalog.js";
import {getSpellDefinition} from "../src/spells-srd.js";

// Domain spell pairs are always prepared at cleric levels 1, 3, 5, 7 and 9.
const domains=[
  ["della-conoscenza","phb2014",5,"command identify augury suggestion nondetection speak-with-dead arcane-eye confusion legend-lore scrying"],
  ["della-guerra","phb2014",6,"divine-favor shield-of-faith magic-weapon spiritual-weapon legacy-crusaders-mantle spirit-guardians freedom-of-movement stoneskin flame-strike hold-monster"],
  ["dell-inganno","phb2014",5,"charm-person disguise-self mirror-image pass-without-trace blink dispel-magic dimension-door polymorph dominate-person modify-memory"],
  ["della-luce","phb2014",6,"burning-hands faerie-fire flaming-sphere scorching-ray daylight fireball guardian-of-faith wall-of-fire flame-strike scrying"],
  ["della-natura","phb2014",6,"animal-friendship speak-with-animals barkskin spike-growth plant-growth wind-wall dominate-beast phb2014-rampicante-afferrante insect-plague tree-stride"],
  ["della-tempesta","phb2014",6,"fog-cloud thunderwave gust-of-wind shatter call-lightning sleet-storm control-water ice-storm phb2014-onda-distruttiva insect-plague"],
  ["della-vita","phb2014",6,"bless cure-wounds lesser-restoration spiritual-weapon beacon-of-hope revivify death-ward guardian-of-faith mass-cure-wounds raise-dead"],
  ["della-forgia","xanathar",6,"identify phb2014-punizione-incandescente heat-metal magic-weapon phb2014-arma-elementale protection-from-energy fabricate wall-of-fire animate-objects creation"],
  ["della-tomba","xanathar",6,"bane false-life gentle-repose ray-of-enfeeblement revivify vampiric-touch blight death-ward antilife-shell raise-dead"],
  ["dell-ordine","tasha",6,"command heroism hold-person zone-of-truth mass-healing-word slow compulsion locate-creature commune dominate-person"],
  ["della-pace","tasha",6,"heroism sanctuary aid warding-bond beacon-of-hope sending phb2014-aura-di-purezza resilient-sphere greater-restoration telepathic-bond"],
  ["del-crepuscolo","tasha",7,"faerie-fire sleep moonbeam see-invisibility phb2014-aura-di-vitalita tiny-hut phb2014-aura-di-vita greater-invisibility phb2014-cerchio-di-potere mislead"],
];
const prefix="chierico-dominio-";
test("CH0 · dodici domini dalle tre fonti",()=>{
  assert.deepEqual(CLASS_FEATURE_SUBCLASSES.filter(s=>s.classId==="chierico").map(s=>s.id).sort(),
    domains.map(([domain])=>prefix+domain).sort());
});
for (const [domain,source,total,list] of domains) {
  const subclassId=prefix+domain;
  test("CH0 · livelli e concessioni del dominio "+domain+" con livelli da Guerriero",()=>{
    const spells=list.split(" ");

    for(let level=1;level<=20;level++) {
      const characterBuild=[{classId:"chierico",level,subclassId}];
      if(level<20) characterBuild.push({classId:"guerriero",level:20-level});
      const all=getAvailableClassFeatures(characterBuild).filter(f=>f.classId==="chierico" && f.subclassId);
      const homebrew=all.filter(f=>f.source==="homebrew");
      assert.deepEqual(homebrew.map(f=>[f.id,f.defaultEnabled]),domain==="del-crepuscolo" && level>=2
        ? [[subclassId+"-incanalare-divinita-santuario-homebrew",false]]:[]);
      const rows=all.filter(f=>f.source!=="homebrew");
      assert.ok(rows.every(f=>f.subclassId===subclassId && f.minimumLevel<=level && f.source===source));
      if(level===20) assert.equal(rows.length,total);
      const given=subclassGrantedSpells({characterBuild}).filter(g=>g.classId==="chierico");
      assert.deepEqual(given.filter(g=>getSpellDefinition(g.spellId)?.level===0).map(g=>g.spellId),domain==="della-luce"?["light"]:domain==="della-tomba"?["spare-the-dying"]:[]);
      const grants=given.filter(g=>getSpellDefinition(g.spellId)?.level!==0);
      assert.equal(grants.length,2*Math.min(5,Math.ceil(level/2)));
      for(let i=0;i<grants.length;i+=2) {
        const pair=grants.filter(g=>g.classLevel===i+1).map(g=>g.spellId).sort();
        const expected=spells.slice(i,i+2).sort();
        assert.equal(pair.length,2);
        for(const id of expected) assert.equal(getSpellDefinition(id)?.level,1+i/2,id);
        assert.deepEqual(pair,expected,"Coppia del "+(i+1)+"° livello del dominio "+domain);
      }
    }
  });
}
