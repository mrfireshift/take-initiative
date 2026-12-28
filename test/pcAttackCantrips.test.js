import assert from "node:assert/strict";
import test from "node:test";
import { buildPcAttackMutation, pcAttackCantripIds, pcAttackPreview, pcAttackResolvedAction, pcAttackRiderOptions, PC_ATTACK_STATE_FIELD } from "../src/pcAttackCore.js";

const META = "com.thebigpicture.initiative/meta";
const cantrips = { id: "cantrip", label: "Trucchetto", kind: "attack", source: { kind: "cantrip" } };
const known = { ...cantrips, source: { kind: "cantrip", spellIds: ["eldritch-blast", "shocking-grasp"] } };
const creature = (id, name, meta = {}) => ({ id, name, type: "IMAGE", layer: "CHARACTER", metadata: { [META]: { hp: 30, hpMax: 30, inInitiative: true, ...meta } } });
const caster = (characterBuild, card = {}) => creature("lyra", "Lyra", { initiativeCard: { characterBuild, quickActions: [cantrips, known], ...card } });
const goblin = (meta = {}) => creature("goblin", "Goblin", meta);
const turnState = { round: 1, order: ["lyra", "goblin"], current: 0 };
const plan = (overrides = {}) => buildPcAttackMutation({ action: cantrips, spellId: "fire-bolt", sourceItem: caster([{ classId: "mago", level: 5 }]),
  targetItem: goblin(), outcome: "hit", componentAmounts: { c1: 11 }, attackInstanceId: "bolt-1", turnState, ...overrides });

test("a cantrip action offers the known cantrips (or all of them) and resolves the chosen one", () => {
  assert.equal(pcAttackCantripIds(cantrips).length, 20, "the area cantrips too; Create Bonfire stays in the spell panel");
  assert.deepEqual(pcAttackCantripIds(known), ["eldritch-blast", "shocking-grasp"]);
  assert.deepEqual(pcAttackCantripIds({ id: "sword", label: "Spada", kind: "attack", components: [{ type: "slashing" }] }), []);
  const grasp = pcAttackResolvedAction(known, "shocking-grasp");
  assert.deepEqual([grasp.range, grasp.components, grasp.cantrip.name], ["melee", [{ id: "c1", type: "lightning" }], "Stretta folgorante"]);
  assert.equal(pcAttackResolvedAction(known, "fire-bolt"), null, "not among the known cantrips");
  assert.equal(pcAttackResolvedAction(cantrips, ""), null);
});

test("a cantrip is named by the spell; its dice follow the character level; the on-hit effect stays a manual note", () => {
  const result = plan();
  const causality = result.causality;
  assert.equal(result.change.afterHP, 19);
  assert.deepEqual([causality.cause.spellId, causality.cause.spellName, causality.action.label, causality.attack.source],
    ["fire-bolt", "Dardo di fuoco", "Dardo di fuoco", "cantrip"]);
  assert.equal(causality.cantrip.dice, "2d10");
  assert.equal(result.options.label, "Lyra: Dardo di fuoco → Goblin");
  assert.match(result.options.history.payload.manualRemainder, /prende fuoco/);
  assert.equal(result.options.metadataPatches[0].fields[PC_ATTACK_STATE_FIELD].value.lastAttack.spellId, "fire-bolt");
  assert.equal(plan({ outcome: "miss", componentAmounts: {} }).options.history.payload.manualRemainder, undefined, "a miss has no effect to apply");
  assert.equal(plan({ spellId: "eldritch-blast", sourceItem: caster([{ classId: "warlock", level: 11 }]) }).causality.cantrip.dice, "1d10");
});

