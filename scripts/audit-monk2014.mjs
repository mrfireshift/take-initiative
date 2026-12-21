// Run from the repository root with Node 24. A spell in the catalog is not proof of a launch path.
import { readFileSync } from "node:fs";
import { CLASS_FEATURES, CLASS_FEATURE_SUBCLASSES, classFeatureRuntimeSupport, getAvailableClassFeatures } from "../src/classFeatureCatalog.js";
import { classFeatureDescription, loadClassFeatureDescriptions } from "../src/classFeatureDescriptions.js";
import { monkExpansionCoverage } from "../src/monkCoverage.js";
import { phbCoverage } from "../src/phbCoverage.js";
import { getPcAttackActivation } from "../src/pcAttackActivationCatalog.js";
import { REACTION_TRIGGER_CATALOG } from "../src/reactionTriggerCatalog.js";
import { getSpellDefinition } from "../src/spells-srd.js";

// PHB 2014, pp. 93–94. [minimum monk level, base ki, expected spell, spell level].
export const disciplines = {
  "sintonia-elementale":[3,0],
  "colpo-della-cenere-turbinante":[3,2,"burning-hands",1],
  "forma-del-fiume-fluente":[3,1],
  "frusta-d-acqua":[3,2],
  "pugno-dei-quattro-tuoni":[3,2,"thunderwave",1],
  "pugno-dell-aria-inviolabile":[3,2],
  "spiriti-della-burrasca-impetuosa":[3,2,"gust-of-wind",2],
  "zanne-del-serpente-di-fuoco":[3,1],
  "gong-della-sommita":[6,3,"shatter",2],
  "morsa-del-vento-del-nord":[6,3,"hold-person",2],
  "cavalcare-il-vento":[11,4,"fly",3],
  "fiamme-della-fenice":[11,4,"fireball",3],
  "postura-della-nebbia":[11,4,"gaseous-form",3],
  "difesa-della-montagna-eterna":[17,5,"stoneskin",4],
  "fiume-della-fiamma-famelica":[17,5,"wall-of-fire",4],
  "onda-della-terra-tumultuosa":[17,6,"wall-of-stone",5],
  "soffio-dell-inverno":[17,6,"cone-of-cold",5],
};

const sources = ["phb2014","xanathar","tasha"];
const prefix = "monaco-via-dei-quattro-elementi-discipline-elementali-";
const monkRows = rows => rows.filter(row=>row.id.startsWith("monaco-"));
const counts = values => Object.fromEntries([...new Set(values)].map(v=>[v,values.filter(x=>x===v).length]));

export async function auditMonk() {
  await loadClassFeatureDescriptions();
  const problems = [];
  const catalog = CLASS_FEATURES.filter(f=>f.classId==="monaco" && sources.includes(f.source));
  const rows = catalog.map(f => {
    const spell = f.id.startsWith(prefix) ? disciplines[f.id.slice(prefix.length)]?.[2] : null;
    const support = classFeatureRuntimeSupport(f);
    const coverage = phbCoverage(f) || monkExpansionCoverage(f);
    if (!coverage?.kind || !coverage.notes || !coverage.files?.length) problems.push(f.id+" · copertura non documentata");
    return {
      id:f.id, source:f.source, name:f.name, subclass:f.subclassId, level:f.minimumLevel, page:f.page,
      adapter:support.ready ? support.adapter : null, costs:f.resourceCosts, text:!!classFeatureDescription(f),
      coverage:coverage?.kind,notes:coverage?.notes,files:coverage?.files,
      phb:phbCoverage(f)?.kind ?? null, attack:!!getPcAttackActivation(f.id),
      reactions:REACTION_TRIGGER_CATALOG.filter(r=>r.featureIds?.includes(f.id)).map(r=>r.id),
      expectedSpell:spell ?? null, inSpellCatalog:spell ? !!getSpellDefinition(spell) : null,
      innateSpell:f.innateSpell?.spellId ?? null,
    };
  });
  const summaries = [];
  for (const source of sources) {
    const stem = source==="phb2014" ? "phb2014_classi" : source+"_sottoclassi";
    const db = JSON.parse(readFileSync(new URL("../data/class-features/"+stem+"_database_finale.json",import.meta.url),"utf8"));
    const data = monkRows([...db.privilegi,...db.opzioni]);
    const traditions = monkRows(db.sottoclassi);
    const current = rows.filter(r=>r.source===source);
    const live = CLASS_FEATURE_SUBCLASSES.filter(s=>s.classId==="monaco" && s.source===source);
    const ids = new Set(data.map(r=>r.id));
    if (ids.size!==data.length || new Set(current.map(r=>r.id)).size!==current.length) problems.push(source+" · ID duplicati");
    if (live.length!==traditions.length || traditions.some(s=>!live.some(t=>t.id===s.id))) problems.push(source+" · tradizioni");
    for (const record of data) {
      const f = catalog.find(entry=>entry.source===source && entry.id===record.id);
      if (!f || f.name!==record.nome || f.minimumLevel!==(record.livelli?.[0] ?? record.livello_minimo)
        || (record.parent_id && f.parentFeatureId!==record.parent_id)) problems.push(record.id+" · dati sorgente");
    }
    summaries.push({source, imported:data.length, traditions:traditions.length, catalog:current.length,
      coverage:counts(current.map(r=>r.coverage || "mancante")),
      adapters:counts(current.map(r=>r.adapter || "nessuno")), texts:current.filter(r=>r.text).length,
      additional:current.filter(r=>!ids.has(r.id)).map(r=>r.id)});
  }
  const traditions = CLASS_FEATURE_SUBCLASSES.filter(s=>s.classId==="monaco" && sources.includes(s.source));
  for (const sub of traditions) {
    for (let level=1;level<=20;level++) {
      const available = getAvailableClassFeatures([{classId:"monaco",subclassId:sub.id,level}]);
      const ids = new Set(available.map(f=>f.id));
      for (const row of rows) {
        const eligible = row.level<=level && (!row.subclass || row.subclass===sub.id);
        if (eligible!==ids.has(row.id)) problems.push([sub.id,level,row.id].join(" · "));
      }
    }
  }
  return {sources:summaries, phb:counts(rows.filter(r=>r.phb).map(r=>r.phb)), profiles:traditions.length*20, rows, problems};
}

if (import.meta.main) {
  const report = await auditMonk();
  if (process.argv.includes("--json")) console.log(JSON.stringify(report,null,2));
  else {
    for (const {source,imported,traditions,catalog,adapters,texts,additional,coverage} of report.sources) {
      console.log(source,"· dati",imported,"· catalogo",catalog,"· tradizioni",traditions,"· testi",texts,adapters);
      console.log("Copertura",source,coverage);
      if (additional.length) console.log("Voci esterne ai JSON",additional);
    }
    console.log("Copertura PHB",report.phb);
    const spells = report.rows.filter(r=>r.expectedSpell);
    console.log("Discipline con magia · previste",spells.length,"· magia presente",spells.filter(r=>r.inSpellCatalog).length,
      "· campo innateSpell corrispondente",spells.filter(r=>r.innateSpell===r.expectedSpell).length);
    console.log("Profili",report.profiles,"· discrepanze strutturali",report.problems.length);
    for (const problem of report.problems.slice(0,20)) console.error(problem);
  }
  if (report.problems.length) process.exitCode = 1;
}
