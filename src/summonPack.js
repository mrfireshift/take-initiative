import OBR from "@owlbear-rodeo/sdk";
import {ID} from "./constants.js";
import {loadSummonBook} from "./summonBestiary.js";
import {awakeningAt} from "./catalogueNecrotic.js";
import {bondChanges} from "./summonBonds.js";
import {copiesBook,checkNear,allyLink} from "./summonCopies.js";
import {insectSources,insectForm,originalForm} from "./summonInsects.js";
import {signBook,checkSigns} from "./summonSigns.js";
import {FAITHFUL_SUMMONS} from "./druidOptions.js";
import {faithfulTrigger} from "./druidFaithful.js";
import {grantSummonBenefits,summonBenefits} from "./summonBenefits.js";
import {danceBonus,day,servantBook} from "./summonUndead.js";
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

async function spawn(desc,pill,items,book,bond) {
  const {casterId,spellId,instanceId,placement}=desc;
  const caster=items.find(t=>t.id===casterId);
  const rule=packSpells[spellId];
  const {members,option,choices}=pill.castContext.pack;
  const slot=Number(pill.castContext.slotLevel);
  const features=summonBenefits(caster);
  const bracket=packOptions(spellId,slot,{...choices,chain:bond?.chain,thrall:features.level>0})[option];
  const {positions,control,initiative,floor}=placement;
  const insects=rule.insect && insectSources(items,casterId,members.map(m=>m.id),bracket?.count || 0);
  if(insects)items=items.filter(t=>!insects.includes(t));
  check(caster && bracket && members?.length>0 && (rule.partial?members.length<=bracket.count:members.length===bracket.count) &&
    new Set(members.map(m=>m.id)).size===members.length && positions?.length===members.length &&
    members.every(m=>m.id && !items.some(t=>t.id===m.id) && fitsPack(book.index.get(m.ref),bracket)) &&
    positions.every(p=>validKey(p.reviewKey)) && new Set(positions.map(p=>p.reviewKey)).size===members.length,
    "Ricontrolla slot, quantità e creature.");
  const owner=playerAssignmentOfItem(caster);
  check(control==="gm" || (!rule.gm && owner && owner.id===control && caster.visible!==false),"Controllo non disponibile.");
  check(initiative==="" || (Number.isInteger(initiative) && Math.abs(initiative)<=100),"Iniziativa non valida.");
  const [dpi,scale,bounds,models]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),
    OBR.scene.items.getItemBounds([casterId]),book.prepare(members)]);
  const floorId=placementFloor(casterId,floor);
  if(rule.sign)checkSigns(rule,caster,positions,choices,dpi,scale);
  const group=positions[0].reviewKey.split(".")[0];
  const tokens=[];
  for(const [i,{actor,cells,row}] of models.entries()) {
    const {position,rangeOverride,reviewKey}=positions[i];
    check([position?.x,position?.y].every(Number.isFinite),"Posizione non valida.");
    if(bond?.live && rule.bond==="familiar"){
      check(position.x===bond.live.position.x && position.y===bond.live.position.y &&
        placementFloor(bond.live.id)===floorId,"Il famiglio cambia forma nella sua casella.");
    }else check(rangeOverride===true || spellAreaOriginWithinRange({origin:position,casterOrigin:bounds?.center || caster.position,
      range:{value:bond?.returning && rule.bond==="familiar"?9:rule.range,unit:"m"},dpi,scale:scale?.parsed}),"Pedina "+(i+1)+" fuori gittata.");
    if(row.original)await checkNear(OBR,casterId,row.original,1.5);
    const label=(members.length>1?"("+(i+1)+") ":"")+row.name;
    const art=await book.picture(row.ref) || packFallback(row.type);
    const pack={casterId,spellId,instanceId,ref:row.ref,reviewKey,ordinal:i,...(rule.group?{group}:{}),fey:!!rule.fey};
    if(rule.escape==="devil" && choices.talisman)pack.talisman=true;
    if(rule.follows)pack.follows=true;
    if(rule.renew)Object.assign(pack,{remaining:day,limit:day});
    if(spellId==="xanathar-danza-macabra")danceBonus(actor,choices.mod);
    if(spellId==="phantom-steed"){
      actor.initiativeCard.speed=30;
      actor.initiativeCard.notes="Destriero fantomatico · svanisce in 1 minuto alla fine o al primo danno.";
    }else if(!rule.sign && !rule.bond && !rule.follows)grantSummonBenefits(actor,members[i].id,row,caster,features);
    const data={...actor,spellPack:pack,...(CREATURE_TYPES[row.type]?{creatureType:CREATURE_TYPES[row.type]}:{}),attitude:rule.hostile || meta(caster)?.attitude==="enemy"?"enemy":"ally",
      elevation:readElevation(caster),inInitiative:true,initTouched:initiative!=="",initiative:initiative || 0,
      ...(control==="gm"?{}:{assignedPlayer:owner})};
    if(spellId==="planar-ally")Object.assign(data,{attitude:"neutral",inInitiative:false});
    if(rule.sign){
      pack.sign=true;
      delete data.initiative;
      delete data.initTouched;
      data.inInitiative=false;
      data.attitude="neutral";
      if(!rule.hp)delete data.attitude;
    }
    const token=spiritImage(art,cells,position,label).id(members[i].id).layer(rule.sign && !rule.hp?"PROP":"CHARACTER").locked(false).disableHit(false)
      .visible(caster.visible!==false && (!rule.sign || choices.visibility==="all")).metadata({[key]:data}).build();
    if (control!=="gm") token.createdUserId=owner.id;
    if(insects){
      const original=insects[i];
      check(position.x===original.position.x && position.y===original.position.y,"Insetto spostato. Ripeti l’anteprima.");
      meta(token).elevation=readElevation(original);
    }
    const source=rule.partial && !insects && items.find(t=>{
      if(t.attachedTo || t.type!=="IMAGE" || !t.position || Math.hypot(t.position.x-position.x,t.position.y-position.y)>dpi/2 ||
          readAbsoluteElevation(t)!==readAbsoluteElevation(projectOnFloor(token,casterId)))return false;
      if(rule.type==="construct")return t.layer==="PROP" && meta(t)?.hp==null;
      const m=meta(t);
      return t.layer==="CHARACTER" && m?.hp===0 && (m.attitude!=="pc" ||
        (m.conditions?.instances || m.conditions || []).some(c=>c.condition==="Morto" && c.active!==false));
    });
    if(source){
      check(placementFloor(source.id)===floorId && ![...items,...tokens].some(t=>marker(t)?.bodyId===source.id),
        "Questi resti o questo oggetto sono già in uso.");
      marker(token).bodyId=source.id;
    }
    check((rule.sign && !rule.solid) || !endsInside([...items.filter(t=>t!==source),...tokens.map(t=>projectOnFloor(t,casterId))],projectOnFloor(token,casterId),dpi,readAbsoluteElevation),
      "Spazio occupato per la pedina "+(i+1)+". Riposizionala.");
    tokens.push(token);
  }
  if(insects)return {type:"pack:form",forms:tokens.map((t,i)=>insectForm(insects[i],t)),referenceId:casterId,floorId};
  return {type:"pack:add",tokens,referenceId:casterId,floorId};
}

