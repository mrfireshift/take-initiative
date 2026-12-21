import { ID } from "./constants.js";
import { companionOf,PRIMAL_BEAST } from "./rangerCompanionLink.js";
import { resolveSpeedCheckTurn } from "./speedCheckCore.js";

const point=p=>Number.isFinite(p?.x) && Number.isFinite(p?.y);
const near=(a,b)=>point(a) && point(b) && Math.hypot(a.x-b.x,a.y-b.y)<0.01;
function ahead(a,b,c) {
  if (!point(a) || !point(b) || !point(c)) return false;
  const dx=b.x-a.x,dy=b.y-a.y,x=c.x-b.x,y=c.y-b.y;
  return dx*x+dy*y>0 && Math.abs(dx*y-dy*x)<0.01*Math.hypot(dx,dy);
}

// Keep only the last straight stretch. Difficult terrain and standing up
// cost movement but do not increase the distance covered for Charge.
export function landRunAfter(previous,from,to,meters,dpi) {
  if (!point(from) || !point(to) || near(from,to) || !(meters>0) || !(dpi>0)) return null;
  const same=near(previous?.to,from) && previous.dpi===dpi && ahead(previous.from,from,to);
  return {from:same?previous.from:from,to,meters:meters+(same?previous.meters:0),dpi};
}

export function primalChargeView(source,target,turn,attack) {
  if (attack?.id!=="primal-land-slashing" || !target?.id || target.id===source?.id) return null;
  const meta=source?.metadata?.[ID+"/meta"];
  const link=companionOf(meta),stats=link?.mechanics?.companion;
  if (link?.effectId!==PRIMAL_BEAST || stats?.form!=="land" || !stats.dc) return null;
  const {actorId,turnKey}=resolveSpeedCheckTurn(turn);
  if (turnKey && actorId!==link.sourceId) return null;
  const movement=meta.speedCheckMovement;
  const run=turnKey && movement?.turnKey===turnKey && movement.landRun;
  const end=target.position;
  const measured=!!run && run.meters>=6 && near(run.to,source.position) && ahead(run.from,run.to,end)
    && Math.max(Math.abs(end.x-run.to.x),Math.abs(end.y-run.to.y))<=run.dpi+0.01;
  return {turnKey,targetId:target.id,bondId:link.parentEffectId,dc:stats.dc,measured};
}

export function chargeBlocker(choice,source,target,turn,attack,outcome,amounts) {
  if (!choice) return "";
  const current=primalChargeView(source,target,turn,attack);
  if (!current || !["hit","critical"].includes(outcome) ||
    Object.keys(current).some(key=>choice[key]!==current[key])) return "Carica cambiata. Verifica turno, distanza e bersaglio.";
  const dice=outcome==="critical"?2:1,rolled=Number(amounts?.charge);
  return Number.isInteger(rolled) && rolled>=dice && rolled<=6*dice?"":"Carica · inserisci il risultato di "+dice+"d6.";
}

export function withPrimalCharge(attack,choice) {
  if (!choice || attack?.id!=="primal-land-slashing") return attack;
  return {...attack,components:[...attack.components,{id:"charge",type:"slashing",formula:"1d6"}],
    onHit:{save:{ability:"str",dc:choice.dc,onFail:{condition:"Prono"}}}};
}
