export const HUNTER="ranger-cacciatore";
export const UA_HUNTER="ranger-revised-conclave-del-cacciatore";
export function hunterId(card,id) {
  return card?.characterBuild?.some(c=>c.subclassId===UA_HUNTER && c.classId==="ranger-revised")
    ? id.replace(HUNTER,UA_HUNTER) : id;
}
