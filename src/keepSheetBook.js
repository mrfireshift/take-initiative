import { saveEditorDraft } from "./linkedSheetEditor.js";
import { sameMonsterStatblock } from "./monsterStatblockShareCore.js";
import { linkedRecord,modelVersion } from "./linkedMonsterModel.js";

export async function keepSheetBook(store,model) {
  if (!model) return {status:"expired"};
  const result=await saveEditorDraft(store,{mode:"book",name:model.name,card:model.card,text:model.text,portrait:model.portrait});
  if (result.status!=="conflict") return result;
  const previous=await store.getPersisted(model.key);
  if (!previous || previous.archived || previous.edited || !sameMonsterStatblock(linkedRecord(model).card,previous.card)
      || JSON.stringify(model.text?.data)!==JSON.stringify(previous.sheetText?.data)) return result;
  return {status:"saved",current:modelVersion(previous)};
}
