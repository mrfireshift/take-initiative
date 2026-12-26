import test from "node:test";
import assert from "node:assert/strict";
import { localPortrait, portraitRow, originOf } from "../src/adventure/tokenPreview.js";

const origin="http://localhost:4111",hash="ab".repeat(32),path="/raccolta/files/"+hash;
test("un'anteprima può chiedere solo un file locale della campagna o della raccolta",()=>{
  for (const root of ["/files/","/raccolta/files/"]) {
    assert.equal(localPortrait(root+hash,origin),root+hash);
    assert.equal(localPortrait(origin+root+hash,origin),root+hash);
  }
  for(const src of [null,origin,hash,"/5etools/private/tokens/one.webp",path.slice(0,-1),"/files/../"+hash,
    "//domain.invalid"+path,"https://external.invalid"+path,"/memoria/"+hash,"/files/"+hash+"?key=1",
    "http://name@localhost:4111"+path,origin+path+"#other","data:text/html,test","blob:","file:///files/"+hash]) {
    assert.equal(localPortrait(src,origin),"");
  }
  assert.equal(localPortrait(path,""),"");
});

test("l'origine di una variante non trasforma il modello personale nella scheda stampata",()=>{
  const base={name:"Custode",source:"5etools",originRef:"Gufo|Mx-4",ref:"sc-12"};
  assert.deepEqual(originOf(base),{name:"Gufo",book:"MX-4"});
  assert.equal(originOf({...base,source:"manual",originRef:"Testo mio|testo"}),null);
  assert.equal(originOf({...base,originRef:base.ref}),null);
  assert.equal(originOf({...base,originRef:"Gufo|../file"}),null);
  assert.equal(originOf({...base,originRef:"|HB"}),null);
  assert.equal(originOf({...base,originRef:[]}),null);
  assert.equal(base.ref,"sc-12");
});

test("un ritratto non caricato è segnalato prima della posa, senza cambiare il modello o contattare un sito",t=>{
  const requests=[];
  class Node {
    children=[];
    append(...nodes){this.children.push(...nodes)}
    set src(url){requests.push(url)}
  }
  const old=Object.getOwnPropertyDescriptor(globalThis,"document");
  Object.defineProperty(globalThis,"document",{configurable:true,value:{createElement:()=>new Node()}});
  t.after(()=>{if(old) Object.defineProperty(globalThis,"document",old);else delete globalThis.document;});
  const m=Object.freeze({name:"Golem",portrait:path});
  const row=portraitRow(m,new Node(),origin);
  const [img]=row.children;
  assert.deepEqual(requests,[path]);
  assert.equal(img.referrerPolicy,"no-referrer");
  img.onerror();
  assert.equal(requests.length,2);
  assert.match(requests[1],/^(data:image\/svg|http:\/\/localhost\/tokens\/monster.svg)/);
  assert.equal(img.onerror,null);
  assert.equal(img.alt,"Ritratto assente · segnaposto");
  assert.equal(m.portrait,path);
  const local=portraitRow(m,new Node(),origin);
  local.children[0].onload();
  assert.equal(local.children[0].alt,"Ritratto");
  const remote="https://host.invalid/secret";
  const other=portraitRow({name:"Golem",portrait:remote},new Node(),origin);
  assert.equal(other.children[0].alt,"Ritratto da verificare alla posa");
  assert.ok(!requests.some(r=>r.includes("host.invalid")));
  const plain=portraitRow({name:"Golem"},new Node(),origin);
  assert.equal(plain.children[0].alt,"Segnaposto");
});
