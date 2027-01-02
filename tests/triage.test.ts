import test from 'node:test';
import assert from 'node:assert/strict';
import {triage,demoProvider,openAIProvider} from '../server/triage.ts';
import {events} from '../shared/demo.ts';
const input={tenant:'northwind-demo',events:events.filter(e=>e.tenant==='northwind-demo')};
test('all three findings and human review',async()=>{const r=await triage(input,demoProvider,'demo');assert.equal(r.findings.length,3);assert.ok(r.findings.every(x=>'finding' in x));assert.equal(r.needsReview,true)});
test('rejects cross-tenant input before model call',async()=>{let calls=0;await assert.rejects(triage({...input,events},async()=>{calls++;return {}},'live'));assert.equal(calls,0)});
test('rejects duplicates',async()=>{await assert.rejects(triage({...input,events:[input.events[0],input.events[0]]},demoProvider,'demo'))});
test('unknown citations fail closed',async()=>{const r=await triage(input,async()=>({observation:'x',severity:'low',evidenceIds:['FAKE'],suggestedCheck:'review'}),'live');assert.ok(r.findings.every(x=>'error' in x))});
test('parallel calls and partial failure',async()=>{let active=0,max=0;const r=await triage(input,async(role,request)=>{active++;max=Math.max(max,active);await new Promise(r=>setTimeout(r,15));active--;if(role==='data')throw new Error('timeout');return demoProvider(role,request)},'live');assert.equal(max,3);assert.equal(r.findings.filter(x=>'error' in x).length,1);});
test('malformed output cannot become a finding',async()=>{const r=await triage(input,async()=>({observation:'no severity'}),'live');assert.ok(r.findings.every(x=>'error' in x))});
test('provider serializes supplied evidence and parses JSON without exposing key to client',async(t)=>{
 t.mock.method(globalThis,'fetch',async(url:unknown,opt:RequestInit)=>{
   assert.equal(url,'https://api.openai.com/v1/chat/completions');
   assert.equal((opt.headers as Record<string,string>).Authorization,'Bearer test-only');
   const body=JSON.parse(String(opt.body));assert.equal(body.model,'test-model');
   assert.equal(JSON.parse(body.messages[1].content).tenant,input.tenant);
   return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{role:'assistant',refusal:null,content:JSON.stringify({observation:'example',severity:'low',evidenceIds:['E01'],suggestedCheck:'inspect release'})}}]}),{status:200});
 });
 const result=await openAIProvider('test-only','test-model')('release',input);
 assert.deepEqual(result,{observation:'example',severity:'low',evidenceIds:['E01'],suggestedCheck:'inspect release'});
});

test('demo fixtures require an exact evidence snapshot, independent of order',async()=>{
 const reordered=await triage({...input,events:[...input.events].reverse()},demoProvider,'demo');
 assert.ok(reordered.findings.every(x=>'finding' in x && x.finding.severity!=='unknown'));
 const changed=[
   input.events.map(e=>e.id==='E01'?{...e,time:'2026-01-01T09:10:00Z'}:e),
   input.events.map(e=>e.id==='E01'?{...e,kind:'log' as const}:e),
   input.events.map(e=>e.id==='E01'?{...e,detail:'Different release'}:e),
   [...input.events,{...input.events[0],id:'E99'}],
   input.events.slice(1)
 ];
 for(const events of changed){
   const result=await triage({...input,events},demoProvider,'demo');
   assert.ok(result.findings.every(x=>'finding' in x && x.finding.severity==='unknown' && x.finding.evidenceIds.length===0));
 }
});

test('severity assessments require unique evidence citations',async()=>{
 const base={observation:'Review the supplied evidence.',suggestedCheck:'Inspect telemetry'};
 for(const finding of [
   {...base,severity:'high',evidenceIds:[]},
   {...base,severity:'low',evidenceIds:['E01','E01']},
   {...base,severity:'unknown',evidenceIds:['E01','E01']}
 ]){
   const r=await triage(input,async()=>finding,'live');
   assert.ok(r.findings.every(x=>'error' in x));
 }
 for(const finding of [
   {...base,severity:'unknown',evidenceIds:[]},
   {...base,severity:'medium',evidenceIds:['E01']}
 ]){
   const r=await triage(input,async()=>finding,'live');
   assert.ok(r.findings.every(x=>'finding' in x));
 }
});

