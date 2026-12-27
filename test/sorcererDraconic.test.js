import test from "node:test";
import assert from "node:assert/strict";
import {getAvailableClassFeatures,getEnabledClassFeatures,CLASS_FEATURE_BY_ID,CLASS_FEATURE_RESOURCE_POOL_BY_ID} from "../src/classFeatureCatalog.js";
import {classFeatureRequiresActivationChoice,planClassFeatureActivation,classFeatureConditionInstancesForActivation} from "../src/classFeatureCore.js";
import {sheetFeatureOption} from "../src/classChoiceCore.js";

const origin="stregone-discendenza-draconica", ancestor=origin+"-antenato-draconico", affinity=origin+"-affinita-elementale";
const dragons={acid:"Acido (nero, rame)",cold:"Freddo (argento, bianco)",fire:"Fuoco (oro, ottone, rosso)",lightning:"Fulmine (blu, bronzo)",poison:"Veleno (verde)"};
const build=(level=6,subclassId=origin)=>[{classId:"stregone",subclassId,level},{classId:"mago",level:20-level}];
const enabled=(ids,characterBuild=build())=>getEnabledClassFeatures({characterBuild,classFeaturesConfigured:true,enabledClassFeatureIds:ids}).map(f=>f.id);
const feature=CLASS_FEATURE_BY_ID.get(affinity);
const activate=(enabledFeatureIds,choiceId="")=>planClassFeatureActivation({state:null,feature,poolsById:CLASS_FEATURE_RESOURCE_POOL_BY_ID,
  characterBuild:build(),sourceId:"pg",targetIds:["pg"],instanceId:"res",enabledFeatureIds,choiceId});

test("ST4a · cinque tipi per dieci antenati dal primo livello, nessuna scheda duplicata",()=>{
  const variants=getAvailableClassFeatures(build(1)).filter(f=>f.parentFeatureId===ancestor);
  assert.deepEqual(variants.map(f=>f.name),Object.values(dragons));
  assert.ok(variants.every(f=>!f.defaultEnabled && !sheetFeatureOption(f) && CLASS_FEATURE_BY_ID.get(f.id)===f));
  assert.ok(!getAvailableClassFeatures(build(1,"stregone-magia-selvaggia")).some(f=>f.parentFeatureId===ancestor));
  assert.ok(!getEnabledClassFeatures({characterBuild:build()}).some(f=>f.parentFeatureId===ancestor));
});

for(const type of Object.keys(dragons)) test("ST4a · Affinità Elementale usa solo "+type,()=>{
  const choice=ancestor+"-"+type;
  const ids=enabled([ancestor,affinity,choice]);
  assert.ok(ids.includes(choice));
  assert.ok(!classFeatureRequiresActivationChoice(feature,ids));
  const result=activate(ids);
  assert.equal(result.ok,true);
  assert.equal(result.instance.choiceId,type);
  const [pill]=classFeatureConditionInstancesForActivation(feature,result.instance,"pg",build());
  assert.equal(pill.choiceId,type);
  assert.deepEqual(pill.expiry,{mode:"rounds",remaining:600});
  assert.equal(result.state.resources["stregone-punti-stregoneria"].current,5);
  assert.equal(activate(ids,type==="fire"?"cold":"fire").ok,false);
});

test("ST4a · schede vecchie, scelte ambigue o antenato disattivato conservano la richiesta manuale",()=>{
  for(const raw of [[ancestor],[ancestor+"-fire"],[ancestor,ancestor+"-fire",ancestor+"-cold"],[ancestor,"estraneo-fire"]]){
    const ids=enabled([...raw,affinity]);
    assert.ok(classFeatureRequiresActivationChoice(feature,ids));
    assert.equal(activate(ids).reason,"choice-required");
    assert.equal(activate(ids,"poison").instance.choiceId,"poison");
  }
});
