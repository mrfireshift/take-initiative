import test from "node:test";
import assert from "node:assert/strict";
import { createLinkedModels, modelVersion } from "../src/linkedMonsterModel.js";
import { saveEditorDraft } from "../src/linkedSheetEditor.js";

function fixture(){
  const rows = new Map();
  const store = {
    insert:async row=>!rows.has(row.key) && !!rows.set(row.key,structuredClone(row)),
    getPersisted:async key=>structuredClone(rows.get(key)),
    replaceIfCurrent:async (base,row)=>{
      if (modelVersion(rows.get(row.key)).version !== base.version) return false;
      rows.set(row.key,structuredClone(row));
      return true;
    },
  };
  return {store,rows,api:createLinkedModels(store)};
}
test("SC-06 · Salva mantiene l'ID e Crea variante lo cambia",async()=>{
  const {store,api,rows} = fixture();
  const manual = {name:"Lupo",card:{armorClass:18},text:{kind:"text",data:"Originale"}};
  const base = (await saveEditorDraft(store,{mode:"new",...manual})).current;
  const before = await api.resolveModel(base.id);
  const variant = await saveEditorDraft(store,{mode:"variant",base,...manual});
  const saved = await saveEditorDraft(store,{mode:"edit",base,name:"Lupo guardiano",card:{armorClass:16}});
  assert.equal(saved.current.id,base.id);
  assert.notEqual(variant.current.id,base.id);
  assert.equal((await api.resolveModel(variant.current.id)).card.armorClass,18);
  const edited = await api.resolveModel(base.id);
  assert.deepEqual(edited.text.data,before.text.data);
  assert.equal(edited.name,"Lupo guardiano");
  const imported = await saveEditorDraft(store,{mode:"edit",base:saved.current,name:"Lupo",card:{armorClass:15,
    monster:{ref:"Wolf|MM",source:"5etools"}},text:{kind:"text",data:"Fonte"},imported:true});
  assert.equal(imported.current.id,base.id);
  const after = await api.resolveModel(base.id);
  assert.equal(after.originRef,"Wolf|MM");
  assert.equal(after.text.data,"Fonte");
  assert.equal(after.card.armorClass,15);
  assert.equal((await saveEditorDraft(store,{mode:"edit",base,...manual})).status,"conflict");
  assert.equal(await saveEditorDraft(store,null),null);
  assert.equal(rows.size,2);
});
test("SC-06 · modello nuovo, nessuna scrittura su errore o omonimo implicito",async()=>{
  const {store,rows} = fixture();
  await assert.rejects(saveEditorDraft(store,{mode:"new",name:" ",card:{}}));
  assert.equal(rows.size,0);
  const draft = {mode:"new",name:"Spia",card:{armorClass:15}};
  const a = await saveEditorDraft(store,draft);
  const b = await saveEditorDraft(store,draft);
  assert.notEqual(a.current.id,b.current.id);
  assert.equal(rows.size,2);
});

test("SC-06 · un omonimo non eredita la scheda, una proiezione non rientra nei Dati",async()=>{
  const {monsterModelIndex,monsterModelsToAdopt} = await import("../src/monsterModelCore.js");
  const {store,rows} = fixture();
  await saveEditorDraft(store,{mode:"new",name:"Spia",card:{armorClass:15}});
  const model = [...rows.values()][0];
  const index = monsterModelIndex([model]);
  assert.equal(index.byName.size,0);
  assert.equal(index.byKey.size,1);
  assert.deepEqual(monsterModelsToAdopt({tokens:[{name:"Spia",card:model.card}]}),[]);
});


test("SC-10 · la posa ripetuta dal libro riusa il modello, non sovrascrive una modifica",async()=>{
  const {keepSheetBook}=await import("../src/keepSheetBook.js");
  const {store,rows}=fixture();
  const model={name:"Guardia",key:"guard|mm",card:{monster:{ref:"Guard|MM",source:"5etools"},armorClass:15},text:null};
  const first=await keepSheetBook(store,model);
  assert.equal(first.status,"saved");
  assert.deepEqual(await keepSheetBook(store,model),first);
  await saveEditorDraft(store,{mode:"edit",base:first.current,name:model.name,card:{...model.card,armorClass:16}});
  assert.equal((await keepSheetBook(store,model)).status,"conflict");
  assert.equal(rows.size,1);
});
