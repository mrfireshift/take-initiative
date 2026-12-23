// node scripts/probe-pc-attack-spells.mjs --map, using the same private scene as the other console checks.
import assert from "node:assert/strict";
import {setTimeout as delay} from "node:timers/promises";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
import {PSI_TELEPORT,SOUL_POWER,KNACK,SOUL_DICE} from "../src/soulknife.js";
import {PRESENCE} from "../src/berserker.js";
import {STORM_AURA,STORM_FURY} from "../src/stormHerald.js";
import {WILD_SURGE} from "../src/barbarianWild.js";
import {AWARENESS} from "../src/barbarianWild.js";
import {DIVINE_SENSE} from "../src/paladinSense.js";
import {FERAL} from "../src/rangerSenses.js";
import {PORTAL,ETHEREAL} from "../src/rangerHorizon.js";
import {GAZE} from "../src/warlockCombat.js";
import {INVOCATIONS,PACT} from "../src/warlockOptions.js";
import {PROTECT} from "../src/warlockLinks.js";
import {SPIRIT,TIRELESS} from "../src/classProgression.js";
import {GHOST_WALK,TRINKETS} from "../src/phantom.js";

const json=JSON.stringify;
export async function probeMap({run,until,page}) {
  await run(`(async()=>{window.pg=()=>__vtt.host.items().find(t=>t.id==="pg");
    window.point=await sdk.viewport.inverseTransformPoint({x:850,y:460});
    window.action=()=>att.getElementById("pc-attack-launch-button");
    window.box=()=>att.getElementById("pc-attack-launch");
    window.details=()=>[box().innerText,action().textContent,att.getElementById("pc-attack-status").textContent,pg().position];
    window.fill=(n,v)=>{
      const el=box().querySelectorAll('input,select')[n];
      if(el.type==="checkbox") el.checked=v;else el.value=v;
      el.dispatchEvent(new Event(el.type==="number"?"input":"change",{bubbles:true}));
    };
    window.balance=pool=>snap().classFeatureState?.resources?.[pool]?.current;
    await sdk.scene.items.addItems([{...pg(),id:"friend",name:"Alleato dal nome particolarmente lungo",
      position:{x:point.x-150,y:point.y},metadata:{[meta]:{hp:0,hpMax:25,inInitiative:true,attitude:"ally"}}}])})()`);
  async function begin(id,label,{more=[],card={},meta={},targets=[],width=380}={}) {
    const f=getClassFeatureDefinition(id);
    const profile={characterBuild:[{classId:f.classId || "guerriero",subclassId:f.subclassId,level:20}],
      classFeaturesConfigured:true,enabledClassFeatureIds:[id,...more],abilityModifiers:{int:2,cha:3,str:2,dex:3,con:3,wis:0},
      ...(process.argv.includes("--sheet") || process.argv.includes("--companions")?{updatedAt:Date.now()}:{}),
      species:f.speciesId?{id:f.speciesId}:undefined,...card};
    await run(`sdk.scene.items.updateItems(["pg"],([p])=>{
      p.position=point;p.metadata[meta]=${json({hp:25,hpMax:30,attitude:"pc",inInitiative:true,initiativeCard:profile,
        classFeatureState:{version:1,resources:{},instances:[]},conditions:{version:2,instances:[]},...meta})}
    })`);
    await run("sdk.scene.setMetadata({[TI+'/state']:{order:['pg','friend'],current:0,round:2}})");
    await run("sdk.player.select("+json(targets)+")");
    await run(`localStorage.setItem(TI+'/pc-attack-last-entry/pg','feature::${id}');
      openTool("pc-attack","/pc-attack.html?source=pg",${width},560)`);
    await until(`fr("pc-attack.html")?.querySelector("#pc-attack-launch-button")?.textContent===${json(label)}`);
    await run("window.att=fr('pc-attack.html');true");
    assert.ok(await run("box().scrollWidth<=box().clientWidth+1"),"Larghezza · "+id);
    console.log("Console",f.name);
  }
  async function close() {
    assert.equal(await run("!!fr('initiative-card-modal.html')"),false);
    await run("sdk.popover.close(TI+'/pc-attack')");
    await until("!fr('pc-attack.html')");
  }
  async function key(key,code,keyCode) {
    for(const type of ["rawKeyDown","keyUp"]) await page.call("Input.dispatchKeyEvent",{
      type,key,code,windowsVirtualKeyCode:keyCode,nativeVirtualKeyCode:keyCode});
  }
  async function confirm(values=[]) {
    for(const [i,v] of values.entries()) await run("fill("+i+","+json(v)+")");
    assert.equal(await run("action().disabled || action().hidden"),false,json(await run("details()")));
    await run("action().click()");
  }
  try {
    if(process.argv.includes("--sheet")) {
      const {probeSheet}=await import("./probe-pc-attack-sheet.mjs");
      return await probeSheet({begin,run,until,close,confirm,key,page});
    }
    if(process.argv.includes("--active")) {
      const fx=(featureId,extra={})=>({sourceId:"pg",featureId,instanceId:featureId+"-live",startedRound:2,targetIds:["pg"],...extra});
      const active=(...instances)=>({classFeatureState:{version:1,resources:{},instances}});
      await begin(GAZE,"Scegli",{more:[INVOCATIONS],meta:active(fx(GAZE))});
      await run("fill(0,"+json("renew:"+GAZE+"-live")+")");
      assert.ok(await run("action().disabled"));
      await page.call("Emulation.setFocusEmulationEnabled",{enabled:true});
      await run("fill(1,true)");
      assert.equal(await run("action().disabled"),false);
      await until("(att.defaultView.focus(),action().focus(),att.hasFocus() && att.activeElement===action())");
      await key(" ","Space",32);
      await until("snap().classFeatureState.instances.length===1 && snap().classFeatureState.instances[0].instanceId!=="+json(GAZE+"-live"));
      // The token may update before the console replaces its old list of active effects.
      const endGaze="end:"+await run("snap().classFeatureState.instances[0].instanceId");
      await until("action().textContent==='Scegli' && [...box().querySelectorAll('select option')].some(o=>o.value==="+json(endGaze)+")");
      await confirm([endGaze]);
      await until("!snap().classFeatureState.instances.length");
      await close();
      assert.equal(await run("snap().pcAttackState.monkTurn.actionFeature"),GAZE);
      await begin(PRESENCE,"Scegli",{meta:active(fx(PRESENCE,{targetIds:["friend"]}))});
      await confirm(["end:"+PRESENCE+"-live"]);
      await until("!snap().classFeatureState.instances.length");
      await close();
      await begin(ETHEREAL,"Scegli",{meta:active(fx(ETHEREAL))});
      await confirm(["end:"+ETHEREAL+"-live"]);
      await until("!snap().classFeatureState.instances.length && snap().pcAttackState.monkTurn.actionFeature==="+json(ETHEREAL));
      await close();
      console.log("E1 · OK");
      const rage=fx("barbaro-ira",{startedTurnKey:"2:0:pg"});
      const child=(id,choiceId)=>fx(id,{choiceId,startedTurnKey:"2:0:pg",parentInstanceId:rage.instanceId});
      await run("sdk.scene.items.updateItems(['friend'],([p])=>{p.metadata[meta].hp=25;p.position={x:point.x-100,y:point.y}})");
      await run("window.ally=()=>__vtt.host.items().find(t=>t.id==='friend').metadata[meta];true");
      await begin(STORM_AURA,"Scegli",{more:["barbaro-ira",STORM_AURA+"-mare"],width:440,
        meta:{...active(rage,child(STORM_AURA,"mare")),pcAttackState:{version:1,monkTurn:{turnKey:"2:0:pg",bonus:"rage"}}}});
      const pulse="pulse:"+STORM_AURA+"-live";
      await confirm([pulse]);
      await until("action().textContent==='Applica all’ingresso'");
      assert.equal(await run("ally().hp"),25);
      await confirm([pulse,"friend",10,"passed"]);
      await until("ally().hp===20 && snap().pcAttackState.monkTurn.stormEntry");
      assert.equal(await run("snap().classFeatureState.instances.length"),2);
      await close();
      await begin(STORM_FURY,"Applica gelo",{targets:["friend"],more:["barbaro-ira",STORM_AURA,STORM_AURA+"-tundra"],
        meta:{...active(rage,child(STORM_AURA,"tundra")),pcAttackState:{version:1,monkTurn:{turnKey:"2:0:pg",bonus:"rage"}}}});
      await confirm(["passed"]);
      await until("snap().pcAttackState.monkTurn.stormFreeze===true");
      assert.equal(await run("ally().hp"),20);
      await close();
      console.log("E2 · OK");
      await begin(WILD_SURGE,"Scegli",{more:["barbaro-ira"],meta:active(rage,child(WILD_SURGE,"8"))});
      const save="save:"+WILD_SURGE+"-live";
      await confirm([save]);
      await until("action().textContent==='Risolvi TS'");
      await run("fill(1,'failed')");
      assert.ok(await run("action().disabled"));
      await run("fill(2,5);action().click()");
      await until("ally().hp===15 && snap().classFeatureState.instances.some(i=>i.wildResolved)");
      assert.equal(await run("snap().classFeatureState.instances.length"),2);
      await close();
      console.log("E3 · OK");
      for(const [id,empty] of [[DIVINE_SENSE,"Nessuna presenza"],[AWARENESS,"Nessun incantesimo"]]) {
        await begin(id,"Attiva",{more:id===AWARENESS?["barbaro-ira"]:[]});
        await confirm();
        await until("action().textContent==='Scegli' && snap().classFeatureState.instances.length===1");
        const before=await run("snap().classFeatureState");
        const scan="scan:"+before.instances[0].instanceId;
        await confirm([scan]);
        await until("box().innerText.includes("+json(empty)+") && !action().disabled");
        await confirm();
        await until("box().innerText.includes("+json(empty)+") && !action().disabled");
        assert.deepEqual(await run("snap().classFeatureState"),before);
        await close();
      }
      await begin(FERAL,"Localizza invisibili");
      await confirm();
      await until("box().innerText.includes('Nessuna posizione')");
      await close();
      await begin(PORTAL,"Scegli",{targets:["friend"]});
      await confirm(["scan"]);
      await until("box().innerText.includes('Portale più vicino')");
      assert.equal(await run("balance('"+PORTAL+"-usi')"),0);
      assert.equal(await run("JSON.stringify(snap()).includes('Portale più vicino')"),false);
      await close();
      await begin(PORTAL,"Scegli");
      await confirm(["record"]);
      await until("balance('"+PORTAL+"-usi')===0");
      assert.ok(!await run("box().innerText.includes('Portale più vicino')"));
      await close();
      console.log("E4 · OK");
      return;
    }
    const id="specie-shadar-kai-benedizione-della-regina-corvo";
    await begin(id,"Scegli casella");
    await confirm();
    await delay(800);
    await key("Escape","Escape",27);
    await until("!action().disabled && details()[2].includes('annullata')");
    assert.equal(await run("balance('"+id+"-usi')??null"),null);
    assert.deepEqual(await run("pg().position"),await run("point"));
    await confirm();await delay(800);
    for(const type of ["mouseMoved","mousePressed","mouseReleased"]) await page.call("Input.dispatchMouseEvent",{
      type,x:1000,y:460,button:"left",clickCount:1});
    await until("balance('"+id+"-usi')===0 && pg().position.x!==point.x");
    await until("snap().conditions.instances.some(c=>c.condition==='Resistenza ai danni')");
    await close();
    await begin(PSI_TELEPORT,"Scegli casella",{more:[SOUL_POWER]});
    await run("fill(0,13)");
    assert.equal(await run("action().disabled"),true);
    await confirm([4]);await delay(800);
    await key("Escape","Escape",27);
    await until("!action().disabled && details()[2].includes('annullata')");
    assert.equal(await run("balance('"+SOUL_DICE+"')??null"),null);
    await close();
    await begin(KNACK,"Verifica e spendi se riesce",{more:[SOUL_POWER],width:440});
    await confirm([true,11,15,2]);
    await until("details()[2].includes('conserva')");
    await confirm([true,11,15,5]);
    await until("balance('"+SOUL_DICE+"')===11");
    await close();
    const name="Firmatario";
    await begin(PROTECT,"Usa Dono",{more:[INVOCATIONS,PACT,PACT+"-patto-del-tomo"],targets:["friend"],
      card:{spellbook:{pact:{protected:[name],links:[{field:"protected",name,id:"friend"}]}}}});
    await confirm([true]);
    await until("__vtt.host.items().find(t=>t.id==='friend').metadata[meta].hp===1");
    await close();
    await begin(TIRELESS,"Recupera 1 uso",{more:[SPIRIT],meta:{classFeatureState:{version:1,instances:[],resources:{[SPIRIT+"-usi"]:{current:0,maximum:3}}}}});
    await run("fill(0,true);att.defaultView.focus();action().focus()");
    await until("att.hasFocus() && att.activeElement===action()");
    await key(" ","Space",32);
    await until("balance('"+SPIRIT+"-usi')===1");
    await close();
    await begin(GHOST_WALK,"Distruggi e attiva",{more:[TRINKETS],meta:{
      phantomTrinkets:[{id:"far",carried:false,spirit:"Lo spirito distante dal nome particolarmente lungo per la prova"}],
      classFeatureState:{version:1,instances:[],resources:{[GHOST_WALK+"-usi"]:{current:0,maximum:1}}}}});
    await confirm(["far"]);
    await until("!snap().phantomTrinkets.length && action().textContent.includes('Fine Cammino')");
    await run("sdk.scene.setMetadata({[TI+'/state']:{order:['pg','friend'],current:0,round:3}})");
    await delay(700);
    await confirm();
    await until("!snap().classFeatureState.instances.length");
    await close();
    console.log("D1–D6 · OK");
  } catch(error) {
    console.error(await run("window.att===fr('pc-attack.html')?details():choices()"));
    throw error;
  }
}
