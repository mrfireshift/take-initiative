// node scripts/probe-pc-attack-spells.mjs --weapons
import assert from "node:assert/strict";
import { KENSEI, WEAPONS, PARRY, SHARPEN } from "../src/monkOptions.js";
import { SACRED_WEAPON } from "../src/sacredWeapon.js";

export async function probeWeapons({run, until, page}) {
  const blade = {id:"blade",kind:"attack",label:"Spada lunga",kenseiWeapon:"Spada lunga",
    targetMode:"selection",range:"melee",attackBonus:7,components:[{id:"c1",type:"slashing",formula:"1d8+3"}]};
  const actions = [blade,{...blade,id:"backup",label:"Spada di riserva"},{...blade,id:"magic",label:"Spada +1",kenseiFixed:true}];
  const paladin = {characterBuild:[{classId:"paladino",subclassId:"paladino-giuramento-di-devozione",level:5}],
    abilityModifiers:{cha:3},quickActions:actions};
  const monk = {characterBuild:[{classId:"monaco",subclassId:"monaco-via-del-kensei",level:11}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[KENSEI,WEAPONS,PARRY,SHARPEN,"monaco-ki"],
    monkEquipment:"martial",monkKensei:{weapons:["Spada lunga"]},quickActions:actions};
  for (const [featureId,card,label,pool,before,after] of [
    [SACRED_WEAPON,paladin,"Consacra","paladino-incanalare-divinita-usi",1,0],
    [SHARPEN,monk,"Affila","monaco-punti-ki",11,8]
  ]) {
    await run(`sdk.scene.items.updateItems(['pg'],items=>{
      const data=items[0].metadata[meta];
      data.initiativeCard=${JSON.stringify(card)};
      delete data.classFeatureState; delete data.pcAttackState;
    })`);
    await run(`localStorage.setItem(TI+'/pc-attack-last-entry/pg','feature::${featureId}');
      openTool('pc-attack','/pc-attack.html?source=pg',380,560)`);
    await until(`fr('pc-attack.html')?.querySelector('#pc-attack-launch-button')?.textContent==='${label}'`);
    await run(`window.att=fr('pc-attack.html');
      window.fields=()=>att.querySelectorAll('#pc-attack-launch select');
      window.choose=(index,value)=>{const select=fields()[index];select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}))};
      window.action=()=>att.getElementById('pc-attack-launch-button');
      window.active=()=>snap().classFeatureState?.instances?.find(i=>i.featureId==='${featureId}' && i.active!==false);
      window.balance=()=>snap().classFeatureState?.resources?.['${pool}']?.current??${before}`);
    assert.equal(await run("action().disabled"),true);
    if (featureId===SHARPEN) {
      assert.deepEqual(await run("[...fields()[0].options].map(o=>o.value)"),["","blade","backup"]);
      await run("choose(1,'3')");
      assert.equal(await run("action().disabled"),true);
    }
    await run("choose(0,'backup')");
    assert.equal(await run("balance()"),before);
    assert.equal(await run("action().disabled"),false);
    await run("action().focus()");
    for (const type of ["rawKeyDown","keyUp"]) await page.call("Input.dispatchKeyEvent",{
      type,key:" ",code:"Space",windowsVirtualKeyCode:32,nativeVirtualKeyCode:32
    });
    await until("!!active() && action().textContent==='Termina'");
    assert.equal(await run("balance()"),after);
    if (featureId===SACRED_WEAPON) assert.equal(await run("active().choiceId"),"backup");
    else assert.deepEqual(await run("snap().conditions.instances.find(c=>c.effectId==='"+SHARPEN+"').mechanics.kensei"),
      {actionId:"backup",bonus:3});
    assert.equal(await run("!!fr('initiative-card-modal.html')"),false);
    await run("action().click()");
    await until("!active() && action().textContent!=='Termina'");
    assert.equal(await run("balance()"),after);
    if (featureId===SHARPEN) {
      await until("att.getElementById('pc-attack-total').textContent.includes('Azione bonus già usata')");
      assert.equal(await run("action().disabled"),true);
    }
    await run("sdk.popover.close(TI+'/pc-attack')");
    await until("!fr('pc-attack.html')");
    console.log("B1",label,"· Spada di riserva ·",before,"→",after,"· Termina");
  }
}
