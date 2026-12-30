import {ID} from "./constants.js";
import {tokenCells} from "./tokenCellsCore.js";
import {createActorProfileId} from "./actorIdentityCore.js";
import {sanitizeInitiativeCard} from "./initiativeCards.js";
import {revisedCreatureType} from "./rangerRevised.js";
import {placementFloor} from "./classPlacementFloor.js";
import {spellAreaOriginWithinRange} from "./spellAreaPlacementCore.js";

const meta=t=>t?.metadata?.[ID+"/meta"];
const placed=t=>t.type==="IMAGE" && t.layer==="CHARACTER" && !t.attachedTo && t.position;
export function localPortrait(t){
  const url=t?.image?.url;
  return /^\/files\/[a-f0-9]{64}$/.test(url)?url:"";
}

export function copiesBook(items){
  const index=new Map();
  for(const item of items){
    const m=meta(item),type=revisedCreatureType(item);
    if(!placed(item) || !m?.initiativeCard || !(m.hpMax>=2) || !(m.hp>0) ||
        (type && !["beast","humanoid"].includes(type)) || m.spellPack?.spellId==="simulacrum")continue;
    const ref="copy:"+item.id;
    index.set(ref,{ref,name:"Simulacro di "+item.name,type:"construct",cr:0,original:item,image:localPortrait(item)});
  }
  return {index,picture:async ref=>index.get(ref)?.image,prepare:async members=>members.map(({ref})=>{
    const row=index.get(ref);
    if(!row)throw Error("Scegli una bestia o un umanoide con scheda e PF.");
    const target=row.original,m=meta(target);
    const actorProfileId=createActorProfileId(),hpMax=Math.floor(m.hpMax/2);
    const sheet=structuredClone(m.initiativeCard);
    for(const k of ["bossActionBinding","followsCharacter"])delete sheet[k];
    if(sheet.spellbook?.pact)delete sheet.spellbook.pact.links;
    if(sheet.monster)sheet.monster.hitPoints={value:hpMax};
    sheet.notes="Simulacro · costrutto senza equipaggiamento. Nessuna crescita o recupero di slot. Riparazione in laboratorio, 100 mo per PF.";
    const initiativeCard=sanitizeInitiativeCard({...sheet,actorProfileId});
    const resources=structuredClone(m.classFeatureState?.resources || {});
    return {row,cells:Math.min(4,Math.max(1,Math.round(tokenCells(target)||1))),
      actor:{actorProfileId,hp:hpMax,hpMax,initiativeCard,classFeatureState:{version:1,instances:[],resources}}};
  })};
}

export async function checkNear(obr,casterId,target,range){
  if(!target || !placed(target) || placementFloor(target.id)!==placementFloor(casterId))
    throw Error("Controlla la creatura e il piano.");
  if(casterId===target.id)return;
  const [dpi,scale,bounds]=await Promise.all([obr.scene.grid.getDpi(),obr.scene.grid.getScale(),
    obr.scene.items.getItemBounds([casterId])]);
  if(!spellAreaOriginWithinRange({origin:target.position,casterOrigin:bounds.center,range:{value:range,unit:"m"},
    dpi,scale:scale?.parsed}))throw Error("La creatura deve trovarsi entro "+range+" m.");
}

export function allyLink(target,casterId,instanceId){
  const old=meta(target)?.planarAgreement;
  if(!target || target.id===casterId || !placed(target) || meta(target)?.spellPack ||
     (instanceId?old || !["celestial","elemental","fiend"].includes(revisedCreatureType(target)):old?.casterId!==casterId))
    throw Error("Seleziona un celestiale, un elementale o un immondo disponibile.");
  return {id:target.id,fields:{planarAgreement:{mode:instanceId?"set":"delete",expected:{present:old!==undefined,value:old},
    ...(instanceId?{value:{casterId,instanceId}}:{})}}};
}
