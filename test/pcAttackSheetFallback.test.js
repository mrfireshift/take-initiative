import test from "node:test";
import assert from "node:assert/strict";
import { CLASS_FEATURE_BY_ID } from "../src/classFeatureCatalog.js";
import { ID } from "../src/constants.js";
import { pcAttackFeatureForm } from "../src/pcAttackFeatureFormCore.js";

// Keep this independent of the router. A new fallback needs a reason and a test for its configured path.
const reasons={
  "barbaro-cammino-della-bestia-anima-bestiale":"F1 · adattamento e salto",
  "barbaro-cammino-dell-araldo-della-tempesta-anima-tempestosa":"F1 · ambiente",
  "barbaro-campione-primordiale":"F1 · progressione",
  "guerriero-cavaliere-mistico-arma-vincolata":"F1 · arma da vincolare",
  "guerriero-maestro-di-battaglia-conosci-il-tuo-nemico":"F1 · confronto",
  "ladro-pianificatore-manipolatore-intuitivo":"F1 · confronto",
  "monaco-via-del-kensei-affilare-la-lama":"B1 · arma mancante",
  "paladino-giuramento-di-devozione-incanalare-divinita-arma-consacrata":"B1 · arma mancante",
  "paladino-giuramento-delle-sentinelle-punizione-solerte":"P9f · conferma del TS superato e somma dei 2d8",
  "ranger-signore-delle-bestie-compagno-del-ranger":"F2 · legame da configurare",
  "ranger-signore-delle-bestie-compagno-primordiale":"F2 · forma e nome",
  "warlock-arcanum-mistico":"A8 · scelta dell’Arcano mancante"
};
test("Chiusura · ogni rinvio residuo alla scheda ha una motivazione esplicita",()=>{
  const found=[];
  for(const feature of CLASS_FEATURE_BY_ID.values()){
    const characterBuild=[{classId:feature.classId || "guerriero",level:20,subclassId:feature.subclassId}];
    const card={characterBuild,classFeaturesConfigured:true,enabledClassFeatureIds:[feature.id],
      abilityModifiers:{int:4,wis:3,cha:2},quickActions:[]};
    const meta={initiativeCard:card,hp:20,hpMax:25},item={id:"pg",layer:"CHARACTER",metadata:{[ID+"/meta"]:meta}};
    const form=pcAttackFeatureForm(feature,{}, {item,card,meta,sourceId:item.id,characterBuild,selectedItems:[],
      values:{},turnState:{round:1,current:0,order:[item.id]}});
    if(form.kind==="sheet") found.push(feature.id);
  }
  assert.deepEqual(found.sort(),Object.keys(reasons).sort());
});
