import {ID} from "./constants.js";
import {packSpells} from "./summonPackCore.js";
import {warlockPact} from "./warlockPact.js";
import {CREATURE_TYPES} from "./transformationFormsCore.js";
import {readInitiativeCardRegistry} from "./initiativeCards.js";
import {findInitiativeCardRegistryEntry} from "./initiativeCardRegistryCore.js";

const meta=t=>t?.metadata?.[ID+"/meta"];
const fail=message=>{throw Error(message);};
const set=(old,value)=>({mode:"set",expected:{present:old!==undefined,value:old},value});
export function bondState(caster,spellId,items){
  const family=packSpells[spellId].bond;
  const source=meta(caster);
  const saved=source?.summonBonds?.[family];
  const matches=items.filter(t=>{
    const p=meta(t)?.spellPack;
    return p?.bond===family && (p.casterId===caster.id || (saved && meta(t).actorProfileId===saved.actorProfileId));
  });
  const live=matches[0];
  const chain=family==="familiar" && !!warlockPact(source?.initiativeCard).chain;
  const pact=chain && source.initiativeCard.spellbook?.pact;
  const linked=pact?.links?.find(l=>l.field==="familiar");
  const conflict=matches.length>1 || (live && (!saved || meta(live).actorProfileId!==saved.actorProfileId ||
    saved.status!=="present" || meta(live).spellPack.instanceId!==saved.instanceId)) ||
    (linked && items.some(t=>t.id===linked.id && t.id!==live?.id));
  return {family,saved,live,chain,conflict};
}

