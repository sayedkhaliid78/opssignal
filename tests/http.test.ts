import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createApp} from '../server/app.ts';
import {events} from '../shared/demo.ts';

test('triage HTTP API validates explicit mode and returns safe JSON parsing errors',async(t)=>{
 const server=createApp().listen(0,'127.0.0.1');
 t.after(()=>new Promise<void>((resolve,reject)=>server.close(err=>err?reject(err):resolve())));
 await once(server,'listening');
 const address=server.address();
 assert.ok(address&&typeof address!=='string');
 const url='http://127.0.0.1:'+address.port;
 const input={tenant:'northwind-demo',events:events.filter(e=>e.tenant==='northwind-demo')};
 async function post(body:string,status:number){
   const r=await fetch(url+'/api/triage',{method:'POST',headers:{'Content-Type':'application/json'},body});
   assert.equal(r.status,status);
   assert.match(r.headers.get('content-type')??'',/application\/json/);
   assert.equal(r.headers.get('cache-control'),'no-store');
   return r.json();
 }
 const status=await fetch(url+'/api/status');assert.deepEqual(await status.json(),{liveEnabled:false});
 const result=await post(JSON.stringify({mode:'demo',input}),200);
 assert.equal(result.mode,'demo');assert.equal(result.findings.length,3);
 for(const body of [{input},{mode:'typo',input},{mode:null,input}]){
   assert.deepEqual(await post(JSON.stringify(body),400),{error:'Analysis mode must be demo or live.'});
 }
 assert.equal((await post(JSON.stringify({mode:'live',input}),503)).error,'Live analysis requires OPENAI_API_KEY on the local server.');
 assert.equal((await post(JSON.stringify({mode:'demo',input:{...input,events}}),400)).error,'Invalid, duplicate or cross-tenant input.');
 assert.deepEqual(await post('{"mode":',400),{error:'Malformed JSON request.'});
 assert.deepEqual(await post(JSON.stringify({mode:'demo',input:'x'.repeat(25*1024)}),413),{error:'Request body exceeds 24 KB.'});
});
