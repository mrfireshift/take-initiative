import { phase, spell } from "./cataloguePhases.js";
import { ELEMENT, HOLY, BLADE, BLIND, HAIL, WOOD, MOIL, armElement } from "./revArmsFacts.js";

const ms=f=>1000*f/30;
const arm=(id,name,level,phases,options={})=>spell(id,name,level,phases,
  {rev:"Arms", selfDefault:true, concentration:id!==WOOD, ...options});
const moduleOf=(key,anchor,at,rule,opts={})=>phase("rev-"+key+"-A",anchor,at,rule,opts);
const weapon=type=>[
  moduleOf(type,"c",0,"ready",{fade:6,element:type}),
  moduleOf(type+"-cut","c",0,"strike",{cue:"hit",element:type}),
];

export const revArmsScores=[
  arm(ELEMENT,"Arma Elementale",3,["fire","acid","cold","volt","sound"].flatMap(weapon)),
  arm(HOLY,"Arma Sacra",5,[...weapon("holy"),
    moduleOf("brand-hit","t",7,"radiant",{cue:"hit"}),
    moduleOf("nova","area",0,"nova",{cue:"burst"}),
    moduleOf("grace","t",6,"grace",{cue:"burst"}),
    moduleOf("veil","t",0,"veil",{cue:"veil",fade:6}),
  ]),
  arm(BLIND,"Punizione Accecante",3,[...weapon("blind"),
    moduleOf("blind-hit","t",7,"flash",{cue:"hit"}),
    moduleOf("veil","t",14,"blind",{cue:"hit",fade:6}),
  ]),
  arm(WOOD,"Randello incantato",0,weapon("wood")),
  arm(BLADE,"Lama d’Ombra",2,[
    moduleOf("weave","c",0,"weave"),
    moduleOf("cut","t",0,"cut",{cue:"hit"}),
    moduleOf("hurl","c",0,"hurl",{cue:"throw"}),
    moduleOf("hurl","area",10,"held",{cue:"throw",phase:"loop"}),
    moduleOf("sting","t",4,"sting",{cue:"hit"}),
    moduleOf("fade","area",0,"dissolve",{cue:"dissolve"}),
  ]),
  arm(HAIL,"Raffica di Spine",1,[
    // The seed is .39 cells right and .23 cells up from the archer.
    moduleOf("bud","c",0,"bud",{fade:9,anchorX:77,anchorY:235}),
    moduleOf("hail","area",0,"burst",{cue:"burst"}),
  ]),
  arm(MOIL,"Ombra di Moil",4,[
    moduleOf("pyre","c",0,"cloak",{fade:14}),
    moduleOf("lash","ray",0,"lash",{cue:"hit",distance:304}),
    moduleOf("wound","t",6,"wound",{cue:"hit"}),
  ]),
];

export function revArmsSample(id,target) {
  return {active:true,applied:[target],element:id===ELEMENT?"fire":"",outcomes:{[target]:"hit"}};
}

