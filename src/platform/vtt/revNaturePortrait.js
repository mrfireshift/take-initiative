import { smooth } from "../../catalogueThornGuide.js";

// Only the VTT renderer receives these samples. At F23 the vine starts,
// then the pull in scenes.py F41–58 is F18–35 on the tendril's own clock.
export function revNatureMotion({event,layer,clip,target,layers=[]}) {
  const grip=layer?.vinePull;
  if(clip!=="s-rev-tendril-A" || !grip || layer.restored || layer.persistent || event?.mode==="end"
    || !target?.id || !target.center || target.visible===false || target.id!==layer.targetId
    || !event?.targetIds?.includes(target.id) || layers.some(l=>l.slide?.id===target.id))return [];
  const {from,to,draw}=grip;
  if(!from || !to || !(Math.hypot(target.center.x-from.x,target.center.y-from.y)<.5))return [];
  const x=to.x-from.x,y=to.y-from.y,d=Math.hypot(x,y);
  if(!Number.isFinite(d) || !(draw>0 && draw<d))return [];
  return [{id:target.id,keys:Array.from({length:47},(_,f)=>{
    const u=smooth(18,35,f)*(1-smooth(41,46,f))*draw/d;
    return [f,u?x*u:0,u?y*u:0];
  })}];
}
