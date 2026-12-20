import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CLASS_FEATURES, CLASS_FEATURE_RESOURCE_POOL_BY_ID as pools } from "../src/classFeatureCatalog.js";
import { resolveClassFeatureResourceMaximum } from "../src/classFeatureCore.js";
import { subclassSuggestedSpells, subclassGrantedSpells } from "../src/subclassSpellsCatalog.js";
import { invocationRequirement } from "../src/classChoiceCore.js";

const expected = readFileSync(new URL("../docs/classi-2014/Audit-Warlock-espansioni.md",import.meta.url),"utf8")
  .split(/\r?\n/).filter(line => /^\| [XT] \|/.test(line)).map(line => line.split("|").slice(1,-1).map(s=>s.trim()));

test("W10 · registro completo, livello di classe, requisiti, costi e recuperi", () => {
  const relevant = CLASS_FEATURES.filter(f => f.classId==="warlock" && ["xanathar","tasha"].includes(f.source));
  const seen = new Set();
  for (const [source,group,level,name,requirement,cost,scope] of expected) {
    const subclass = ["supplica","opzione"].includes(group) ? "" : "warlock-" + group;
    const f = relevant.find(x => x.name===name && x.subclassId===subclass);
    assert.ok(f && !seen.has(f.id),name);
    seen.add(f.id);
    assert.equal(f.source,source==="X" ? "xanathar" : "tasha",name);
    assert.equal(f.minimumLevel,Number(level),name);
    assert.ok(scope?.length>8,name);
    assert.equal(f.id.startsWith("warlock-suppliche-occulte-"),group==="supplica",name);
    if (group==="supplica") {
      assert.equal(invocationRequirement(f.id,new Set(),new Set()) || "—",requirement,name);
    }
    const [charge] = f.resourceCosts;
    assert.equal(f.resourceCosts.length,cost==="—" ? 0 : 1,name);
    if (charge) {
      assert.equal(charge.amount,1,name);
      const pool = pools.get(charge.poolId);
      const maximum = resolveClassFeatureResourceMaximum(pool,[{classId:"warlock",level:12},{classId:"mago",level:1}]).maximum;
      const [capacity,rest] = cost.split("/");
      assert.equal(maximum,({BC:5,L:13,1:1})[capacity],name);
      assert.ok(pool.refresh.some(r=>r.event===({RB:"riposo_breve",RL:"riposo_lungo"})[rest]),name);
    }
  }
  assert.equal(expected.filter(r=>r[0]==="X" && r[1]==="supplica").length,14);
  assert.equal(expected.filter(r=>r[0]==="T" && r[1]==="supplica").length,8);
  assert.deepEqual(seen,new Set(relevant.map(f=>f.id)));
});

const lists = {
  "il-celestiale":"cure-wounds guiding-bolt flaming-sphere lesser-restoration daylight revivify guardian-of-faith wall-of-fire flame-strike greater-restoration",
  "la-lama-del-sortilegio":"shield phb2014-punizione-collerica blur branding-smite blink phb2014-arma-elementale phantasmal-killer phb2014-punizione-demoralizzante phb2014-punizione-esiliante cone-of-cold",
  "l-insondabile":"create-or-destroy-water thunderwave gust-of-wind silence lightning-bolt sleet-storm control-water tasha-evoca-elementale cone-of-cold arcane-hand",
};
const kinds = {
  dao:"sanctuary spike-growth meld-into-stone stone-shape wall-of-stone",
  djinni:"thunderwave gust-of-wind wind-wall greater-invisibility seeming",
  efreeti:"burning-hands scorching-ray fireball fire-shield flame-strike",
  marid:"fog-cloud blur sleet-storm control-water cone-of-cold",
};
const common = "detect-evil-and-good phb2014-allucinazione-di-forza create-food-and-water phantasmal-killer creation".split(" ");
for (const [key,list] of Object.entries({...lists,...kinds})) {
  test("W10 · lista espansa senza magie apprese automaticamente · " + key, () => {
    const subclassId = "warlock-" + (kinds[key] ? "il-genio" : key);
    const spells = list.split(" ");
    for (let level=1;level<=20;level++) {
      const card = {characterBuild:[{classId:"warlock",subclassId,level}],classFeaturesConfigured:true,
        enabledClassFeatureIds:kinds[key] ? [subclassId+"-lista-degli-incantesimi-espansa-"+key] : []};
      const count = Math.min(5,Math.ceil(level/2));
      const ids = kinds[key] ? [...spells.slice(0,count),...common.slice(0,count),...(level>=17?["wish"]:[])] : spells.slice(0,2*count);
      assert.deepEqual(subclassSuggestedSpells(card).map(s=>s.spellId).sort(),ids.sort(),key+" "+level);
      if (key==="l-insondabile" && level>=7) {
        assert.equal(subclassSuggestedSpells(card).find(s=>s.spellId==="tasha-evoca-elementale").restriction,"solo acqua");
      }
      assert.deepEqual(subclassGrantedSpells(card),[]);
    }
  });
}
