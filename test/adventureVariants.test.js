import test from "node:test";
import assert from "node:assert/strict";
import { variants,passagesWithValues } from "../src/adventure/valueVariants.js";

const item=(id,text,kind="aside",enabled=true)=>({id,old:false,book:{id,enabled},blocks:[{kind,text}]});
const line=(amount=1,roll="1d6",place="X2")=>"Bell of the harbour\nThe keeper on the pier in "+place+" rings it.\nSpend "+amount+
  (amount===1?" charge":" charges")+" to restore "+roll+" hit points to a sailor within 10 feet.";

test("varianti · cambia il dado e il numero di cariche ma non il codice della stanza",()=>{
  const base=item("a",line());
  const other=item("b",line(2,"2d6"));
  const same=item("c",line());
  const another=item("d",line(3,"2d6","X3"));
  const disabled=item("e",line(4),"aside",false);
  const old={...item("old",line(5)),old:true};
  const sibling={...item("a2",line(8)),book:base.book};
  const rows=[base,other,same,another,disabled,old,sibling];
  const matches=variants(rows,base,0);
  assert.deepEqual(matches.map(h=>h.row.id),["b"]);
  assert.deepEqual(variants(rows,old,0),[]);
  assert.deepEqual(variants(rows,disabled,0),[]);
  assert.deepEqual(variants(rows,{...base,old:true},0),[]);
  const here={row:base,index:0};
  const local=h=>h.row.blocks[h.index].text.replace("Spend","Spendi").replace("hit points","punti ferita");
  const diff=passagesWithValues(here,matches[0],local);
  assert.ok(diff.translatedBoth);
  assert.deepEqual(diff.changes.map(row=>row.map(c=>c.value)),[["1","2"],["1d6","2d6"]]);
  assert.match(diff.changes[0][0].before,/Spendi/);
  assert.doesNotMatch(diff.changes[0][0].before,/keeper/);
  const unaligned=passagesWithValues(here,matches[0],h=>local(h).replace("1d6","2d4"));
  assert.equal(unaligned.translatedBoth,false);
  assert.match(unaligned.changes[0][0].before,/Spend $/);
  assert.equal(unaligned.changes[1][0].value,"1d6");
});

test("varianti · le correzioni e i paragrafi soltanto simili non creano avvisi",()=>{
  const base=item("a",line());
  for(const other of [item("b",line(2).replace("restore","remove")),item("c",line(2),"read"),
    item("d",line(2),"figure"),item("e",line(2).replace("the pier","the ferry"))]){
    assert.deepEqual(variants([base,other],base,0),[]);
  }
  const short=item("a","4");
  assert.deepEqual(variants([short,item("b","5")],short,0),[]);
  const long=item("z",line(3).repeat(100));
  assert.deepEqual(variants([long,item("w",line(4).repeat(100))],long,0),[]);
});

test("varianti · conserva i segni, le distanze e le due direzioni, inclusa la variante nel supplemento",()=>{
  const a=item("a",line().replace("1d6","+ 6"),"stats");
  const b=item("b",line().replace("1d6","−6"),"stats");
  const c=item("c",line().replace("1d6","+6"),"stats");
  const rows=[a,b,c];
  assert.deepEqual(variants(rows,b,0).map(h=>h.row.id),["a","c"]);
  assert.deepEqual(variants(rows,a,0).map(h=>h.row.id),["b"]);
  const diff=passagesWithValues({row:b,index:0},variants(rows,b,0)[0]);
  assert.equal(diff.changes.length,1);
  assert.deepEqual(diff.changes[0].map(p=>p.value),["-6","+6"]);
  assert.equal(diff.changes[0][1].after," hit points to a sailor within 10 feet.");
  assert.equal(variants([a,c],a,0).length,0);
});

test("varianti · un ordinale in inglese resta allineato al grado italiano",()=>{
  const a=item("a","A spell of the 1st level. "+line());
  const b=item("b","A spell of the 2nd level. "+line());
  const local=h=>h.row.blocks[h.index].text.replace("1st level","1° livello").replace("2nd level","2° livello");
  const pair=passagesWithValues({row:a,index:0},variants([a,b],a,0)[0],local);
  assert.ok(pair.translatedBoth);
  assert.deepEqual(pair.changes.map(row=>row.map(c=>c.value)),[["1","2"]]);
});
