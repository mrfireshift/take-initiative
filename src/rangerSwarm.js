export const KEEPER="ranger-custode-degli-sciami";
export const SWARM=KEEPER+"-sciame-riunito", BITES=SWARM+"-danni-aggiuntivi";
export const PUSH_SWARM=SWARM+"-spostare-il-bersaglio", STEP_SWARM=SWARM+"-muovere-il-ranger";
export const MIGHTY=KEEPER+"-sciame-possente";

export function swarmRollError(option,amount,outcome) {
  if (option?.id!==BITES) return "";
  const n=outcome==="critical"?2:1;
  const die=option.dice==="1d8"?8:6;
  return Number.isInteger(Number(amount)) && amount>=n && amount<=die*n ? "" :
    "Sciame Riunito · indica il tiro di "+n+"d"+die+".";
}