test("weapon-only riders are disabled on a cantrip; Hexblade's Curse still applies", () => {
  const rogue = caster([{ classId: "ladro", level: 5 }]);
  const sneak = pcAttackRiderOptions({ action: cantrips, spellId: "fire-bolt", sourceItem: rogue, targetItem: goblin(), turnState })[0];
  assert.deepEqual([sneak.id, sneak.available, sneak.reason], ["ladro-attacco-furtivo", false, "Solo per gli attacchi con arma."]);
  assert.throws(() => plan({ sourceItem: rogue, riders: [{ id: "ladro-attacco-furtivo", type: "fire", amount: 7 }] }), /Solo per gli attacchi con arma/);
  const hexblade = caster([{ classId: "warlock", level: 5, subclassId: "warlock-la-lama-del-sortilegio" }]);
  const cursed = goblin({ conditions: [{ condition: "Maledizione della Lama del Sortilegio", sourceId: "lyra", active: true }] });
  const curse = pcAttackRiderOptions({ action: cantrips, spellId: "eldritch-blast", sourceItem: hexblade, targetItem: cursed, turnState })
    .find((option) => option.id === "warlock-la-lama-del-sortilegio-maledizione-della-lama-del-sortilegio");
  assert.deepEqual([curse.available, curse.types, curse.dice], [true, ["force"], "+3"]);
  const result = plan({ sourceItem: hexblade, targetItem: cursed, spellId: "eldritch-blast", componentAmounts: { c1: 6 },
    riders: [{ id: curse.id, type: "force", amount: 3 }] });
  assert.equal(result.change.afterHP, 21);
});

test("the cantrip must be one the action offers, and chosen before the preview is ready", () => {
  assert.throws(() => plan({ action: known, spellId: "fire-bolt" }), /Trucchetto non disponibile/);
  assert.throws(() => plan({ spellId: "" }), /Trucchetto non disponibile/);
  assert.equal(pcAttackPreview({ action: cantrips, targetItem: goblin(), outcome: "hit" }).blocker, "Scegli il trucchetto.");
  const ready = pcAttackPreview({ action: cantrips, spellId: "ray-of-frost", targetItem: goblin({ initiativeCard: { damageDefenses: { resistances: ["cold"] } } }),
    outcome: "critical", amounts: { c1: "9" } });
  assert.deepEqual([ready.ready, ready.total, ready.defenses.map((row) => row.type)], [true, 4, ["cold"]]);
});

