export const HORIZON="ranger-viandante-dell-orizzonte";
export const SLAYER="ranger-uccisore-di-mostri";
export const PORTAL=HORIZON+"-individuazione-dei-portali";
export const PLANAR=HORIZON+"-combattente-planare";
export const ETHEREAL=HORIZON+"-passo-etereo";
export const PREY=SLAYER+"-preda-dell-uccisore";

const directions=["a destra","in basso a destra","in basso","in basso a sinistra","a sinistra","in alto a sinistra","in alto","in alto a destra"];

// The GM supplies the set of planar portals, which the map cannot infer from artwork.
export async function detectPortal(sourceId,api,activate) {
  const {currentSceneEpoch,isCurrentSceneEpoch}=await import("./sceneEpoch.js");
  const sceneEpoch=currentSceneEpoch();
  if (await api.player.getRole()!=="GM") throw new Error("Individuazione riservata al GM.");
  const ids=(await api.player.getSelection() || []).filter(id=>id!==sourceId);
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
