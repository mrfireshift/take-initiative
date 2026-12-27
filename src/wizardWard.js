import { ID } from "./constants.js";
import { magicSchool } from "./barbarianWild.js";
import { getClassFeatureResourcePool } from "./classFeatureCatalog.js";
import { resolveClassFeatureResourceMaximum } from "./classFeatureCore.js";
import { abjurerLevel, WARD_HP } from "./wizardOptions.js";

// An absent pool means the ward hasn't been created since the last long rest.
// A zero balance is still a ward. Use the same pool for casts and damage.
export function wardState(item) {
  const meta=item?.metadata?.[ID+"/meta"];
  const card=meta?.initiativeCard;
  const level=abjurerLevel(card);
  if (level<2) return null;
  const pool=getClassFeatureResourcePool(WARD_HP);
  const stored=meta.classFeatureState?.resources?.[WARD_HP];
  const {characterBuild,abilityModifiers}=card;
  const maximum=resolveClassFeatureResourceMaximum(pool,characterBuild,abilityModifiers).maximum ?? stored?.maximum ?? null;
  const current=stored ? Math.min(stored.current ?? 0,maximum ?? 9999) : null;
  return {current,maximum,level,pool,characterBuild,abilityModifiers,
    expectedWard:stored?.current ?? null,wardLevel:level,wardInt:abilityModifiers?.int ?? null};
}

export function wardAdjustment(item,ward,current,reason) {
  const {pool,maximum,characterBuild,abilityModifiers,expectedWard,wardLevel,wardInt}=ward;
  return {type:"class-feature:adjust-resource",operationId:"ward:"+reason+":"+item.id+":"+Date.now().toString(36),
    sourceId:item.id,pool,characterBuild,abilityModifiers,expectedWard,wardLevel,wardInt,adjustment:{current,maximum}};
}

export function arcaneWard(item,spell,slotLevel,choice) {
  if (!(spell?.level>=1) || magicSchool(spell)!=="Abiurazione") return {};
  const ward=wardState(item);
  if (!ward) return {};
  const {current,maximum}=ward;
  if (current===null) {
    if (choice===false || maximum===0) return {choice:false};
    if (choice===undefined) return {question:{
      title:"Creare Interdizione Arcana"+(maximum ? " ("+maximum+" PF)" : "")+"?",
      action:"Crea",alternate:"Senza interdizione",
      ...(maximum===null ? {field:{integer:true,min:1,max:9999,label:"PF massimi dell’interdizione"}} : {}),
    }};
    const hp=Number(choice);
    if (!Number.isInteger(hp) || hp<1 || hp>9999 || (maximum!==null && hp!==maximum))
      throw new Error("Verifica i PF di Interdizione Arcana.");
    return {choice:hp,operation:wardAdjustment(item,{...ward,maximum:hp},hp,"create")};
  }
  if (choice!==undefined && choice!==false) throw new Error("Interdizione Arcana già creata.");
  const level=Math.max(spell.level,Math.min(9,Number(slotLevel)||0));
  const next=Math.min(maximum,current+2*level);
  return next>current ? {operation:wardAdjustment(item,ward,next,"restore")} : {};
}

export async function resolveWard(item,spell,slotLevel,ask) {
  const plan=arcaneWard(item,spell,slotLevel);
  if (!plan.question) return plan;
  const answer=await ask(plan.question);
  if (answer==null) return null;
  return arcaneWard(item,spell,slotLevel,answer===true ? wardState(item).maximum : answer);
}
