// Read-only adaptors to the GM's existing models and the local books already
// imported by the sheet. No matter where a choice came from, use the same
// conversion as the monster asset editor, with the same edition preference.
import { createMonsterModelStore } from "../monsterModelStore.js";
import { createMonsterStatblockTextLoader } from "../monsterStatblockTextLoader.js";
import { monsterStatblockTextRecord, monsterStatblockTextView } from "../monsterStatblockTextCore.js";
import { createFiveToolsArchiveStore } from "../fiveToolsArchiveStore.js";
import { fiveToolsCollection, fiveToolsMonsterToStatblock } from "../fiveToolsMonsterCore.js";
import { monsterModelFromCard, monsterModelKey } from "../monsterModelCore.js";
import { createLocalOptionsStore } from "../options/localOptionsStore.js";
import { convertedMonsterCard } from "../assetMonsterCards.js";
import { sourceHash } from "../sourceHash.js";
import { originOf } from "./tokenPreview.js";

const models=createMonsterModelStore(), archive=createFiveToolsArchiveStore();
const loader=createMonsterStatblockTextLoader({archive:()=>archive});

export const labelOf=m=>{
  const origin=originOf(m);
  const edition=m.book || (origin?"da "+origin.book:"personale");
  return m.name+" · "+edition+(m.manual?" · Libro":" · Dati");
};
export const summaryOf=m=>[
  m.card?.armorClass!=null && "CA "+m.card.armorClass,
  m.card?.monster?.hitPoints?.value!=null && "PF "+m.card.monster.hitPoints.value,
].filter(Boolean).join(" · ");

export async function catalog() {
  const allow2024=createLocalOptionsStore().readPersisted()?.tools?.fiveTools2024===true;
  const [stored,inputs]=await Promise.all([models.list(),archive.allData()]);
  const {pool,monsters}=fiveToolsCollection(inputs,{allow2024});
  const list=[];
  for(const record of stored) {
    if (record.archived) continue;
    list.push({...record,key:"d:"+record.key,stamp:sourceHash(JSON.stringify([record.card,record.portrait]))});
  }
  for(const monster of monsters) {
    const ref=monster.name+"|"+monster.source;
    const key=monsterModelKey(ref);
    if(!key || ref.length>120) continue;
    // Keep an edited model and its printed variant independently selectable.
    let stamp;
    list.push({key:"b:"+key,ref, name:monster.name, book:monster.source,manual:true,
      get stamp(){ return stamp??=sourceHash(JSON.stringify(monster)); },
      convert(){return fiveToolsMonsterToStatblock(monster,{pool,allow2024});}});
  }
  return list;
}

export async function resolveModel(m) {
  if (!m) throw Error("Modello non disponibile. Riapri la libreria.");
  if (!m.manual) return {...m,key:monsterModelKey(m.ref)};
  const converted=m.convert();
  if (converted.error) throw Error(converted.error);
  const parsed=await convertedMonsterCard(converted);
  if (!parsed.value) throw Error(parsed.error || "Scheda non valida.");
  const model=monsterModelFromCard({card:parsed.value.card,origin:"import"});
  if (model?.key!==monsterModelKey(m.ref)) throw Error("Verifica il riferimento del mostro.");
  return {...model,warnings:parsed.warnings};
}

export async function statblock(m) {
  if (Object.hasOwn(m,"sheetText")) return m.sheetText ? monsterStatblockTextView(m.sheetText) : null;
  if (!m.manual) return loader.view(m.ref,{fromArchive:true,revision:m.stamp});
  const {monster}=m.convert();
  return monster && monsterStatblockTextView(monsterStatblockTextRecord({ref:m.ref,name:m.name,fiveTools:monster}));
}
