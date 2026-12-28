import { totalCharacterLevel } from "./abilityModifiersCore.js";
import { getPcAttackCantrip, pcAttackCantripBeams } from "./pcAttackCantripCatalog.js";

const fire="fire-bolt", eldritch="eldritch-blast", rays="scorching-ray";
const claws="xanathar-ferocia-primordiale", blade="tasha-lama-verdefiamma";
const spells = new Set([fire,eldritch,rays,claws,blade]);
const hit = outcome => outcome==="hit" || outcome==="critical";
const result = outcome => hit(outcome) || outcome==="miss" ? outcome : "";
const same = (ids,other) => Array.isArray(other) && other.length===ids.length && ids.every((id,i)=>id===other[i]);

// Il pannello registra il lancio. La console attacchi, separata, risolve
// già un attacco alla volta. Questi esiti non devono entrare nella scheda.
export function attackPlan({spellId,casterId,ids,slotLevel,card}) {
  if (!spells.has(spellId) || !casterId || !Array.isArray(ids) || !ids.length
    || ids.some(id=>!id || id===casterId) || new Set(ids).size!==ids.length) return;
  const level=totalCharacterLevel(card?.characterBuild) || card?.level || 1;
  const n=spellId===rays ? Math.max(2,Math.min(9,Number(slotLevel)||2))+1
    : spellId===eldritch ? pcAttackCantripBeams(getPcAttackCantrip(eldritch),level)
    : spellId===blade ? 1 : ids.length;
  if (!Number.isInteger(n) || ids.length>(spellId===blade ? 2 : n) || n>10) return;
  return {spellId,casterId,ids:[...ids],n};
}

export function shotOptions(plan,index) {
  const options=[];
  const { spellId,ids }=plan;
  if (index<0 || index>=plan.n) return options;
  for (const [k,targetId] of ids.entries()) {
    if ((spellId===fire || spellId===claws) && k!==index) continue;
    options.push({value:"hit-"+k,targetId,outcome:"hit"});
    if (spellId===blade && ids.length===2)
      options.push({value:"jump-"+k,targetId,outcome:"hit",jump:ids[1-k]});
    options.push({value:"miss-"+k,targetId,outcome:"miss"});
  }
  return options;
}

// Una conferma nativa per bersaglio si riferisce ad un attacco, non a
// tutti i raggi diretti sulla stessa creatura.
export function recordedAttacks(input) {
  const {spellId,casterId,choice,attackOutcome,outcomes}=input;
  if (!spells.has(spellId)) return;
  const plan=attackPlan(input);
  const shots=[],targetIds=new Set();
  if (plan) {
    const current=choice?.spellId===spellId && choice.casterId===casterId
      && choice.n===plan.n && same(plan.ids,choice.ids);
    const used=new Set();
    for(let i=0;i<plan.n;i++){
      const option=current && shotOptions(plan,i).find(o=>o.value===choice.picks?.[i]);
      const targetId=option?.targetId || plan.ids[i];
      if (!targetId) continue;
      const native=(!i && result(attackOutcome)) || (!used.has(targetId) && result(outcomes?.[targetId]));
      const outcome=native || option?.outcome;
      if (!outcome) continue;
      used.add(targetId);
      // Il colpo in mischia mancato non ha alcuna clip di contatto.
      if ((spellId===blade || spellId===claws) && !hit(outcome)) continue;
      const jump=hit(outcome) && option?.jump;
      shots.push({index:i,targetId,outcome,...(jump ? {jump} : {})});
      targetIds.add(targetId);
      if (jump) targetIds.add(jump);
    }
  }
  return {shots,targetIds:[...targetIds]};
}

// Riusa la stessa regia di un colpo della console. I raggi in sequenza
// hanno un solo orologio. force-family/004, eldritch_three F6/12/18.
// fire-family/004, rovente F0/4/8 e impatto tre fotogrammi dopo.
export function recordedLayers(input, build) {
  const {score,targets,facts}=input;
  if (!spells.has(score.id) || !Array.isArray(facts.recordedShots)) return [];
  const step = score.id===rays ? 4 : score.id===eldritch ? 6 : 0;
  const seen=new Set();
  return facts.recordedShots.flatMap(({index,targetId,outcome,jump})=>{
    if (!result(outcome) || !Number.isInteger(index) || index<0 || index>=10 || seen.has(index)) return [];
    if (!hit(outcome) && (score.id===claws || score.id===blade)) return [];
    const primary=targets.find(t=>t.id===targetId);
    if (!primary?.center) return [];
    seen.add(index);
    const second=score.id===blade && jump && jump!==targetId && targets.find(t=>t.id===jump);
    const next={outcomes:{[targetId]:outcome},...(score.id===rays ? {ray:index} : {})};
    return build({...input,targets:second?.center?[primary,second]:[primary],facts:next})
      .map(layer=>({...layer,delay:layer.delay+index*step*1000/30}));
  });
}
