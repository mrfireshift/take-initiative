import test from "node:test";
import assert from "node:assert/strict";
import { extractUndoVisualReconciliation as undo } from "../src/embersUndoVisualCore.js";
import { rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { gestures, gestureScores, gestureLayers } from "../src/catalogueGestures.js";
import { missingGestureLayer, restoredGesture } from "../src/catalogueGesturesFacts.js";
import { orbitOffset, synchronizeOrbit } from "../src/catalogueGesturesPlayback.js";

const casterId="wizard", instanceId="crown-1", spellId=gestures.crown;
const state = (total,remaining,overrides={}) => ({
  spells: remaining ? [{spellId,instanceId,casterId,castContext:{uses:{key:"stars",remaining,total}},...overrides}] : [],
});
const applied = (before,after) => ({ status:"applied",changes:[{id:casterId,before,after}] });
function restored(current) {
  const spell=current.spells[0];
  const facts={ ...restoredGesture(spell,current,casterId), restoring:true };
  const layers=gestureLayers({ score:gestureScores.find(s=>s.id===spellId), effects:{},
    mode:"start", source:{x:120,y:80}, diameter:80, casterId, dpi:80, facts });
  return { layers,facts };
}

test("Annulla una o più stelle della stessa Corona, preservando gli altri cicli e le cariche superstiti",()=>{
  for (const total of [7,9,11]) for (const spent of [1,2,4,total]) {
    const n=total-spent;
    const before=state(total,n), after=state(total,Math.min(n+2,total));
    const {layers:shown}=restored(before);
    const {layers,facts}=restored(after);
    const unrelated={spellId:"bless",instanceId:"other",casterId};
    before.spells.push(unrelated);after.spells.push(unrelated);
    const plan=undo(applied(before,after));
    assert.deepEqual(plan.removed,[]);
    assert.deepEqual(plan.restored,[{ lifecycleId:instanceId,casterId,targetIds:[casterId],partial:true }]);
    assert.equal(plan.rehydrate,true);
    assert.equal(missingGestureLayer({spellId,facts},shown),true);
    const add=rehydrationLayers(layers,{shown});
    assert.deepEqual(add.map(l=>l.ember),Array.from({length:Math.min(spent,2)},(_,i)=>Math.max(0,spent-2)+i));
    assert.ok(add.every(l=>l.persistent && l.gesture==="orbit" && l.delay===0));
    assert.equal(missingGestureLayer({spellId,facts},[...shown,...add]),false);
    assert.deepEqual(rehydrationLayers(layers,{shown:[...shown,...add]}),[]);
  }
});

test("Annulla non rilancia la Corona su consumo, altro portatore, altro incantesimo, istanza invariata o conteggio impossibile",()=>{
  for (const [prev,next] of [
    [state(7,7),state(7,6)], [state(7,6),state(7,6)], [state(7,6),state(7,8)],
    [state(7,6),state(9,8)], [state(7,6),state(7,7,{casterId:"other"})],
    [state(7,6,{spellId:"bless"}),state(7,7,{spellId:"bless"})],
  ]) {
    const plan=undo(applied(prev,next));
    assert.deepEqual(plan.restored,[]);
    assert.equal(plan.rehydrate,false);
  }
  assert.equal(undo(applied(state(7,6),state(7,7)),{isSpellVisual:()=>false}).rehydrate,false);
});

test("Annulla allinea l’orbita e il ciclo dell'unica stella rientrata, anche dopo più annullamenti, VTT e Owlbear",()=>{
  for (const total of [7,9,11]) for (const useHost of [true,false]) {
    const initial=restored(state(total,total)).layers;
    const shown=initial.slice(3).map(l=>({...l,playAt:useHost?1000:null,localStart:useHost?9000:1000}));
    const original=structuredClone(shown);
    for (const [index,now] of [[2,4769],[1,12855],[0,18231]]) {
      const [mote]=rehydrationLayers(restored(state(total,total-index)).layers,{shown});
      synchronizeOrbit([mote],shown,now);
      const point=orbitOffset(mote.orbit,210);
      const expected=orbitOffset(initial[index].orbit,now-1000+210);
      assert(Math.hypot(point.x-expected.x,point.y-expected.y)<1e-8);
      assert.equal(mote.offsetMs,(initial[index].offsetMs+now-1000)%2400);
      shown.unshift({...mote,playAt:useHost?now:null,localStart:now});
    }
    assert.deepEqual(shown.slice(3),original);
    const untouched=structuredClone(initial);
    synchronizeOrbit(untouched,[],65000);
    assert.deepEqual(untouched,initial);
  }
});
