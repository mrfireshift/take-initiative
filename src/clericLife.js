import { ID } from "./constants.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { oathTargetType } from "./paladinTurning.js";
import { choiceForm,totalField,invalid } from "./pcAttackChoiceFields.js";
import { PRESERVE_LIFE } from "./clericOptions.js";
import { quickHPStateOf } from "./quickHpCore.js";

const data=item=>item?.metadata?.[ID+"/meta"] || {};
const budget=card=>5*(card?.characterBuild?.find(c=>c.classId==="chierico")?.level || 0);
const field=id=>"heal-"+id;

function allowance(item) {
  const meta=data(item);
  if (!Number.isInteger(meta.hp) || !Number.isInteger(meta.hpMax) || meta.hpMax<=0 || meta.hp<0 ||
    ["undead","construct"].includes(oathTargetType(item)) ||
    hasEffectiveCondition(meta.conditions?.instances ?? meta.conditions,"Morto")) return 0;
  const {hp,hpMax}=quickHPStateOf(meta);
  return Math.max(0,Math.floor(hpMax/2)-hp);
}

export function preserveForm({card,item,selectedItems=[],creatures=[]},remaining) {
  const total=budget(card);
  const current=new Map([item,...creatures].filter(Boolean).map(t=>[t.id,t]));
  const targets=selectedItems.map(t=>current.get(t.id) || t);
  const fields=targets.flatMap(target=>{
    const cap=Math.min(total,allowance(target));
    return cap ? [totalField(field(target.id),(target.name || target.id)+" · max "+cap,1,cap)] : [];
  });
  const blocker=targets.length!==fields.length ? "Seleziona solo creature ferite sotto metà PF, vive, diverse da costrutti e non morti." : "";
  return choiceForm("Distribuisci PF",fields,"Fino a "+total+" PF entro 9 m, anche a te. Escludi costrutti e non morti.",
    (values,actor,ids)=>{
      if (!ids.length || ids.length!==targets.length || targets.some(t=>!ids.includes(t.id))) return invalid("Seleziona chi riceve PF.");
      const healing=targets.map(t=>({id:t.id,amount:Number(values[field(t.id)]),hp:data(t).hp,hpMax:data(t).hpMax}));
      if (healing.reduce((sum,t)=>sum+t.amount,0)>total) return invalid("Puoi distribuire al massimo "+total+" PF.");
      return {fn:"activateClassFeature",params:{sourceId:actor,featureId:PRESERVE_LIFE,targetIds:ids,healing}};
    },{selectionTargets:true,includeSource:true,targetLabel:"Destinatari",disabledReason:remaining || blocker,
      resetOnTarget:fields.map(f=>f.id),resetOnTurn:fields.map(f=>f.id)});
}

export function preserveAllocations(card,targets,healing) {
  if (!Array.isArray(healing) || !healing.length || targets.length!==healing.length ||
    new Set(healing.map(h=>h.id)).size!==targets.length) throw new Error("Verifica i destinatari di Preservare Vita.");
  if (targets.some(t=>!t?.id)) throw new Error("Un destinatario non è più disponibile.");
  let left=budget(card);
  const groups=new Set();
  return targets.map(target=>{
    const meta=data(target);
    const group=meta.sharedHpSourceId || target.id;
    if (groups.has(group)) throw new Error("Una sola cura per gruppo con PF condivisi.");
    groups.add(group);
    const entry=healing.find(h=>h.id===target.id);
    if (!entry || entry.hp!==meta.hp || entry.hpMax!==meta.hpMax) throw new Error("Destinatario o PF cambiati.");
    if (!Number.isInteger(entry.amount) || entry.amount<1 || entry.amount>allowance(target))
      throw new Error("Verifica il tipo di creatura e il limite di metà PF.");
    left-=entry.amount;
    if (left<0) throw new Error("Superi la riserva di Preservare Vita.");
    return entry;
  });
}
