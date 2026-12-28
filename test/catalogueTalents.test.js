import assert from "node:assert/strict";
import test from "node:test";

const { ID } = await import("../src/constants.js");
const { buildPcAttackMutation } = await import("../src/pcAttackCore.js");
const { getClassFeatureDefinition } = await import("../src/classFeatureCatalog.js");
const { consumedAdvantagePills } = await import("../src/attackAdvantagePillsCore.js");
const { directionFor } = await import("../src/spellDirection.js");
const { confirmedStrike, appliedClassPill, distractionSpent } = await import("../src/classCatalogueFacts.js");
const { buildMatchedVisualEvent } = await import("../src/embersMatchedVisualCore.js");
const { rehydrationLayers } = await import("../src/embersVisualRehydrationCore.js");

const META = ID + "/meta";
const martial = "talento-adepto-marziale-";
const master = "guerriero-maestro-di-battaglia-manovre-";
const technique = "tecnica-superiore-";
const taunt = "attacco-adescante", distract = "colpo-distraente";
const sword = { id:"sword", label:"Spada", kind:"attack", range:"melee", components:[{type:"slashing",formula:"1d8+3"}] };
const actor = (id, values = {}) => ({ id, name:id, type:"IMAGE", layer:"CHARACTER",
  metadata:{ [META]:{hp:30,hpMax:30,inInitiative:true,...values} } });
const target = {id:"t",diameter:150,center:{x:375,y:75}};
const caster = {id:"a",diameter:150,center:{x:225,y:75}};
const source = actor("a",{attitude:"pc",initiativeCard:{
  characterBuild:[{classId:"ladro",level:4}], abilityModifiers:{str:3,dex:2}, quickActions:[sword],
  classFeaturesConfigured:true, enabledClassFeatureIds:[],
  feats:[{id:"adepto-marziale",choice:{optionIds:[taunt,distract]}}],
}});
const plan = (slug,saveOutcome) => buildPcAttackMutation({
  sourceItem:source,targetItem:actor("t",{attitude:"enemy"}), action:sword, outcome:"hit", attackInstanceId:"blade",
  turnState:{round:2,order:["a","t"],current:0}, expectedDefenses:{}, componentAmounts:{c1:6},
  activations:[{id:martial+slug,type:"slashing",amount:4,...(saveOutcome ? {saveOutcome} : {})}],
});
const films = (spellId, facts, mode = "start") => buildMatchedVisualEvent({
  spellId, mode, casterId:caster.id, caster, targets:[target], targetIds:[target.id], eventId:"blade",
  lifecycleId:"blade:"+spellId, sceneDpi:150, gridScale:{multiplier:1.5,unit:"m"},facts,
})?.layers || [];
const names = rows => rows.map(layer => layer.effect.asset.slice(5,-5));
const attached = result => result.operations.find(o=>o.type==="condition:add-instances")?.instancesByTarget.t || [];

