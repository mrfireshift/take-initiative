import { ID } from "./constants.js";
import { CAVALCADE, cavalcadeOffer } from "./sorcererOptions.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { planCleanseTarget } from "./cleanseSpellRules.js";
import { getSpellDefinition } from "./spells-srd.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { pcMonsterAreaRuleId } from "./pcAttackBreathId.js";
import { calculateQuickHPChange, QUICK_HP_MODES } from "./quickHpCore.js";
import { choiceForm, invalid } from "./pcAttackChoiceFields.js";
import { areaHitsBounds, buildRectangleArea, snappedAreaLength } from "./aoeGeometryCore.js";
import { spellAreaGridCells } from "./spellAreaPlacementCore.js";

const meta=item=>item?.metadata?.[ID+"/meta"] || {};
const guides="Scegli una casella adiacente allo Stregone e orienta il cubo.";
const changed="Il cubo o i bersagli sono cambiati. Scegli di nuovo il cubo.";

// The area tool already filters by walls and height. The caster can include the point of origin.
function recipients(area,sourceId,items) {
  const byId=new Map(items.map(item=>[item.id,item]));
  return [...new Set([sourceId,...area.targetIds])].map(id=>{
    const item=byId.get(id);
    if (!item) throw new Error(changed);
    const data=meta(item);
    const canHeal=Number.isInteger(data.hp) && data.hp>=0 && Number.isInteger(data.hpMax)
      && !data.sharedHpSourceId && !hasEffectiveCondition(data.conditions?.instances ?? data.conditions,"Morto");
    const cap=canHeal ? Math.max(0,Math.min(100,data.hpMax-data.hp)) : 0;
    // Only spells with a known level can be ended automatically. Leave uncatalogued effects to the table.
    const tracked=data[ID+"/spells"];
    const known=(Array.isArray(tracked)?tracked:[]).filter(s=>{
      const level=s?.castContext?.slotLevel;
      return (level!=null && level!=="" && Number.isInteger(Number(level)) && Number(level)>=0)
        || getSpellDefinition(s?.spellId)?.level!=null;
    });
    const target={...item,metadata:{...item.metadata,[ID+"/meta"]:{...data,[ID+"/spells"]:known}}};
    const {endSpells}=planCleanseTarget({spellId:"dispel-magic",item:target,slotLevel:6,levelOf:key=>getSpellDefinition(key)?.level});
    return {id,name:item.name || id,x:item.position?.x,y:item.position?.y,elevation:data.elevation,
      hp:data.hp,hpMax:data.hpMax,cap,spells:endSpells.map(s=>s.instanceId).sort()};
  });
}

function choices(rows,values) {
  return rows.map(({id})=>({id,hp:Number(values["heal-"+id] || 0),end:values["end-"+id]===true}))
    .filter(row=>row.hp!==0 || row.end);
}

function validate(rows,selected) {
  let total=0;
  const seen=new Set();
  for (const {id,hp,end} of selected) {
    const row=rows.find(row=>row.id===id);
    if (!row || seen.has(id) || (end && !row.spells.length)) return changed;
    if (!Number.isInteger(hp) || hp<0 || hp>row.cap) return "Controlla i PF assegnati a "+row.name+".";
    seen.add(id);
    total+=hp;
  }
  return total>100 ? "Puoi distribuire al massimo 100 PF." : "";
}