const valid=v=>v && Number.isFinite(v.x) && Number.isFinite(v.y);
const angle=(dx,dy)=>Math.atan2(dy,dx)*180/Math.PI;
export function revArmsLayers({score,effects,mode,source,casterId,diameter,targets=[],dpi,gridScale,placement,choice,facts={}}) {
  if (mode==="end") return [];
  const grid=Number(gridScale?.multiplier);
  const cell=grid>0 ? dpi*(/^m/i.test(gridScale.unit)?1.5:5)/grid : dpi;
  const {id}=score;
  const victim=targets.find(t=>t.id!==casterId);
  const restoredBlind=id===BLIND && facts.restoring && victim && facts.applied?.includes(victim.id);
  const cue=restoredBlind?"hit":facts.cue || "";
  const caster={id:casterId,center:source,diameter};
  const sourceWeapon=id===ELEMENT || id===HOLY;
  const owner=sourceWeapon && !cue && victim ? victim : caster;
  const target=victim || targets[0];
  const root=valid(facts.root) ? facts.root : valid(placement) ? placement : id===HOLY ? source : null;
  const color=armElement(choice) || armElement(facts.element);
  const layers=[];
  for(const p of score.phases) {
    const rule=p.rule;
    if ((p.cue || "")!==cue && !(cue==="throw" && rule==="sting") &&
        !(id===HAIL && rule==="burst" && !cue && valid(placement))) continue;
    if (id===ELEMENT && p.element!==color) continue;
    const persistent=p.phase==="loop";
    if (facts.restoring && !persistent) continue;
    const common={effectId:p.id,effect:effects[p.id],delay:ms(p.at),persistent,oneShot:!persistent,scale:1,
      layer:"ATTACHMENT",kind:"circle",attachedTo:"",anchor:"area",radius:cell/2};
    const show=(center,more={})=>{if(valid(center)) layers.push({...common,center,...more});};
    const on=(t,more={})=>{
      const anchor=t.id===casterId?"caster":"target";
      show(t.center,{anchor,attachedTo:anchor,...(anchor==="target"?{targetId:t.id}:{}),...more});
    };
    if (["ready","bud","cloak","weave"].includes(rule)) {
      if (id===HAIL && valid(placement)) continue;
      if (!facts.active && !facts.applied?.includes(owner.id) && !facts.restoring) continue;
      if (rule==="cloak") on(owner,{layer:"DRAWING"});
      else if (rule==="bud") on(owner,{radius:.69*cell/2});
      else on(owner,rule==="ready"?{pose:"overlay"}:{});
    } else if (rule==="burst" || rule==="nova") {
      show(root,rule==="nova"?{layer:"DRAWING",opacity:.76}:{});
    } else if (rule==="grace" && valid(root)) {
      for (const t of targets) {
        if (!valid(t.center) || !["failed","passed"].includes(facts.outcomes?.[t.id])) continue;
        const distance=Math.hypot(t.center.x-root.x,t.center.y-root.y)/cell;
        if(distance>6+(t.diameter || cell)/(2*cell)) continue;
        on(t,{delay:ms(Math.round(3*distance))});
      }
    } else if (rule==="veil") {
      for (const t of targets) on(t,{delay:facts.opening?ms(17):0});
    } else if (rule==="held") {
      const from=facts.blade?.from || source, to=facts.blade?.to || target?.center;
      const turn=facts.blade?.turn || facts.bladeTurn;
      if (!turn || !valid(from) || !valid(to)) continue;
      const miss=facts.blade?.miss || facts.outcomes?.[target?.id]==="miss";
      const fade=score.phases.find(f=>f.rule==="dissolve");
      show(bladeTip(from,to,cell,miss),{rotation:angle(to.x-from.x,to.y-from.y),bladeTurn:turn,
        hold:true,restored:true,fixedPoint:true,delay:facts.restoring?0:ms(p.at),
        outro:{effectId:fade.id,effect:effects[fade.id],hold:false,restored:false,oneShot:true}});
    } else if (rule==="dissolve") {
      show(root,{rotation:facts.angle || 0});
    } else if (target && valid(target.center) && valid(source)) {
      const dx=target.center.x-source.x,dy=target.center.y-source.y,dist=Math.hypot(dx,dy);
      const rotation=angle(dx,dy),sign=dx<0?-1:1;
      const miss=facts.outcomes?.[target.id]==="miss";
      if (rule==="strike" && !miss) {
        on(caster,{mirror:sign<0,rotation:angle(dx*sign,dy*sign),pose:"overlay"});
      } else if (rule==="blind" && (facts.blind || restoredBlind)) {
        on(target,{delay:restoredBlind?0:ms(p.at)});
      } else if ((rule==="radiant" || rule==="flash") && !miss) {
        on(target);
      } else if (rule==="cut") {
        const offset=miss ? 1.69*cell/(dist || 1) : 0;
        show({x:target.center.x+dy*offset,y:target.center.y-dx*offset},{targetId:target.id,rotation});
      } else if (rule==="hurl" && dist>0) {
        const to=bladeTip(source,target.center,cell,miss);
        show(source,{targetId:target.id,flight:{from:source,to,ms:ms(8),lift:0}});
        if (!facts.bladeTurn) {
          const fade=score.phases.find(f=>f.rule==="dissolve");
          show(to,{effectId:fade.id,effect:effects[fade.id],rotation,delay:ms(10)});
        }
      } else if (rule==="sting" && !miss) {
        on(target,{delay:ms(cue==="throw"?3:4)});
      } else if (rule==="lash" && dist>0) {
        layers.push({...common,kind:"target",source,destination:target.center,targetId:target.id,
          layer:"DRAWING",scaleY:cell/dpi});
      } else if (rule==="wound" && !facts.immune) on(target);
    }
  }
  return layers;
}

// The tip, not the pivot, reaches the target. No stretching of the weapon.
export function bladeTip(from,to,cell,miss) {
  const dx=to.x-from.x,dy=to.y-from.y,d=Math.hypot(dx,dy) || 1;
  const offset=Math.min(.63*cell,d*.75)/d, side=miss?cell/d:0;
  return {x:to.x-dx*offset+dy*side,y:to.y-dy*offset-dx*side};
}
