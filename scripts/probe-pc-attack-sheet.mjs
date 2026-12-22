import assert from "node:assert/strict";
import { KNOW } from "../src/battleMaster.js";
import { MANIPULATOR } from "../src/rogueOptions.js";
import { SOUL,soulName } from "../src/beastForm.js";
import { STORM_SOUL,STORM_AURA } from "../src/stormHerald.js";
import { PRIMAL_CHAMPION } from "../src/characterDerivedStatsCore.js";
import { BOND } from "../src/classProgression.js";

export async function probeSheet({begin,run,until,close,confirm,key,page}) {
  await run(`window.sheet=()=>fr('initiative-card-modal.html?source=pg');window.focused=()=>sheet()?.activeElement`);
  async function closeSheet(parallel=false) {
    await run("sdk.popover.close(TI+'/initiative-card-modal"+(parallel?"/features/pg":"")+"')");
    await until("!sheet()");
  }
  await page.call("Emulation.setFocusEmulationEnabled",{enabled:true});
  for (const [id,label,check,params] of [
    [KNOW,"Confronta in scheda","focused()?.tagName==='SELECT'",{targets:["friend"]}],
    [MANIPULATOR,"Confronta in scheda","focused()?.tagName==='SELECT'",{targets:["friend"],width:440}],
    [SOUL,"Apri in scheda","focused()?.placeholder==='Totale Atletica'",{meta:{conditions:{version:2,instances:[
      {instanceId:"jump",sourceId:"pg",effectId:SOUL,condition:soulName("jump")}]}}}],
    [STORM_SOUL,"Apri in scheda","focused()?.textContent.includes('Incendia oggetto')",{more:[STORM_AURA,STORM_AURA+"-deserto"]}],
    [BOND,"Configura in scheda","focused()?.dataset.quickActionField==='bondedWeapon'",{card:{quickActions:[
      {id:"sword",kind:"attack",label:"Spada",range:"melee",attackBonus:5,components:[{type:"slashing",formula:"1d8+2"}]}]}}],
    [PRIMAL_CHAMPION,"Apri in scheda","focused()?.dataset.featureId==='"+PRIMAL_CHAMPION+"'",{}],
  ]) {
    await begin(id,label,params);
    // Opening the sheet also normalizes the derived stats of a raw test profile.
    const snapshot=()=>run(`(({hp,hpMax,classFeatureState,conditions,rangerCompanion,initiativeCard:c})=>
      [hp,hpMax,classFeatureState,conditions,rangerCompanion,c.characterBuild,c.enabledClassFeatureIds,
        c.quickActions?.filter(a=>a.bondedWeapon).map(a=>a.id) || []])(snap())`);
    const before=await snapshot();
    const selection=await run("sdk.player.getSelection()");
    if(id===PRIMAL_CHAMPION) {
      await run("openTool('initiative-card-modal','/initiative-card-modal.html?source=friend',440,560)");
      await until("fr('initiative-card-modal.html?source=friend')?.querySelector('#armorClassInput')?.getClientRects().length");
      await run("window.friendDoc=fr('initiative-card-modal.html?source=friend');friendDoc.querySelector('#armorClassInput').value=18");
    }
    if(id===KNOW){
      await run("att.defaultView.focus();action().focus()");
      await key(" ","Space",32);
    } else await confirm();
    try {await until(check);} catch(e) {console.log(await run("[details(),sheet()?.body.innerText.slice(0,500),focused()?.outerHTML.slice(0,160)]"));throw e;}
    if(id===KNOW){
      await run("window.original=sheet();sheet().getElementById('statsTab').click()");
      await confirm();
      await until("sheet()===original && "+check);
      await run("sheet().getElementById('edit').click();sheet().getElementById('armorClassInput').value=17");
      await confirm();
      await until("details()[2].includes('Scheda in modifica')");
      assert.ok(await run("sheet()===original && +sheet().getElementById('armorClassInput').value===17"));
    }
    assert.deepEqual(await snapshot(),before);
    assert.deepEqual(await run("sdk.player.getSelection()"),selection);
    await closeSheet(id===PRIMAL_CHAMPION);
    if(id===PRIMAL_CHAMPION){
      assert.ok(await run("friendDoc===fr('initiative-card-modal.html?source=friend') && +friendDoc.querySelector('#armorClassInput').value===18"));
      await run("sdk.popover.close(TI+'/initiative-card-modal')");
      await until("!fr('initiative-card-modal.html')");
    }
    await close();
  }
  console.log("F1 · sei destinazioni, tastiera, editor e selezioni conservati.");
}