export function cavalcadeForm({item,turnState,values={}},blocked) {
  const offer=cavalcadeOffer(meta(item));
  const pending=values.cube;
  const options={ownTurn:true,targetLabel:"Cubo di 9 m",disabledReason:blocked || (!offer.available?"Punti stregoneria insufficienti.":"")};
  const turn=currentInitiativeTurnKey(turnState);
  const note="Azione · "+offer.label;
  if (!pending) return choiceForm("Scegli il cubo",[],note,
    (_,sourceId)=>({
      cell:{area:true,ruleId:pcMonsterAreaRuleId({shape:"cube",sizeFeet:30},"force"),prompt:guides},
      prepare:(area,items)=>({cube:{area,rows:recipients(area,sourceId,items),turn,points:offer.points}}),
    }),options);
  const fields=pending.rows.flatMap(row=>[
    ...(row.cap?[{id:"heal-"+row.id,type:"number",min:0,max:row.cap,label:row.name+" · fino a "+row.cap+" PF"}]:[]),
    ...(row.spells.length?[{id:"end-"+row.id,type:"checkbox",label:row.name+" · termina le magie fino al 6°"}]:[]),
  ]);
  fields.push({type:"refresh",label:"Riposiziona"});
  return choiceForm("Evoca",fields,note+" · fino a 100 PF in tutto",(data,sourceId)=>{
    const selected=choices(pending.rows,data);
    const error=validate(pending.rows,selected);
    if (error) return invalid(error);
    return {fn:"activateClassFeature",params:{sourceId,featureId:CAVALCADE,
      cavalcade:{...pending,choices:selected}}};
  },{...options,resetOnTurn:["cube",...fields.map(f=>f.id).filter(Boolean)]});
}

export async function planCavalcade(scene,sourceId,items,draft,instanceId,expect) {
  const {area,rows,choices:selected}=draft;
  const [dpi,scale,{readAbsoluteElevation},{splitByHeight},bounds]=await Promise.all([scene.grid.getDpi(),scene.grid.getScale(),
    import("./distance3d.js"),import("./areaHeightCore.js"),
    Promise.all(rows.map(row=>scene.items.getItemBounds([row.id])))]);
  const cells=spellAreaGridCells({value:9,unit:"m"},scale.parsed);
  if (!area || area.type!=="rectangle" || area.dpi!==dpi || area.widthSquares!==cells ||
      snappedAreaLength(area.start,area.end,dpi)!==cells || !bounds[0] ||
      JSON.stringify(rows)!==JSON.stringify(recipients(area,sourceId,items))) throw new Error(changed);
  const shape=buildRectangleArea(area.start,area.end,dpi,area.gridOrigin,cells);
  const {min,max}=bounds[0];
  const distance=Math.max(min.x-area.start.x,min.y-area.start.y,area.start.x-max.x,area.start.y-max.y);
  const byId=new Map(items.map(item=>[item.id,item]));
  const {hit}=splitByHeight({area:shape,solid:{kind:"column",squares:6},centreHeight:readAbsoluteElevation(byId.get(sourceId)),
    multiplier:scale.parsed.multiplier,hits:areaHitsBounds,candidates:rows.slice(1).map(({id},index)=>
      ({id,height:readAbsoluteElevation(byId.get(id)),bounds:bounds[index+1]}))});
  if (distance>dpi || distance<0 || hit.length!==rows.length-1) throw new Error(changed);
  const error=validate(rows,selected);
  if (error) throw new Error(error);
  const updates=[],operations=[],patches=[];
  for (const {id,hp,end} of selected) {
    const data=meta(byId.get(id));
    const guards=["conditions","tempHp","sharedHpSourceId",ID+"/spells"];
    patches.push({id,fields:Object.fromEntries(guards.map(key=>[key,{mode:"assert",expected:expect(data,key)}]))});
    if (hp) {
      const change=calculateQuickHPChange({mode:QUICK_HP_MODES.HEAL,value:hp,hp:data.hp,hpMax:data.hpMax,tempHp:data.tempHp});
      updates.push({itemId:id,hp:change.afterHP,hpMax:change.hpMax,tempHp:change.afterTempHp,
        hpIntent:{mode:QUICK_HP_MODES.HEAL,amount:hp,eventId:instanceId},
        expectedHP:expect(data,"hp"),expectedHPMax:expect(data,"hpMax")});
    }
    if (end) for (const spell of rows.find(row=>row.id===id).spells)
      operations.push({type:"spell:remove-requested",targetIds:[id],instanceId:spell});
  }
  if (updates.length) operations.unshift({type:"hp:set",updates});
  return {patches,operations,healed:updates.map(row=>row.itemId)};
}
