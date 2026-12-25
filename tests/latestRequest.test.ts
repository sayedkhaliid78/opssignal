import test from 'node:test';
import assert from 'node:assert/strict';
import {createLatestRequest} from '../src/latestRequest.ts';

test('switch invalidates old request and aborts its signal',()=>{
 const requests=createLatestRequest();
 const first=requests.start();
 requests.invalidate();
 assert.equal(first.signal.aborted,true);
 assert.equal(requests.isCurrent(first),false);
 assert.equal(requests.finish(first),false);
});

test('late completion cannot publish or clear a newer analysis',async()=>{
 const requests=createLatestRequest();
 const first=requests.start();
 let resolveFirst!:()=>void;
 const delayed=new Promise<void>(resolve=>{resolveFirst=resolve});
 const completion=delayed.then(()=>({publish:requests.isCurrent(first),finish:requests.finish(first)}));
 const next=requests.start();
 assert.equal(first.signal.aborted,true);
 resolveFirst();
 assert.deepEqual(await completion,{publish:false,finish:false});
 assert.equal(requests.isCurrent(next),true);
 assert.equal(requests.finish(next),true);
 assert.equal(requests.isCurrent(next),false);
});

test('normal completion retains ownership until finished',()=>{
 const requests=createLatestRequest();
 const current=requests.start();
 assert.equal(requests.isCurrent(current),true);
 assert.equal(requests.finish(current),true);
 assert.equal(requests.finish(current),false);
});
