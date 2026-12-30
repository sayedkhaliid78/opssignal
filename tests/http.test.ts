import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {request} from 'node:http';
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

test('local backend rejects foreign Host and Origin before parsing or calling a model',async(t)=>{
 const server=createApp({apiKey:'test-only'}).listen(0,'127.0.0.1');
 t.after(()=>new Promise<void>((resolve,reject)=>server.close(err=>err?reject(err):resolve())));
 await once(server,'listening');
 const address=server.address();
 assert.ok(address&&typeof address!=='string');
 const port=address.port;
 const host='127.0.0.1:'+port;
 const localOrigin='http://'+host;
 // Use raw HTTP for reliable control of the Host and Origin headers.
 const providerFetch=t.mock.method(globalThis,'fetch',async()=>{assert.fail('Provider must not be called')});
 async function call(headers:Record<string,string>,body:string){
   return new Promise<{status:number|undefined;body:any}>((resolve,reject)=>{
     const req=request({hostname:'127.0.0.1',port,path:'/api/triage',method:'POST',
       headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body),Host:host,...headers}},res=>{
       let data='';res.setEncoding('utf8');res.on('data',part=>data+=part);
       res.on('end',()=>{try{resolve({status:res.statusCode,body:JSON.parse(data)})}catch(e){reject(e)}});
     });
     req.on('error',reject);req.end(body);
   });
 }
 for(const h of ['external.invalid','localhost.external.invalid','127.0.0.1:99999']){
   assert.deepEqual(await call({Host:h},'{'),{status:403,body:{error:'Only local requests are allowed.'}});
 }
 for(const origin of ['https://external.invalid','null','http://localhost:9999']){
   assert.deepEqual(await call({Origin:origin},'{'),{status:403,body:{error:'Only same-origin browser requests are allowed.'}});
 }
 const input={tenant:'contoso-demo',events:events.filter(e=>e.tenant==='contoso-demo')};
 const body=JSON.stringify({mode:'demo',input});
 const liveBody=JSON.stringify({mode:'live',input});
 assert.equal((await call({Host:'external.invalid'},liveBody)).status,403);
 assert.equal((await call({Origin:'https://external.invalid'},liveBody)).status,403);
 for(const headers of [{},{Origin:localOrigin},{Host:'localhost:'+port,Origin:'http://localhost:'+port}]){
   const result=await call(headers as Record<string,string>,body);
   assert.equal(result.status,200);assert.equal(result.body.mode,'demo');
 }
 assert.equal(providerFetch.mock.callCount(),0);

});
