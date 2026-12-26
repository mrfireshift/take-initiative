// node scripts/probe-adventure-local.mjs
// Test the Owlbear profile store with real IndexedDB, not a live game room.
// Serve the inert import modules only. Two isolated test pages race one note.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFileSync,existsSync,mkdtempSync,rmSync} from "node:fs";
import {createServer} from "node:http";
import {tmpdir} from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {setTimeout as delay} from "node:timers/promises";

const vtt=path.resolve(process.env.VTT_DIR||"../take-initiative-vtt");
const {connect}=await import(pathToFileURL(path.join(vtt,"scripts/chromeProbe.ts")));
const modules=new Map([
  "platform/obr/adventureArchive","sourceHash","adventure/workspace","adventure/import","adventure/reading",
  "adventure/references","adventure/topicCore","adventure/encounterCore","adventure/binary","adventure/pdfLayout","adventure/arrivals",
].map(name=>["/"+name+".js",readFileSync(new URL("../src/"+name+".js",import.meta.url))]));
const server=createServer((req,res)=>{
  const file=modules.get(req.url);
  if (req.url==="/") {
    res.writeHead(200,{"content-type":"text/html"});
    res.end('<!doctype html><meta charset="UTF-8"><link rel="icon" href="data:,"><title>Locale</title>');
  } else if (file) {
    res.writeHead(200,{"content-type":"text/javascript"});
    res.end(file);
  } else {
    res.writeHead(404);
    res.end();
  }
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const address="http://127.0.0.1:"+server.address().port+"/";
const folder=mkdtempSync(path.join(tmpdir(),"ti-archive-"));
const browser=spawn(process.env.CHROME_PATH||"C:/Program Files/Google/Chrome/Application/chrome.exe",[
  "--headless=new","--no-first-run","--no-default-browser-check","--disable-extensions","--disable-background-networking",
  "--remote-debugging-port=0","--user-data-dir="+folder,"about:blank",
],{windowsHide:true,stdio:"ignore"});
const errors=[],tabs=[];
const open=async target=>{
  const page=await connect(target.webSocketDebuggerUrl,errors);
  tabs.push(page);
  return page;
};
const setup=async page=>{
  const ready=page.waitEvent("Page.loadEventFired",15000);
  await page.call("Page.navigate",{url:address});
  assert.equal(await ready,true);
  assert.equal(await page.evaluate(`(async()=>{
    const {openLocalArchive}=await import("/platform/obr/adventureArchive.js");
    const {openNotebook,prepareSource}=await import("/adventure/workspace.js");
    window.read=async(room="isola",user="gm")=>openNotebook(await openLocalArchive(room,user),room);
    window.sessionBook=await read();
    window.add=async()=>sessionBook.install(await prepareSource("Porto.md","# Porto\\n## B1. Molo\\nSegreto. Marea."));
    window.record=async note=>{
      try {await sessionBook.edit(d=>{d.cards[sessionBook.current[1].id]={note};});return true;}
      catch(e){if(!e.message.includes("altrove"))throw e;return false;}
    };
    return true;
  })()`),true);
};
try {
  const marker=path.join(folder,"DevToolsActivePort");
  for(let i=0;i<200 && !existsSync(marker);i++)await delay(100);
  const local="http://127.0.0.1:"+parseInt(readFileSync(marker,"utf8"))+"/json/list";
  const list=()=>fetch(local).then(r=>r.json());
  const first=await open((await list()).find(t=>t.type==="page"));
  await setup(first);
  assert.equal(await first.evaluate("add().then(()=>sessionBook.current.length)"),2);
  const secondId=await first.call("Target.createTarget",{url:"about:blank"});
  const second=await open((await list()).find(t=>t.id===secondId.targetId));
  await setup(second);
  assert.equal(await second.evaluate("sessionBook.current.length"),2);
  const result=await Promise.all([first.evaluate("record('Nord')"),second.evaluate("record('Sud')")]);
  assert.deepEqual(result.slice().sort(),[false,true]);
  await setup(first);
  assert.equal(await first.evaluate("sessionBook.state.cards[sessionBook.current[1].id].note"),result[0]?"Nord":"Sud");
  assert.equal(await first.evaluate("read('altro').then(b=>b.current.length)"),0);
  assert.equal(await first.evaluate("read('isola','altro').then(b=>b.current.length)"),0);
  assert.equal(await first.evaluate("sessionBook.export().state.books.length"),1);
  assert.deepEqual(errors,[]);
  console.log("OK · IndexedDB reale, profilo, stanza, conflitto fra due schede e riapertura");
} finally {
  if (tabs.length) await Promise.race([tabs[0].call("Browser.close").catch(()=>{}),delay(1500)]);
  for (const page of tabs) page.close();
  if (browser.exitCode===null) await Promise.race([new Promise(ok=>browser.once("exit",ok)),delay(2500)]);
  if (browser.exitCode===null) browser.kill();
  server.close();
  if (path.dirname(folder)===path.resolve(tmpdir()) && path.basename(folder).startsWith("ti-archive-")) {
    try {rmSync(folder,{recursive:true,force:true,maxRetries:5,retryDelay:300});}
    catch {console.warn("Profilo temporaneo ancora in uso",folder);}
  }
}
