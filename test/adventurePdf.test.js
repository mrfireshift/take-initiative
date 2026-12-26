import test from "node:test";
import assert from "node:assert/strict";
import {linesOf,pdfRows,columnOrder} from "../src/adventure/pdfLayout.js";
import {makePdf,checkPdf,encode,decode} from "../src/adventure/binary.js";
import {sourceHash} from "../src/sourceHash.js";
import {createHash} from "node:crypto";

const line=(text,y,x=50,width=380,h=12)=>[x,y,x+width,y+h,text];
const page=[line("La rocca",10,70,820,20),line("A1. Porta",50),line("A2. Sala",50,560),
  line("Da leggere. La vista del ba-",70),line("Segreto. Ponte",70,560),
  line("stione rischiarato.",86),line("Al terzo rintocco.",86,560),
  line("Fine della prima parte",130,50,900,20),line("Uscita.",155)];

test("PDF · originale binario esatto in archivio e copia, l’indice esterno non è attendibile",async()=>{
  const original=Uint8Array.from({length:34565},(_,i)=>(i*31)%256);
  const source=await makePdf(original,{},async()=>[page]);
  const digest=sourceHash(original);
  assert.equal(digest,createHash("sha256").update(original).digest("hex"));
  assert.deepEqual(decode(encode(original)),original);
  assert.deepEqual(decode(source.text.data),original);
  const version={cache:source.cache,layout:"auto",digest};
  const loaded=await checkPdf(source.text,version,sourceHash,false,()=>assert.fail("il worker non serve alla riapertura"));
  assert.deepEqual(loaded.rows,source.rows);
  const restore=await checkPdf(source.text.data,version,sourceHash,true,async bytes=>{
    assert.deepEqual(bytes,original);return [page];
  });
  assert.deepEqual(restore,loaded);
  await assert.rejects(checkPdf(encode(original.slice(2)),version,sourceHash,true),/integrità/);
  await assert.rejects(checkPdf(source.text.data,version,sourceHash,true,async()=>[[line("diversa",22)]]),/indice/);
  await assert.rejects(checkPdf({...source.text,pages:[[line("sostituito",2)]]},version,sourceHash,false),/indice/);
  await assert.rejects(checkPdf(source.text,version,sourceHash,true),/non valido/);
});

test("PDF · due colonne, interruzione orizzontale, riquadro a capo e riferimenti",()=>{
  assert.equal(columnOrder(page).split,true);
  const [chapter,a,b]=pdfRows([page]);
  assert.equal(chapter.title,"Pagina 1 · La rocca");
  assert.equal(a.title,"A1. Porta");
  assert.deepEqual(a.blocks,[{kind:"read",text:"Da leggere. La vista del bastione rischiarato.",page:1,bounds:[50,70,430,98]}]);
  assert.equal(b.blocks[0].text,"Segreto. Ponte Al terzo rintocco.");
  assert.equal(b.blocks[0].kind,"secret");
  assert.equal(b.blocks[1].kind,"heading");
  assert.equal(b.page,1);
  assert.deepEqual(b.bounds,[560,50,940,62]);
  assert.equal(pdfRows([page],"single")[1].blocks.length,0);
  assert.equal(pdfRows([page],"double")[1].blocks.length,1);
});

test("PDF · una colonna, pagine vuote, limiti e ordine correggibile",()=>{
  const text=[line("Prima",50),line("Seconda",50,550)];
  assert.equal(columnOrder(text).split,false);
  assert.equal(columnOrder(text,"double").split,true);
  const rows=pdfRows([[],text]);
  assert.equal(rows[1].page,2);
  assert.equal(rows[1].blocks.length,2);
  assert.throws(()=>pdfRows([[]]),/testo estraibile/);
  assert.throws(()=>pdfRows(Array(361).fill(text)),/valido/);
  assert.throws(()=>pdfRows([[[0,0,500,0,{str:"codice"}]]]),/valido/);
  assert.throws(()=>pdfRows([text],"strano"),/valido/);
});

test("PDF · la geometria arriva dalla matrice della vista, le legature diventano lettere",()=>{
  const input=(str,x,y,width)=>({str,transform:[10,0,0,10,x,y],width});
  const lines=linesOf([input("ﬁne",70,130,20), input("visita",100,130,35),input("qua",660,130,35),
    input("fuori",95,1450,45),input(" ",30,70,40),input("ﬂauto",70,100,35)],
    {width:1000,height:1000,transform:[]},(_,m)=>m);
  assert.deepEqual(lines,[[70,90,105,100,"flauto"],[70,120,135,130,"fine visita"],[660,120,695,130,"qua"]]);
});
