// Compare the local tables, the playable catalog and the reviewed guidance independently.
// node scripts/audit-class2014.mjs guerriero [--json]
import {existsSync,readFileSync} from "node:fs";
import {CLASS_FEATURES,CLASS_FEATURE_SUBCLASSES,classFeatureRuntimeSupport,getAvailableClassFeatures,
  getClassFeatureResourcePool} from "../src/classFeatureCatalog.js";
import {phbCoverage} from "../src/phbCoverage.js";
import {wizardCoverage} from "../src/wizardCoverage.js";
import {sorcererCoverage} from "../src/sorcererCoverage.js";
import {druidCoverage} from "../src/druidCoverage.js";
import {clericCoverage} from "../src/clericCoverage.js";
import {bardExpansionCoverage} from "../src/bardCoverage.js";
import {barbarianExpansionCoverage} from "../src/barbarianCoverage.js";
import {fighterExpansionCoverage} from "../src/fighterCoverage.js";
import {paladinExpansionCoverage} from "../src/paladinCoverage.js";
import {rangerExpansionCoverage} from "../src/rangerCoverage.js";
import {rogueExpansionCoverage} from "../src/rogueCoverage.js";
import {monkExpansionCoverage} from "../src/monkCoverage.js";
import {getSpellDefinition} from "../src/spells-srd.js";

const sources=["phb2014","xanathar","tasha"];
const counts=values=>Object.fromEntries([...new Set(values)].map(v=>[v,values.filter(x=>x===v).length]));
const expansion={bardo:bardExpansionCoverage,paladino:paladinExpansionCoverage,ranger:rangerExpansionCoverage,ladro:rogueExpansionCoverage,barbaro:barbarianExpansionCoverage,guerriero:fighterExpansionCoverage,monaco:monkExpansionCoverage};

// The imported labels are ambiguous without their parent. Check both versions by ID.
const labels=new Map();
for (const [slug,title] of [["spirito-totemico","Spirito Totemico"],["sintonia-totemica","Sintonia Totemica"]])
  for (const animal of ["Aquila","Lupo","Orso"])
    labels.set("barbaro-cammino-del-combattente-totemico-"+slug+"-"+animal.toLowerCase(),[animal,title+": "+animal]);
for (const [n,name] of ["Viti Oscure","Teletrasporto","Spirito Esplosivo","Arma Infusa",
  "Ritorsione della Forza","Luci Protettive","Rampicanti","Dardo di Luce"].entries())
  labels.set("barbaro-cammino-della-magia-selvaggia-impeto-selvaggio-risultato-"+(n+1),["Risultato "+(n+1),"Magia Selvaggia: "+name]);

export async function auditClass(classId) {
  const problems=[];
  const base=CLASS_FEATURES.filter(f=>f.classId===classId && sources.includes(f.source));
  const subs=CLASS_FEATURE_SUBCLASSES.filter(s=>s.classId===classId && sources.includes(s.source));
  if (!base.length || !subs.length) throw new Error("Classe assente dal catalogo: "+classId);
  const rows=base.map(f=>{
    const checked=classId==="mago" ? wizardCoverage(f) : classId==="stregone" ? sorcererCoverage(f) : classId==="druido" ? druidCoverage(f) : classId==="chierico" ? clericCoverage(f) : phbCoverage(f)||expansion[classId]?.(f);
    const support=classFeatureRuntimeSupport(f);
    const pools=[...new Set([...(f.trackedResourcePoolIds||[]),...(f.resourceCosts||[]).map(c=>c.poolId)])];
    const spell=f.innateSpell?.spellId;
    if (spell && !getSpellDefinition(spell)) problems.push(f.id+" · incantesimo assente");
    for (const id of pools) if (!getClassFeatureResourcePool(id)) problems.push(f.id+" · riserva assente "+id);
    if (!checked?.kind || !checked.notes || !checked.files?.length) problems.push(f.id+" · verifica mancante");
    for (const file of checked?.files||[]) if (!existsSync(new URL("../src/"+file,import.meta.url))) problems.push(f.id+" · "+file);
    return {id:f.id,name:f.name,level:f.minimumLevel,source:f.source,page:f.page,subclass:f.subclassId,
      parent:f.parentFeatureId,adapter:support.ready?support.adapter:null,pools,spell,
      coverage:checked?.kind,notes:checked?.notes,files:checked?.files};
  });
  if (new Set(rows.map(r=>r.id)).size!==rows.length) problems.push(classId+" · ID ripetuti tra le fonti");
  const forClass=r=>r.id.startsWith(classId+"-");
  const summaries=sources.map(source=>{
    const stem=source==="phb2014"?"phb2014_classi":source+"_sottoclassi";
    const db=JSON.parse(readFileSync(new URL("../data/class-features/"+stem+"_database_finale.json",import.meta.url),"utf8"));
    const data=[...db.privilegi,...db.opzioni].filter(forClass);
    const ids=new Set(data.map(r=>r.id));
    const actual=rows.filter(r=>r.source===source);
    const expectedSubs=db.sottoclassi.filter(forClass);
    const actualSubs=subs.filter(s=>s.source===source);
    if (ids.size!==data.length || new Set(actual.map(r=>r.id)).size!==actual.length) problems.push(source+" · ID duplicati");
    if (actualSubs.length!==expectedSubs.length || expectedSubs.some(s=>!actualSubs.some(t=>t.id===s.id))) problems.push(source+" · sottoclassi");
    for (const record of data) {
      const row=actual.find(r=>r.id===record.id);
      const [sourceName,catalogName]=labels.get(record.id) || [record.nome,record.nome];
      if (!row || sourceName!==record.nome || row.name!==catalogName || row.level!==(record.livelli?.[0]??record.livello_minimo)
        || (record.parent_id && record.parent_id!==row.parent)) problems.push(record.id+" · dati sorgente");
    }
    return {source,imported:data.length,catalog:actual.length,subclasses:actualSubs.length,
      additional:actual.filter(r=>!ids.has(r.id)).map(r=>r.id),
      coverage:counts(actual.map(r=>r.coverage||"mancante"))};
  });
  for (const sub of subs) for (let level=1;level<=20;level++) {
    const ids=new Set(getAvailableClassFeatures([{classId,subclassId:sub.id,level}]).map(f=>f.id));
    for (const row of rows) {
      const eligible=row.level<=level && (!row.subclass || row.subclass===sub.id);
      if (eligible!==ids.has(row.id)) problems.push([sub.id,level,row.id].join(" · "));
    }
  }
  return {classId,sources:summaries,profiles:subs.length*20,rows,problems};
}

if (import.meta.main) {
  const report=await auditClass(process.argv.slice(2).find(arg=>!arg.startsWith("--"))||"guerriero");
  if (process.argv.includes("--json")) console.log(JSON.stringify(report,null,2));
  else {
    console.table(report.sources.map(({source,imported,catalog,additional,coverage})=>
      ({source,imported,catalog,additional:additional.length,...coverage})));
    console.log(report.classId,report.rows.length,"voci,",report.profiles,"profili,",report.problems.length,"problemi");
    for (const problem of report.problems) console.error(problem);
  }
  if (report.problems.length) process.exitCode=1;
}
