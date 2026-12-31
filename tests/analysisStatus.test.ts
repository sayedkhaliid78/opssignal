import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {AnalysisStatus} from '../src/analysisStatus.ts';
import {demoProvider,triage} from '../server/triage.ts';
import {events} from '../shared/demo.ts';

const input={tenant:'northwind-demo',events:events.filter(e=>e.tenant==='northwind-demo')};
function render(overrides:Partial<Parameters<typeof AnalysisStatus>[0]>={}){
 const html=renderToStaticMarkup(createElement(AnalysisStatus,{busy:false,error:'',reviewed:false,...overrides}));
 assert.match(html,/role="status"/);
 assert.match(html,/aria-atomic="true"/);
 return html;
}

test('status region covers idle, loading, and failed requests',()=>{
 assert.match(render(),/Run triage/);
 assert.match(render({busy:true}),/Checking evidence/);
 assert.match(render({error:'Request failed'}),/Analysis did not complete/);
});

test('status distinguishes complete, partial and unavailable specialist results',async()=>{
 const full=await triage(input,demoProvider,'demo');
 assert.match(render({result:full}),/3 of 3 specialists returned findings/);
 const partial=await triage(input,async(role,request)=>{
   if(role==='data')throw Error('timeout');
   return demoProvider(role,request);
 },'live');
 assert.match(render({result:partial}),/2 of 3 specialists returned findings. 1 unavailable/);
 const failed=await triage(input,async()=>{throw Error('timeout')},'live');
 assert.match(render({result:failed}),/No specialist findings available/);
 assert.match(render({result:failed,reviewed:true}),/Marked reviewed. No specialist findings available/);
});