test("a saving throw cantrip: failed takes the damage, passed none; its save and DC are recorded", () => {
  const cleric = caster([{ classId: "chierico", level: 5 }], { spellSaveDC: 13 });
  const failed = plan({ spellId: "sacred-flame", sourceItem: cleric, outcome: "failed", componentAmounts: { c1: 9 } });
  assert.equal(failed.change.afterHP, 21);
  assert.deepEqual(failed.causality.save, { ability: "dex", outcome: "failed", dc: 13 });
  assert.deepEqual([failed.causality.cantrip.dice, failed.causality.cantrip.saveLabel], ["2d8", "TS Destrezza (CD 13)"]);
  assert.equal(failed.causality.action.attackOutcome, undefined, "a save is not an attack roll");
  assert.equal(failed.causality.targets[0].outcome, "failed");
  const passed = plan({ spellId: "sacred-flame", sourceItem: cleric, outcome: "passed", componentAmounts: {} });
  assert.deepEqual([passed.change, passed.operations], [null, []]);
  assert.equal(passed.options.history.payload.manualRemainder, undefined);
  assert.throws(() => plan({ spellId: "sacred-flame", outcome: "hit" }), /esito del tiro salvezza/);
  assert.throws(() => plan({ spellId: "sacred-flame", outcome: "critical" }), /esito del tiro salvezza/);
  assert.throws(() => plan({ spellId: "fire-bolt", outcome: "failed" }), /esito dell'attacco/);
  assert.throws(() => plan({ spellId: "sacred-flame", outcome: "passed", componentAmounts: {}, extras: [{ type: "fire", amount: 2 }] }), /tiro salvezza fallisce/);
});

test("Toll the Dead records the d12s against a hurt target; the preview counts no damage on a passed save", () => {
  const hurt = goblin({ hp: 20 });
  assert.equal(plan({ spellId: "xanathar-rintocco-dei-morti", targetItem: hurt, outcome: "failed", componentAmounts: { c1: 13 } }).causality.cantrip.dice, "2d12");
  assert.equal(plan({ spellId: "xanathar-rintocco-dei-morti", outcome: "failed", componentAmounts: { c1: 9 } }).causality.cantrip.dice, "2d8");
  const base = { action: cantrips, spellId: "vicious-mockery", targetItem: goblin() };
  assert.equal(pcAttackPreview({ ...base, outcome: "hit", amounts: { c1: "3" } }).blocker, "Scegli l'esito del tiro salvezza.");
  const passed = pcAttackPreview({ ...base, outcome: "passed", amounts: { c1: "3" } });
  assert.deepEqual([passed.ready, passed.total, passed.hp.after], [true, 0, 30]);
  const failed = pcAttackPreview({ ...base, outcome: "failed", amounts: { c1: "3" } });
  assert.deepEqual([failed.ready, failed.total], [true, 3]);
});

test("a rule to know before the roll is never recorded as left to apply; a failed save's effect is", () => {
  const sacred = plan({ spellId: "sacred-flame", outcome: "failed", componentAmounts: { c1: 6 } });
  assert.equal(sacred.options.history.payload.manualRemainder, undefined);
  assert.match(sacred.causality.cantrip.ruleNote, /copertura/);
  const frostbite = plan({ spellId: "xanathar-morsa-del-gelo", outcome: "failed", componentAmounts: { c1: 6 } });
  assert.equal(frostbite.options.history.payload.manualRemainder, undefined, "its effect is a pill now");
  assert.deepEqual(frostbite.operations.filter((operation) => operation.type === "condition:add").map((operation) => operation.conditionName),
    ["Prossimo attacco con arma: svant."]);
  assert.match(plan({ spellId: "xanathar-infestazione", outcome: "failed", componentAmounts: { c1: 4 } }).options.history.payload.manualRemainder,
    /direzione casuale/, "a move on the map stays with the GM");
});

const optionFor = (sourceItem, action, spellId, id) => pcAttackRiderOptions({ action, spellId, sourceItem, targetItem: goblin(), turnState }).find((option) => option.id === id);
const AGONIZING = "warlock-suppliche-occulte-deflagrazione-agonizzante";
const weapon = { id: "staff", label: "Bastone", kind: "attack", range: "melee", components: [{ type: "bludgeoning" }] };

test("Agonizing Blast adds Charisma to Eldritch Blast only; casters' riders never apply to a weapon", () => {
  const warlock = caster([{ classId: "warlock", level: 5 }], { abilityModifiers: { cha: 4 }, classFeaturesConfigured: true, enabledClassFeatureIds: [AGONIZING] });
  const blast = optionFor(warlock, cantrips, "eldritch-blast", AGONIZING);
  assert.deepEqual([blast.available, blast.dice, blast.types], [true, "+4", ["force"]]);
  assert.deepEqual([optionFor(warlock, cantrips, "fire-bolt", AGONIZING).available, optionFor(warlock, cantrips, "fire-bolt", AGONIZING).reason],
    [false, "Solo per la Deflagrazione occulta."]);
  assert.equal(optionFor(warlock, weapon, "", AGONIZING).reason, "Solo per i trucchetti.");
  const result = plan({ sourceItem: warlock, spellId: "eldritch-blast", componentAmounts: { c1: 6 }, riders: [{ id: AGONIZING, type: "force", amount: 4 }] });
  assert.deepEqual([result.change.afterHP, result.causality.riders[0].name], [20, "Deflagrazione Agonizzante"]);
});

test("Potent Spellcasting and Empowered Evocation: on cantrips, with the ability modifier", () => {
  const lightCleric = caster([{ classId: "chierico", level: 8, subclassId: "chierico-dominio-della-luce" }], { abilityModifiers: { wis: 3 } });
  const potent = optionFor(lightCleric, cantrips, "sacred-flame", "chierico-dominio-della-luce-incantesimi-potenti");
  assert.deepEqual([potent.available, potent.dice, potent.label], [true, "+3", "Incantesimi Potenti (trucchetti da chierico)"]);
  assert.equal(optionFor(lightCleric, weapon, "", "chierico-dominio-della-luce-incantesimi-potenti").reason, "Solo per i trucchetti.");
  const evoker = caster([{ classId: "mago", level: 10, subclassId: "mago-scuola-di-invocazione" }], { abilityModifiers: { int: 5 } });
  assert.deepEqual([optionFor(evoker, cantrips, "fire-bolt", "mago-scuola-di-invocazione-invocazione-potente").available,
    optionFor(evoker, cantrips, "fire-bolt", "mago-scuola-di-invocazione-invocazione-potente").dice], [true, "+5"]);
});

test("MG5b · Morsa del Gelo in Attacchi, 11 danni e TS superato",()=>{
  const evoker=caster([{classId:"mago",level:6,subclassId:"mago-scuola-di-invocazione"}]);
  const hit=plan({sourceItem:evoker,spellId:"xanathar-morsa-del-gelo",outcome:"passed",componentAmounts:{c1:11}});
  assert.equal(hit.change.afterHP,25);
  assert.equal(hit.causality.save.potentCantrip,true);
  assert.ok(!hit.operations.some(op=>op.type==="condition:add" && op.targetIds?.includes("goblin")));
});

test("Potent Cantrip: a passed save takes half the cantrip's damage, without extras", () => {
  const evoker = caster([{ classId: "mago", level: 6, subclassId: "mago-scuola-di-invocazione" }]);
  const passed = plan({ sourceItem: evoker, spellId: "poison-spray", outcome: "passed", componentAmounts: { c1: 11 } });
  assert.deepEqual([passed.change.requested, passed.change.afterHP], [5, 25]);
  assert.equal(passed.causality.save.potentCantrip, true);
  assert.equal(passed.options.history.payload.manualRemainder, undefined);
  assert.throws(() => plan({ sourceItem: evoker, spellId: "poison-spray", outcome: "passed", componentAmounts: { c1: 11 }, extras: [{ type: "fire", amount: 2 }] }),
    /tiro salvezza fallisce/);
  const preview = pcAttackPreview({ action: cantrips, spellId: "poison-spray", sourceItem: evoker, targetItem: goblin(), outcome: "passed", amounts: { c1: "11" } });
  assert.deepEqual([preview.ready, preview.total], [true, 5]);
  const plainWizard = caster([{ classId: "mago", level: 6, subclassId: "mago-scuola-di-abiurazione" }]);
  assert.equal(plan({ sourceItem: plainWizard, spellId: "poison-spray", outcome: "passed", componentAmounts: {} }).change, null);
  assert.equal(plan({ sourceItem: evoker, spellId: "fire-bolt", outcome: "miss", componentAmounts: {} }).change, null, "not on an attack roll");
});

test("MG5c · Invocazione Potente richiede scuola e origine da Mago, minimo uno anche sul critico",()=>{
  const id="mago-scuola-di-invocazione-invocazione-potente";
  const wizard={classId:"mago",subclassId:"mago-scuola-di-invocazione",level:10};
  const sourceItem=caster([wizard],{abilityModifiers:{int:-1}});
  const bolt=optionFor(sourceItem,cantrips,"fire-bolt",id);
  assert.deepEqual([bolt.available,bolt.dice,bolt.fixedAmount],[true,"+1",1]);
  for(const name of ["chill-touch","eldritch-blast"]) assert.equal(optionFor(sourceItem,cantrips,name,id)?.available,false,name);
  const strike=amount=>plan({sourceItem,outcome:"critical",riders:[{id,type:"fire",amount}]});
  assert.equal(strike(1).change.afterHP,18);
  assert.throws(()=>strike(2),/Intelligenza/);
  const multi=origin=>optionFor(caster([wizard,{classId:"stregone",level:2}],{abilityModifiers:{int:4},
    spellbook:{spellIds:["fire-bolt"],classBySpell:{"fire-bolt":origin}}}),cantrips,"fire-bolt",id);
  assert.equal(multi("stregone").available,false);
  assert.match(multi("").warning,/Mago/);
  assert.equal(multi("mago").fixedAmount,4);
  assert.equal(optionFor(caster([{...wizard,level:9}]),cantrips,"fire-bolt",id),undefined);
});

test("MG8g · Impulso di Potere solo con danni da Mago, fisso sul critico e condiviso con la scheda",()=>{
  const id="mago-magia-della-guerra-impulso-di-potere";
  const wizard={classId:"mago",subclassId:"mago-magia-della-guerra",level:11};
  const sourceItem=caster([wizard],{abilityModifiers:{int:3}});
  const offer=(source=sourceItem,spell="fire-bolt")=>optionFor(source,cantrips,spell,id);
  assert.deepEqual([offer().fixedAmount,offer().types],[5,["force"]]);
  for (const spell of ["eldritch-blast","poison-spray"]) assert.equal(offer(sourceItem,spell),undefined);
  assert.equal(offer(caster([{...wizard,level:5}])),undefined);
  const multi=origin=>offer(caster([wizard,{classId:"stregone",level:4}],
    {spellbook:{spellIds:["fire-bolt"],classBySpell:{"fire-bolt":origin}}}));
  assert.equal(multi("stregone"),undefined);
  assert.match(multi("").warning,/Mago/);
  assert.equal(multi("mago").fixedAmount,5);
  const rider={id,amount:5,type:"force"};
  const hit=overrides=>plan({sourceItem,outcome:"critical",riders:[rider],...overrides});
  assert.equal(hit().change.afterHP,14);
  assert.throws(()=>hit({riders:[{...rider,amount:10}]}),/Impulso/);
  assert.throws(()=>hit({riders:[rider,rider]}),/due volte/);
  assert.throws(()=>hit({outcome:"miss",componentAmounts:{}}));
  const expectedDefenses={immunities:["fire"]};
  assert.throws(()=>hit({expectedDefenses,targetItem:goblin({initiativeCard:{damageDefenses:expectedDefenses}})}),/Impulso/);
  const meta=sourceItem.metadata[META];
  meta.pcAttackState={version:1,riderUses:[{turnKey:"1:0:lyra",riderId:id}]};
  assert.equal(offer(),undefined);
  assert.throws(()=>hit(),/non disponibile/);
  assert.equal(hit({turnState:{...turnState,current:1}}).change.afterHP,14);
  meta.classFeatureState={resources:{[id+"-usi"]:{current:0,maximum:3}}};
  assert.throws(()=>hit({turnState:{...turnState,current:1}}),/non disponibile/);
});

const readAttackState=result=>result.options.metadataPatches.find(p=>p.fields[PC_ATTACK_STATE_FIELD]).fields[PC_ATTACK_STATE_FIELD].value;

test("Trucchetti · nessun Attacco Extra, neppure per un attacco magico personalizzato o multiclasse",()=>{
  const spellAttack={id:"arcane",kind:"attack",label:"Raggio",range:"ranged",spellAttack:true,components:[{type:"force"}]};
  for(const classId of ["guerriero","monaco","ranger","barbaro","paladino"]){
    const sourceItem=caster([{classId,level:5},{classId:"stregone",level:5}]);
    sourceItem.metadata[META].pcAttackState={version:1,monkTurn:{turnKey:"1:0:lyra",attacks:1,bonus:"quickened",surge:true,surgeAttacks:0}};
    for(const action of [cantrips,spellAttack]) {
      const request={sourceItem,action,spellId:action===cantrips?"fire-bolt":""};
      for(const monkMode of ["attack","surge"]){
        assert.throws(()=>plan({...request,monkMode}),/azione Attacco/,classId);
        assert.equal(pcAttackPreview({...request,monkMode,turnState,targetItem:goblin(),outcome:"hit",amounts:{c1:4}}).ready,false);
      }
      const state=readAttackState(plan(request));
      assert.deepEqual([state.monkTurn.attacks,state.monkTurn.surgeAttacks,state.monkTurn.bonus],[1,0,"quickened"]);
    }
    assert.doesNotThrow(()=>plan({sourceItem,turnState:null}));
    assert.doesNotThrow(()=>plan({sourceItem,turnState:{...turnState,current:1},useReaction:true}));
  }
});

test("Deflagrazione · lanci distinti, più bersagli, un solo attacco sostituito anche se il primo raggio manca",()=>{
  const sourceItem=caster([{classId:"mago",subclassId:"mago-canto-della-lama",level:6},{classId:"warlock",level:1},{classId:"monaco",level:2},{classId:"guerriero",level:2}]);
  const roll=(index,changes={})=>plan({sourceItem,spellId:"eldritch-blast",attackInstanceId:"raggio-"+index,
    spellCast:{castId:"lancio-A",beamIndex:index},...changes});
  const first=roll(1,{outcome:"miss",componentAmounts:{},monkMode:"attack"});
  assert.match(first.causality.monk.label,/Sostituisci/);
  assert.doesNotMatch(first.causality.monk.label,/1\/2/);
  const meta=sourceItem.metadata[META];
  meta.pcAttackState=readAttackState(first);
  assert.deepEqual([meta.pcAttackState.spellCast.index,meta.pcAttackState.spellCast.total],[1,3]);
  assert.throws(()=>roll(1),/cambiato/);
  assert.throws(()=>roll(2,{spellCast:{castId:"altro",beamIndex:2}}),/cambiato/);
  assert.throws(()=>roll(2,{monkMode:"attack"}),/stesso lancio/);
  assert.throws(()=>roll(2,{useReaction:true}),/stesso lancio/);
  assert.throws(()=>roll(2,{turnState:{...turnState,round:2}}),/cambiato/);
  const second=roll(2,{targetItem:creature("imp","Imp"),componentAmounts:{c1:5}});
  assert.equal(second.causality.cantrip.firstOfCast,false);
  assert.equal(second.causality.cantrip.dice,"1d10");
  meta.pcAttackState=readAttackState(second);
  assert.equal(meta.pcAttackState.lastAttack.targetId,"imp");
  meta.pcAttackState=readAttackState(roll(3));
  assert.equal(meta.pcAttackState.spellCast.complete,true);
  assert.equal(meta.pcAttackState.monkTurn.attacks,1);
  assert.equal(meta.pcAttackState.monkTurn.immediate,true,"i raggi dello stesso lancio non interrompono la possibilità di Raffica di Colpi");
  assert.throws(()=>roll(4),/cambiato/);
  meta.pcAttackState.monkTurn={...meta.pcAttackState.monkTurn,surge:true,surgeAttacks:0};
  const next=readAttackState(roll(1,{attackInstanceId:"raggio-B",monkMode:"surge",spellCast:{castId:"lancio-B",beamIndex:1}}));
  assert.deepEqual([next.spellCast.castId,next.spellCast.index,next.monkTurn.attacks,next.monkTurn.surgeAttacks],["lancio-B",1,1,1]);
});

test("MG8j · un trucchetto in Attacco anche se manca, un altro con Azione Impetuosa",()=>{
  const wizard={classId:"mago",subclassId:"mago-canto-della-lama",level:6};
  const sourceItem=caster([wizard,{classId:"guerriero",level:2}]);
  const strike=(overrides={})=>plan({sourceItem,monkMode:"attack",...overrides});
  const read=result=>result.options.metadataPatches.find(p=>p.fields[PC_ATTACK_STATE_FIELD]).fields[PC_ATTACK_STATE_FIELD].value;
  const first=read(strike({outcome:"miss",componentAmounts:{}}));
  assert.equal(first.monkTurn.attacks,1);
  assert.equal(first.monkTurn.bladeCantrip,true);
  sourceItem.metadata[META][PC_ATTACK_STATE_FIELD]=first;
  assert.throws(()=>strike(),/trucchetto/i);
  assert.throws(()=>strike({monkMode:"surge"}),/Impetuosa/);
  const sword={id:"blade",kind:"attack",label:"Spada",range:"melee",components:[{type:"slashing"}]};
  const second=read(strike({action:sword,spellId:""}));
  assert.equal(second.monkTurn.attacks,2);
  sourceItem.metadata[META][PC_ATTACK_STATE_FIELD]={...second,monkTurn:{...second.monkTurn,surge:true,surgeAttacks:0}};
  const third=read(strike({monkMode:"surge"}));
  assert.equal(third.monkTurn.surgeAttacks,1);
  assert.equal(third.monkTurn.attacks,2);
  sourceItem.metadata[META][PC_ATTACK_STATE_FIELD]=third;
  assert.throws(()=>strike({monkMode:"surge"}),/trucchetto/i);
  assert.throws(()=>strike({turnState:{...turnState,current:1}}),/turno/);
  for(const build of [[{...wizard,level:5}],[{classId:"guerriero",level:11}], [{...wizard,subclassId:"mago-magia-della-guerra"}]])
    assert.throws(()=>strike({sourceItem:caster(build)}));
});
