import test from "node:test";
import assert from "node:assert/strict";
import {getAvailableClassFeatures,CLASS_FEATURE_SUBCLASSES} from "../src/classFeatureCatalog.js";
import {subclassGrantedSpells} from "../src/subclassSpellsCatalog.js";
import {getSpellDefinition} from "../src/spells-srd.js";
import {LAND_CHOICE} from "../src/landCircleSpells.js";

const circles=[
  ["della-terra","phb2014",14],["della-luna","phb2014",5],
  ["dei-sogni","xanathar",4],["del-pastore","xanathar",8],
  ["delle-spore","tasha",5],["delle-stelle","tasha",8],["della-fiamma","tasha",4],
];
const build=(circle,level)=>[{classId:"druido",level,subclassId:"druido-circolo-"+circle},
  ...(level<20?[{classId:"guerriero",level:20-level}]:[])];
const landSpells={
  artico:"hold-person spike-growth sleet-storm slow freedom-of-movement ice-storm commune-with-nature cone-of-cold",
  costa:"mirror-image misty-step water-breathing water-walk control-water freedom-of-movement conjure-elemental scrying",
  deserto:"blur silence create-food-and-water protection-from-energy blight hallucinatory-terrain insect-plague wall-of-stone",
  foresta:"barkskin spider-climb call-lightning plant-growth divination freedom-of-movement commune-with-nature tree-stride",
  montagna:"spider-climb spike-growth lightning-bolt meld-into-stone stone-shape stoneskin passwall wall-of-stone",
  palude:"darkness acid-arrow water-walk stinking-cloud freedom-of-movement locate-creature insect-plague scrying",
  prateria:"invisibility pass-without-trace daylight haste divination freedom-of-movement dream insect-plague",
  underdark:"spider-climb web gaseous-form stinking-cloud greater-invisibility stone-shape cloudkill insect-plague",
};
const granted=profile=>subclassGrantedSpells(profile).filter(g=>g.classId==="druido");
const circleSpells={
  "delle-spore":"chill-touch blindness-deafness gentle-repose animate-dead gaseous-form blight confusion cloudkill contagion",
  "della-fiamma":"burning-hands cure-wounds flaming-sphere scorching-ray plant-growth revivify phb2014-aura-di-vita fire-shield flame-strike mass-cure-wounds",
};

test("DR0 · sette circoli del perimetro 2014",()=>{
  assert.deepEqual(CLASS_FEATURE_SUBCLASSES.filter(s=>s.classId==="druido" && ["phb2014","xanathar","tasha"].includes(s.source))
    .map(s=>s.id).sort(),circles.map(([key])=>"druido-circolo-"+key).sort());
});
for(const [key,source,total] of circles) test("DR0 · progressione del circolo "+key+" dal 1° al 20°",()=>{
  for(let level=1;level<=20;level++){
    const characterBuild=build(key,level);
    const rows=getAvailableClassFeatures(characterBuild).filter(f=>f.classId==="druido" && f.subclassId);
    assert.ok(rows.every(f=>f.source===source && f.subclassId==="druido-circolo-"+key && f.minimumLevel<=level));
    if(level===1)assert.equal(rows.length,0);
    if(level===20)assert.equal(rows.length,total);
    if(!circleSpells[key])continue;
    const expected=circleSpells[key].split(" ").map((id,i)=>{
      const index=i+(key==="delle-spore"?1:0);
      return [id,Math.max(2,2*Math.floor(index/2)+1)];
    }).filter(([,threshold])=>threshold<=level);
    const grants=granted({characterBuild});
    assert.deepEqual(grants.map(g=>[g.spellId,g.classLevel]),expected);
    for(const [id,threshold] of expected)
      assert.equal(getSpellDefinition(id).level,id==="chill-touch"?0:Math.ceil(threshold/2));
  }
});
for(const [land,list] of Object.entries(landSpells)) test("DR0 · terreno "+land+" con i soli livelli da Druido",()=>{
  for(let level=1;level<=20;level++){
    const grants=granted({characterBuild:build("della-terra",level),classFeaturesConfigured:true,
      enabledClassFeatureIds:[LAND_CHOICE,LAND_CHOICE+"-"+land]});
    const expected=list.split(" ").map((id,i)=>[id,3+2*Math.floor(i/2)]).filter(([,threshold])=>threshold<=level);
    assert.deepEqual(grants.map(g=>[g.spellId,g.classLevel]),expected);
    for(const [id,threshold] of expected)assert.equal(getSpellDefinition(id).level,Math.ceil(threshold/2));
  }
});
