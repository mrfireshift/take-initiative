import { tokenCells } from "../tokenCellsCore.js";

// Tracker and viewport are both in CSS pixels. Only an explicit lookup (no
// frame) or a covered footprint should change the GM's local framing.
export async function groupPoint(items,dpi,transform,at,current,frame) {
  if (!at || !current || at.scene!==current.scene || at.floor!==current.floor ||
      !items.length || !Number.isFinite(dpi) || dpi<=0) return null;
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for (const item of items) {
    const {x,y}=item.position??{};
    const half=tokenCells(item)*dpi/2;
    if (![x,y,half].every(Number.isFinite) || !(half>0)) return null;
    left=Math.min(left,x-half);top=Math.min(top,y-half);
    right=Math.max(right,x+half);bottom=Math.max(bottom,y+half);
  }
  if (frame!==undefined) {
    if (!frame || ![frame.left,frame.top,frame.width,frame.height].every(Number.isFinite) ||
        frame.width<=0 || frame.height<=0) return null;
    const [a,b]=await Promise.all([transform({x:left,y:top}),transform({x:right,y:bottom})]);
    if (b.x<=frame.left || a.x>=frame.left+frame.width || b.y<=frame.top || a.y>=frame.top+frame.height) return null;
  }
  return {scene:at.scene,floor:at.floor,x:(left+right)/2,y:(top+bottom)/2};
}
