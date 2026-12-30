import {packSpells} from "./summonPackCore.js";
import {localPortrait} from "./summonCopies.js";
import {tokenCells} from "./tokenCellsCore.js";
import {spellAreaOriginWithinRange} from "./spellAreaPlacementCore.js";
import {createActorProfileId} from "./actorIdentityCore.js";
import {sanitizeInitiativeCard} from "./initiativeCards.js";

export function signBook(spellId,caster,option){
  const rule=packSpells[spellId];
  const icon=rule.lights && option===0?"double":rule.icon;
  const image=(rule.double && localPortrait(caster)) || "/spell-token-sign-"+icon+".svg";
  const row={name:rule.label,ref:"sign:"+spellId,cr:0,image};
  const cells=rule.sizes?option+1:rule.double?Math.min(4,Math.max(1,Math.round(tokenCells(caster)||1))):1;
  return {index:new Map([[row.ref,row]]),picture:async()=>image,prepare:async members=>members.map(()=>{
    const actor={};
    if(rule.hp){
      const actorProfileId=createActorProfileId();
      const servant=spellId==="unseen-servant";
      Object.assign(actor,{hp:1,hpMax:1,actorProfileId,initiativeCard:sanitizeInitiativeCard({actorProfileId,
        ...(servant?{armorClass:10,abilityModifiers:{str:-4}}:{}),quickActions:[],notes:rule.note})});
    }
    return {row,cells,actor};
  })};
}

export function checkSigns(rule,caster,positions,choices,dpi,scale){
  if(!["gm","all"].includes(choices.visibility))throw Error("Scegli la visibilità dei segnalini.");
  if(rule.fixed && (caster.position.x!==positions[0].position.x || caster.position.y!==positions[0].position.y))
    throw Error("Evocatore spostato. Ripeti l’anteprima.");
  if(rule.lights && positions.length>1){
    const near=(a,b)=>spellAreaOriginWithinRange({origin:a.position,casterOrigin:b.position,
      range:{value:6,unit:"m"},dpi,scale:scale?.parsed});
    if(!positions.every(a=>positions.some(b=>a!==b && near(a,b))))throw Error("Ogni luce deve avere un’altra luce entro 6 m.");
  }
}
