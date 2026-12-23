import assert from "node:assert/strict";

export async function probeFeats({run,until,page}) {
  await run(`window.attDoc=()=>fr("pc-attack.html");
    window.action=()=>attDoc()?.getElementById("pc-attack-launch-button");
    window.spells=()=>fr("spell-unified-panel.html");
    window.uses=key=>snap().classFeatureState?.resources?.[key]?.current;
    window.launchFeat=(id,width)=>{localStorage.setItem(TI+"/pc-attack-last-entry/pg","feature::"+id);
      return openTool("pc-attack","/pc-attack.html?source=pg",width,560)}`);
  async function begin(id,feats,width=380) {
    const card={characterBuild:[{classId:"warlock",level:10}],abilityModifiers:{int:5,wis:3,cha:1},
      classFeaturesConfigured:true,enabledClassFeatureIds:[],feats};
    await run(`sdk.scene.items.updateItems(["pg"],([p])=>{p.metadata[meta].initiativeCard=${JSON.stringify(card)};
      delete p.metadata[meta].classFeatureState})`);
    await run(`launchFeat("${id}",${width})`);
    await until("action()?.offsetWidth && action().textContent==='Lancia' && !action().disabled && attDoc().body.innerText.includes('Capacità')");
    assert.ok(await run(`[attDoc().getElementById('pc-attack-launch')].every(el=>el.scrollWidth<=el.clientWidth+1)`));
  }
  async function cast(id,spell,source) {
    await run("action().click()");
    try {await until("spells()?.body.innerText.includes('SPENDI')");}
    catch(error) {console.log(await run("[attDoc().body.innerText.slice(-450),spells()?.body.innerText.slice(0,350)]"));throw error;}
    assert.equal(await run("!!fr('initiative-card-modal.html')"),false);
    const params=new URL(await run("spells().location.href")).searchParams;
    assert.equal(params.get("quickAction"),"species-spell:"+id);
    assert.equal(params.get("slotSource"),source);
    assert.equal(params.get("spellId"),spell);
    assert.equal(await run("snap().classFeatureState?.resources"),undefined);
  }
  async function close() {
    await run("spells().querySelector('#spell-unified-close').click()");
    await until("!spells()");
    await run("sdk.popover.close(TI+'/pc-attack')");
    await until("!attDoc()");
  }
  for(const [id,feat,spell,source] of [
    ["talento-teletrasporto-fatato-passo-velato",{id:"teletrasporto-fatato"},"misty-step","none"],
    ["talento-adepto-occulto-fardello-mentale",{id:"adepto-occulto",ability:"wis",choice:{optionIds:["fardello-mentale"]}},"slow","pact"],
  ]) {
    await begin(id,[feat]);
    await cast(id,spell,source);
    await close();
    assert.equal(await run("snap().classFeatureState?.resources"),undefined);
    console.log("T1",id,source,"· chiusura senza spese");
  }
  const id="talento-contaminazione-fatata-incantesimo-detect-magic";
  await begin(id,[{id:"contaminazione-fatata",ability:"wis",choice:{spellIds:["detect-magic"]}}],440);
  await cast(id,"detect-magic","none");
  await until("spells().body.innerText.includes('Uso del talento')");
  await run(`window.left=()=>uses('talento-contaminazione-fatata-incantesimo-usi')??1;
    spells().querySelector('[data-primary-action="apply"]').click()`);
  await until("left()===0 && spells().body.innerText.includes('Annulla')");
  await run(`[...spells().querySelectorAll('button')].find(b=>b.innerText.trim()==='Annulla').click()`);
  await until("left()===1 && spells().body.innerText.includes('annullata')");
  await close();
  console.log("T1 · scelta del talento, lancio e Annulla · 1 → 0 → 1");
}
