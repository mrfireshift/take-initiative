import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { ID } from "./constants.js";
import { spiritDice } from "./ancestralGuardian.js";
import { missileBonus } from "./monkDefenseCore.js";

import { characterClassLevel } from "./classFeatureCore.js";
import { psiDie } from "./psiWarrior.js";

// Keep the physical die at the table. Without a recorded modifier the GM supplies the total.
export function deflectInputs(node, line, row, item, busy, onChange) {
  const energy = row.reactionId==="deflect-energy";
  const interception = row.reactionId==="interception";
  const field=row.reactionId==="protective-field";
  const card=item?.metadata?.[ID+"/meta"]?.initiativeCard;
  if (row.reactionId==="spirit-shield") {
    const n=spiritDice(card);
    const total=node("input");
    total.type="number";total.min=String(n);total.max=String(6*n);total.disabled=busy;
    total.value=row.amount || "";total.placeholder=n+"d6";
    total.setAttribute("aria-label","Spiriti Protettori · totale di "+n+"d6");
    total.addEventListener("input",()=>{row.amount=total.value.trim();onChange();});
    return line.append(total," "+n+"d6 · altra creatura visibile entro 9 m.");
  }
  const sides=field ? psiDie(characterClassLevel(card?.characterBuild,"guerriero")) : 10;
  const bonus = field ? abilityModifier(card?.abilityModifiers,"int") : interception ? proficiencyBonusForLevel(totalCharacterLevel(item?.metadata?.[ID+"/meta"]?.initiativeCard?.characterBuild))
    : energy ? abilityModifier(item?.metadata?.[ID+"/meta"]?.initiativeCard?.abilityModifiers,"wis") : missileBonus(item);
  const input = node("input");
  input.type = "number";
  input.disabled = busy;
  input.min = bonus === null ? "0" : "1";
  if (bonus !== null) input.max = String(sides);
  input.placeholder = bonus === null ? "Totale" : "d"+sides;
  input.setAttribute("aria-label", input.placeholder + (field ? " · Campo Protettivo" : interception ? " · Intercettazione" : energy ? " · Deviare Energia" : " · Deviare Proiettili"));
  input.value = bonus === null ? row.amount : row.die || "";
  const result = node("span", "", "damage-reaction-effect");
  function update() {
    const n = Number(input.value);
    const valid = input.value && Number.isInteger(n) && (bonus === null ? n >= (field?1:0) : n >= 1 && n <= sides);
    row.die = valid && bonus !== null ? n : null;
    row.amount = valid ? String(Math.max(energy||field?1:0, n + (bonus || 0))) : "";
    result.textContent = bonus === null ? (field?"Totale con Int":energy?"Totale con Sag":"Totale con Des e livello") : "d"+sides+" " + (bonus >= 0 ? "+" : "") + bonus
      + (valid ? " · riduzione " + row.amount : "");
  }
  update();
  input.addEventListener("input", () => { update(); onChange(); });
  if (interception) return line.append(input,result," Con scudo o arma e attaccante visibile.");
  if (field) return line.append(input,result," Su di te o su una creatura visibile entro 9 m.");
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
