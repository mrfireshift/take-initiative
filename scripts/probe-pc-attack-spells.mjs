// Run from the plugin after build:vtt and the sibling VTT client build.
// Optional VTT_DIR and CHROME_PATH. Each run has a private server, scene and Chrome profile.
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";

const root = process.cwd();
const vtt = path.resolve(process.env.VTT_DIR || "../take-initiative-vtt");
const { startServer } = await import(pathToFileURL(path.join(vtt,"apps/server/src/server.ts")));
const { connect } = await import(pathToFileURL(path.join(vtt,"scripts/chromeProbe.ts")));
const folder = path.join(root,"perf-runs");
fs.mkdirSync(folder,{recursive:true});
const work = fs.mkdtempSync(path.join(folder,"feature-spells-"));
const srv = await startServer({port:0, dataDir:path.join(work,"data"), static:[
  {prefix:"/vtt/",dir:path.join(vtt,"apps/client/dist")},
  {prefix:"/",dir:path.join(root,"dist-vtt")}
], log:()=>{}});
let page,errors=[];
const proc=spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-background-networking','--disable-extensions','--no-default-browser-check','--no-first-run','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--remote-debugging-port=0','--user-data-dir='+work+'/profile','about:blank'],{windowsHide:true,stdio:'ignore'});
try{
const marker=work+'/profile/DevToolsActivePort';
for(let i=0;i<120&&!fs.existsSync(marker);i++)await delay(100);
const port=fs.readFileSync(marker,'utf8').split(/\s/)[0];const [tab]=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
page=await connect(tab.webSocketDebuggerUrl,errors);
await page.call("Emulation.setDeviceMetricsOverride",{width:1600,height:950,deviceScaleFactor:1,mobile:false});
const loaded=page.waitEvent('Page.loadEventFired',8000);await page.call("Page.navigate",{url:"http://127.0.0.1:"+srv.port+"/vtt/?invito="+Object.entries(srv.invites).find(([,v])=>v.role==='gm')[0]});await loaded;
const run=async expression=>{const r=await page.call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);return r.result?.value};
const until=async(e,tries=120)=>{for(let n=0;n<tries;n++){if(await run(e))return;await delay(125)}throw Error("Timeout "+e)};
await until("!!window.__vtt?.host?.sdk");
await run(`window.TI='com.thebigpicture.initiative';window.sdk=__vtt.host.sdk;window.meta=TI+'/meta';
window.openTool=(name,url,w,h)=>sdk.popover.open({id:TI+'/'+name,url,width:w,height:h,anchorReference:"POSITION",anchorPosition:{left:60,top:60},anchorOrigin:{horizontal:"LEFT",vertical:"TOP"},transformOrigin:{horizontal:"LEFT",vertical:"TOP"},disableClickAway:true,marginThreshold:12,hidePaper:true});
window.fr=part=>[...document.querySelectorAll("iframe")].find(f=>f.src.includes(part))?.contentDocument;
window.snap=()=>__vtt.host.items().find(i=>i.id==='pg')?.metadata?.[meta];
window.choices=()=>[...document.querySelectorAll('iframe')].map(f=>[f.title,f.src.split('/').pop(),f.contentDocument?.body?.innerText.slice(0,200)]);
sdk.scene.items.addItems([{id:'pg',type:'IMAGE',name:'Zar',layer:'CHARACTER',position:{x:600,y:600},rotation:0,scale:{x:1,y:1},visible:true,locked:false,zIndex:1,
metadata:{[meta]:{inInitiative:true,hp:30,hpMax:30,attitude:'pc',initiative:10,initiativeCard:{species:{id:'tiefling'},characterBuild:[{classId:'mago',level:5}],abilityModifiers:{int:4,cha:2},spellbook:{spellIds:['darkness']}}}},
image:{width:256,height:256,mime:"image/svg+xml",url:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><circle cx="128" cy="128" r="118" fill="green"/></svg>')},grid:{dpi:256,offset:{x:128,y:128}},text:{type:"PLAIN",plainText:"Zar",style:{}},textItemType:"LABEL"}])`);
await run("sdk.scene.setMetadata({[TI+'/state']:{order:['pg'],current:0,round:1}})");
await delay(1300);
if (process.argv.includes("--feats")) {
  const {probeFeats}=await import("./probe-pc-attack-feats.mjs");
  await probeFeats({run,until,page});
} else if (process.argv.includes("--map")) {
  const {probeMap}=await import("./probe-pc-attack-map.mjs");
  await probeMap({run,until,page});
} else if (process.argv.includes("--hp")) {
  const {probeHp}=await import("./probe-pc-attack-hp.mjs");
  await probeHp({run,until,page});
} else if (process.argv.includes("--choices")) {
  const {probeChoices}=await import("./probe-pc-attack-choices.mjs");
  await probeChoices({run,until});
} else if (process.argv.includes("--weapons")) {
  const {probeWeapons} = await import("./probe-pc-attack-weapons.mjs");
  await probeWeapons({run,until,page});
} else {
await run("localStorage.setItem(TI+'/pc-attack-last-entry/pg','feature::specie-tiefling-eredita-infernale-oscurita');openTool('pc-attack','/pc-attack.html?source=pg',380,560)");
await until("fr('pc-attack.html')?.body?.innerText.includes('Oscurità')");

await run("window.att=fr('pc-attack.html');att.getElementById('pc-attack-launch-button').click()");
await until("fr('spell-unified-panel.html')?.body?.innerText.includes('Uso di specie')");
await run(`window.sp=fr('spell-unified-panel.html'); window.left=()=>snap().classFeatureState?.resources?.['specie-tiefling-oscurita-usi']?.current??1;sp.querySelector('#spell-unified-close').click()`);
await until("!fr('spell-unified-panel.html')");
if(await run('left()')!==1)throw Error('spesa alla chiusura');
await run("att.getElementById('pc-attack-launch-button').click()");
await until("fr('spell-unified-panel.html')?.body?.innerText.includes('Uso di specie')");
await run(`window.sp=fr('spell-unified-panel.html');sp.querySelector('[data-primary-action="apply"]').click()`);
await until("left()===0 && sp.body.innerText.includes('Annulla')");
assert.equal(await run("snap().classFeatureState.resources['spell-slot-2']?.current??3"),3);
if(await run("left()")!==0) throw Error("uso non scalato");
await run("Array.from(sp.querySelectorAll('button')).find(b=>b.innerText.trim()==='Annulla').click()");
await until("left()===1 && sp.body.innerText.includes('annullata')");
if(await run('left()')!==1)throw Error('Annulla tratto');
await run("sp.querySelector('#spell-unified-close').click()");
await until("!fr('spell-unified-panel.html')");
await run(`window.tabClick=label=>[...att.querySelectorAll('#pc-attack-picker-tabs button')].find(b=>b.textContent===label).click();tabClick('Incantesimi')`);
await until("[...att.querySelectorAll('#pc-attack-picker-list button')].some(b=>b.innerText.includes('Oscurità'))");
await run("[...att.querySelectorAll('#pc-attack-picker-list button')].find(b=>b.innerText.includes('Oscurità')).click()");
await delay(350);
await run("att.getElementById('pc-attack-launch-button').click()");
await until("fr('spell-unified-panel.html')?.body?.innerText.includes('Automatico')",80);
await delay(500);
await run(`window.sp=fr('spell-unified-panel.html');sp.querySelector('[data-primary-action="apply"]').click()`);
await until("snap().classFeatureState?.resources?.['spell-slot-2']?.current===2 && sp.body.innerText.includes('Annulla')");
assert.equal(await run("left()"),1);
await run("Array.from(sp.querySelectorAll('button')).find(b=>b.innerText.trim()==='Annulla').click()");
await until("(snap().classFeatureState?.resources?.['spell-slot-2']?.current??3)===3 && sp.body.innerText.includes('annullata')");
console.log("A1 · Oscurità. Tratto 1 → 1 → 0 → 1. Grimorio 3 → 2 → 3.");
const { getClassFeatureDefinition } = await import(pathToFileURL(path.join(root,"src/classFeatureCatalog.js")));
const cases = [["A2","specie-githzerai-psionica-githzerai-scudo","shield"],
  ["A3","guerriero-guerriero-psionico-maestro-della-telecinesi","telekinesis"],
  ["A3","ranger-viandante-fatato-viandante-velato","misty-step"],
  ["A4","monaco-via-dei-quattro-elementi-discipline-elementali-colpo-della-cenere-turbinante","burning-hands"],
  ["A5","warlock-suppliche-occulte-armatura-delle-ombre","mage-armor"],
  ["A6","warlock-suppliche-occulte-fardello-mentale","slow"],
  ["A7","barbaro-cammino-del-guardiano-ancestrale-consultare-gli-spiriti","clairvoyance"],
  ["A7","monaco-via-dell-ombra-arti-dell-ombra","silence"],
  ["A7","monaco-corpo-vuoto","astral-projection"],
  ["A8","warlock-arcanum-mistico","finger-of-death"]];
for (const [lot,id,spell] of cases) {
  const f = getClassFeatureDefinition(id);
  const card = {
    characterBuild:[{classId:f.classId || "mago",subclassId:f.subclassId,level:20}],
    classFeaturesConfigured:true, enabledClassFeatureIds:[f.id,f.grantedByFeatureId,f.parentFeatureId].filter(Boolean),
    abilityModifiers:{int:3,cha:2,con:3,wis:4,dex:2,str:1},
    ...(f.speciesId?{species:{id:f.speciesId}}:{}),
    ...(lot==="A8"?{spellbook:{spellIds:["circle-of-death","disintegrate","finger-of-death"],pact:{arcana:{6:"circle-of-death",7:"finger-of-death"}}}}:{})
  };
  await run("fr('spell-unified-panel.html')?.querySelector('#spell-unified-close')?.click()");
  await until("!fr('spell-unified-panel.html')");
  await run("sdk.popover.close(TI+'/pc-attack')");
  await until("!fr('pc-attack.html')");
  await run(`sdk.scene.items.updateItems(['pg'],items=>{items[0].metadata[meta].initiativeCard=${JSON.stringify(card)};delete items[0].metadata[meta].classFeatureState})`);
  await run(`localStorage.setItem(TI+'/pc-attack-last-entry/pg','feature::${id}');openTool('pc-attack','/pc-attack.html?source=pg',380,560)`);
  await until("fr('pc-attack.html')?.body?.innerText.includes('Capacità')");
  await run("window.att=fr('pc-attack.html')");
  await until("att.querySelector('#pc-attack-launch-button')?.offsetWidth");
  if (lot==="A7" || lot==="A8") {
    await until("!!att.querySelector('#pc-attack-launch select')");
    await run(`window.choice=att.querySelector('#pc-attack-launch select');choice.value='${spell}';choice.dispatchEvent(new Event('change',{bubbles:true}))`);
  }
  await until("att.getElementById('pc-attack-launch-button')?.textContent==='Lancia'");
  if (lot==="A4") {
    await page.call("Emulation.setDeviceMetricsOverride",{width:1100,height:740,deviceScaleFactor:1,mobile:false});
    await page.call("Page.bringToFront");
    await delay(350);
    await run("att.defaultView.focus();att.getElementById('pc-attack-launch-button').focus()");
    await until("att.hasFocus() && att.activeElement?.id==='pc-attack-launch-button'");
    for (const type of ["rawKeyDown","keyUp"]) await page.call("Input.dispatchKeyEvent",{
      type,key:" ",code:"Space",windowsVirtualKeyCode:32,nativeVirtualKeyCode:32
    });
  } else await run("att.getElementById('pc-attack-launch-button').click()");
  await until("fr('spell-unified-panel.html')?.body?.innerText.includes('SPENDI')");
  const route = new URL(await run("fr('spell-unified-panel.html').location.href")).searchParams;
  assert.equal(route.get("quickAction"),"species-spell:"+id);
  assert.equal(route.get("spellId"),spell);
  assert.equal(await run("snap().classFeatureState?.resources"),undefined);
  assert.equal(route.get("slotSource"),lot==="A6"?"pact":"none");
  console.log(lot,spell,route.get("slotSource"),route.get("slotLevel") || "base");
}
// The last route is the Warlock's 7th-level Arcanum. Counter it with a second actor.
await run(`window.reactor=structuredClone(__vtt.host.items().find(i=>i.id==='pg'));
reactor.id='reactor'; reactor.name='Mira'; reactor.position.x=860;
reactor.metadata[meta].initiativeCard={characterBuild:[{classId:'mago',level:7}]};
sdk.scene.items.addItems([reactor])`);
await until("__vtt.host.items().some(i=>i.id==='reactor')");
await run("openTool('counterspell','/counterspell.html?source=reactor&target=pg&spell=finger-of-death&spellLevel=7&targetFeature=warlock-arcanum-mistico&request=check',420,600)");
await until("fr('counterspell.html')?.querySelector('#target')?.disabled");
await run("window.counter=fr('counterspell.html'); counter.querySelector('[data-result=passed]').click()");
assert.equal(await run("counter.querySelector('#target').value"),"pg");
assert.equal(await run("counter.querySelector('#spellLevel').value"),"7");
assert.equal(await run("counter.querySelector('#targetSlot').hidden"),true);
await run("counter.querySelector('#cast').click()");
await until("snap().classFeatureState?.resources?.['warlock-arcanum-mistico-livello-7']?.current===0",60);
assert.equal(await run("snap().classFeatureState.resources['warlock-arcanum-mistico-usi'].current"),3);
assert.equal(await run("snap().classFeatureState.resources['spell-slot-pact']"),undefined);
console.log("A8 · Controincantesimo. Arcano 1 → 0, totale 4 → 3, Patto invariato.");
}
} catch(e){console.error(e.message,await page?.evaluate("typeof choices==='function'?choices():document.body.innerText.slice(0,320)"),errors.slice(-4));process.exitCode=1}
finally{if(page){void page.call('Browser.close');await delay(400);page.close()}else proc.kill();await srv.close()}
