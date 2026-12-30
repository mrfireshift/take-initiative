import OBR from "@owlbear-rodeo/sdk";
import {ID} from "./constants.js";
import {loadSummonBook} from "./summonBestiary.js";
import {CREATURE_TYPES} from "./transformationFormsCore.js";
import {placementFloor} from "./classPlacementFloor.js";
import {readAbsoluteElevation,readElevation,projectOnFloor} from "./distance3d.js";
import {endsInside} from "./ghostTerrain.js";
import {playerAssignmentOfItem} from "./playerAssignmentCore.js";
import {spellAreaOriginWithinRange} from "./spellAreaPlacementCore.js";
import {spiritImage} from "./spellBoardToken.js";
import {packSpells,packOptions,fitsPack,packFallback} from "./summonPackCore.js";

const key=ID+"/meta";
const meta=item=>item?.metadata?.[key];
const marker=item=>meta(item)?.spellPack;
const belongs=(item,p)=>marker(item)?.instanceId===p.instanceId && marker(item)?.casterId===p.casterId &&
  marker(item)?.spellId===p.spellId && p.castContext?.pack?.members?.some(m=>m.id===item.id && m.ref===marker(item).ref);
const validKey=k=>typeof k==="string" && /^[a-f0-9]{32}\.\d{1,2}$/.test(k);
const check=(value,message)=>{if(!value) throw Error(message);};

async function spawn(desc,pill,items,book) {
  const {casterId,spellId,instanceId,placement}=desc;
  const caster=items.find(t=>t.id===casterId);
  const rule=packSpells[spellId];
  const {members,option,choices}=pill.castContext.pack;
  const slot=Number(pill.castContext.slotLevel);
  const bracket=packOptions(spellId,slot,choices)[option];
  const {positions,control,initiative,floor}=placement;
  check(caster && bracket && members?.length===bracket.count && positions?.length===members.length &&
    members.every(m=>m.id && !items.some(t=>t.id===m.id) && fitsPack(book.index.get(m.ref),bracket)) &&
    positions.every(p=>validKey(p.reviewKey)) && new Set(positions.map(p=>p.reviewKey)).size===members.length,
    "Ricontrolla slot, quantità e creature.");
  const owner=playerAssignmentOfItem(caster);
  check(control==="gm" || (!rule.gm && owner && owner.id===control && caster.visible!==false),"Controllo non disponibile.");
  check(initiative==="" || (Number.isInteger(initiative) && Math.abs(initiative)<=100),"Iniziativa non valida.");
  const [dpi,scale,bounds,models]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),
    OBR.scene.items.getItemBounds([casterId]),book.prepare(members)]);
  const floorId=placementFloor(casterId,floor);
  const group=positions[0].reviewKey.split(".")[0];
  const tokens=[];
  for(const [i,{actor,cells,row}] of models.entries()) {
    const {position,rangeOverride,reviewKey}=positions[i];
    check([position?.x,position?.y].every(Number.isFinite),"Posizione non valida.");
    check(rangeOverride===true || spellAreaOriginWithinRange({origin:position,casterOrigin:bounds?.center || caster.position,
      range:{value:rule.range,unit:"m"},dpi,scale:scale?.parsed}),"Pedina "+(i+1)+" fuori gittata.");
    const label=(members.length>1?"("+(i+1)+") ":"")+row.name;
    const art=await book.picture(row.ref) || packFallback(row.type);
    const pack={casterId,spellId,instanceId,ref:row.ref,reviewKey,ordinal:i,...(rule.group?{group}:{}),fey:!!rule.fey};
    if(rule.escape==="devil" && choices.talisman)pack.talisman=true;
    const data={...actor,spellPack:pack,creatureType:CREATURE_TYPES[row.type],attitude:rule.hostile || meta(caster)?.attitude==="enemy"?"enemy":"ally",
      elevation:readElevation(caster),inInitiative:true,initTouched:initiative!=="",initiative:initiative || 0,
      ...(control==="gm"?{}:{assignedPlayer:owner})};
    const token=spiritImage(art,cells,position,label).id(members[i].id).layer("CHARACTER").locked(false).disableHit(false)
      .visible(caster.visible!==false).metadata({[key]:data}).build();
    if (control!=="gm") token.createdUserId=owner.id;
    check(!endsInside([...items,...tokens.map(t=>projectOnFloor(t,casterId))],projectOnFloor(token,casterId),dpi,readAbsoluteElevation),
      "Spazio occupato per la pedina "+(i+1)+". Riposizionala.");
    tokens.push(token);
  }
  return {type:"pack:add",tokens,referenceId:casterId,floorId};
}

export async function preparePacks(plan,descriptors,load=loadSummonBook) {
  const items=await OBR.scene.items.getItems();
  const removed=new Map();
  for(const token of items)if(plan.expiredPack?.includes(token.id))removed.set(token.id,token);
  for(const change of plan.changes) {
    const item=items.find(t=>t.id===change.id);
    if (marker(item) && change.metadataFields?.hp && change.afterMetadata.hp?.value===0) removed.set(item.id,item);
    for(const pill of change.before?.spells || []) {
      if (!pill.castContext?.pack || pill.casterId!==change.id) continue;
      const after=change.after?.spells?.find(p=>p.instanceId===pill.instanceId && p.active!==false);
      for(const token of items) if (belongs(token,pill) && !plan.escapedPack?.includes(token.id) &&
          !(after && belongs(token,after))) removed.set(token.id,token);
    }
  }
  const result=[];
  if (removed.size) result.push({type:"pack:remove",tokens:[...removed.values()]});
  for(const desc of descriptors.filter(d=>d?.type==="pack:cast")) {
    check(await OBR.player.getRole()==="GM","Evocazione riservata al GM.");
    const pill=plan.changes.find(c=>c.id===desc.casterId)?.after?.spells?.find(p=>p.casterId===desc.casterId &&
      p.instanceId===desc.instanceId && p.spellId===desc.spellId && p.active!==false);
    check(pill?.castContext?.pack,"Legame di evocazione non valido.");
    result.push(await spawn(desc,pill,items.filter(t=>!removed.has(t.id)),await load()));
  }
  return result;
}

export async function applyPack(effect,isCurrent,sameValue) {
  const {tokens,referenceId,floorId}=effect;
  const adding=effect.type==="pack:add";
  const ids=tokens.map(t=>t.id);
  const actual=await OBR.scene.items.getItems(ids);
  if (!isCurrent()) throw Error("Scena cambiata.");
  if (adding) {
    placementFloor(referenceId,floorId);
    if (actual.length) check(actual.length===ids.length && tokens.every(t=>sameValue(marker(t),marker(actual.find(i=>i.id===t.id)))),
      "Identità già utilizzata.");
    else await OBR.scene.items.addItems(structuredClone(tokens));
  } else if (actual.length) {
    check(actual.length===ids.length && tokens.every(t=>sameValue(t,actual.find(i=>i.id===t.id))),"Gruppo cambiato.");
    await OBR.scene.items.deleteItems(ids);
  }
  return tokens.map(t=>({id:t.id,type:"item",before:adding?null:t,after:adding?t:null}));
}
