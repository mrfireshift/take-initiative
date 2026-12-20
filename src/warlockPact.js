import { proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { sanitizeSpellbook } from "./spellbookCore.js";
import { INVOCATIONS, PACT } from "./warlockOptions.js";

export function warlockPact(profile) {
  const build = Array.isArray(profile?.characterBuild) ? profile.characterBuild : [];
  const level = Number(build.find(row => row?.classId === "warlock")?.level) || 0;
  if (level < 3) return { notes: [], data: {} };
  const enabled = new Set(getEnabledClassFeatures(profile).map(f => f.sourceFeatureId || f.id));
  const has = key => enabled.has(INVOCATIONS + "-" + key);
  const tome = enabled.has(PACT + "-patto-del-tomo");
  const chain = enabled.has(PACT + "-patto-della-catena");
  const talisman = enabled.has(PACT + "-patto-del-talismano");
  const book = tome && has("libro-degli-antichi-segreti");
  const { pact: data = {} } = sanitizeSpellbook(profile.spellbook);
  const limit = proficiencyBonusForLevel(totalCharacterLevel(build));
  const pages = [];
  if (tome && has("scrittura-lontana")) pages.push(["writing", "Scrittura Lontana"]);
  if (tome && has("dono-del-protettore")) pages.push(["protected", "Dono del Protettore"]);
  const notes = [];
  if (tome) notes.push("Tomo · " + (data.cantrips?.length || 0) + "/3 trucchetti" +
    (book ? " · " + (data.rituals?.length || 0) + "/2 rituali iniziali" : "") + ". Tieni il libro con te.");
  for (const [key,label] of pages) {
    const names = (data[key] || []).slice(0, limit);
    notes.push(label + " · " + names.length + "/" + limit + " · " + (names.join(", ") || "nessun firmatario"));
  }
  if (chain) {
    const name = data.familiar || "famiglio";
    notes.push("Catena · " + name + (has("voce-del-signore-delle-catene")
      ? " · sullo stesso piano puoi comunicare telepaticamente, percepire attraverso i suoi sensi e parlare con la tua voce mentre li usi."
      : " · puoi cedergli un attacco. Il famiglio usa la sua reazione."));
    if (has("investitura-del-signore-delle-catene")) notes.push(name + " · volo o nuoto 12 m, attacchi magici, tua CD. Comando con azione bonus, resistenza al danno con reazione.");
  }
  if (talisman) {
    notes.push("Talismano · " + (data.wearer || "portatore da indicare") + " · +1d4 dopo una prova fallita" +
      (has("protezione-del-talismano") ? " o un TS fallito (usi separati)" : "") + ".");
    if (has("castigo-del-talismano")) notes.push("Castigo · reazione se vedi l’attaccante entro 9 m. " + limit + " danni psichici e spinta fino a 3 m dal portatore.");
  }
  return { data, notes, tome, book, chain, talisman, pages, limit, maxLevel: Math.ceil(level / 2), multiclass: build.length > 1 };
}

export function pactSpells(profile, lookup) {
  const { tome, chain, book, maxLevel, data } = warlockPact(profile);
  if (chain) return [{ spellId: "find-familiar", source: "Patto della Catena" }];
  if (!tome) return [];
  const grants = (data.cantrips || []).filter(id => lookup(id).level === 0)
    .map(spellId => ({ spellId, source: "Patto del Tomo" }));
  if (book) {
    for (const [key, max] of [["rituals", 1], ["copies", maxLevel]]) {
      for (const spellId of data[key] || []) {
        const spell = lookup(spellId);
        if (spell.ritual && spell.level >= 1 && spell.level <= max && !grants.some(g => g.spellId === spellId)) {
          grants.push({ spellId, source: "Libro degli Antichi Segreti", ritualOnly: true });
        }
      }
    }
  }
  return grants;
}
