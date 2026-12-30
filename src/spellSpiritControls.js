import { ID } from "./constants.js";
import { createButton, createField, createNode, createSelect } from "./spellUnifiedPanelDom.js";
import { playerAssignmentOfItem } from "./playerAssignmentCore.js";
import { placementFloor } from "./classPlacementFloor.js";
import { spiritProfile } from "./spellSpiritCore.js";
import { cancelSpellAreaPlacementRequest, confirmSpellAreaPlacementRequest, createSpellAreaPlacementRequestId,
  requestSpellAreaPlacement } from "./spellAreaPlacementClient.js";

const integer = value => String(value??"").trim()!=="" && Number.isInteger(Number(value)) && Math.abs(Number(value))<=30
  ? Number(value) : null;

export function createSpiritDraft({obr,documentRef,refresh,captureSceneOperation,isCurrent}) {
  let draft = {};
  const transport = { broadcast:obr.broadcast };
  const cancel = id => cancelSpellAreaPlacementRequest(id,transport).catch(()=>false);
  function release() {
    const id = draft.requestId;
    draft.requestId = "";
    draft.placement = null;
    if (id) void cancel(id);
  }
  function reset() { release(); draft = {}; }
  function checkFloor() {
    if (!draft.requestId) return false;
    try {
      if (placementFloor(draft.casterId)===draft.floor) return false;
    } catch { /* Leaving the caster's floor cancels the draft. */ }
    release();
    draft.message = "Piano cambiato. Posiziona di nuovo lo spirito.";
    return true;
  }
  function problem(session) {
    if (!draft.mode || draft.mode==="manual") return "";
    if (!isCurrent(draft.operation) || draft.casterId!==session.casterId || draft.spellId!==session.spellId)
      return "Selezione cambiata. Controlla l’evocazione.";
    if (!draft.form) return "Scegli la forma dello spirito.";
    if (draft.mode==="link") return draft.id ? "" : "Scegli la pedina da collegare.";
    if (integer(draft.bonus)===null) return "Inserisci il bonus di attacco con incantesimi.";
    if (checkFloor() || !draft.placement) return "Posiziona lo spirito e conferma la casella.";
    return "";
  }
  function withSummon(session) {
    if (!draft.mode || draft.mode==="manual" || problem(session)) return session;
    const created = draft.mode==="create";
    const link = {id:created ? draft.placement.id : draft.id, form:draft.form};
    return {...session,castContext:{...session.castContext, summonVisual:link,
      summon:created?{...link,origin:"created"}:link,
      ...(created?{spiritPlacement:{ ...draft.placement, bonus:integer(draft.bonus), control:draft.control }}:{})}};
  }
  async function place() {
    release();
    const current = draft;
    const requestId = createSpellAreaPlacementRequestId();
    try {
      current.floor = placementFloor(current.casterId);
      current.requestId = requestId;
      current.message = "";
      refresh();
      const result = await requestSpellAreaPlacement({requestId, casterId:current.casterId,
        ruleId:current.spellId+":spirit:"+current.form,
        context:{holdBoardPreview:true,spellId:current.spellId,phase:"cast"}},transport);
      if (current!==draft || current.requestId!==requestId || !isCurrent(current.operation)) {
        await cancel(requestId);
        return;
      }
      if (result.status==="confirmed" && result.preview?.position && !checkFloor()) {
        current.placement = { id:createSpellAreaPlacementRequestId(), position:result.preview.position,
          floor:current.floor, reviewKey:result.preview.reviewKey, rangeOverride:result.preview.rangeOverride===true };
      } else {
        release();
        if (result.status==="error") current.message = "Posizionamento non riuscito. Riprova.";
      }
    } catch (error) {
      if (current!==draft || (current.requestId && current.requestId!==requestId)) return;
      release();
      current.message = error.message;
    }
    refresh();
  }
  function draw({grid, caster, spellId, forms, list, state, fresh, name}) {
    const meta=caster.metadata?.[ID+"/meta"] || {};
    const owner=caster.visible!==false && playerAssignmentOfItem(caster);
    if (!draft.mode) {
      const card=meta.initiativeCard;
      draft = {mode:"create",form:"",casterId:caster.id,spellId,operation:captureSceneOperation("spirit"),
        bonus:card?.spellAttackBonus ?? (card?.spellSaveDC ? card.spellSaveDC-8 : ""),control:"gm"};
    }
    if (draft.id && !list.some(t=>t.id===draft.id)) draft.id="";
    if (draft.control!=="gm" && draft.control!==owner?.id) draft.control="gm";
    const field = (id,label,options,value,hint="") => {
      const control = createSelect(documentRef,{id,options,value});
      grid.append(createField(documentRef,{id,label,control,hint}));
      return control;
    };
    const mode=field("summon-mode","Evocazione",[
      {value:"create",label:"Crea"}, {value:"link",label:"Collega esistente"}, {value:"manual",label:"Gestisci al tavolo"},
    ],draft.mode);
    const change=(node,key,resetPlacement=false)=>node.addEventListener("change",()=>{
      if (!fresh()) return;
      if (resetPlacement) { release(); draft.message=""; draft.id=""; }
      draft[key]=node.value;
      refresh();
    });
    change(mode,"mode",true);
    if (draft.mode==="manual") return;
    const form=field("summon-visual-form","Forma dello spirito",[
      {value:"",label:"Scegli forma"},...forms.map(f=>({value:f.id,label:f.name})),
    ],draft.form);
    change(form,"form",true);
    if (draft.mode==="link") {
      const token=field("summon-visual-token","Pedina dello spirito",[
        {value:"",label:"Scegli pedina"},...list.map(t=>({value:t.id,label:name(t)})),
      ],draft.id||"","La pedina conserva scheda, controllo e iniziativa. Rimane in scena a fine incantesimo.");
      token.disabled=!draft.form;
      change(token,"id");
      return;
    }
    const control=field("summon-control","Controllo",[{value:"gm",label:"GM"},
      ...(owner?[{value:owner.id,label:owner.name || "Giocatore dell’evocatore"}]:[])],draft.control,
      owner?"":"Per affidare lo spirito a un giocatore, assegnagli prima l’evocatore.");
    change(control,"control");
    const bonus=createNode(documentRef,"input",{id:"summon-attack",attributes:{type:"number",min:"-30",max:"30",step:"1"}});
    bonus.value=String(draft.bonus);
    bonus.addEventListener("input",()=>{ if (fresh()) draft.bonus=bonus.value; });
    grid.append(createField(documentRef,{id:bonus.id,label:"Attacco con incantesimi",control:bonus}));
    const level=Number(state.session.slotLevel || state.contract.spell.level);
    const info=spiritProfile(spellId,draft.form,level,integer(draft.bonus));
    const box=createNode(documentRef,"div",{className:"unified-field"});
    box.style?.setProperty("grid-column","1 / -1");
    if (info) box.append(createNode(documentRef,"div",{className:"unified-field__label",
      text:`CA ${info.card.armorClass} · ${info.hpMax} PF · ${info.attacks} ${info.attacks===1?"attacco":"attacchi"} · dopo l’evocatore`}));
    const button=(id,label,run,disabled=false)=>{
      const button=createButton(documentRef,{className:"unified-secondary-button",label,disabled});
      button.id=id;
      button.addEventListener("click",()=>{ if (fresh() && !button.disabled) void run(); });
      box.append(button);
    };
    if (draft.requestId && !draft.placement) {
      button("summon-confirm","Conferma casella",()=>confirmSpellAreaPlacementRequest(draft.requestId,transport));
      button("summon-cancel","Annulla posizione",()=>{release();refresh();});
    } else button("summon-place",draft.placement?"Riposiziona spirito":"Posiziona spirito",place,!info);
    box.append(createNode(documentRef,"div",{className:"unified-field__hint",text:draft.message ||
      (draft.placement?"Casella confermata. La pedina sarà creata al lancio.":"Scegli uno spazio libero e visibile entro 27 m.")}));
    grid.append(box);
  }
  return {draw,reset,release,withSummon,problem,checkFloor};
}