test('Contoso snapshot cites its one metric without asserting overall health',async()=>{
 const sample={tenant:'contoso-demo',events:events.filter(e=>e.tenant==='contoso-demo')};
 const result=await triage(sample,demoProvider,'demo');
 const reliability=result.findings.find(f=>f.role==='reliability');
 assert.ok(reliability && 'finding' in reliability);
 assert.equal(reliability.finding.severity,'unknown');
 assert.deepEqual(reliability.finding.evidenceIds,['E06']);
 assert.match(reliability.finding.observation,/cannot establish service availability/);
 assert.ok(result.findings.filter(f=>f.role!=='reliability').every(f=>'finding' in f && f.finding.severity==='unknown' && f.finding.evidenceIds.length===0));
 for(const changed of [
   [{...sample.events[0],detail:'HTTP error rate rises to 12%.'}],
   [...sample.events,{...sample.events[0],id:'E07'}]
 ]){
   const revised=await triage({...sample,events:changed},demoProvider,'demo');
   assert.ok(revised.findings.every(f=>'finding' in f && f.finding.severity==='unknown' && f.finding.evidenceIds.length===0));
 }
});

test('incomplete, refused or malformed provider responses cannot become findings',async(t)=>{
 const content=JSON.stringify({observation:'example',severity:'low',evidenceIds:['E01'],suggestedCheck:'inspect release'});
 const message={role:'assistant',content,refusal:null};
 let payload:unknown;
 const stub=t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify(payload),{status:200}));
 const provider=openAIProvider('test-only','test-model');
 const cases=[
   {choices:[{finish_reason:'length',message}]},
   {choices:[{finish_reason:'content_filter',message}]},
   {choices:[{finish_reason:'tool_calls',message}]},
   {choices:[{message}]},
   {choices:[{finish_reason:'stop',message:{...message,refusal:'Unable to help'}}]},
   {choices:[{finish_reason:'stop',message:{...message,content:null}}]},
   {choices:[{finish_reason:'stop',message:{...message,content:'not JSON'}}]},
   {choices:[]}
 ];
 for(const bad of cases){
   payload=bad;
   const result=await triage(input,provider,'live');
   assert.equal(result.findings.length,3);
   assert.ok(result.findings.every(f=>'error' in f));
   assert.equal(result.needsReview,true);
 }
 payload={choices:[{finish_reason:'stop',message}]};
 const valid=await triage(input,provider,'live');
 assert.ok(valid.findings.every(f=>'finding' in f));
 assert.equal(stub.mock.callCount(),3*(cases.length+1));
});

test('blank telemetry cannot reach specialist providers',async()=>{
 let called=0;
 const provider=async()=>{called++;return {}};
 for(const bad of [
   {tenant:'  ',events:input.events.map(e=>({...e,tenant:'  '}))},
   {...input,events:[{...input.events[0],id:'\t '}]},
   {...input,events:[{...input.events[0],detail:' \n\t'}]}
 ]){
   await assert.rejects(triage(bad,provider,'live'));
 }
 assert.equal(called,0);
});

test('blank specialist observation or check produces an unavailable result',async()=>{
 const valid={observation:'  Observe evidence. ',severity:'medium',evidenceIds:['E01'],suggestedCheck:'Inspect latency.'};
 for(const invalid of [
   {...valid,observation:' \t'},
   {...valid,suggestedCheck:'\n '},
   {...valid,evidenceIds:[' ']}
 ]){
   const result=await triage(input,async role=>role==='data'?invalid:valid,'live');
   assert.equal(result.findings.filter(f=>'error' in f).length,1);
   assert.ok(result.findings.some(f=>f.role==='data'&&'error' in f));
   assert.ok(result.findings.every(f=>'error' in f||f.finding.observation===valid.observation));
 }
});
