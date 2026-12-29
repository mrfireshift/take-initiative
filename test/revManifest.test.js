import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { revisionScores } from "../src/revisionScores.js";
import { dynamicSpellDirections, directed, directionFor } from "../src/spellDirection.js";
import { catalog, preview } from "../src/studioDirection.js";
import { getMatchedSpellVisualDefinition } from "../src/embersMatchedVisualCore.js";
import { revMedia } from "../src/revMedia.js";

// VFX-46/1 approved export, December 29. Each row is the union of the
// approved scenes for that spell, including deliberate reuse across spells.
const references = {
  "xanathar-alba": ["B", "daybreak-B sunfall-B"],
  "phb2014-arma-elementale": ["A", "acid-A acid-cut-A cold-A cold-cut-A fire-A fire-cut-A sound-A sound-cut-A volt-A volt-cut-A"],
  "xanathar-arma-sacra": ["A", "brand-hit-A grace-A holy-A holy-cut-A nova-A veil-A"],
  "phb2014-aura-di-purezza": ["R", "rill-R"],
  "phb2014-aura-di-vitalita": ["H", "pollen-H recover-H vitalfield-H"],
  "feather-fall": ["R", "pinion-R settle-R"],
  "circle-of-death": ["C", "circle-C"],
  "xanathar-collera-della-natura": ["A", "bough-A oak-A scrub-A shale-A snare-A"],
  "counterspell": ["R", "001-deny-A unweave-R"],
  "xanathar-controllare-venti": ["A", "drift-A rise-A sink-A"],
  "spike-growth": ["A", "scrub-A spines-A step-A"],
  "plant-growth": ["A", "thicket-A"],
  "xanathar-debilitazione": ["A", "draw-A leech-A mend-A probe-A"],
  "xanathar-drago-illusorio": ["R", "drake-C old-acid-A old-cold-A old-fire-A old-lightning-A old-necrotic-A old-poison-A old-unweave-C old-veil-C"],
  "tasha-evoca-bestia-dombra": ["A", "birth-A claw-A depart-A howl-A"],
  "phb2014-fame-di-hadar": ["A", "etch-A gulf-A rime-A"],
  "xanathar-guardiano-della-natura": ["B+A", "beast-B crown-A roots-A"],
  "mirror-image": ["R", "old-break-A old-silver-A old-split-A"],
  "xanathar-lama-dombra": ["A", "cut-A fade-A hurl-A sting-A weave-A"],
  "xanathar-maelstrom": ["C", "mael-C"],
  "xanathar-muro-di-luce": ["B", "curtain-B lance-B strike-B"],
  "wall-of-stone": ["A", "gap-A ridge0-A ridge1-A ridge2-A ridge3-A ridge4-A"],
  "wall-of-thorns": ["A", "hedge-A step-A torus-A"],
  "stinking-cloud": ["A", "foul-A"],
  "xanathar-ombra-di-moil": ["A", "lash-A pyre-A wound-A"],
  "phb2014-onda-distruttiva": ["A", "dawn-A dusk-A heave-A quake-A"],
  "xanathar-orrido-avvizzimento-di-abi-dalzim": ["C", "waterloss-C wilt-C"],
  "xanathar-oscurita-della-follia": ["A", "clamour-A delirium-A"],
  "xanathar-ossa-della-terra": ["A", "spire-A spire1-A spire2-A talus-A"],
  "longstrider": ["R", ""],
  "barkskin": ["C", "bark-C"],
  "foresight": ["A", "future-A"],
  "phb2014-punizione-accecante": ["A", "blind-A blind-cut-A blind-hit-A veil-A"],
  "phb2014-raffica-di-spine": ["A", "bud-A hail-A"],
  "phb2014-rampicante-afferrante": ["A", "glance-A stock-A tendril-A"],
  "shillelagh": ["A", "wood-A wood-cut-A"],
  "resistance": ["R", "brace-R guard-R"],
  "earthquake": ["A", "after-A chasm-A fault-A"],
};

test("Every approved scene has its selected films, in game and in the development catalogue", () => {
  const actors = ["mage","subject"].map((id,i)=>({id,center:{x:200+i*600,y:300},diameter:150}));
  assert.equal(revisionScores.length, 37);
  assert.equal(Object.keys(revMedia).length, 114);
  for (const [id, [variant, names]] of Object.entries(references)) {
    const score = directionFor(id);
    assert.ok(score, id);
    assert.equal(score.variant, variant, id);
    if (id === "longstrider") {
      assert.ok(dynamicSpellDirections.includes(score) && score.dynamic);
      assert.deepEqual(score.phases, []);
      continue;
    }
    const def = getMatchedSpellVisualDefinition(id);
    assert.ok(def && catalog.some(c=>c.id===id),id);
    const used = [...def.visuals, ...def.endVisuals].map(v=>directed.effects[v.effectId].asset);
    assert.deepEqual(new Set(used), new Set(names.split(" ").map(n=>"/vfx/s-rev-"+n+".webm")),id);
    for(const phase of score.phases) {
      const media = revMedia[phase.clip];
      const geometry = directed.effects[phase.id].variants[0];
      assert.deepEqual([geometry.width,geometry.height,phase.frames,phase.dpi],
        [media.width,media.side,media.frames,media.dpi], phase.clip);
    }
    const shown = preview({id,actors,dpi:150,selected:score.selfOnly||score.pointOnly?[]:["subject"],slot:score.level});
    assert.ok(shown.length && shown.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y)),id);
  }
  for(const key of Object.keys(revMedia)){
    const header=readFileSync(new URL("../public/vfx/"+key+".webm",import.meta.url)).subarray(0,2048);
    assert.ok(header.includes(Buffer.from("V_VP9")),key);
  }
});
