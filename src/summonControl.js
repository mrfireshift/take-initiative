import {ID} from "./constants.js";
import {packSpells} from "./summonPackCore.js";
import {roundAnchoredDelta} from "./effectsMutationCore.js";

const meta=item=>item?.metadata?.[ID+"/meta"];
const mark=item=>meta(item)?.spellPack;
const set=(old,value)=>({mode:"set",value,expected:{present:old!==undefined,value:old}});
export function controlPatch(item,next,hostile=false) {
  const before=meta(item);
  return {id:item.id,fields:{spellPack:set(before.spellPack,next),...(hostile?{attitude:set(before.attitude,"enemy")}:{})}};
}

// The spell and the period without control have separate lifetimes. Time spent
// before concentration broke counts towards an elemental's original hour.
export function packClock(items,plan,roundTick,operations) {
  const patches=[],expired=[],escaped=[];
  for(const item of items){
    const p=mark(item);
    if(!p)continue;
    if(p.remaining>0 && roundTick){
      if(!roundTick.targetIds?.includes(item.id))continue;
      const delta=roundAnchoredDelta(roundTick,p.startedRound);
      if(!delta)continue;
      const remaining=Math.min(p.limit,p.remaining+delta);
      if(remaining<=0 && packSpells[p.spellId]?.renew)
        patches.push({id:item.id,fields:{...controlPatch(item,{...p,remaining:0,uncontrolled:true}).fields,
          attitude:set(meta(item).attitude,"neutral")}});
      else if(remaining<=0)expired.push(item.id);
      else patches.push(controlPatch(item,{...p,remaining}));
      continue;
    }
    const phantom=p.spellId==="phantom-steed";
    const kind=packSpells[p.spellId]?.escape;
    if((!kind && !phantom) || p.detached)continue;
    const change=plan.changes.find(c=>c.id===p.casterId);
    const matches=s=>s.instanceId===p.instanceId && s.spellId===p.spellId && s.casterId===p.casterId &&
      s.castContext?.pack?.members?.some(m=>m.id===item.id && m.ref===p.ref);
    const before=change?.before?.spells?.find(matches);
    if(!before || change.after.spells.some(matches))continue;
    if(phantom){
      escaped.push(item.id);
      const m=meta(item);
      const patch=controlPatch(item,{...p,detached:true,remaining:10,limit:10});
      patch.fields.inInitiative=set(m.inInitiative,false);
      patch.fields.initiativeCard=set(m.initiativeCard,{...m.initiativeCard,speed:0,quickActions:[],
        notes:"Destriero in dissolvenza · un minuto per scendere."});
      patches.push(patch);
      continue;
    }
    // Dispel Magic removes the spell itself. Only a loss of concentration
    // leaves a living, uncontrolled creature behind.
    if(operations.some(op=>op.type==="spell:remove-requested" && op.targetIds?.includes(p.casterId) &&
      (op.instanceId===p.instanceId || (!op.instanceId && op.name && op.name===before.name))))continue;
    const tick=operations.find(o=>o.type==="effects:tick-boundaries");
    const remaining=Number(before.turns)+(roundTick?roundAnchoredDelta(roundTick,before.appliedAt?.round):0);
    if(!(remaining>0) || (tick && remaining<=1) || (kind!=="hour" && !p.uncontrolled))continue;
    const turns=kind==="hour"?remaining:p.linger;
    if(!(turns>0))continue;
    escaped.push(item.id);
    patches.push(controlPatch(item,{...p,detached:true,uncontrolled:true,remaining:turns,limit:turns,
      startedRound:roundTick?.nextRound ?? before.appliedAt?.round},true));
  }
  return {patches,expired,escaped};
}

export async function loseControl(obr,item,current=()=>true) {
  const p=mark(item),kind=packSpells[p?.spellId]?.escape;
  if(!p || p.uncontrolled || p.talisman || !["demon","devil"].includes(kind) || await obr.player.getRole()!=="GM")return;
  const {askGame}=await import("./gameQuestion.js");
  const devil=kind==="devil";
  const roll=await askGame(obr,{actorId:item.id,current,title:devil?"Ordine fallito · immune agli ordini":"TS Carisma superato · controllo perso",
    subject:"Se la concentrazione termina in anticipo",action:"Registra perdita del controllo",
    field:{label:devil?"3d6 minuti":"1d6 round",integer:true,min:devil?3:1,max:devil?18:6}});
  if(roll==null || !current())return;
  const {requireAppliedEffectsMutation,runEffectsMutation}=await import("./effectsMutations.js");
  requireAppliedEffectsMutation(await runEffectsMutation([],{kind:"spell",targetIds:[item.id],label:"Perdita del controllo · "+item.name,
    metadataPatches:[controlPatch(item,{...p,uncontrolled:true,linger:Number(roll)*(devil?10:1)},true)]}));
}

export async function demonTurnEnd(obr,boundaries,current){
  const ids=boundaries.filter(b=>b.phase==="end").map(b=>b.actorId);
  if(!ids.length)return;
  for(const item of await obr.scene.items.getItems(ids)){
    const p=mark(item);
    if(!current() || p?.spellId!=="xanathar-evoca-demone-maggiore" || p.uncontrolled)continue;
    const {askGame}=await import("./gameQuestion.js");
    const yes=await askGame(obr,{actorId:item.id,current,title:"TS Carisma del demone",
      subject:"Svantaggio se è stato pronunciato il vero nome. Se fallisce, annulla.",action:"TS superato"});
    if(yes)await loseControl(obr,item,current);
  }
}
