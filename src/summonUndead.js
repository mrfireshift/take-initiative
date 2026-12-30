import {ID} from "./constants.js";
import {createActorProfileId} from "./actorIdentityCore.js";
import {sanitizeInitiativeCard} from "./initiativeCards.js";
import {packOptions} from "./summonPackCore.js";
import {controlPatch} from "./summonControl.js";
import {placementFloor} from "./classPlacementFloor.js";
import {spellAreaOriginWithinRange} from "./spellAreaPlacementCore.js";

const key=ID+"/meta";
export const day=14400;
export function canRenew(item,casterId,spellId,option){
  const meta=item?.metadata?.[key],p=meta?.spellPack;
  return !!p && p.casterId===casterId && p.spellId===spellId && p.remaining>0 && meta.hp>0 &&
    item.layer==="CHARACTER" && !item.attachedTo && option.names.includes(p.ref.split("|")[0]);
}
export async function renewPatches(obr,casterId,spellId,ctx) {
  const [items,dpi,scale,bounds]=await Promise.all([obr.scene.items.getItems(),obr.scene.grid.getDpi(),
    obr.scene.grid.getScale(),obr.scene.items.getItemBounds([casterId])]);
  const floor=placementFloor(casterId);
  const {members,option,choices}=ctx.pack;
  const bracket=packOptions(spellId,Number(ctx.slotLevel),choices)[option];
  if(!bracket || !members.length || members.length>bracket.count || new Set(members.map(m=>m.id)).size!==members.length)
    throw Error("Quantità non valida per il rinnovo.");
  return members.map(({id,ref})=>{
    const item=items.find(t=>t.id===id);
    if(!canRenew(item,casterId,spellId,bracket) || item.metadata[key].spellPack.ref!==ref)
      throw Error("Controllo scaduto o pedina non disponibile.");
    if(placementFloor(id)!==floor || !spellAreaOriginWithinRange({origin:item.position,casterOrigin:bounds?.center ||
      items.find(t=>t.id===casterId)?.position,range:{value:3,unit:"m"},dpi,scale:scale?.parsed}))
      throw Error("Per il rinnovo la pedina deve trovarsi entro 3 m.");
    const meta=item.metadata[key];
    const patch=controlPatch(item,{...meta.spellPack,remaining:day,limit:day});
    patch.fields.hp={mode:"assert",expected:{present:true,value:meta.hp}};
    return patch;
  });
}
export function danceBonus(actor,mod) {
  if(!Number.isInteger(mod) || Math.abs(mod)>15)throw Error("Inserisci il modificatore di caratteristica da incantatore.");
  for(const action of actor.initiativeCard.quickActions || []){
    if(action.kind!=="attack")continue;
    action.attackBonus+=mod;
    const hit=action.components?.[0];
    if(hit && mod)hit.formula+=mod>0?"+"+mod:String(mod);
  }
  actor.initiativeCard=sanitizeInitiativeCard(actor.initiativeCard);
}
// XGE supplies the creature itself. It is not a Monster Manual entry.
export function servantBook(){
  const row={ref:"Tiny Servant|XGE",name:"Tiny Servant",type:"construct",dice:4};
  const index=new Map([[row.ref,row]]);
  const abilityModifiers={str:-3,dex:3,con:0,int:-4,wis:0,cha:-5};
  return {index,picture:async()=>"",prepare:async members=>members.map(m=>{
    if(!index.has(m.ref))throw Error("Oggetto non valido.");
    const actorProfileId=createActorProfileId();
    const initiativeCard=sanitizeInitiativeCard({actorProfileId,armorClass:15,abilityModifiers,savingThrows:abilityModifiers,
      speed:9,passivePerception:10,senses:{blindsight:18},damageDefenses:{immunities:["poison","psychic"]},
      monster:{source:"manual",tokenSize:"tiny",hitPoints:{value:10,formula:"4d4"},speeds:{climb:9},
        conditionImmunities:["accecato","affascinato","assordato","indebolimento","spaventato","paralizzato","pietrificato","avvelenato"]},
      quickActions:[{id:"slam",kind:"attack",label:"Schianto",range:"melee",attackBonus:5,components:[{type:"bludgeoning",formula:"1d4+3"}]}],
      notes:"Vista cieca entro 18 m. A 0 PF i danni in eccesso si trasferiscono all’oggetto."});
    return {row,cells:1,actor:{hp:10,hpMax:10,initiativeCard,actorProfileId}};
  })};
}
