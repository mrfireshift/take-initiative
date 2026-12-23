// Run against an isolated VTT server with node scripts/probe-pc-attack-spells.mjs --choices.
// Add --paladin when testing the development catalog with the new oath rules.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getClassFeatureDefinition } from "../src/classFeatureCatalog.js";
import { VISAGE, TOUCH } from "../src/monkOptions.js";
import { COLOSSUS } from "../src/runeKnight.js";
import { DICE } from "../src/psiWarrior.js";
import { SOUL_DICE } from "../src/soulknife.js";

const csv=new URL("../docs/superpowers/plans/2026-12-22-console-attacchi-capacita.csv",import.meta.url);
const audit=readFileSync(csv,"utf8").trim().split(/\r?\n/).map(line=>line.slice(1,-1).split('";"'));
const get=(lot,n)=>getClassFeatureDefinition(audit.filter(row=>row[0]===lot)[n].at(-2));
const json=JSON.stringify;

export async function probeChoices({run,until}) {
  await run(`window.tokens=()=>__vtt.host.items();
    window.data=id=>tokens().find(t=>t.id===id).metadata[meta];
    window.balance=pool=>snap().classFeatureState?.resources?.[pool]?.current;
    window.effects=id=>data(id).conditions?.instances || [];
    window.fields=()=>Array.from(att.querySelectorAll('#pc-attack-launch select,#pc-attack-launch input'));
    window.action=()=>att.getElementById('pc-attack-launch-button');
    window.statusText=()=>att.getElementById('pc-attack-status').textContent;
    window.detail=()=>[action().textContent,att.getElementById('pc-attack-total').textContent,statusText(),
      att.getElementById('pc-attack-launch').innerText];
    window.setField=(index,value)=>{
      const el=fields()[index];
      if(el.type==='checkbox') el.checked=value; else el.value=value;
      if(el.type!=='checkbox' && el.value!==String(value)) throw Error('Opzione non presente '+index+' '+value);
      el.dispatchEvent(new Event(el.type==='number'?'input':'change',{bubbles:true}));
    };
    sdk.scene.items.addItems(["t","u","v"].map((id,n)=>({...tokens().find(i=>i.id==='pg'),id,name:id==='u'?'Un alleato con un nome molto lungo per la prova della console stretta e dei controlli di selezione':'Prova '+id,
      position:{x:700+100*n,y:600},metadata:{[meta]:{hp:30,hpMax:30,attitude:'enemy',inInitiative:true}}})))`);
  async function begin(lot,index,label,{targets=[],extra=[],resources={},conditions=[],turn=0,hp=30,dead=false,delayedTargets=false}={}) {
    const feature=get(lot,index);
    const card={characterBuild:[{classId:feature.classId,subclassId:feature.subclassId,level:20}],
      abilityModifiers:{wis:3,int:3,con:3,cha:3,str:2,dex:2},classFeaturesConfigured:true,
      enabledClassFeatureIds:[feature.id,feature.parentFeatureId,feature.grantedByFeatureId,
        ...(feature.classId==="monaco"?["monaco-ki","monaco-arti-marziali"]:[]),...extra].filter(Boolean)};
    console.log(lot,feature.name);
    await run(`sdk.scene.items.updateItems(['pg','t','u','v'],items=>{
      for(const token of items) {
        const actor=token.id==='pg';
        token.metadata[meta]={hp:actor?${hp}:30,hpMax:30,attitude:actor?'pc':'enemy',inInitiative:true,
          ...(actor?{initiativeCard:${json(card)},classFeatureState:{version:1,resources:${json(resources)},instances:[]},
            conditions:{instances:${json(conditions)}}}:token.id==="t" && ${dead}?{hp:0,conditions:{instances:[{id:"dead",condition:"Morto",active:true}]}}:{})};
      }
    })`);
    await run(`sdk.scene.setMetadata({[TI+'/state']:{order:['pg','t','u','v'],round:1,current:${turn}}})`);
    await run(`sdk.player.select(${json(targets)})`);
    await run(`localStorage.setItem(TI+'/pc-attack-last-entry/pg','feature::${feature.id}');
      openTool('pc-attack','/pc-attack.html?source=pg',380,560)`);
    await until(`fr("pc-attack.html")?.querySelector("#pc-attack-launch-button")?.textContent===${json(label)}`,65);
    await run("window.att=fr('pc-attack.html');true");
    if(targets.length && !delayedTargets) await until("att.getElementById('pc-attack-launch').textContent.includes('Prova t')",35);
    assert.equal(await run("!!fr('initiative-card-modal.html')"),false);
    return feature.id;
  }
  async function apply(values,post="true"){
    for(const [i,value] of values.entries()) await run(`setField(${i},${json(value)})`);
    const overflow=await run(`(()=>{const box=att.getElementById('pc-attack-launch');
      return Math.max(0,box.scrollWidth-box.clientWidth,...fields().map(el=>Math.ceil(el.getBoundingClientRect().right-att.documentElement.clientWidth)))})()`);
    assert.ok(overflow<=1,"Campi oltre il margine di "+overflow+" px");
    assert.equal(await run("action().disabled || action().hidden"),false,json(await run("detail()")));
    await run("action().click()");
    await until("!action().textContent.endsWith('…') && att.getElementById('pc-attack-status').dataset.kind!=='error' && ("+post+")",48);
    assert.equal(await run("!!fr('initiative-card-modal.html')"),false);
  }
  async function close(){
    await run("sdk.popover.close(TI+'/pc-attack')");
    await until("!fr('pc-attack.html')");
  }
  const one={targets:["t"]};
  try {
    if(process.argv.includes("--paladin")){
      await begin("B2",1,"Conferma TS",one);
      await apply(["passed"],"balance('paladino-incanalare-divinita-usi')===0");
      assert.equal(await run("effects('t').length"),0);
      await close();
      await begin("B2",2,"Verifica bersaglio",one);
      await apply([],"action().textContent==='Conferma e spendi'");
      assert.equal(await run("balance('paladino-incanalare-divinita-usi')??1"),1);
      await apply(["immune"],"balance('paladino-incanalare-divinita-usi')===0");
      await close();
      for(const i of [1,2]){
        await begin("B3",i,"Marca fallimenti",one);
        await apply(["failed-targets"],"balance('paladino-incanalare-divinita-usi')===0 && effects('t').length>0");
        await close();
      }
    }
    await begin("B2",0,"Usa reazione",{turn:1});
    await apply(["passed"],"effects('pg').length>0");
    assert.equal(await run("effects('t').length"),0);
    await close();
    await begin("B2",3,"Usa reazione",{...one,turn:1});
    await apply(["pg","affascinato","passed"],"effects('pg').length>0");
    assert.equal(await run("effects('t').length"),0);
    await close();
    await begin("B3",0,"Marca fallimenti",{targets:["t","u","v"]});
    await apply(["failed-targets"],"['t','u','v'].every(id=>effects(id).length>0)");
    await close();
    await begin("B3",3,"Marca fallimenti");
    await apply(["no-targets"],"balance('paladino-incanalare-divinita-usi')===0");
    await close();
    await begin("B4",0,"Attiva la runa");
    await apply([],"action().textContent==='Presagio'");
    await apply(["vantaggio"],"statusText().includes('vantaggio')");
    await close();
    await begin("B4",1,"Attiva",{extra:[COLOSSUS]});
    await apply(["huge"],"snap().classFeatureState.instances.some(i=>i.choiceId==='huge')");
    await close();
    await begin("B4",2,"Spegni");
    await apply(["light"],"action().textContent==='Riaccendi'");
    await close();
    await begin("B5",0,"Risolvi",one);
    await apply(["2","12","failed","0",true],"data('t').hp===18 && balance('monaco-punti-ki')===18 && effects('t').some(c=>c.condition==='Prono')");
    await close();
    await begin("B5",1,"Risolvi",one);
    await apply(["2","18","passed"],"data('t').hp===21 && balance('monaco-punti-ki')===18");
    await close();
    await begin("B6",0,"Evoca",{extra:[VISAGE]});
    await apply(["both","none"],"balance('monaco-punti-ki')===18 && action().textContent==='Termina'");
    await close();
    await begin("B6",1,"Evoca",{...one,delayedTargets:true});
    await apply(["awake","13"],"data('t').hp===17 && balance('monaco-punti-ki')===15");
    await close();
    await begin("B7",0,"Termina effetto",{conditions:[{id:"fright",condition:"Spaventato",active:true}]});
    await apply(["fright"],"effects('pg').length===0");
    await close();
    await begin("B7",1,"Riporta in vita",{...one,dead:true});
    await apply([21,true],"data('t').hp===24 && balance('monaco-punti-ki')===15");
    await close();
    await begin("B7",2,"Cura",{extra:[TOUCH],hp:10,conditions:[{id:"poison",condition:"Avvelenato",active:true}]});
    await apply(["action",5,"poison"],"snap().hp===18 && balance('monaco-punti-ki')===19 && effects('pg').length===0");
    await close();
    await begin("B8",1,"Ottieni PF temporanei");
    await apply([4],"snap().tempHp===7");
    await close();
    await begin("B8",2,"Esamina",one);
    await apply([true,true],"statusText().includes('Nessuna difesa')");
    await close();
    await begin("B8",0,"Spendi lo slot");
    await apply(["1"],"action().textContent==='Cerca presenze'");
    const spent=await run("snap().classFeatureState.resources");
    for(let i=0;i<2;i++) await apply(["normal"],"statusText().includes('fuori mappa')");
    assert.deepEqual(await run("snap().classFeatureState.resources"),spent);
    await close();
    for(const [i,pool] of [[0,DICE],[1,SOUL_DICE]]){
      await begin("B9",i,"Recupera un dado",{resources:{[pool]:{current:1}}});
      await apply([],`balance('${pool}')===2`);
      await until("action().disabled");
      await close();
    }
    await begin("B9",2,"Primo uso gratuito",one);
    await apply(["3"],"action().textContent==='Verifica collegamenti'");
    await apply(["check"],"statusText().includes('Prova t')");
    await close();
    await begin("B9",3,"Recupera slot",{resources:{"spell-slot-pact":{current:1}}});
    await apply([true],"balance('spell-slot-pact')===4");
    await close();
  } catch(error) {
    console.error(await run("window.att?.getElementById('pc-attack-launch')?detail():choices()"));
    throw error;
  }
}
