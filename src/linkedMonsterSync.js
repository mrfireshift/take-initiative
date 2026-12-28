// The same effects transaction commits the sheet, source version and numeric changes.
// A maximum correction is not damage (no concentration, death saves or reactions).
import { ACTOR_META_KEY as K, createActorProfileId } from "./actorIdentityCore.js";
import { bossMetadataSnapshot, isBossActionCreature } from "./bossActionExecutionCore.js";
import { planMonsterHitPointsImport } from "./monsterHitPointsImportCore.js";
import { maxHpEffectiveValues } from "./maxHpModifierCore.js";
import { transformationHpPill } from "./transformationHpCore.js";
import { MONSTER_STATBLOCK_FIELDS, monsterStatblockOf } from "./monsterStatblockShareCore.js";
import { quickActionResourcePools } from "./quickActionsCore.js";
import { monsterLegendaryOf } from "./monsterLegendaryCore.js";

export function refreshSignature(items) {
  return JSON.stringify(items.filter(i=>i.metadata?.[K]?.linkedMonster).map(i=>{
    const m=i.metadata[K];
    return [i.id,m.linkedMonster,...(m.sheetPending?[m.conditions,m.hp,m.hpMax,m.classFeatureState,m.sharedHpSourceId]:[])];
  }));
}

export function planModelRefresh(model,targets,items,{assign=false,now=Date.now()}={}) {
  const updates=[], excluded=[], conflicts=[];
  const byId=new Map(items.map(item=>[item.id,item]));
  const seen=new Set();
  for (const {id} of targets) {
    const item=byId.get(id);
    const meta=item?.metadata?.[K] ?? {};
    const previous=meta.initiativeCard ?? {};
    if (!item || seen.has(id)) { conflicts.push({id,reason:"missing"}); continue; }
    seen.add(id);
    if (!isBossActionCreature(item) || item.attachedTo || meta.sceneClone || meta.attitude==="pc" ||
        previous.followsCharacter || (!assign && (meta.linkedMonster?.id!==model.id || meta.linkedMonster.version===model.version))) {
      excluded.push(id); continue;
    }
    const fields={};
    const set=(field,value)=>{fields[field]={mode:"set",value,expected:bossMetadataSnapshot(meta,field)};};
    const check=field=>{fields[field]={mode:"assert",expected:bossMetadataSnapshot(meta,field)};};
    const actorProfileId=meta.actorProfileId || previous.actorProfileId || createActorProfileId();
    const card={...previous};
    for (const key of MONSTER_STATBLOCK_FIELDS) delete card[key];
    Object.assign(card,monsterStatblockOf(model.card),{actorProfileId,updatedAt:Math.max(now,(Number(previous.updatedAt)||0)+1)});
    const before=previous.monster?.hitPoints?.value;
    const after=card.monster?.hitPoints?.value;
    if (transformationHpPill(meta.conditions)) {conflicts.push({id,reason:"transformed"});continue;}
    if (after && (meta.hp==null && meta.hpMax==null || !assign && before!==after)) {
      const proposed=planMonsterHitPointsImport({items,sourceId:id,hp:after,overwrite:true});
      const full=proposed.updates[0]?.hpMax;
      const expected=before && maxHpEffectiveValues({hp:before,hpMax:before},meta).hpMax;
      if (!full || ((meta.hp!=null || meta.hpMax!=null) && (!Number.isInteger(meta.hp) ||
          meta.hpMax!==expected || meta.hp>meta.hpMax || meta.hp<0 || previous.bossActionBinding))) {
        conflicts.push({id,reason:proposed.skipped[0]?.reason || "special-max"});continue;
      }
      if (meta.hp>0 && full<=meta.hpMax-meta.hp) {conflicts.push({id,reason:"would-drop"});continue;}
      set("hpMax",full);
      set("hp",meta.hp==null ? full : meta.hp===0 ? 0 : Math.max(0,full-(meta.hpMax-meta.hp)));
      check("sharedHpSourceId");
    }
    const state=meta.classFeatureState;
    if (state?.resources) {
      const current=structuredClone(state);
      const pools=actions=>new Map((actions ?? []).flatMap(action=>quickActionResourcePools(action)
        .map(pool=>[pool.id,{max:pool.capacity.value,action}])));
      const next=pools(card.quickActions);
      let changed=false,conflict=false;
      for (const [pool,{max,action}] of pools(previous.quickActions)) {
        const counter=current.resources[pool];
        if (!Number.isInteger(counter?.current)) continue;
        const spent=Math.max(0,max-counter.current);
        const replacement=next.get(pool);
        if (!replacement || replacement.action.spellId!==action.spellId ||
            (action.id.startsWith("import-") && replacement.action.label!==action.label)) {
          if (spent) conflict=true;
          else {delete current.resources[pool];changed=true;}
        } else if (replacement.max!==max) {
          counter.current=Math.max(0,replacement.max-spent);
          changed=true;
        }
      }
      if (conflict) {conflicts.push({id,reason:"spent-resource"});continue;}
      if (changed) set("classFeatureState",current);
      else check("classFeatureState");
    }
    const legend=monsterLegendaryOf(card.monster);
    if (!meta.epic && !meta.paragon && legend) {
      for (const [field,max] of [["legendary",legend.actions],["legendaryResistances",legend.resistances]]) {
        const old=meta[field];
        if (!old) set(field,{max,current:max});
        else if (!assign && old.max!==max && Number.isInteger(old.current) && Number.isInteger(old.max))
          set(field,{...old,max,current:Math.max(0,max-(old.max-old.current))});
      }
    }
    check("attitude");check("conditions");check("sceneClone");
    set("actorProfileId",actorProfileId);
    if (meta.sheetPending) fields.sheetPending={mode:"delete",expected:bossMetadataSnapshot(meta,"sheetPending")};
    set("assetMonster",true);
    set("initiativeCard",card);
    set("linkedMonster",{id:model.id,version:model.version});
    updates.push({id,fields});
  }
  return {updates,excluded,conflicts};
}