async function raiseZombie(desc,plan,items,book){
  const cue=awakeningAt(desc.row,items,(await OBR.scene.getMetadata())[ID+"/state"]);
  const change=cue && plan.changes.find(c=>c.id===cue.targetId);
  check(cue && cue.needsHumanoid===desc.humanoid && change?.before.conditions.some(c=>c.id===cue.instanceId) &&
    !change.after.conditions.some(c=>c.id===cue.instanceId) && !items.some(t=>marker(t)?.bodyId===cue.targetId),
    "Risveglio non più disponibile.");
  const victim=items.find(t=>t.id===cue.targetId),ref="Zombie|MM",id=crypto.randomUUID();
  const [{actor,cells,row}]=await book.prepare([{ref,id}]);
  const caster=items.find(t=>t.id===cue.casterId);
  if(cue.needsHumanoid)grantSummonBenefits(actor,id,row,caster,summonBenefits(caster));
  const art=await book.picture(ref) || packFallback("undead");
  const spellPack={spellId:cue.spellId,casterId:cue.casterId,instanceId:cue.instanceId,bodyId:cue.targetId,
    rise:cue.eventId,ref,reviewKey:id.replaceAll("-","")+".0",ordinal:0};
  const data={...actor,spellPack,creatureType:CREATURE_TYPES.undead,attitude:cue.needsHumanoid?"ally":"enemy",
    elevation:readElevation(victim),inInitiative:true,initTouched:false,initiative:0};
  const token=spiritImage(art,cells,victim.position,row.name).id(id).layer("CHARACTER").locked(false).disableHit(false)
    .visible(victim.visible!==false).metadata({[key]:data}).build();
  return {type:"pack:add",referenceId:victim.id,floorId:placementFloor(victim.id),tokens:[token]};
}

const faithful=(p,id,casterId)=>p.effectId===FAITHFUL_SUMMONS && p.parentEffectId===id &&
  p.sourceId===casterId && p.targetId===casterId && p.active!==false;

