import test from "node:test";
import assert from "node:assert/strict";
import {getClassFeatureResourcePool} from "../src/classFeatureCatalog.js";
import {classFeatureResourceRefreshEvents,planClassFeatureResourceAdjustment} from "../src/classFeatureCore.js";
import {mergeImportedSpellbook} from "../src/characterSheetImportCore.js";
import {spellbookGroupsForProfile,spellbookPreparation} from "../src/spellbookCatalog.js";
import {sanitizeSpellbook} from "../src/spellbookCore.js";
import {planSpellCastCost,spellSlotChoices} from "../src/spellSlotSpendCore.js";
import {spellSlotPoolId} from "../src/spellSlotCore.js";

const mage=(level=20)=>({
  characterBuild:[{classId:"mago",level}],
  spellbook:{spellIds:["shield","scorching-ray","counterspell","fireball","web"],pinnedIds:["shield"],
    unpreparedIds:["fireball","counterspell"],mastery:{1:"shield",2:"scorching-ray"},signature:{1:"fireball",2:"counterspell"}},
});
function context(card,spellId="shield",spellLevel=1,resources={}) {
  return {sourceId:"m",characterBuild:card.characterBuild,card,spellId,spellLevel,resources};
}
const cast=(...args)=>planSpellCastCost(context(...args));
const grouped=card=>spellbookGroupsForProfile(card).flatMap(g=>g.spells);

test("MG2c · scelte nel libro, niente doppioni, nessuno spostamento automatico dopo rimozione o importazione",()=>{
  const {spellbook}=mage();
  assert.deepEqual(sanitizeSpellbook(spellbook),spellbook);
  assert.deepEqual(sanitizeSpellbook({...spellbook,signature:{1:"fireball",2:"fireball",3:"web"}}).signature,{1:"fireball"});
  const kept=mergeImportedSpellbook(spellbook,{spellIds:["counterspell","shield"]},"replace");
  assert.deepEqual(kept.signature,{2:"counterspell"});
  assert.deepEqual(kept.mastery,{1:"shield"});
  assert.deepEqual(mergeImportedSpellbook(spellbook,{spellIds:["sleep"]}).signature,spellbook.signature);
  assert.deepEqual(sanitizeSpellbook({spellIds:[],signature:{1:"fireball"}}),{spellIds:[],pinnedIds:[]});
});

test("MG2c · Maestria richiede il 18° da Mago, preparazione e appartenenza al libro",()=>{
  const card=mage(18);
  assert.equal(cast(mage(17)).slotLevel,1);
  assert.equal(cast(card).operation,null);
  assert.equal(cast(card,"scorching-ray",2).operation,null);
  card.spellbook.unpreparedIds.push("shield");
  assert.equal(cast(card).slotLevel,1);
  card.spellbook.unpreparedIds=[];
  card.characterBuild.push({classId:"stregone",level:2});
  assert.equal(cast(card).slotLevel,1);
  for(const [origin,expected] of [["stregone",1],["mago",null]]){
    card.spellbook.classBySpell={shield:origin};
    assert.equal(cast(card).slotLevel,expected);
  }
  card.spellbook.manualIds=["shield"];
  assert.equal(cast(card).slotLevel,1);
  card.spellbook.manualIds=[];
  card.classFeaturesConfigured=true;
  card.enabledClassFeatureIds=["mago-incantesimi"];
  assert.equal(cast(card).slotLevel,1);
});

test("MG2c · livello base anche senza slot, lancio superiore, senza slot esplicito, rituale e rilascio",()=>{
  const card=mage();
  const data=context(card,"shield",1,{[spellSlotPoolId(1)]:{current:0,maximum:4}});
  assert.equal(planSpellCastCost(data).exhausted,false);
  const choice=spellSlotChoices(data)[0];
  assert.ok(choice.benefit);
  assert.equal(choice.current,0);
  assert.match(choice.label,/Maestria/);
  assert.equal(planSpellCastCost({...data,slotLevel:2}).operation.pool.id,spellSlotPoolId(2));
  const spell=context(card,"fireball",3);
  assert.equal(planSpellCastCost({...spell,source:"standard"}).operation.pool.id,spellSlotPoolId(3));
  assert.equal(planSpellCastCost({...spell,slotLevel:4}).operation.pool.id,spellSlotPoolId(4));
  for (const mode of [{source:"none"},{phase:"release"},{phase:"active"}]) {
    assert.equal(planSpellCastCost({...spell,...mode}).operation,null);
  }
});

test("MG2c · due Personali distinti sempre pronti e fuori quota, un uso ciascuno, poi slot ordinari",()=>{
  const pc=mage();
  assert.equal(spellbookPreparation(pc).prepared,3);
  assert.equal(grouped(pc).filter(s=>s.signature && s.prepared).length,2);
  assert.equal(grouped(mage(19)).filter(s=>s.signature).length,0);
  assert.equal(grouped(mage(19)).filter(s=>!s.prepared).length,2);
  assert.equal(cast(mage(19),"fireball",3).slotLevel,3);
  const first=cast(pc,"fireball",3);
  assert.equal(first.slotLevel,null);
  const {pool,adjustment,requireAvailable}=first.operation;
  assert.equal(requireAvailable,true);
  assert.deepEqual(getClassFeatureResourcePool(pool.id),pool);
  assert.deepEqual(classFeatureResourceRefreshEvents(pool,pc.characterBuild),["riposo_breve","riposo_lungo"]);
  const {state}=planClassFeatureResourceAdjustment({},pool,pc.characterBuild,adjustment);
  assert.equal(state.resources[pool.id].current,0);
  assert.equal(cast(pc,"fireball",3,state.resources).slotLevel,3);
  const second=cast(pc,"counterspell",3,state.resources);
  assert.notEqual(second.operation.pool.id,pool.id);
  assert.equal(second.slotLevel,null);
  assert.equal(planSpellCastCost({...context(pc,"fireball",3),phase:"prepare"}).operation.pool.id,pool.id);
});

test("MG2c · scelte errate, incantesimo fuori lista e privilegi disattivati non concedono lanci",()=>{
  const pc=mage();
  pc.spellbook.mastery={1:"scorching-ray",2:"shield"};
  assert.equal(cast(pc).slotLevel,1);
  pc.spellbook.spellIds.push("cure-wounds");
  pc.spellbook.mastery[1]="cure-wounds";
  assert.equal(cast(pc,"cure-wounds").slotLevel,1);
  pc.classFeaturesConfigured=true;
  pc.enabledClassFeatureIds=["mago-incantesimi"];
  assert.equal(cast(pc,"fireball",3).slotLevel,3);
  assert.equal(grouped(pc).find(s=>s.id==="fireball").prepared,false);
});
