import test from "node:test";
import assert from "node:assert/strict";
import {subclassGrantedSpells} from "../src/subclassSpellsCatalog.js";
import {LAND_CHOICE} from "../src/landCircleSpells.js";
import base from "../src/spell-reference-it.json" with {type:"json"};
import {spellbookSpellDetails} from "../src/spellbookCatalog.js";
import {beastSpells,wildCastBlock} from "../src/druidCasting.js";
import {druidSpells} from "../src/druidSpells.js";
import {extraDruidSpells,EXTRA_DRUID} from "../src/druidOptions.js";
import {spellGrantedActionsForItem} from "../src/spellGrantedActionsCore.js";
import {pcAttackPickerEntries} from "../src/pcAttackPickerCore.js";

const key="com.thebigpicture.initiative/meta";
function shaped(level,kind="wild-shape") {
  const form={name:"Wolf",type:"beast",size:"medium",cr:"1/4",armorClass:13,hp:18,hpMax:18,
    actions:[{id:"bite",label:"Morso",kind:"attack",range:"melee",components:[{type:"piercing",formula:"1d6"}]}]};
  return {initiativeCard:{characterBuild:[{classId:"druido",level}],spellbook:{spellIds:["guidance","goodberry","cure-wounds","revivify","fire-bolt"]}},
    conditions:{instances:[{id:"ws",active:true,mechanics:{transformation:{kind,form}}}]}};
}
const ids=(meta,activeSpellIds=[])=>pcAttackPickerEntries(meta.initiativeCard,{
  grantedActions:spellGrantedActionsForItem({metadata:{[key]:meta}}),activeSpellIds,
}).map(e=>e.spellId).filter(Boolean);
test("DR2a · in entrambe le forme solo lanci da Druido e componenti ammesse, anche su conferma tardiva",()=>{
  for(const kind of ["wild-shape","elemental-wild-shape"]){
    for(const level of [17,18,19,20]){
      const meta=shaped(level,kind);
      const offered=ids(meta);
      for(const id of meta.initiativeCard.spellbook.spellIds){
        const valid=(id==="guidance" || id==="cure-wounds") && level>=18 || id==="goodberry" && level===20;
        assert.equal(offered.includes(id),valid,id+" · "+level);
        assert.equal(!wildCastBlock(meta,id),valid,id+" · "+level);
      }
      meta.conditions.instances[0].active=false;
      assert.equal(wildCastBlock(meta,"revivify"),"");
    }
  }
  assert.equal(wildCastBlock(shaped(17,"shapechange"),"fire-bolt"),"");
});
test("DR2a · origine esplicita, concessioni di circolo e capacità disattivate",()=>{
  const meta=shaped(18),pc=meta.initiativeCard;
  pc.characterBuild[0].subclassId="druido-circolo-della-fiamma";
  pc.characterBuild.push({classId:"chierico",level:2});
  pc.spellbook.classBySpell={guidance:"chierico"};
  assert.ok(!ids(meta).includes("guidance"));
  assert.ok(ids(meta).includes("burning-hands"));
  assert.ok(!ids(meta).includes("revivify"));
  pc.classFeaturesConfigured=true;
  pc.enabledClassFeatureIds=["druido-incantesimi"];
  assert.equal(ids(meta).length,0);
  assert.match(wildCastBlock(meta,"guidance"),/Forma Selvatica/);
});
test("DR2a · i materiali del libro coincidono con i riferimenti, anche senza il pacchetto privato",()=>{
  const book={classFeaturesConfigured:true,enabledClassFeatureIds:["druido-incantesimi","druido-incantesimi-bestiali","druido-arcidruido",EXTRA_DRUID]};
  const beast=beastSpells(book,18),arch=beastSpells(book,20);
  const ref=new Map(Object.values(base.spells).map(x=>[x.id,x]));
  for(const id of [...druidSpells,...extraDruidSpells]){
    const components=ref.get(id)?.components || spellbookSpellDetails(id)?.components;
    assert.ok(components,id);
    const material=/\bM\b/i.test(components);
    assert.equal(!!beast(id),material,id);
    assert.equal(!!arch(id),material && /\bmo\b|\bmp\b|\bma\b|consum|valore|\bgp\b/i.test(components),id);
  }
  for(const circle of ["della-fiamma","delle-spore","della-terra"]){
    for(const terrain of circle==="della-terra" ? ["artico","costa","deserto","foresta","montagna","palude","prateria","underdark"] : [""]){
      const pc={characterBuild:[{classId:"druido",level:20,subclassId:"druido-circolo-"+circle}]};
      if(terrain) Object.assign(pc,{classFeaturesConfigured:true,enabledClassFeatureIds:[
        LAND_CHOICE,LAND_CHOICE+"-"+terrain,"druido-incantesimi-bestiali","druido-arcidruido"]});
      const grants=subclassGrantedSpells(pc);
      assert.ok(grants.length>=8);
      for(const {spellId:id} of grants) {
        const components=ref.get(id)?.components || spellbookSpellDetails(id)?.components;
        assert.ok(components,id);
        assert.equal(!!beastSpells(pc,18)(id),/\bM\b/i.test(components),id);
        assert.equal(!!beastSpells(pc,20)(id),/\bM\b/i.test(components) && /\bmo\b|consum|valore/i.test(components),id);
      }
    }
  }
  assert.match(arch("xanathar-trabocchetto"),/materiali/);
  assert.equal(beast("phb2014-aura-di-vitalita"),"");
});
test("DR2a · concentrazione preesistente, solo un vero attacco del lancio attivo resta disponibile",()=>{
  for(const level of [5,18]){
    const meta=shaped(level);
    meta.initiativeCard.spellbook.spellIds.push("vampiric-touch");
    assert.ok(!ids(meta).includes("vampiric-touch"));
    const active=ids(meta,["vampiric-touch","goodberry"]);
    assert.ok(active.includes("vampiric-touch"));
    assert.ok(!active.includes("goodberry"));
  }
});
