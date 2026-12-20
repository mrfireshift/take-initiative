import { arcanumLevels, ARCANUM, chosenArcanum } from "./warlockOptions.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { warlockPact } from "./warlockPact.js";
import { spellbookSearchOptions, spellbookSpell } from "./spellbookCatalog.js";

// The selectors only write to the draft. Removing a boon hides its fields without destroying them.
export function renderPactEditor(box, profile, update, selectedCreature) {
  const pact = warlockPact(profile);
  const { data, limit, maxLevel } = pact;
  box.replaceChildren();
  const enabled = getEnabledClassFeatures(profile);
  const levels = enabled.some(f => f.id === ARCANUM) ? arcanumLevels(profile.characterBuild) : [];
  box.hidden = !levels.length && !pact.tome && !pact.chain && !pact.talisman;
  if (box.hidden) return;
  const line = text => {
    const span = document.createElement("span");
    span.textContent = text;
    box.append(span);
  };
  for (const level of levels) {
    const title = "Arcano di " + level + "°";
    const choices = profile.spellbook.spellIds.map(spellbookSpell).filter(s => s.level === level);
    line(title + (choices.length ? " · scegli una magia da warlock" : " · aggiungi la magia al libro"));
    const select = document.createElement("select");
    select.setAttribute("aria-label", title);
    select.dataset.arcanum = String(level);
    select.add(new Option("Scegli…", ""));
    for (const spell of choices) select.add(new Option(spell.label, spell.id));
    select.value = chosenArcanum(profile, level, id => spellbookSpell(id).level);
    select.disabled = !choices.length;
    select.addEventListener("change", () => update("arcana", { ...data.arcana, [level]:select.value }, true));
    box.append(select);
  }
  if (levels.length && enabled.some(f => f.id === "warlock-versatilita-occulta")) {
    line("Versatilità Occulta · al 12°, 16° e 19° puoi sostituire un Arcano dello stesso livello in alternativa al patto o a un trucchetto. Gli usi spesi restano tali.");
  }
  const names = (key, title, count = 1) => {
    const input = document.createElement("input");
    input.dataset.pact = key;
    input.maxLength = 62 * count;
    input.value = count === 1 ? data[key] || "" : (data[key] || []).join(", ");
    input.setAttribute("aria-label", title);
    input.placeholder = count === 1 ? "Nome" : "Nomi separati da virgole";
    const note = document.createElement("span");
    input.addEventListener("input", () => {
      const values = [...new Set(input.value.split(",").map(s => s.trim()).filter(Boolean))];
      note.textContent = count > 1 ? values.length + "/" + count + (values.length > count ? " · verranno salvati solo i primi " + count : "") : "";
      update(key, count === 1 ? input.value : values.slice(0, count), false);
    });
    line(title + (count > 1 ? " · fino a " + count + " nomi" : ""));
    box.append(input, note);
    if (!selectedCreature) return;
    const button = (label, action) => {
      const control = document.createElement("button");
      control.type = "button";
      control.textContent = label;
      control.addEventListener("click", action);
      box.append(control);
    };
    const links = data.links || [];
    for (const link of links.filter(l => l.field === key)) {
      button("Scollega " + link.name, () => update("links", links.filter(l => l !== link), true));
    }
    button("Collega selezione · " + title, async () => {
      const token = await selectedCreature().catch(() => null);
      if (!box.contains(input)) return;
      const name = token?.name?.trim().slice(0,60);
      if (!name || name.includes(",")) {
        note.textContent = "Seleziona una creatura con un nome senza virgole.";
        return;
      }
      const names = count === 1 ? [name] : [...new Set([...input.value.split(",").map(s => s.trim()).filter(Boolean), name])];
      if (names.length > count) {
        note.textContent = "Pagina piena. Cancella prima un nome.";
        return;
      }
      const rest = links.filter(l => l.field !== key || (l.name !== name && l.id !== token.id));
      update(key, count === 1 ? name : names, false);
      update("links", [...rest,{field:key,name,id:token.id}], true);
    });
  };
  if (pact.talisman) names("wearer", "Portatore del talismano");
  if (pact.chain) names("familiar", "Famiglio del patto");
  if (!pact.tome) return;
  const catalog = spellbookSearchOptions();
  const picks = (key, title, max, allowed) => {
    const ids = data[key] || [];
    const select = document.createElement("select");
    select.dataset.pact = key;
    select.setAttribute("aria-label", title);
    select.add(new Option("Aggiungi…", ""));
    for (const spell of catalog) {
      if (ids.includes(spell.id) || !allowed(spell)) continue;
      const cost = key === "copies" ? " · " + spell.level * 2 + " ore, " + spell.level * 50 + " mo" : "";
      select.add(new Option(spell.label + cost, spell.id));
    }
    if (!ids.length && select.length === 1) return;
    line(title + " · " + ids.length + (max < 64 ? "/" + max : ""));
    for (const id of ids) {
      const remove = document.createElement("button");
      remove.type = "button";
      const spell = spellbookSpell(id);
      remove.textContent = spell.label + (allowed(spell) ? "" : " (inattivo)") + " ×";
      remove.title = "Rimuovi " + spell.label;
      remove.addEventListener("click", () => update(key, ids.filter(other => other !== id), true));
      box.append(remove);
    }
    if (ids.length >= max || select.length === 1) return;
    select.addEventListener("change", () => {
      if (select.value) update(key, [...ids, select.value], true);
    });
    box.append(select);
  };
  picks("cantrips", "Trucchetti del Tomo", 3, s => s.level === 0);
  if (pact.book) {
    const ritual = s => s.level > 0 && spellbookSpell(s.id).ritual;
    picks("rituals", "Rituali iniziali di 1°", 2, s => s.level === 1 && ritual(s) && !data.copies?.includes(s.id));
    picks("copies", "Rituali trascritti fino al " + maxLevel + "°", 64,
      s => s.level <= maxLevel && ritual(s) && !data.rituals?.includes(s.id));
    if (pact.multiclass) picks("knownRituals", "Rituali già appresi come warlock", 64,
      s => profile.spellbook.spellIds.includes(s.id) && ritual(s));
  }
  for (const [key,label] of pact.pages) names(key, label, limit);
}
