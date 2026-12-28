import test from "node:test";
import assert from "node:assert/strict";
import { SPELL_AREA_RULES } from "../src/spellAreaRules.js";
import {
  nearestGridFootprintCenter, pointPlacementPreview, nearestGridCorner, constrainedSpellAreaEnd,
} from "../src/spellAreaPlacementCore.js";
import { buildArea, buildCellBoundaryLoops } from "../src/aoeGeometryCore.js";
import { spellTeleportDestinationPosition } from "../src/spellTeleportCore.js";

const pointRules = SPELL_AREA_RULES.filter(r => r.placement.mode === "point");
const corners = (a,b) => [a,{ x:b.x, y:a.y },b,{ x:a.x, y:b.y }];
test("Every point picker draws the destination footprint, including an off-centre click and offset origin", () => {
  for (const id of ["misty-step:cast","dimension-door:cast","xanathar-passo-remoto:cast","xanathar-passo-remoto:teleport",
    "blink:return","xanathar-passo-del-tuono:destination","xanathar-colpo-del-vento-dacciaio:teleport","phb2014-portale-arcano:exit"])
    assert(pointRules.some(r => r.id === id), id);
  for (const rule of pointRules) for (const dpi of [72,101,150,240]) for (const corner of [{x:0,y:0},{x:-133.5,y:91}]) {
    const x=corner.x, y=corner.y;
    for (const [dx,dy] of [[.5,.5],[.02,.92],[.91,.1],[.48,.46]]) {
      const snapped=nearestGridFootprintCenter({x:x+dx*dpi,y:y+dy*dpi}, corner,dpi);
      const a=pointPlacementPreview(rule,snapped,dpi);
      assert.deepEqual(a.points,corners(corner,{x:x+dpi,y:y+dpi}),rule.id);
      assert.deepEqual(spellTeleportDestinationPosition(a),snapped.position,rule.id);
      assert.deepEqual(spellTeleportDestinationPosition({type:"square",start:a.start,end:a.end}),snapped.position,rule.id);
      assert.deepEqual(a.position,{x:x+dpi/2,y:y+dpi/2});
    }
  }
});

test("Even and rectangular travellers keep the real centre selected by the placement tool", () => {
  const rule=pointRules.find(r=>r.id==="misty-step:cast");
  const point={x:304,y:298}, corner={x:300,y:300};
  const snap=(widthCells,heightCells)=>nearestGridFootprintCenter(point,corner,150,{widthCells,heightCells});
  const big=pointPlacementPreview(rule,snap(2,2),150);
  assert.deepEqual(big.position,corner);
  assert.deepEqual(big.points,corners({x:150,y:150},{x:450,y:450}));
  const long=pointPlacementPreview(rule,snap(2,1),150);
  assert.deepEqual(long.position,{x:300,y:225});
  assert.deepEqual(long.points,corners({x:150,y:150},{x:450,y:300}));
});

test("Single-square zones are already snapped to vertices and must never be offset a second time", () => {
  const rules=SPELL_AREA_RULES.filter(r=>r.geometry.shape==="square"&&r.geometry.size.value===1.5&&r.placement.mode!=="point");
  assert(rules.some(r=>r.spellId==="xanathar-ossa-della-terra"));
  for (const rule of rules) for(const sx of [-1,1]) for(const sy of [-1,1]) {
    const corner={x:-55,y:19}, dpi=100;
    const snapped=nearestGridCorner({x:corner.x+sx*10,y:corner.y+sy*10},corner,dpi);
    assert.equal(pointPlacementPreview(rule,snapped,dpi),null);
    const start=snapped.position;
    const end=constrainedSpellAreaEnd({shape:"square", start, pointer:{x:start.x+sx*50,y:start.y+sy*50}, dpi});
    const area=buildArea("square",start,end,dpi,corner);
    assert.equal(area.cells.length,1,rule.id);
    assert.deepEqual(area.points,buildCellBoundaryLoops(area.cells)[0],rule.id);
  }
});
