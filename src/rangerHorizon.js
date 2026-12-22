import { ID } from "./constants.js";

export const HORIZON="ranger-viandante-dell-orizzonte";
export const SLAYER="ranger-uccisore-di-mostri";
export const PORTAL=HORIZON+"-individuazione-dei-portali";
export const PLANAR=HORIZON+"-combattente-planare";
export const ETHEREAL=HORIZON+"-passo-etereo";
export const PREY=SLAYER+"-preda-dell-uccisore";

const directions=["a destra","in basso a destra","in basso","in basso a sinistra","a sinistra","in alto a sinistra","in alto","in alto a destra"];

// The GM supplies the set of planar portals, which the map cannot infer from artwork.
export async function detectPortal(sourceId,api,activate,expectedIds) {
  const {currentSceneEpoch,isCurrentSceneEpoch}=await import("./sceneEpoch.js");
  const sceneEpoch=currentSceneEpoch();
  if (await api.player.getRole()!=="GM") throw new Error("Individuazione riservata al GM.");
  const selection=async()=>[...new Set((await api.player.getSelection() || []).filter(id=>id!==sourceId))].sort();
  const ids=await selection();
  const changed=list=>list.length!==ids.length || list.some(id=>!ids.includes(id));
  if (expectedIds && (!ids.length || changed(expectedIds))) throw new Error("Selezione dei portali cambiata.");
  let rangerReport="Verifica al tavolo il portale planare più vicino entro 1,5 km.";
  if (ids.length) {
    const [items,dpi,scale,{reactionDistanceFunction},{readAbsoluteElevation}]=await Promise.all([
      api.scene.items.getItems([sourceId,...ids]),api.scene.grid.getDpi(),api.scene.grid.getScale(),
      import("./reactionSceneContext.js"),import("./distance3d.js")]);
    const source=items.find(i=>i.id===sourceId);
    if (!source?.position || !(dpi>0 && scale?.parsed?.multiplier>0)) throw new Error("Verifica posizione e scala.");
    const distance=reactionDistanceFunction({dpi,scale});
    const options=items.filter(i=>i.id!==sourceId && i.position).map(i=>({item:i,meters:distance(source,i)}));
    if (options.length!==ids.length || options.some(o=>!Number.isFinite(o.meters)))
      throw new Error("Seleziona solo i portali da misurare sulla mappa.");
    const {item,meters}=options.sort((a,b)=>a.meters-b.meters)[0];
    const x=item.position.x-source.position.x,y=item.position.y-source.position.y;
    const elevation=readAbsoluteElevation(item)-readAbsoluteElevation(source);
    const bearing=x || y ? directions[(8+Math.round(Math.atan2(y,x)*4/Math.PI))%8] : "stessa posizione sulla mappa";
    rangerReport=meters>1500 ? "Nessun portale selezionato entro 1,5 km." :
      "Portale più vicino fra quelli selezionati · "+meters.toLocaleString("it-IT")+" m · "+bearing+
      (elevation>0?" · quota superiore":elevation<0?" · quota inferiore":"");
  }
  if (expectedIds && changed(await selection())) throw new Error("Selezione dei portali cambiata.");
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
  await activate({sourceId,featureId:PORTAL,sceneEpoch});
  return {rangerReport};
}

export function planarBond(meta,targetId,turn) {
  return meta?.classFeatureState?.instances?.find(i=>i.featureId===PLANAR && i.instanceId &&
    i.targetIds?.includes(targetId) && (!i.startedTurnKey || i.startedTurnKey===turn?.turnKey));
}

export function markedDamage(options,outcome,riders) {
  if (!["hit","critical"].includes(outcome)) return "";
  const mark=options.find(o=>(o.id===PLANAR || o.id===PREY) && o.mandatory);
  if (!mark) return "";
  const count=Number(mark.dice.split("d")[0])*(outcome==="critical"?2:1);
  const faces=mark.id===PLANAR?8:6;
  const amount=Number(riders.find(r=>r?.id===mark.id)?.amount);
  if (!(Number.isInteger(amount) && amount>=count && amount<=count*faces))
    return mark.label+" · indica il totale di "+count+"d"+faces+".";
  return "";
}