export async function preparePacks(plan,descriptors,commandId,load=loadSummonBook) {
  const items=await OBR.scene.items.getItems();
  const removed=new Map();
  const patches=[];
  const bonds=bondChanges(items,patches,removed);
  for(const token of items)if(plan.expiredPack?.includes(token.id))removed.set(token.id,token);
  for(const change of plan.changes) {
    const item=items.find(t=>t.id===change.id);
    if(marker(item)?.bond==="homunculus" && (change.after?.conditions?.some(c=>c.condition==="Morto" && c.active!==false) ||
      change.afterMetadata?.hp?.value===0))bonds.lost(item);
    else if(marker(item)?.bond && (change.metadataFields?.hp || change.metadataFields?.hpMax))
      bonds.hpChanged(item,change.afterMetadata.hp?.value,change.afterMetadata.hpMax?.value);
    if (marker(item) && marker(item).spellId!=="phantom-steed" && !packSpells[marker(item).spellId]?.renew && !marker(item).rise &&
        change.metadataFields?.hp && change.afterMetadata.hp?.value===0) removed.set(item.id,item);
    for(const parent of change.before?.conditions || []){
      const id=parent.parentEffectId;
      if(!id || !faithful(parent,id,change.id) || change.after.conditions.some(c=>faithful(c,id,change.id)))continue;
      for(const token of items){
        const p=marker(token);
        if(p?.spellId===FAITHFUL_SUMMONS && p.instanceId===id && p.casterId===change.id)removed.set(token.id,token);
      }
    }
    for(const pill of change.before?.spells || []) {
      if (!pill.castContext?.pack || pill.casterId!==change.id) continue;
      const after=change.after?.spells?.find(p=>p.instanceId===pill.instanceId && p.active!==false);
      for(const token of items) if (belongs(token,pill) && !plan.escapedPack?.includes(token.id) &&
          !(after && belongs(token,after))) removed.set(token.id,token);
    }
  }
  const result=[];
  for(const desc of descriptors.filter(d=>["pack:cast","pack:rise","pack:manage"].includes(d?.type))) {
    check(await OBR.player.getRole()==="GM","Evocazione riservata al GM.");
    if(desc.type==="pack:rise"){
      result.push(await raiseZombie(desc,plan,items,await load()));
      continue;
    }
    const feature=desc.spellId===FAITHFUL_SUMMONS;
    const rule=packSpells[desc.spellId];
    if(rule?.insect && desc.type==="pack:manage"){
      const insect=items.find(t=>t.id===desc.targetId),p=marker(insect);
      check(p?.insect && p.spellId===desc.spellId && p.casterId===desc.casterId && p.instanceId===desc.expected,
        "Insetto non più trasformato.");
      removed.set(insect.id,insect);continue;
    }
    if(desc.spellId==="planar-ally"){
      const link=desc.record?.pack?.choices?.link;
      if(desc.type==="pack:manage"){
        const target=items.find(t=>t.id===desc.targetId);
        const current=marker(target) || meta(target)?.planarAgreement;
        if(!current || current.casterId!==desc.casterId || current.instanceId!==desc.expected)throw Error("Accordo cambiato.");
        if(current.spellId==="planar-ally")removed.set(target.id,target);
        else patches.push(allyLink(target,desc.casterId,null));
        continue;
      }
      if(link){
        const target=items.find(t=>t.id===link);
        await checkNear(OBR,desc.casterId,target,18);
        patches.push(allyLink(target,desc.casterId,desc.instanceId));continue;
      }
    }
    if(!rule || (desc.type==="pack:manage" && !rule.bond))throw Error("Evocazione non valida.");
    const bond=rule.bond && bonds.prepare(desc);
    if(rule.bond && !bond)continue;
    if(feature){
      const source=plan.changes.find(c=>c.id===desc.casterId);
      const matches=c=>faithful(c,desc.instanceId,desc.casterId);
      check(faithfulTrigger(items.find(t=>t.id===desc.casterId)) && source?.after?.conditions?.some(matches) &&
        !source.before?.conditions?.some(matches),"Evocazioni Fedeli non disponibile.");
    }
    const pill=feature || rule.renew || rule.record?{castContext:desc.record}:plan.changes.find(c=>c.id===desc.casterId)?.after?.spells?.find(p=>p.casterId===desc.casterId &&
      p.instanceId===desc.instanceId && p.spellId===desc.spellId && p.active!==false);
    check(pill?.castContext?.pack,"Legame di evocazione non valido.");
    const book=rule.sign?signBook(desc.spellId,items.find(t=>t.id===desc.casterId),pill.castContext.pack.option):
      desc.spellId==="simulacrum"?copiesBook(items):desc.spellId==="xanathar-servitore-minuscolo"?servantBook():await load();
    const group=await spawn(desc,pill,items.filter(t=>!removed.has(t.id)),book,bond);
    if(bond)await bonds.bind(group.tokens[0],bond);
    for(const token of group.tokens || group.forms.map(f=>f.after))marker(token).commandId=commandId;
    result.push(group);
  }
  const returning=[...removed.values()].filter(t=>marker(t)?.insect);
  if(returning.length){
    result.unshift({type:"pack:form",forms:returning.map(originalForm)});
    for(const t of returning)removed.delete(t.id);
  }
  if(removed.size)result.unshift({type:"pack:remove",tokens:[...removed.values()]});
  return {effects:result,items,patches};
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
