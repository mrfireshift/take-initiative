// Run with node scripts/probe-pc-attack-spells.mjs --hp on the local VTT harness.
import assert from "node:assert/strict";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
import {LAST_STAND} from "../src/classProgression.js";

const json=JSON.stringify;
export async function probeHp({run,until,page}){
  await run(`window.tokens=()=>__vtt.host.items();
    window.action=()=>att.getElementById("pc-attack-launch-button");
    window.box=()=>att.getElementById("pc-attack-launch");
    window.details=()=>[box().innerText,action().textContent,att.getElementById("pc-attack-status").textContent];
    window.fields=()=>Array.from(box().querySelectorAll('input,select'));
    window.balance=pool=>snap().classFeatureState?.resources?.[pool]?.current;
    window.effects=()=>snap().conditions?.instances || [];
    window.fill=(index,value)=>{
      const el=fields()[index];el.value=value;
      el.dispatchEvent(new Event(el.type==="number"?"input":"change",{bubbles:true}));
    };
    sdk.scene.items.addItems([{...tokens().find(t=>t.id==='pg'),id:"friend",name:"Alleato con un nome molto lungo per la prova della console stretta",
      position:{x:700,y:600},metadata:{[meta]:{hp:20,hpMax:25,attitude:"ally",inInitiative:true}}}])`);
  async function open(id,label,width=380){
    await run(`localStorage.setItem(TI+'/pc-attack-last-entry/pg','feature::${id}');
      openTool("pc-attack","/pc-attack.html?source=pg",${width},560)`);
    await until(`fr("pc-attack.html")?.querySelector("#pc-attack-launch-button")?.textContent===${json(label)}`);
    await run("window.att=fr('pc-attack.html');true");
  }
  async function begin(id,label,{ancestryId,hp=20,targets=[],conditions=[],more=[]}={}){
    const feature=getClassFeatureDefinition(id);
    const card={characterBuild:[{classId:feature.classId || "guerriero",subclassId:feature.subclassId,level:18}],
      abilityModifiers:{con:3,str:2,dex:3,cha:3,int:2,wis:0},classFeaturesConfigured:true,
      enabledClassFeatureIds:[id,...more],species:feature.speciesId?{id:feature.speciesId,ancestryId}:undefined};
    await run(`sdk.scene.items.updateItems(["pg"],([pg])=>{
      pg.metadata[meta]={hp:${hp},hpMax:30,attitude:"pc",inInitiative:true,initiativeCard:${json(card)},
        classFeatureState:{version:1,resources:{},instances:[]},conditions:{version:2,instances:${json(conditions)}}};
    })`);
    await run("sdk.scene.setMetadata({[TI+'/state']:{order:['friend','pg'],current:"+(feature.hpTrait?.onHit?1:0)+",round:2}})");
    await run("sdk.player.select("+json(targets)+")");
    await open(id,label);
    console.log("Console",feature.name);
  }
  async function close(){
    await run("sdk.popover.close(TI+'/pc-attack')");
    await until("!fr('pc-attack.html')");
  }
  async function apply(values,post,keyboard=false){
    for(const [index,value] of values.entries()) await run("fill("+index+","+json(value)+")");
    assert.ok(await run("box().scrollWidth<=box().clientWidth+1"),"La scheda eccede la larghezza della console");
    assert.equal(await run("action().disabled || action().hidden"),false,json(await run("details()")));
    if(keyboard){
      await run("att.defaultView.focus();action().focus()");
      await page.call("Page.bringToFront");
      await until("(()=>{att.defaultView.focus();action().focus();return att.hasFocus() && att.activeElement===action()})()");
      for(const type of ["rawKeyDown","keyUp"]) await page.call("Input.dispatchKeyEvent",{
        type,key:" ",code:"Space",windowsVirtualKeyCode:32,nativeVirtualKeyCode:32});
    }else await run("action().click()");
    await until("!action().textContent.endsWith('…') && ("+post+")");
    assert.equal(await run("!!fr('initiative-card-modal.html')"),false);
    console.log(json(await run("[snap().hp,snap().tempHp||0,effects().map(c=>c.condition),snap().classFeatureState?.resources]")));
  }
  try{
    if(process.argv.includes("--healer")){
      await run(`sdk.scene.items.updateItems(["pg"],([pg])=>{
        pg.metadata[meta].hp=12;
        pg.metadata[meta].initiativeCard={characterBuild:[{classId:"guerriero",level:5}],feats:[{id:"guaritore"}]};
      })`);
      await run("sdk.player.select(['friend'])");
      await open("talento-guaritore-cura","Cura");
      await until("fields().length===2 && box().textContent.includes('Alleato')");
      await run("fill(0,3);fill(1,8)");
      await run("sdk.player.select([])");
      await until("fields().length===1 && fields()[0].value==='' && action().disabled");
      assert.equal(await run("snap().hp"),12);
      await run("sdk.player.select(['friend'])");
      await until("fields().length===2");
      await apply([3,8],"tokens().find(t=>t.id==='friend').metadata[meta].hp===25 && snap().hp===12",true);
      await run("sdk.player.select([])");
      await until("fields().length===1 && box().textContent.includes('5 Dadi Vita')");
      await apply([4],"snap().hp===25");
      await close();
      console.log("T2 · Dadi Vita manuali e automatici, cambio bersaglio e conferma da tastiera.");
      return;
    }
    await begin("specie-shifter-mutazione-pelle-bestiale","Attiva",{ancestryId:"pelle-bestiale"});
    await apply([4],"snap().tempHp===25 && balance('specie-shifter-mutazione-usi')===0",true);
    await close();
    await begin("specie-aasimar-multiverso-mani-guaritrici","Cura",{ancestryId:"anima-radiosa",targets:["friend"]});
    await until("box().textContent.includes('Alleato')");
    await apply([12],"tokens().find(t=>t.id==='friend').metadata[meta].hp===25 && snap().hp===20");
    await close();
    const jaws="specie-lucertoloide-fauci-fameliche";
    await begin(jaws,"Registra morso");
    await run("fill(0,'miss')");
    await close();
    assert.equal(await run("balance('"+jaws+"-usi')??null"),null);
    await open(jaws,"Registra morso");
    await apply(["hit"],"snap().tempHp===3");
    await close();
    await begin("specie-mezzorco-tenacia-implacabile","Resta a 1 PF",{hp:0});
    await until("!att.getElementById('pc-attack-hp-options').hidden");
    await apply([],"snap().hp===1");
    await close();
    await begin("barbaro-ira-implacabile","Conferma",{hp:0,more:["barbaro-ira"],conditions:[
      {id:"rage",effectId:"barbaro-ira",type:"class-feature",condition:"Ira",active:true}]});
    await apply(["passed"],"snap().hp===1 && snap().rageSaveDC===15");
    await close();
    await begin("specie-hadozee-schivata-hadozee","Riduci danni");
    await until("fields().length===2");
    await apply([6,8],"snap().hp===26 && effects().some(c=>c.condition==='Reazione usata')");
    await close();
    await begin(LAST_STAND,"Inizia turno extra");
    await apply([20],"snap().hp===0 && effects().some(c=>c.effectId==="+json(LAST_STAND)+")");
    await close();
    await open(LAST_STAND,"Concludi turno extra",340);
    await apply([],"effects().some(c=>c.condition==='Privo di sensi') && !effects().some(c=>c.effectId==="+json(LAST_STAND)+")");
    assert.equal(await run("(async()=> (await sdk.scene.getMetadata())[TI+'/state'].current)()"),0);
    await close();
    console.log("C1–C6 · OK");
  }catch(error){
    console.error(await run("fr('pc-attack.html')?.getElementById('pc-attack-launch') && window.att===fr('pc-attack.html')?details():choices()"));
    throw error;
  }
}