export function planarComponents(components,riders) {
  return riders.some(r=>r?.id===PLANAR)?components.map(c=>({...c,type:"force"})):components;
}

export const DISTANT=HORIZON+"-colpo-distante";
export const distantMode=mode=>mode==="distant" || mode==="distant-surge";
export function distantProgress(state,targetId,surge=false,extra=false) {
  const key=surge?"distantSurge":"distant";
  const progress=state[key] || {targets:[]};
  const targets=targetId?[...new Set([...progress.targets,targetId])]:progress.targets;
  return {distantPending:false,[key]:{targets,extra:extra || !!progress.extra}};
}
export function distantAttack(state,mode,targetId) {
  const surge=mode==="distant-surge";
  const progress=surge?state.distantSurge:state.distant;
  if (!progress || progress.targets.length<2) return {reason:"Colpo Distante richiede due bersagli diversi nella stessa azione."};
  if (progress.extra || !targetId || progress.targets.includes(targetId))
    return {reason:"Scegli un terzo bersaglio per Colpo Distante, una volta per azione."};
  return {label:"Colpo Distante · terzo bersaglio"+(surge?" (Azione Impetuosa)":""),
    next:{...state,...distantProgress(state,targetId,surge,true),immediate:true}};
}

export const RETURN = ETHEREAL+"-rientro";

// Only a real removal (manual or at a boundary). A fresh target and the map
// determine the damage later, after the GM has chosen the nearest free space.
export function etherealReturns(changes, items, api) {
  const actors = changes.filter(c => c.fields?.conditions &&
    c.before?.conditions?.some(p => p.effectId === ETHEREAL && p.active !== false) &&
    !c.after?.conditions?.some(p => p.effectId === ETHEREAL && p.active !== false));
  if (!actors.length || !api.scene.grid?.getDpi) return null;
  return planReturns(actors,items,api);
}

async function planReturns(actors,items,api) {
  const [dpi, { endsInside }, { readAbsoluteElevation }] = await Promise.all([
    api.scene.grid.getDpi().catch(() => 0), import("./ghostTerrain.js"), import("./distance3d.js")]);
  if (!(dpi > 0)) return [];
  const operations = [];
  for (const { id, before } of actors) {
    const actor = items.find(item => item.id === id);
    if (!actor?.position || !endsInside(items,actor,dpi,readAbsoluteElevation)) continue;
    const step = before.conditions.find(p => p.effectId === ETHEREAL && p.active !== false);
    const origin = { x:actor.position.x, y:actor.position.y, elevation:readAbsoluteElevation(actor) };
    operations.push({type:"condition:add-instances", instancesByTarget:{[id]:[{
      id:step.id+"-return", type:"automatic", active:true, effectId:RETURN, sourceId:id, targetId:id,
      condition:"Rientro etereo", expiry:{mode:"manual"}, manualRemoval:true,
      effectDetail:"Sposta il Ranger nello spazio libero più vicino. Conferma in Capacità per applicare i danni da forza.",
      mechanics:{etherealOrigin:origin},
    }]}});
  }
  return operations;
}

export function etherealNote(source,target,distance) {
  if (!source || !target) return "";
  const onPlane = item => {
    const pills=item.metadata?.[ID+"/meta"]?.conditions;
    return (Array.isArray(pills)?pills:pills?.instances)?.some(
      p=>p.effectId===ETHEREAL && p.active!==false) || false;
  };
  if (onPlane(source)===onPlane(target)) return "";
  const far=onPlane(source) && distance && source.position && target.position && distance(source,target)>18;
  return "Passo Etereo · verifica che l’effetto possa attraversare i piani."+
    (far?" Oltre 18 m il Ranger non vede il piano di origine.":"");
}
