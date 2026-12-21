import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { ID } from "./constants.js";
import { missileBonus } from "./monkDefenseCore.js";

// Keep the physical die at the table. Without a recorded Dexterity the GM supplies the total.
export function deflectInputs(node, line, row, item, busy, onChange) {
  const energy = row.reactionId==="deflect-energy";
  const interception = row.reactionId==="interception";
  const bonus = interception ? proficiencyBonusForLevel(totalCharacterLevel(item?.metadata?.[ID+"/meta"]?.initiativeCard?.characterBuild))
    : energy ? abilityModifier(item?.metadata?.[ID+"/meta"]?.initiativeCard?.abilityModifiers,"wis") : missileBonus(item);
  const input = node("input");
  input.type = "number";
  input.disabled = busy;
  input.min = bonus === null ? "0" : "1";
  if (bonus !== null) input.max = "10";
  input.placeholder = bonus === null ? "Totale" : "d10";
  input.setAttribute("aria-label", input.placeholder + (interception ? " · Intercettazione" : energy ? " · Deviare Energia" : " · Deviare Proiettili"));
  input.value = bonus === null ? row.amount : row.die || "";
  const result = node("span", "", "damage-reaction-effect");
  function update() {
    const n = Number(input.value);
    const valid = input.value && Number.isInteger(n) && (bonus === null ? n >= 0 : n >= 1 && n <= 10);
    row.die = valid && bonus !== null ? n : null;
    row.amount = valid ? String(Math.max(energy?1:0, n + (bonus || 0))) : "";
    result.textContent = bonus === null ? (energy?"Totale con Sag":"Totale con Des e livello") : "d10 " + (bonus >= 0 ? "+" : "") + bonus
      + (valid ? " · riduzione " + row.amount : "");
  }
  update();
  input.addEventListener("input", () => { update(); onChange(); });
  if (interception) return line.append(input,result," Con scudo o arma e attaccante visibile.");
  if (energy) return line.append(input,result);
  const label = node("label");
  const check = node("input");
  check.type = "checkbox";
  check.style.width = "auto";
  check.style.verticalAlign = "middle";
  check.disabled = busy;
  check.checked = !!row.catchMissile;
  check.addEventListener("change", () => { row.catchMissile = check.checked; onChange(); });
  label.append(check, " Se azzero il danno afferro il proiettile (mano libera, dimensioni idonee). Rilancio subito in Attacchi · 1 ki.");
  line.append(input, result, label);
}
