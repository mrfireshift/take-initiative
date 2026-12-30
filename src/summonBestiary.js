// Resolve the printed MM record on the GM's client. No stat blocks or private
// library URLs in placement messages, saved casts or shared previews.
import { portraitAddress } from "#platform";
import { fiveToolsArchiveBookUrl, fiveToolsTokenPath, fiveToolsTokenUrl } from "./fiveToolsArchiveCore.js";
import { createFiveToolsArchiveStore } from "./fiveToolsArchiveStore.js";
import { loadFiveToolsSource } from "./fiveToolsSource.js";
import { fiveToolsMonsterToStatblock, resolveFiveToolsMonster } from "./fiveToolsMonsterCore.js";
import { assetMonsterAnswer, convertedMonsterCard } from "./assetMonsterCards.js";
import { createLocalOptionsStore } from "./options/localOptionsStore.js";
import { MONSTER_TOKEN_SIZES } from "./tokenCellsCore.js";

export function summonBook(pool, images="", privateCopy=false) {
  const index = new Map(), cards = new Map(), portraits = new Map();
  for (const raw of pool) {
    if (raw?.source!=="MM" || !raw.name) continue;
    const m=resolveFiveToolsMonster(raw,pool).monster;
    if (!m || m.type?.swarmSize) continue;
    const rating=String(m.cr?.cr ?? m.cr);
    const cr=/^1\/[248]$/.test(rating)?1/Number(rating.slice(2)):Number(rating);
    if (!Number.isFinite(cr)) continue;
    const ref=raw.name+"|MM";
    const image=fiveToolsTokenUrl(images,fiveToolsTokenPath({...m,name:raw.name,source:"MM"}));
    index.set(ref,{ref,name:raw.name,type:m.type?.type || m.type,tags:m.type?.tags || [],cr,rating,image,
      dice:Number.parseInt(m.hp?.formula,10)||0,raw});
  }
  async function card(ref) {
    const row=index.get(ref);
    if (!row) throw Error("Creatura assente dal Manuale dei Mostri 2014.");
    if (!cards.has(ref)) cards.set(ref,convertedMonsterCard(fiveToolsMonsterToStatblock(row.raw,{pool})));
    const parsed=await cards.get(ref);
    if (!parsed.value || parsed.value.card.monster.ref!==ref) throw Error(parsed.error || "Scheda non disponibile.");
    return parsed.value;
  }
  async function picture(ref) {
    const url=index.get(ref)?.image;
    if (!url) return "";
    if (!portraits.has(url)) portraits.set(url,(async()=>{
      try {
        const kept=await portraitAddress(url);
        if (!privateCopy) return kept;
        const path=new URL(kept,location.origin);
        return path.origin===location.origin && /^\/files\/[a-f0-9]{64}$/.test(path.pathname) ? path.pathname : "";
      } catch { return ""; }
    })());
    return portraits.get(url);
  }
  async function prepare(members) {
    const refs=[...new Set(members.map(m=>m.ref))];
    const models=await Promise.all(refs.map(card));
    const tokens=members.map(({id,ref})=>({id,index:refs.indexOf(ref)}));
    const result=await assetMonsterAnswer({type:"prepare",tokens,models});
    if (!result?.entries) throw Error("Gruppo non valido. Ricontrolla le pedine.");
    return result.entries.map(({meta},i)=>{
      const {assetMonster, ...actor}=meta;
      const cells=MONSTER_TOKEN_SIZES[actor.initiativeCard.monster.tokenSize]?.cells;
      if (!cells || !(actor.hpMax>0)) throw Error("Mancano taglia o PF della creatura.");
      return {actor,cells,row:index.get(members[i].ref)};
    });
  }
  return {index,card,picture,prepare};
}

let pending;
export function loadSummonBook() {
  pending ??= readBook().catch(error=>{pending=null;throw error;});
  return pending;
}
async function readBook() {
  const source=await loadFiveToolsSource();
  const options=createLocalOptionsStore().readPersisted()?.tools || {};
  let data;
  if (source?.data) {
    const url=fiveToolsArchiveBookUrl(source.data,"bestiary-mm.json");
    if (url) try {
      const response=await fetch(url,{signal:AbortSignal.timeout(8000)});
      if (response.ok) data=await response.json();
    } catch { /* The GM's imported book is also usable offline. */ }
  }
  if (!data?.monster?.length) data=(await createFiveToolsArchiveStore().get("MM"))?.data;
  if (!Array.isArray(data?.monster) || !data.monster.some(m=>m.source==="MM"))
    throw Error("Apri Dati e aggiungi il Manuale dei Mostri 2014 (MM), oppure scegli Gestisci al tavolo.");
  return summonBook(data.monster,source?.images || options.fiveToolsImages,!!source?.images);
}
