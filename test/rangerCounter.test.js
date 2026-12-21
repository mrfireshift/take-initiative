import test from "node:test";
import assert from "node:assert/strict";
import { startCounter } from "../src/rangerCounter.js";
import { ID } from "../src/constants.js";

test("R8i · un solo TS, sul Ranger giusto, nella stessa azione e nello stesso turno",async()=>{
  for (const kind of ["hit","miss","turn","draft","closed"]) {
    const turn={order:["prey","r"],round:1,current:0};
    let receive,opened,spent=0,passed=0,active=true;
    const api={scene:{getMetadata:async()=>({[ID+"/state"]:turn})},player:{getRole:async()=>"GM"},
      broadcast:{onMessage:(channel,fn)=>{receive=fn;return ()=>{spent++;};}}};
    await startCounter({api,open:q=>{opened=q;},sourceId:"r",targetId:"prey",current:()=>active,pass:()=>passed++});
    const result={...opened,result:"passed"};
    await receive({data:{...result,sourceId:"other"}});
    await receive({data:{...result,targetId:"other"}});
    await receive({data:{...result,requestId:"old"}});
    assert.equal(passed,0);
    if (kind==="turn") turn.current++;
    if (kind==="draft") active=false;
    if (kind==="miss") result.result="roll";
    if (kind==="closed") result.result="cancel";
    await receive({data:result});
    await receive({data:result});
    assert.equal(spent,1);
    assert.equal(passed,kind==="hit"?1:0);
  }
});