// Only the identity, form and vitals travel in the caster's actor archive.
// The resting sheet is local to the scene and never contains a second bond.
function remember(token,status,hp){
  const m=meta(token),p=m.spellPack;
  return {status,spellId:p.spellId,instanceId:p.instanceId,actorProfileId:m.actorProfileId,
    name:token.name,ref:p.ref,nature:p.nature,hp:hp??m.hp,hpMax:m.hpMax};
}
function resting(token){
  const m=meta(token);
  return structuredClone({actorProfileId:m.actorProfileId,initiativeCard:m.initiativeCard,
    conditions:m.conditions,initiative:m.initiative,initTouched:m.initTouched,tempHp:m.tempHp});
}
export function bondChanges(items,patches,removed) {
  const updates=new Map();
  function save(caster,family,value,rest,token){
    const source=meta(caster);
    let fields=updates.get(caster);
    if(!fields){
      fields={summonBonds:set(source.summonBonds,{...source.summonBonds})};
      patches.push({id:caster.id,fields});
      updates.set(caster,fields);
    }
    fields.summonBonds.value[family]=value;
    if(rest!==undefined){
      fields.summonResting??=set(source.summonResting,{...source.summonResting});
      fields.summonResting.value[family]=rest;
      const card=source.initiativeCard;
      if(family==="familiar" && warlockPact(card).chain){
        const spellbook=card.spellbook || {},pact={...spellbook.pact};
        pact.links=(pact.links || []).filter(l=>l.field!=="familiar");
        if(token){
          pact.familiar=pact.familiar || token.name.slice(0,60);
          pact.links.push({field:"familiar",name:pact.familiar,id:token.id});
        }
        fields.initiativeCard=set(card,{...card,spellbook:{...spellbook,pact}});
      }
    }
  }
  function hpChanged(item,hp=meta(item).hp,hpMax=meta(item).hpMax){
    const m=meta(item),p=m.spellPack;
    const caster=items.find(t=>meta(t)?.summonBonds?.[p.bond]?.actorProfileId===m.actorProfileId);
    if(!caster || meta(caster).summonBonds[p.bond].instanceId!==p.instanceId)return;
    const updated={...remember(item,hp>0?"present":"fallen",hp),hpMax};
    save(caster,p.bond,updated,hp>0?undefined:resting(item));
  }
  function prepare(desc){
    const caster=items.find(t=>t.id===desc.casterId);
    if(!caster)fail("Evocatore non disponibile.");
    const state=bondState(caster,desc.spellId,items);
    const {saved,live,family,conflict}=state;
    const action=desc.type==="pack:manage"?desc.action:"cast";
    const choices=desc.record?.pack?.choices || {};
    if(conflict || (saved?.instanceId || "")!==(desc.expected || choices.expected || ""))
      fail("Legame cambiato. Controlla le pedine e riapri la magia.");
    if(action==="release" || action==="dismiss"){
      if(family==="homunculus")fail("Il legame dura finché l’omuncolo è in vita.");
      if(!saved || (action==="dismiss" && !live))fail("Creatura non disponibile.");
      if(live)removed.set(live.id,live);
      if(action==="release")save(caster,family,null,null);
      else save(caster,family,remember(live,"away"),resting(live));
      return;
    }
    const returning=action==="return";
    if(family==="homunculus" && !returning && saved)fail("Hai già un omuncolo.");
    if(returning && (!saved || live || !(saved.hp>0) || saved.spellId!==desc.spellId ||
        (saved.status!=="present" && !(family==="familiar" && saved.status==="away")) ||
        desc.record.pack.members[0]?.ref!==saved.ref))fail("Richiamo non disponibile.");
    if(!returning && action!=="cast")fail("Azione non disponibile.");
    if(family==="steed" && saved && (saved.spellId!==desc.spellId || saved.ref!==desc.record.pack.members[0]?.ref))
      fail("Sciogli prima il legame con la cavalcatura attuale.");
    if(live)removed.set(live.id,live);
    return {...state,caster,returning,choices};
  }
  async function bind(token,state){
    const {family,caster,saved,live,chain,returning,choices}=state;
    const m=meta(token),p=m.spellPack,card=m.initiativeCard;
    const same=saved?.ref===p.ref;
    const rest=live?resting(live):meta(caster).summonResting?.[family];
    p.bond=family;
    p.nature=family==="homunculus"?"construct":saved?.nature || choices.nature || "celestial";
    if(family!=="homunculus" && !["fey","celestial","fiend"].includes(p.nature))fail("Natura dello spirito non valida.");
    m.creatureType=CREATURE_TYPES[p.nature];
    if(saved){
      if(returning && saved.status==="present")p.instanceId=saved.instanceId;
      m.actorProfileId=card.actorProfileId=saved.actorProfileId;
      if(same || saved.name!==saved.ref.split("|")[0])token.name=saved.name;
      if(same){
        if(rest?.actorProfileId===saved.actorProfileId && rest.initiativeCard)
          m.initiativeCard=structuredClone(rest.initiativeCard);
        else if(returning){
          const archive=await readInitiativeCardRegistry().catch(()=>null);
          const entry=findInitiativeCardRegistryEntry(archive?.registry || {},token);
          const profile=entry?.profile || entry;
          if(!entry?.deleted && profile?.actorProfileId===saved.actorProfileId && profile.monster?.ref===saved.ref)
            m.initiativeCard=structuredClone(profile);
        }
        m.hpMax=saved.hpMax;
        const keepHealth=returning || (live && family==="familiar");
        m.hp=keepHealth?(live?meta(live).hp:saved.hp):m.hpMax;
        if((keepHealth || p.spellId==="find-steed") && rest?.actorProfileId===saved.actorProfileId){
          for(const k of ["conditions","tempHp","initiative","initTouched"])if(rest[k]!=null)m[k]=rest[k];
        }
      }
    }
    if(family==="steed"){
      const sheet=m.initiativeCard;
      if(sheet.abilityModifiers?.int<-2){
        const gain=-2-sheet.abilityModifiers.int;
        sheet.abilityModifiers.int=-2;
        if(Number.isFinite(sheet.savingThrows?.int))sheet.savingThrows.int+=gain;
      }
      const note="Cavalcatura · INT almeno 6. Comprende una lingua del cavaliere. Telepatia entro 1,5 km. In sella puoi condividere gli incantesimi che hanno come bersaglio solo te.";
      if(!sheet.notes?.includes(note))sheet.notes=[sheet.notes,note].filter(Boolean).join("\n");
    }
    if(family==="familiar" && !chain){
      const sheet=m.initiativeCard;
      sheet.quickActions=(sheet.quickActions || []).filter(a=>a.kind!=="attack");
      const note="Famiglio · non può attaccare. Telepatia e incantesimi a contatto entro 30 m, usando la sua reazione per il contatto.";
      if(!sheet.notes?.includes(note))sheet.notes=[sheet.notes,note].filter(Boolean).join("\n");
    }
    save(caster,family,remember(token,"present"),null,token);
  }
  function lost(item){
    const caster=items.find(t=>meta(t)?.summonBonds?.homunculus?.actorProfileId===meta(item).actorProfileId);
    if(caster)save(caster,"homunculus",null,null);
    removed.set(item.id,item);
  }
  return {prepare,bind,hpChanged,lost};
}
