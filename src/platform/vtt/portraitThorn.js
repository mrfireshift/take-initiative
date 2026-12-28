import { smooth } from "../../catalogueThornGuide.js";

// I tempi sono relativi a T6. I passi non sono automatici. Solo una
// dichiarazione del tavolo ancora valida può animare il ritratto.
// Su una mossa reale o una posizione nel frattempo cambiata, nessun bis.
export function thornMotion({layer,clip,targets=[],target,caster,layers=[],cell}={}) {
  if(!layer?.thornStep || !target?.id || !target.center || !caster?.center || target.id!==layer.targetId
    || layers.some(l=>l.slide?.id===target.id) || !targets.some(t=>t.id===target.id))return [];
  const anchor=layer.thornAt || layer.center;
  if(!anchor || !(Math.hypot(anchor.x-target.center.x,anchor.y-target.center.y)<.5))return [];
  const unit=layer.thornCell||cell;
  if(!(unit>0&&Number.isFinite(unit)))return [];
  let dx,dy,start,end,back,last;
  if(clip==="s-thorn-whip-A" && (layer.thornStep===1||layer.thornStep===2)){
    const x=caster.center.x-target.center.x,y=caster.center.y-target.center.y,d=Math.hypot(x,y);
    if(!(d>=unit*(layer.thornStep+1)-.01) || target.diameter>=3*unit)return [];
    dx=x/d*unit*layer.thornStep;dy=y/d*unit*layer.thornStep;
    // nature-family/007-r1/src/scenes.py F19–30. L'uncino resta
    // al punto di arrivo fino a quando sparisce a F40 della scena.
    start=13;end=24;back=33;last=38;
  }else if(clip==="s-thorn-brood-A"){
    const direction={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0]}[layer.thornStep];
    if(!Array.isArray(direction))return [];
    dx=direction[0]*unit;dy=direction[1]*unit;
    // nature-family/007/src/scenes.py F32–43, col nord verso -Y.
    start=26;end=37;back=37;last=48;
  }else return [];
  const keys=[];
  for(let f=0;f<=last;f++){
    const u=smooth(start,end,f)*(1-smooth(back,last,f));
    keys.push([f,u?dx*u:0,u?dy*u:0]);
  }
  return [{id:target.id,keys}];
}
