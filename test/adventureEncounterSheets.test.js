import test from "node:test";
import assert from "node:assert/strict";
import { encounterSheets } from "../src/adventure/encounterSheets.js";
import { offerGroups } from "../src/adventure/encounterCore.js";
import { parseAdventure } from "../src/adventure/import.js";

const book=(id,work)=>({id,enabled:true,...work?{shelf:{work}}:{}});
const row=(book,id,names=[])=>({id,book,digest:"bytes"+book.id,blocks:names.map(name=>({
  kind:"stats",text:name+"\nArmor Class 15\nHit Points 31"
}))});

test("incontro · conserva le varianti con la provenienza e la sala prima del compendio",()=>{
  const text=book("a","Northern Shores"),manual=book("b","Northern Shores");
  const camp=row(text,"camp",["Watchman, Winter","Watchman, Summer","Watchman's Hound","Watchman Captain"]);
  const c=row(manual,"book",["The Watchman","Cave Cat"]);
  const b=row(text,"near",["Watchman"]);
  const other=row(book("c","Canals"),"other",["Watchman"]);
  const current=[other,c,b,camp];
  const matches=encounterSheets(current,camp,"Watchman");
  assert.deepEqual(matches.map(v=>[v.row.id,v.index]),[["camp",0],["camp",1],["near",0],["book",0]]);
  assert.equal(encounterSheets(current,camp,"WATCHMAN’S HOUND")[0].index,2);
  assert.equal(encounterSheets(current,camp,"Cave Cat")[0].row.id,"book");
  assert.equal(encounterSheets(current,camp,"Cat").length,0);
  assert.equal(encounterSheets(current,camp,"Watch").length,0);
  assert.equal(encounterSheets(current,camp,"").length,0);
});
test("incontro · salta versioni storiche, volumi disattivati e supplementi di altre edizioni",()=>{
  const root=book("a");
  const a=row(root,"origin");
  const closed=row({...root,enabled:false},"disabled",["Watcher"]);
  const old={...row(root,"prev",["Watcher"]),old:true};
  const attached={...row(book("s"),"attached",["Watcher"]),cardFor:{digest:a.digest}};
  const unrelated={...row(root,"unrelated",["Watcher"]),cardFor:{digest:"bytesOther"}};
  const list=[closed,old,attached,unrelated];
  assert.deepEqual(encounterSheets(list,a,"Watcher").map(v=>v.row.id),["attached"]);
  assert.deepEqual(encounterSheets(list,old,"Watcher"),[]);
  assert.deepEqual(encounterSheets(list,closed,"Watcher"),[]);
});
test("incontro · schede stampate in inglese e in italiano, nessuna deduzione da nomi simili",()=>{
  const [parsed]=parseAdventure("# A4. Quay\n> [!combat] **Camp**\n> | | 4 players |\n> |---|---|\n> | Otter | 1 |\n\n"+
    "> [!statblock] **Otter**\n> Armor Class 12\n> Hit Points 8\n\n"+
    "> [!statblock] **Lontra**\n> Classe Armatura 12\n> Punti Ferita 8\n\n"+
    "> [!statblock] **Fox**\n> There is only a note.","md");
  const a={...row(book("a"),"camp"),...parsed};
  assert.equal(encounterSheets([a],a,"Otter")[0].index,1);
  assert.equal(encounterSheets([a],a,"Lontra")[0].index,2);
  assert.deepEqual(encounterSheets([a],a,"Fox"),[]);
  assert.deepEqual(offerGroups(a,4)[0].members,[{name:"Otter",count:1}]);
});
