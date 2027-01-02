import test from 'node:test';
import assert from 'node:assert/strict';
import {validateTriageResult} from '../shared/contracts.ts';
import {events} from '../shared/demo.ts';
import {triage,demoProvider} from '../server/triage.ts';

const input={tenant:'northwind-demo',events:events.filter(e=>e.tenant==='northwind-demo')};
test('valid response and partial failure can be rendered',async()=>{
 const result=await triage(input,demoProvider,'demo');
 assert.deepEqual(validateTriageResult(result,'demo',input),result);
 const partial=await triage(input,async(role,request)=>{
   if(role==='data')throw new Error('timeout');
   return demoProvider(role,request);
 },'live');
 assert.deepEqual(validateTriageResult(partial,'live',input),partial);
});

test('malformed, wrong mode or duplicate specialist responses are rejected',async()=>{
 const result=await triage(input,demoProvider,'demo');
 for(const bad of [null,{}, {...result,findings:[]},
   {...result,needsReview:false},
   {...result,findings:[result.findings[0],result.findings[0],result.findings[2]]},
   {...result,findings:[{role:'other',error:'failure'},...result.findings.slice(1)]},
   {...result,findings:[{...result.findings[0],error:'ambiguous'},...result.findings.slice(1)]}
 ]){
   assert.throws(()=>validateTriageResult(bad,'demo',input),/Invalid analysis response/);
 }
 assert.throws(()=>validateTriageResult(result,'live',input),/Invalid analysis response/);
});

test('response must cite evidence from the selected tenant',async()=>{
 const result=await triage(input,demoProvider,'demo');
 const invalid={...result,findings:result.findings.map(f=>'finding' in f?{...f,finding:{...f.finding,evidenceIds:['E06']}}:f)};
 assert.throws(()=>validateTriageResult(invalid,'demo',input),/unknown evidence/);
});

test('blank finding text and blank failure messages cannot be rendered',async()=>{
 const result=await triage(input,demoProvider,'demo');
 const first=result.findings[0];
 assert.ok('finding' in first);
 for(const invalid of [
   {...first,finding:{...first.finding,observation:' \n'}},
   {...first,finding:{...first.finding,suggestedCheck:'\t '}},
   {role:first.role,error:'   '}
 ]){
   assert.throws(()=>validateTriageResult({...result,findings:[invalid,...result.findings.slice(1)]},'demo',input),/Invalid analysis response/);
 }
});
