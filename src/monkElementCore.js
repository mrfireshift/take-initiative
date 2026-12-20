import { AIR_FIST, WHIP } from "./monkOptions.js";
import { pushAway } from "./warlockCombat.js";
import { reactionDistanceFunction } from "./reactionSceneContext.js";
import { monkSummary } from "./monkCore.js";
import { ID } from "./constants.js";
import { buildPcAttackAreaMutation } from "./pcAttackCore.js";

// A single save uses the same damage, Evasion, immunities and HP checks as the console.
export function planMonkDiscipline({feature,source,target,profile,turnState,dpi,scale,eventId,ki,roll,outcome,prone=false,meters=0}) {
  const water = feature.id === WHIP;
  if (!water && feature.id !== AIR_FIST) throw new Error("Disciplina non valida.");
  const status = monkSummary(profile,source.metadata?.[ID+"/meta"]?.classFeatureState);
  if (!status?.dc) throw new Error("Completa livello e Saggezza del Monaco.");
  if (!Number.isInteger(ki) || ki < 2 || ki > status.current) throw new Error("Indica i ki disponibili, almeno 2.");
  if (!Number.isInteger(roll) || roll < ki+1 || roll > (ki+1)*10) throw new Error("Inserisci il totale di " + (ki+1) + "d10.");
  if (!["failed","passed"].includes(outcome)) throw new Error("Indica l’esito del tiro salvezza.");
  const distance = reactionDistanceFunction({dpi,scale})(source,target);
  if (!Number.isFinite(distance) || distance > 9) throw new Error("Seleziona un bersaglio entro 9 m.");
  let move;
  const failed = outcome === "failed";
  if (failed && meters) {
    if (water && prone) throw new Error("Con la Frusta scegli tra Prono e avvicinamento.");
    if (!Number.isFinite(meters) || meters < 0 || meters > (water ? 7.5 : 6)) throw new Error("Distanza non valida.");
    if (water && meters >= distance) throw new Error("Ferma il bersaglio prima del Monaco.");
    move = pushAway({source,target,meters,dpi,scale},water?7.5:6);
    if (water) {
      move.position.x = 2*target.position.x - move.position.x;
      move.position.y = 2*target.position.y - move.position.y;
    }
  }
  const action = {kind:"attack",targetMode:"selection",id:feature.id,label:feature.name,range:"ranged",
    save:water?"dex":"str",saveDC:status.dc,saveHalf:true,
    ...(failed && prone ? {onFail:{condition:"Prono"}} : {}),
    components:[{id:"c1",type:"bludgeoning",formula:(ki+1)+"d10"}]};
  const plan = buildPcAttackAreaMutation({sourceItem:source,action,turnState,attackInstanceId:eventId,
    members:[{item:target,outcome}],componentAmounts:{c1:roll}});
  // This is a discipline, not the last picked weapon.
  const fields = plan.options.metadataPatches.find(p=>p.id===source.id).fields;
  delete fields.pcAttackState;
  if (move) plan.options.sideEffects = [{...move,operationId:eventId}];
  plan.options.history.payload.discipline = {featureId:feature.id,ki,meters:move?meters:0};
  return plan;
}