for (const slug of [taunt,distract]) {
  const id = martial + slug;
  const action = slug === taunt ? "adesca" : "distrae";
  const score = directionFor(id);
  const title = "Adepto Marziale · " + slug;
  test(title + " usa le fasi delle due versioni di classe, con il solo dado del talento", () => {
    assert.equal(score?.maneuver,action);
    const phases = record => record.phases.map(({id,...phase}) => phase);
    const feat = getClassFeatureDefinition(id);
    assert.equal(feat.sourceFeatureId,master+slug);
    for (const prefix of [master,technique]) {
      const original = getClassFeatureDefinition(prefix+slug);
      assert.deepEqual(feat.duration,original.duration);
      assert.deepEqual(feat.effectPlan,original.effectPlan);
      assert.deepEqual(phases(score),phases(directionFor(prefix+slug)));
    }
    const result = plan(slug,slug === taunt ? "failed" : "");
    const [option] = result.causality.activations;
    assert.equal(option.dice,"1d6");
    assert.equal(option.spent[0].poolId,martial+"dado-usi");
    assert.equal(result.change.requested,10);
    const [pill] = attached(result);
    assert.equal(pill.expiry.mode,slug === taunt ? "turn-end" : "turn-start");
    assert.equal(pill.expiry.actorId,caster.id);
    assert.equal(pill.expiry.anchor,"next-turn");
    assert(appliedClassPill({conditions:[pill]},id,"blade:"+id,caster.id));
    assert(!appliedClassPill({conditions:[pill]},id,"altro",caster.id));
    const facts = confirmedStrike(score,option,"hit");
    assert.deepEqual(facts,{swing:true,landed:true});
    assert.equal(confirmedStrike(score,option,"miss"),null);
    const rows = films(id,{...facts,applied:[target.id]});
    assert.deepEqual(names(rows),["f-maneuver-A","f-"+action+"-entra-A","f-"+action+"-ciclo-A"]);
    assert.deepEqual(rows.map(l=>l.attachedTo),["caster","target","target"]);
    assert.deepEqual(rows.map(l=>Math.round(l.delay*.03)),[0,0,slug===taunt?36:44]);
    assert.deepEqual(names(rehydrationLayers(rows)),["f-"+action+"-ciclo-A"]);
    assert.deepEqual(names(films(id,{...facts,applied:[]})),["f-maneuver-A"]);
  });
}

test("Adepto Marziale · su TS superato resta un unico fendente", () => {
  const result = plan(taunt,"passed");
  const [option] = result.causality.activations;
  assert.equal(option.save.ability,"wis");
  assert.equal(option.effect.applied,false);
  assert.deepEqual(attached(result),[]);
  const id = martial + taunt;
  const facts = confirmedStrike(directionFor(id),option,"hit");
  assert.deepEqual(facts,{swing:true,landed:false});
  assert.deepEqual(names(films(id,facts)),["f-maneuver-A"]);
});

test("Adepto Marziale · Distraente distingue l'attaccante e il motivo della fine", () => {
  const [pill] = attached(plan(distract));
  const targetItem = actor("t",{conditions:{instances:[pill]}});
  const spent = attackerItem => consumedAdvantagePills({attackerItem,targetItem}).map(p=>p.instance.id);
  assert.deepEqual(spent(source),[]);
  assert.deepEqual(spent(actor("other")),[pill.id]);
  const id = martial + distract;
  assert.deepEqual(names(films(id,{exit:"expired"},"end")),["f-distrae-fine-A"]);
  assert.deepEqual(names(films(id,{exit:"spent"},"end")),["f-distrae-consumo-A"]);
  assert.deepEqual(films(id,{},"end"),[]);
});

test("Distraente · prova del consumo sul tiro di un altro, anche mancato", () => {
  const [pill] = attached(plan(distract));
  const other = actor("other",{attitude:"ally",initiativeCard:{quickActions:[sword]}});
  const targetItem = actor("t",{conditions:{instances:[pill]}});
  for (const outcome of ["miss","hit","critical"]) {
    const result = buildPcAttackMutation({
      sourceItem:other, targetItem, action:sword, attackInstanceId:"second", outcome,
      componentAmounts:outcome === "miss" ? {} : {c1:6}, expectedDefenses:{},
      turnState:{round:2,order:["a","other","t"],current:1},
    });
    const mutation = {commandId:"second",status:"applied",operations:result.operations};
    const history = result.options.history.payload;
    const spent = (overrides = {}, h = history, p = pill) =>
      distractionSpent({...mutation,...overrides},h,p,"t");
    assert(spent());
    assert(!spent({duplicate:true}));
    assert(!spent({status:"failed"}));
    assert(!spent({commandId:"unrelated"}));
    assert(!spent({operations:[]}));
    assert(!spent({},null));
    assert(!spent({},history,{...pill,id:"other-instance"}));
    assert(!spent({},history,{...pill,sourceId:"other"}));
    assert(!spent({},{causality:{...history.causality,linkEnds:[]}}));
    assert(!spent({},{causality:{...history.causality,targets:[{id:"someone-else"}]}}));
  }
});
